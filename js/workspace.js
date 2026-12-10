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

    // Модалка стеков
    const stacksBtn = document.getElementById('stacksBtn');
    const stacksModal = document.getElementById('stacksModal');
    const stacksModalClose = document.getElementById('stacksModalClose');
    const stacksModalBody = document.getElementById('stacksModalBody');
    const stacksCancel = document.getElementById('stacksCancel');
    const stacksSave = document.getElementById('stacksSave');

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
    let currentPlayers = Array(9).fill('');
    let currentStacks = Array(9).fill(null);

    function handleShiftLost(reason) {
        if (shiftLost) return;
        shiftLost = true;
        console.warn('🚫 Смена потеряна:', reason);

        dealerBtn.style.opacity = '0.4';
        dealerBtn.style.pointerEvents = 'none';
        endShiftBtn.style.opacity = '0.4';
        endShiftBtn.style.pointerEvents = 'none';
        if (timerBtn) { timerBtn.style.opacity = '0.4'; timerBtn.style.pointerEvents = 'none'; }
        if (stacksBtn) { stacksBtn.style.opacity = '0.4'; stacksBtn.style.pointerEvents = 'none'; }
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

    eventModalClose.addEventListener('click', closeEventModal);
    eventModal.addEventListener('click', (e) => {
        if (e.target === eventModal) closeEventModal();
    });

    eventTypeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (selectedSeatIndex === null) return;
            const eventType = btn.dataset.type;
            sendEvent(eventType, selectedSeatIndex);
            closeEventModal();
        });
    });

    function sendEvent(eventType, seatIndex) {
        if (!dataLoaded) {
            alert('Данные ещё не загружены. Подождите несколько секунд.');
            return;
        }

        const playerName = currentPlayers[seatIndex] ? currentPlayers[seatIndex].trim() : '';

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
            .then(() => console.log('✅ Событие записано:', eventType))
            .catch((error) => {
                console.error('❌ Ошибка записи события:', error);
                alert('Ошибка при отправке события');
            });
    }

    // Слушаем изменения по своему столу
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
        currentStacks = data.stacks || Array(9).fill(null);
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

        database.ref(`tables/${tableKey}/dealsCount`).transaction((currentCount) => {
            return (currentCount || 0) + 1;
        }).then(() => {
            console.log('✅ Раздача засчитана');
        }).catch((error) => {
            console.error('❌ Ошибка при записи раздачи:', error);
        });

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
    }

    if (timerCloseBtn) {
        timerCloseBtn.addEventListener('click', closeTimer);
    }

    if (timerModal) {
        timerModal.addEventListener('click', (e) => {
            if (e.target === timerModal) closeTimer();
        });
    }

    // ============================================
    // 📊 ПЕРЕСЧЁТ СТЕКОВ
    // ============================================
    function openStacksModal() {
        if (!stacksModal || !stacksModalBody) {
            console.error('❌ Элементы модалки стеков не найдены!');
            return;
        }

        if (!dataLoaded) {
            alert('Данные ещё не загружены. Подождите несколько секунд.');
            return;
        }

        // Проверяем, есть ли вообще игроки за столом
        const hasPlayers = currentPlayers.some(p => p && p.trim());
        if (!hasPlayers) {
            alert('За столом нет игроков. Сначала менеджер должен внести имена игроков.');
            return;
        }

        stacksModalBody.innerHTML = '';

        for (let i = 0; i < 9; i++) {
            const playerName = (currentPlayers[i] || '').trim();
            const stack = (currentStacks[i] === null || currentStacks[i] === undefined) ? '' : currentStacks[i];

            const row = document.createElement('div');
            row.className = 'stack-input-row' + (playerName ? '' : ' disabled');

            row.innerHTML = `
                <span class="stack-seat">SIT ${i + 1}</span>
                <span class="stack-player">${playerName || '—'}</span>
                <input type="number" class="stack-input" data-index="${i}"
                       value="${stack}" ${playerName ? '' : 'disabled'}
                       placeholder="0" min="0" step="100" inputmode="numeric">
            `;
            stacksModalBody.appendChild(row);
        }

        stacksModal.classList.add('show');
        console.log('📊 Модалка стеков открыта');
    }

    function closeStacksModal() {
        if (stacksModal) stacksModal.classList.remove('show');
        console.log('📊 Модалка стеков закрыта');
    }

    function saveStacks() {
        const inputs = stacksModalBody.querySelectorAll('.stack-input:not([disabled])');
        const newStacks = Array(9).fill(null);

        let filledCount = 0;
        inputs.forEach(input => {
            const idx = parseInt(input.dataset.index);
            const val = input.value.trim();
            if (val === '') {
                newStacks[idx] = null;
            } else {
                const num = parseInt(val, 10);
                if (!isNaN(num) && num >= 0) {
                    newStacks[idx] = num;
                    filledCount++;
                } else {
                    newStacks[idx] = null;
                }
            }
        });

        console.log('💾 Сохраняем стеки:', newStacks, 'Заполнено:', filledCount);

        database.ref(`tables/${tableKey}/stacks`).set(newStacks)
            .then(() => {
                currentStacks = newStacks;

                // Отправляем событие менеджеру
                const eventRecord = {
                    type: 'stacks_counted',
                    tableId: tableId,
                    tableTitle: tableTitle,
                    seatIndex: -1,
                    seatNumber: 0,
                    dealer: dealerName,
                    playerName: '',
                    stacksCount: filledCount,
                    timestamp: new Date().toISOString(),
                    handled: false
                };

                return database.ref('events').push(eventRecord);
            })
            .then(() => {
                closeStacksModal();
                alert(`✅ Стеки сохранены (${filledCount} игроков)`);
            })
            .catch((error) => {
                console.error('❌ Ошибка сохранения стеков:', error);
                alert('Ошибка при сохранении стеков');
            });
    }

    if (stacksBtn) {
        stacksBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (shiftLost) return;
            openStacksModal();
        });
        console.log('✅ Обработчик стеков установлен');
    }

    if (stacksModalClose) {
        stacksModalClose.addEventListener('click', closeStacksModal);
    }

    if (stacksCancel) {
        stacksCancel.addEventListener('click', closeStacksModal);
    }

    if (stacksSave) {
        stacksSave.addEventListener('click', saveStacks);
    }

    if (stacksModal) {
        stacksModal.addEventListener('click', (e) => {
            if (e.target === stacksModal) closeStacksModal();
        });
    }

    // Enter в полях стеков = сохранить
    if (stacksModalBody) {
        stacksModalBody.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                saveStacks();
            }
        });
    }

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
                    players: Array(9).fill(''),
                    stacks: Array(9).fill(null)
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

    // ============================================
    // ⌨️ ЗАКРЫТИЕ МОДАЛОК ПО ESCAPE
    // ============================================
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (timerModal && timerModal.classList.contains('show')) {
            closeTimer();
        } else if (stacksModal && stacksModal.classList.contains('show')) {
            closeStacksModal();
        } else if (eventModal && eventModal.classList.contains('show')) {
            closeEventModal();
        }
    });

    console.log('✅ workspace.js полностью инициализирован');
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWorkspace);
} else {
    initWorkspace();
}
