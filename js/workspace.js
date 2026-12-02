console.log('🚀 workspace.js начал загружаться');

document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ DOMContentLoaded сработал');

    const dealerName = localStorage.getItem('dealerName');
    const tableId = localStorage.getItem('tableId');

    console.log('dealerName:', dealerName);
    console.log('tableId:', tableId);

    if (!dealerName || !tableId) {
        console.warn('Нет данных в localStorage, переход на dealer.html');
        window.location.href = 'dealer.html';
        return;
    }

    const tableKey = tableId === 'final' ? 'table_final' : `table_${tableId}`;

    const dealerNameEl = document.getElementById('dealerName');
    const tableNumberEl = document.getElementById('tableNumber');
    const dealsCountEl = document.getElementById('dealsCount');
    const endShiftBtn = document.getElementById('endShiftBtn');
    const dealerBtn = document.getElementById('dealerBtn');

    if (!dealerNameEl || !tableNumberEl || !dealsCountEl || !endShiftBtn || !dealerBtn) {
        console.error('❌ Не найдены необходимые элементы DOM!');
        return;
    }

    dealerNameEl.textContent = dealerName;
    tableNumberEl.textContent = tableId === 'final' ? 'Финальный' : tableId;

    console.log('✅ Все элементы найдены');

    let dataLoaded = false;

    // Слушаем изменения по своему столу
    database.ref(`tables/${tableKey}`).on('value', (snapshot) => {
        const data = snapshot.val();
        
        if (!data) {
            console.log('Данные стола ещё не загружены, ждём...');
            return;
        }

        dataLoaded = true;
        console.log('📊 Данные стола загружены:', data);

        dealsCountEl.textContent = data.dealsCount || 0;

        // Обновляем состояние кнопок sit open
        if (data.sitOpen) {
            document.querySelectorAll('.seat-btn').forEach((btn, index) => {
                btn.classList.toggle('active', !!data.sitOpen[index]);
            });
        }
    });

    // Таймаут проверки
    setTimeout(() => {
        if (!dataLoaded) {
            console.warn('⚠️ Данные не загружены за 10 секунд');
        }
    }, 10000);

    // Кнопка дилера (новая раздача)
    dealerBtn.addEventListener('click', () => {
        console.log('🎴 Клик по кнопке "Новая раздача"');
        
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

        // Визуальная обратная связь
        dealerBtn.style.transform = 'scale(0.95)';
        setTimeout(() => {
            dealerBtn.style.transform = 'scale(1)';
        }, 100);
    });

    // Кнопки SIT OPEN
    document.querySelectorAll('.seat-btn').forEach((btn, index) => {
        btn.addEventListener('click', () => {
            console.log(`🪑 Клик по SIT OPEN #${index + 1}`);
            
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

    // Завершение смены
    endShiftBtn.addEventListener('click', () => {
        console.log('=== 🛑 НАЧАЛО ЗАВЕРШЕНИЯ СМЕНЫ ===');
        
        setTimeout(() => {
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
                    window.location.href = 'dealer.html';
                }).catch((error) => {
                    console.error('❌ Ошибка при завершении смены:', error);
                    alert('Произошла ошибка при завершении смены. Попробуйте ещё раз.');
                });
            }).catch((error) => {
                console.error('❌ Ошибка получения данных стола:', error);
                alert('Не удалось получить данные стола.');
            });
        }, 100);
    });

    console.log('✅ workspace.js полностью инициализирован');
});
