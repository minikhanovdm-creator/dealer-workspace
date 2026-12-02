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
    const playerSeats = document.querySelectorAll('.player-seat');

    console.log('🔍 Проверка элементов:');
    console.log('  - dealerNameEl:', dealerNameEl ? '✅ найден' : '❌ НЕ НАЙДЕН');
    console.log('  - tableNumberEl:', tableNumberEl ? '✅ найден' : '❌ НЕ НАЙДЕН');
    console.log('  - dealsCountEl:', dealsCountEl ? '✅ найден' : '❌ НЕ НАЙДЕН');
    console.log('  - endShiftBtn:', endShiftBtn ? '✅ найден' : '❌ НЕ НАЙДЕН');
    console.log('  - dealerBtn:', dealerBtn ? '✅ найден' : '❌ НЕ НАЙДЕН');
    console.log('  - playerSeats:', playerSeats.length, 'кнопок');

    if (!dealerNameEl || !tableNumberEl || !dealsCountEl || !endShiftBtn || !dealerBtn) {
        console.error('❌ Не найдены необходимые элементы DOM!');
        return;
    }

    dealerNameEl.textContent = dealerName;
    tableNumberEl.textContent = tableId === 'final' ? 'Финальный' : tableId;

    console.log('✅ Все элементы найдены и заполнены');

    let dataLoaded = false;

    database.ref(`tables/${tableKey}`).on('value', (snapshot) => {
        const data = snapshot.val();
        
        if (!data) {
            console.log('Данные стола ещё не загружены, ждём...');
            return;
        }

        dataLoaded = true;
        console.log('📊 Данные стола загружены:', data);

        dealsCountEl.textContent = data.dealsCount || 0;

        if (data.sitOpen) {
            playerSeats.forEach((seat, index) => {
                seat.classList.toggle('active', !!data.sitOpen[index]);
            });
        }
    });

    setTimeout(() => {
        if (!dataLoaded) {
            console.warn('⚠️ Данные не загружены за 10 секунд');
        }
    }, 10000);

    // Кнопка раздачи
    console.log('🎴 Привязываю обработчик к dealerBtn...');
    dealerBtn.addEventListener('click', (e) => {
        e.preventDefault();
        console.log('🎴 КЛИК по кнопке "Новая раздача"');
        
        if (!dataLoaded) {
            alert('Данные ещё не загружены. Подождите несколько секунд.');
            return;
        }
        
        console.log('💾 Запись раздачи в Firebase...');
        database.ref(`tables/${tableKey}/dealsCount`).transaction((currentCount) => {
            return (currentCount || 0) + 1;
        }).then(() => {
            console.log('✅ Раздача засчитана');
        }).catch((error) => {
            console.error('❌ Ошибка при записи раздачи:', error);
        });

        const dealerCircle = document.querySelector('#dealerBtn circle');
        dealerCircle.style.fill = '#1e8449';
        setTimeout(() => {
            dealerCircle.style.fill = '#27ae60';
        }, 200);
    });
    console.log('✅ Обработчик dealerBtn установлен');

    // Кнопки SIT OPEN
    console.log('🪑 Привязываю обработчики к playerSeats...');
    playerSeats.forEach((seat, index) => {
        seat.addEventListener('click', (e) => {
            e.preventDefault();
            console.log(`🪑 КЛИК по SIT OPEN #${index + 1}`);
            
            if (!dataLoaded) {
                alert('Данные ещё не загружены. Подождите несколько секунд.');
                return;
            }
            
            console.log(`💾 Запись SIT OPEN #${index + 1} в Firebase...`);
            database.ref(`tables/${tableKey}/sitOpen/${index}`).set(true).then(() => {
                console.log(`✅ SIT OPEN #${index + 1} активирован`);
            }).catch((error) => {
                console.error(`❌ Ошибка при активации SIT OPEN #${index + 1}:`, error);
            });
        });
    });
    console.log('✅ Обработчики playerSeats установлены');

    // Кнопка завершения смены
    console.log('🛑 Привязываю обработчик к endShiftBtn...');
    endShiftBtn.addEventListener('click', (e) => {
        e.preventDefault();
        console.log('=== 🛑 НАЧАЛО ЗАВЕРШЕНИЯ СМЕНЫ ===');
        
        const confirmed = confirm('Вы уверены, что хотите завершить смену?');
        console.log('Подтверждение:', confirmed);
        
        if (!confirmed) {
            console.log('Пользователь отменил завершение смены');
            return;
        }

        console.log('📡 Получаем данные стола из Firebase...');
        
        database.ref(`tables/${tableKey}`).once('value').then((snap) => {
            const d = snap.val() || {};
            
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
                
                console.log('🔄 Обнуляем стол...');
                return database.ref(`tables/${tableKey}`).update({
                    dealer: null,
                    shiftStarted: false,
                    shiftStartTime: null,
                    dealsCount: 0,
                    sitOpen: [false, false, false, false, false, false, false, false, false]
                });
            }).then(() => {
                console.log('✅ Стол обнулен');
                console.log('🧹 Очищаем localStorage');
                localStorage.clear();
                console.log('➡️ Переход на dealer.html');
                setTimeout(() => {
                    window.location.replace('dealer.html');
                }, 300);
            }).catch((error) => {
                console.error('❌ Ошибка при завершении смены:', error);
                alert('Произошла ошибка при завершении смены. Попробуйте ещё раз.');
            });
        }).catch((error) => {
            console.error('❌ Ошибка получения данных стола:', error);
            alert('Не удалось получить данные стола.');
        });
    });
    console.log('✅ Обработчик endShiftBtn установлен');

    console.log('✅ workspace.js полностью инициализирован');
}

if (document.readyState === 'loading') {
    console.log('⏳ DOM ещё загружается, ждём...');
    document.addEventListener('DOMContentLoaded', initWorkspace);
} else {
    console.log('✅ DOM уже готов, запускаем сразу');
    initWorkspace();
}
