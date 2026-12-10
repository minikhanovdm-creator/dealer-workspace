console.log('🚀 workspace.js начал загружаться');

function initWorkspace() {
    console.log('✅ initWorkspace вызван');

    const dealerName = localStorage.getItem('dealerName');
    const tableId = localStorage.getItem('tableId');

    if (!dealerName || !tableId) {
        console.warn('Нет данных в localStorage, переход на dealer.html');
        window.location.replace('dealer.html');
        return;
    }

    const tableKey = tableId === 'final' ? 'table_final' : `table_${tableId}`;
    const tableTitle = tableId === 'final' ? 'Финальный стол' : `Стол ${tableId}`;

    const dealerNameEl = document.getElementById('dealerName');
    const tableNumberEl = document.getElementById('tableNumber');
    const dealsCountEl = document.getElementById('dealsCount');
    const endShiftBtn = document.getElementById('endShiftBtn');
    const dealerBtn = document.getElementById('dealerBtn');
    const seatButtons = document.querySelectorAll('.seat-btn');

    // Модалка событий
    const eventModal = document.getElementById('eventModal');
    const eventModalTitle = document.getElementById('eventModalTitle');
    const eventModalClose = document.getElementById('eventModalClose');
    const eventTypeBtns = document.querySelectorAll('.event-type-btn');

    // Таймер принятия решения
    const timerBtn = document.getElementById('timerBtn');
    const timerModal = document.getElementById('timerModal');
    const timerDisplay = document.getElementById('timerDisplay');
    const timerLabel = document.getElementById('timerLabel');
    const timerCloseBtn = document.getElementById('timerCloseBtn');

    let selectedSeatIndex = null;
    let timerInterval = null;
    let timerSeconds = 30;
    let timerFinished = false;
    let timerAudioContext = null;

    if (!dealerNameEl || !tableNumberEl || !dealsCountEl || !endShiftBtn || !dealerBtn) {
        console.error('❌ Не найдены необходимые элементы DOM!');
        return;
    }

    dealerNameEl.textContent = dealerName;
    tableNumberEl.textContent = tableId === 'final' ? 'Финальный' : tableId;

    let dataLoaded = false;
    let shiftLost = false;

    function handleShiftLost(reason) {
        if (shiftLost) return;
        shiftLost = true;
        console.warn('🚫 Смена потеряна:', reason);

        dealerBtn.style.opacity = '0.4';
        dealerBtn.style.pointerEvents = 'none';
        endShiftBtn.style.opacity = '0.4';
        endShiftBtn.style.pointerEvents = 'none';
        seatButtons.forEach(s => s.style.opacity = '0.4');

        alert('⚠️ Ваша смена на этом столе была завершена.\n\nПричина: ' + reason + '\n\nВы будете возвращены на экран входа.');

        localStorage.clear();
        setTimeout(() => {
            window.location.replace('dealer.html');
        }, 500);
    }

    function updateSeats(data) {
        const players = data.players || Array(9).fill('');

        seatButtons.forEach((btn, index) => {
            const playerName = players[index] ? players[index].trim() : '';
            const nameEl = btn.querySelector('.seat-player-name');
            if (nameEl) nameEl.textContent = playerName;

            btn.classList.remove('empty', 'occupied', 'active');

            if (playerName) {
                btn.classList.add('occupied');
            } else {
                btn.classList.add('empty');
            }
        });
    }

    // Открыть модалку событий
    function openEventModal(seatIndex) {
        selectedSeatIndex = seatIndex;
        const playerName = seatButtons[seatIndex].querySelector('.seat-player-name').textContent;
        eventModalTitle.textContent = `SIT ${seatIndex + 1}${playerName ? ' — ' + playerName : ''}`;
        eventModal.classList.add('show');
    }

    function closeEventModal() {
        eventModal.classList.remove('show');
        selectedSeatIndex = null;
    }

    // Закрытие модалки событий
    eventModalClose.addEventListener('click', closeEventModal);
    eventModal.addEventListener('click', (e) => {
        if (e.target === eventModal) closeEventModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && eventModal.classList.contains('show')) {
            closeEventModal();
        }
    });

    // Обработчики кнопок событий
    eventTypeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (selectedSeatIndex === null) return;
            const eventType = btn.dataset.type;
            sendEvent(eventType, selectedSeatIndex);
            closeEventModal();
        });
    });

    // Отправка события в Firebase
    function sendEvent(eventType, seatIndex) {
        if (!dataLoaded) {
            alert('Данные ещё не загружены. Подождите несколько секунд.');
            return;
        }

        const players = currentPlayers || Array(9).fill('');
        const playerName = players[seatIndex] ? players[seatIndex].trim() : '';

        const eventRecord = {
            type: eventType,
            tableId: tableId,
            tableTitle: tableTitle,
            seatIndex: seatIndex,
            seatNumber: seatIndex + 1,
            dealer: dealerName,
            playerName: playerName,
            timestamp: new Date().toISOString(),
            handled: false
        };

        console.log('📨 Отправка события:', eventRecord);

        database.ref('events').push(eventRecord)
            .then(() => {
                console.log('✅ Событие записано:', eventType);
            })
            .catch((error) => {
                console.error('❌ Ошибка записи события:', error);
                alert('Ошибка при отправке события');
            });
    }

    // Слушаем изменения по своему столу
    let currentPlayers = Array(9).fill('');

    database.ref(`tables/${tableKey}`).on('value', (snapshot) => {
        const data = snapshot.val();

        if (!data) {
            if (dataLoaded) handleShiftLost('Стол был сброшен');
            return;
        }

        if (dataLoaded && (!data.shiftStarted || data.dealer !== dealerName)) {
            if (!data.shiftStarted) {
                handleShiftLost('Смена была завершена');
            } else if (data.dealer !== dealerName) {
                handleShiftLost('За стол подключился другой дилер');
            }
            return;
        }

        if (!dataLoaded && data.shiftStarted && data.dealer !== dealerName) {
            handleShiftLost('На столе уже работает другой дилер');
            return;
        }

        dataLoaded = true;
        currentPlayers = data.players || Array(9).fill('');
        console.log('📊 Данные стола загружены:', data);

        dealsCountEl.textContent = data.dealsCount || 0;
        updateSeats(data);
    });

    setTimeout(() => {
        if (!dataLoaded && !shiftLost) {
            console.warn('⚠️ Данные не загружены за 10 секунд');
        }
    }, 10000);

    // ============================================
    // 🎴 КНОПКА НОВОЙ РАЗДАЧИ (с cooldown)
    // ============================================
    let dealCooldown = false;
    let dealCooldownTimer = null;

    dealerBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (shiftLost || dealCooldown) return;

        if (!dataLoaded) {
            alert('Данные ещё не загружены. Подождите несколько секунд.');
            return;
        }

        // Активируем режим охлаждения на 20 секунд
        dealCooldown = true;
        dealerBtn.classList.add('cooldown');
        
        let secondsLeft = 20;
        const timerEl = dealerBtn.querySelector('.btn-deal-timer');
        const textEl = dealerBtn.querySelector('.btn-deal-text');
        
        if (timerEl) {
            timerEl.textContent = `⏳ ${secondsLeft}с`;
            timerEl.style.display = 'inline';
        }
        if (textEl) textEl.style.display = 'none';

        dealCooldownTimer = setInterval(() => {
            secondsLeft--;
            if (timerEl) timerEl.textContent = `⏳ ${secondsLeft}с`;
            
            if (secondsLeft <= 0) {
                clearInterval(dealCooldownTimer);
                dealCooldown = false;
                dealerBtn.classList.remove('cooldown');
                if (timerEl) timerEl.style.display = 'none';
                if (textEl) textEl.style.display = 'inline';
            }
        }, 1000);

        // Записываем раздачу
        database.ref(`tables/${tableKey}/dealsCount`).transaction((currentCount) => {
            return (currentCount || 0) + 1;
        }).then(() => {
            console.log('✅ Раздача засчитана');
        }).catch((error) => {
            console.error('❌ Ошибка при записи раздачи:', error);
        });

        // Визуальный отклик
        dealerBtn.style.transform = 'scale(0.97)';
        setTimeout(() => { dealerBtn.style.transform = 'scale(1)'; }, 150);
    });

    // ============================================
    // 🪑 КНОПКИ МЕСТ (открывают модалку событий)
    // ============================================
    seatButtons.forEach((btn, index) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            if (shiftLost) return;
            console.log(`🪑 Клик по месту #${index + 1} — открываем модалку`);
            openEventModal(index);
        });
    });

    // ============================================
    // ⏱️ ТАЙМЕР ПРИНЯТИЯ РЕШЕНИЯ
    // ============================================
    function initTimerAudio() {
        if (!timerAudioContext) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass) {
                timerAudioContext = new AudioContextClass();
            }
        }
        if (timerAudioContext && timerAudioContext.state === 'suspended') {
            timerAudioContext.resume();
        }
    }

    function playTimerAlarm() {
        if (!timerAudioContext) return;
        try {
            for (let i = 0; i < 5; i++) {
                const oscillator = timerAudioContext.createOscillator();
                const gainNode = timerAudioContext.createGain();
                oscillator.connect(gainNode);
                gainNode.connect(timerAudioContext.destination);
                oscillator.type = 'square';
                oscillator.frequency.setValueAtTime(880, timerAudioContext.currentTime + i * 0.3);
                oscillator.frequency.exponentialRampToValueAtTime(440, timerAudioContext.currentTime + i * 0.3 + 0.25);
                gainNode.gain.setValueAtTime(0.8, timerAudioContext.currentTime + i * 0.3);
                gainNode.gain.exponentialRampToValueAtTime(0.01, timerAudioContext.currentTime + i * 0.3 + 0.28);
                oscillator.start(timerAudioContext.currentTime + i * 0.3);
                oscillator.stop(timerAudioContext.currentTime + i * 0.3 + 0.3);
            }
            console.log('🔊 Таймер: тревожный сигнал воспроизведён');
        } catch (error) {
            console.error('❌ Ошибка сигнала таймера:', error);
        }
    }

    function openTimer() {
        if (!timerModal || !timerDisplay || !timerLabel) {
            console.error('❌ Элементы таймера не найдены!');
            return;
        }

        initTimerAudio();

        timerSeconds = 30;
        timerFinished = false;
        timerDisplay.textContent = timerSeconds;
        timerDisplay.className = 'timer-display';
        timerLabel.textContent = 'Время на решение';
        timerModal.classList.add('show');

        console.log('⏱️ Таймер запущен: 30 секунд');

        if (timerInterval) clearInterval(timerInterval);

        timerInterval = setInterval(() => {
            timerSeconds--;
            timerDisplay.textContent = timerSeconds;

            if (timerSeconds <= 10 && timerSeconds > 5) {
                timerDisplay.className = 'timer-display warning';
            } else if (timerSeconds <= 5 && timerSeconds > 0) {
                timerDisplay.className = 'timer-display danger';
            }

            if (timerSeconds <= 0) {
                clearInterval(timerInterval);
                timerInterval = null;
                timerFinished = true;
                timerDisplay.textContent = '0';
                timerDisplay.className = 'timer-display blink';
                timerLabel.textContent = 'Время вышло!';
                playTimerAlarm();
                console.log('⏱️ Таймер завершён');
            }
        }, 1000);
    }

    function closeTimer() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        if (timerModal) timerModal.classList.remove('show');
        timerFinished = false;
        console.log('⏱️ Таймер закрыт');
    }

    if (timerBtn) {
        timerBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (shiftLost) return;
            openTimer();
        });
        console.log('✅ Обработчик таймера установлен');
    } else {
        console.error('❌ Кнопка timerBtn не найдена!');
    }

    if (timerCloseBtn) {
        timerCloseBtn.addEventListener('click', closeTimer);
    }

    if (timerModal) {
        timerModal.addEventListener('click', (e) => {
            if (e.target === timerModal) closeTimer();
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && timerModal && timerModal.classList.contains('show')) {
            closeTimer();
        }
    });

    // ============================================
    // 🛑 КНОПКА ЗАВЕРШЕНИЯ СМЕНЫ
    // ============================================
    endShiftBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (shiftLost) return;

        const confirmed = confirm('Вы уверены, что хотите завершить смену?');
        if (!confirmed) return;

        database.ref(`tables/${tableKey}`).once('value').then((snap) => {
            const d = snap.val() || {};

            if (!d.shiftStarted || d.dealer !== dealerName) {
                alert('Ваша смена уже была завершена. Возврат на экран входа.');
                localStorage.clear();
                setTimeout(() => { window.location.replace('dealer.html'); }, 300);
                return;
            }

            const startTime = d.shiftStartTime || new Date().toISOString();
            const endTime = new Date().toISOString();
            const durationMinutes = Math.max(0, Math.round((new Date(endTime) - new Date(startTime)) / 60000));

            const shiftRecord = {
                dealer: d.dealer || dealerName,
                tableId: tableId,
                tableTitle: tableTitle,
                startTime: startTime,
                endTime: endTime,
                durationMinutes: durationMinutes,
                dealsCount: d.dealsCount || 0
            };

            database.ref('shifts').push(shiftRecord).then(() => {
                return database.ref(`tables/${tableKey}`).update({
                    dealer: null,
                    shiftStarted: false,
                    shiftStartTime: null,
                    dealsCount: 0,
                    players: Array(9).fill('')
                });
            }).then(() => {
                localStorage.clear();
                setTimeout(() => { window.location.replace('dealer.html'); }, 300);
            }).catch((error) => {
                console.error('❌ Ошибка при завершении смены:', error);
                alert('Произошла ошибка при завершении смены.');
            });
        }).catch((error) => {
            console.error('❌ Ошибка получения данных стола:', error);
            alert('Не удалось получить данные стола.');
        });
    });

    console.log('✅ workspace.js полностью инициализирован');
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWorkspace);
} else {
    initWorkspace();
}
