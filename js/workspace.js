document.addEventListener('DOMContentLoaded', () => {
    const dealerName = localStorage.getItem('dealerName');
    const tableId = localStorage.getItem('tableId');

    if (!dealerName || !tableId) {
        window.location.href = 'dealer.html';
        return;
    }

    const tableKey = tableId === 'final' ? 'table_final' : `table_${tableId}`;

    document.getElementById('dealerName').textContent = dealerName;
    document.getElementById('tableNumber').textContent = tableId === 'final' ? 'Финальный' : tableId;

    const dealsCountElement = document.getElementById('dealsCount');
    const endShiftBtn = document.getElementById('endShiftBtn');

    let dataLoaded = false;

    database.ref(`tables/${tableKey}`).on('value', (snapshot) => {
        const data = snapshot.val();
        
        if (!data) {
            console.log('Данные стола ещё не загружены, ждём...');
            return;
        }

        dataLoaded = true;
        console.log('Данные стола загружены:', data);

        dealsCountElement.textContent = data.dealsCount || 0;

        if (data.sitOpen) {
            document.querySelectorAll('.player-seat').forEach((seat, index) => {
                seat.classList.toggle('active', !!data.sitOpen[index]);
            });
        }
    });

    setTimeout(() => {
        if (!dataLoaded) {
            console.warn('Данные не загружены за 10 секунд');
            const header = document.querySelector('.header-info');
            if (header) {
                const warning = document.createElement('p');
                warning.style.color = '#e74c3c';
                warning.style.marginTop = '10px';
                warning.textContent = '⚠️ Ожидание данных от сервера...';
                header.appendChild(warning);
            }
        }
    }, 10000);

    document.getElementById('dealerBtn').addEventListener('click', () => {
        if (!dataLoaded) {
            alert('Данные ещё не загружены. Подождите несколько секунд.');
            return;
        }
        
        database.ref(`tables/${tableKey}/dealsCount`).transaction((currentCount) => {
            return (currentCount || 0) + 1;
        });

        const dealerCircle = document.querySelector('#dealerBtn circle');
        dealerCircle.style.fill = '#1e8449';
        setTimeout(() => {
            dealerCircle.style.fill = '#27ae60';
        }, 200);
    });

    document.querySelectorAll('.player-seat').forEach((seat, index) => {
        seat.addEventListener('click', () => {
            if (!dataLoaded) {
                alert('Данные ещё не загружены. Подождите несколько секунд.');
                return;
            }
            database.ref(`tables/${tableKey}/sitOpen/${index}`).set(true);
        });
    });

    endShiftBtn.addEventListener('click', () => {
        if (!confirm('Вы уверены, что хотите завершить смену?')) return;

        database.ref(`tables/${tableKey}`).once('value').then((snap) => {
            const d = snap.val() || {};
            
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

            database.ref('shifts').push(shiftRecord).then(() => {
                return database.ref(`tables/${tableKey}`).update({
                    dealer: null,
                    shiftStarted: false,
                    shiftStartTime: null,
                    dealsCount: 0,
                    sitOpen: [false, false, false, false, false, false, false, false, false]
                });
            }).then(() => {
                localStorage.clear();
                window.location.href = 'dealer.html';
            }).catch((error) => {
                console.error('Ошибка при завершении смены:', error);
                alert('Произошла ошибка при завершении смены. Попробуйте ещё раз.');
            });
        }).catch((error) => {
            console.error('Ошибка получения данных стола:', error);
            alert('Не удалось получить данные стола.');
        });
    });
});
