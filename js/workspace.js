console.log('🚀 workspace.js начал загружаться');

function initWorkspace() {
    console.log('✅ initWorkspace вызван');

    const dealerName = localStorage.getItem('dealerName');
    const tableId = localStorage.getItem('tableId');

    console.log('dealerName:', dealerName);
    console.log('tableId:', tableId);

    if (!dealerName || !tableId) {
        console.warn('Нет данных в localStorage, переход на dealer.html');
        window.location.replace('dealer.html');
        return;
    }

    const tableKey = tableId === 'final' ? 'table_final' : `table_${tableId}`;

    const dealerNameEl = document.getElementById('dealerName');
    const tableNumberEl = document.getElementById('tableNumber');
    const dealsCountEl = document.getElementById('dealsCount');
    const endShiftBtn = document.getElementById('endShiftBtn');
    const dealerBtn = document.getElementById('dealerBtn');
    const seatButtons = document.querySelectorAll('.seat-btn');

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

    // Обновление кнопок мест (имена + SIT OPEN)
    function updateSeats(data) {
        const players = data.players || Array(9).fill('');
        const sitOpen = data.sitOpen || Array(9).fill(false);

        seatButtons.forEach((btn, index) => {
            const playerName = players[index] ? players[index].trim() : '';
            const isOpen = sitOpen[index];

            const nameEl = btn.querySelector('.seat-player-name');
            if (nameEl) nameEl.textContent = playerName;

            // Сброс классов
            btn.classList.remove('empty', 'occupied', 'active');

            if (isOpen) {
                btn.classList.add('active');
            } else if (playerName) {
                btn.classList.add('occupied');
            } else {
                btn.classList.add('empty');
            }
        });
    }

    // Слушаем изменения по своему столу
    database.ref(`tables/${tableKey}`).on('value', (snapshot) => {
        const data = snapshot.val();

        if (!data) {
            if (dataLoaded) handleShiftLost('Стол был сброшен');
            return;
        }

        // Проверяем, что смена всё ещё наша
        if (dataLoaded && (!data.shiftStarted || data.dealer !== dealerName)) {
            if (!data.shiftStarted) {
                handleShiftLost('Смена была завершена');
            } else if (data.dealer !== dealerName) {
                handleShiftLost('За стол подключился другой дилер');
            }
            return;
        }

        // Если при первой загрузке стол занят другим — уходим
        if (!dataLoaded && data.shiftStarted && data.dealer !== dealerName) {
            handleShiftLost('На столе уже работает другой дилер');
            return;
        }

        dataLoaded = true;
        console.log('📊 Данные стола загружены:', data);

        dealsCountEl.textContent = data.dealsCount || 0;
        updateSeats(data);
    });

    setTimeout(() => {
        if (!dataLoaded && !shiftLost) {
            console.warn('⚠️ Данные не загружены за 10 секунд');
        }
    }, 10000);

    // Кнопка раздачи
    dealerBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (shiftLost) return;
        console.log('🎴 КЛИК по кнопке "Новая раздача"');

        if (!dataLoaded) {
            alert('Данные ещё не загружены. Подождите несколько секунд.');
            return;
        }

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

    // Кнопки мест (SIT OPEN)
    seatButtons.forEach((btn, index) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            if (shiftLost) return;
            console.log(`🪑 КЛИК по SIT OPEN #${index + 1}`);

            if (!dataLoaded) {
                alert('Данные ещё не загружены. Подождите несколько секунд.');
                return;
            }

            database.ref(`tables/${tableKey}/sitOpen/${index}`).set(true).then(() => {
                console.log(`✅ SIT OPEN #${index + 1} активирован`);
            }).catch((error) => {
                console.error(`❌ Ошибка при активации SIT OPEN #${index + 1}:`, error);
            });
        });
    });

    // Кнопка завершения смены
    endShiftBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (shiftLost) return;
        console.log('=== 🛑 НАЧАЛО ЗАВЕРШЕНИЯ СМЕНЫ ===');

        const confirmed = confirm('Вы уверены, что хотите завершить смену?');
        if (!confirmed) {
            console.log('Пользователь отменил завершение смены');
            return;
        }

        database.ref(`tables/${tableKey}`).once('value').then((snap) => {
            const d = snap.val() || {};

            // Защита от дубля
            if (!d.shiftStarted || d.dealer !== dealerName) {
                console.warn('🚫 Смена уже завершена или перехвачена.');
                alert('Ваша смена уже была завершена. Возврат на экран входа.');
                localStorage.clear();
                setTimeout(() => { window.location.replace('dealer.html'); }, 300);
                return;
            }

            console.log('📋 Данные перед завершением смены:', d);

            const startTime = d.shiftStartTime || new Date().toISOString();
            const endTime = new Date().toISOString();
            const durationMinutes = Math.max(
                0,
                Math.round((new Date(endTime) - new Date(startTime)) / 60000)
            );

            const shiftRecord = {
                dealer: d.dealer || dealerName,
                tableId: tableId,
                tableTitle: tableId === 'final' ? 'Финальный стол' : `Стол ${tableId}`,
                startTime: startTime,
                endTime: endTime,
                durationMinutes: durationMinutes,
                dealsCount: d.dealsCount || 0
            };

            console.log('💾 Записываем в историю:', shiftRecord);

            database.ref('shifts').push(shiftRecord).then(() => {
                console.log('✅ История записана успешно');
                return database.ref(`tables/${tableKey}`).update({
                    dealer: null,
                    shiftStarted: false,
                    shiftStartTime: null,
                    dealsCount: 0,
                    sitOpen: [false, false, false, false, false, false, false, false, false]
                });
            }).then(() => {
                console.log('✅ Стол обнулен');
                localStorage.clear();
                setTimeout(() => { window.location.replace('dealer.html'); }, 300);
            }).catch((error) => {
                console.error('❌ Ошибка при завершении смены:', error);
                alert('Произошла ошибка при завершении смены. Попробуйте ещё раз.');
            });
        }).catch((error) => {
            console.error('❌ Ошибка получения данных стола:', error);
            alert('Не удалось получить данные стола.');
        });
    });

    console.log('✅ workspace.js полностью инициализирован');
}

if (document.readyState === 'loading') {
    console.log('⏳ DOM ещё загружается, ждём...');
    document.addEventListener('DOMContentLoaded', initWorkspace);
} else {
    console.log('✅ DOM уже готов, запускаем сразу');
    initWorkspace();
}
