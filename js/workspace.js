// Получаем данные из localStorage
const dealerName = localStorage.getItem('dealerName');
const tableId = localStorage.getItem('tableId');

if (!dealerName || !tableId) {
    window.location.href = 'dealer.html';
}

const tableKey = tableId === 'final' ? 'table_final' : `table_${tableId}`;

// Отображаем информацию
document.getElementById('dealerName').textContent = dealerName;
document.getElementById('tableNumber').textContent = tableId === 'final' ? 'Финальный' : tableId;

const dealsCountElement = document.getElementById('dealsCount');
const endShiftBtn = document.getElementById('endShiftBtn');

// Флаг: данные загружены
let dataLoaded = false;

// Слушаем изменения по своему столу
database.ref(`tables/${tableKey}`).on('value', (snapshot) => {
    const data = snapshot.val();
    
    if (!data) {
        console.log('Данные стола ещё не загружены, ждём...');
        return;
    }

    dataLoaded = true;
    console.log('Данные стола загружены:', data);

    dealsCountElement.textContent = data.dealsCount || 0;

    // Обновляем состояние кнопок sit open (места игроков)
    if (data.sitOpen) {
        document.querySelectorAll('.player-seat').forEach((seat, index) => {
            seat.classList.toggle('active', !!data.sitOpen[index]);
        });
    }
});

// Таймаут: если данные не загрузились за 10 секунд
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

// Кнопка дилера (новая раздача)
document.getElementById('dealerBtn').addEventListener('click', () => {
    if (!dataLoaded) {
        alert('Данные ещё не загружены. Подождите несколько секунд.');
        return;
    }
    
    database.ref(`tables/${tableKey}/dealsCount`).transaction((currentCount) => {
        return (currentCount || 0) + 1;
    });

    // Визуальная обратная связь
    const dealerCircle = document.querySelector('#dealerBtn circle');
    dealerCircle.style.fill = '#1e8449';
    setTimeout(() => {
        dealerCircle.style.fill = '#27ae60';
    }, 200);
});

// Кнопки SIT OPEN (места игроков)
document.querySelectorAll('.player-seat').forEach((seat, index) => {
    seat.addEventListener('click', () => {
        if (!dataLoaded) {
            alert('Данные ещё не загружены. Подождите несколько секунд.');
            return;
        }
        database.ref(`tables/${tableKey}/sitOpen/${index}`).set(true);
    });
});

// Завершение смены
endShiftBtn.addEventListener('click', () => {
    console.log('=== НАЧАЛО ЗАВЕРШЕНИЯ СМЕНЫ ===');
    console.log('dealerName:', dealerName);
    console.log('tableId:', tableId);
    console.log('tableKey:', tableKey);
    
    if (!confirm('Вы уверены, что хотите завершить смену?')) {
        console.log('Пользователь отменил завершение смены');
        return;
    }

    console.log('Получаем данные стола из Firebase...');
    
    database.ref(`tables/${tableKey}`).once('value').then((snap) => {
        const d = snap.val() || {};
        
        console.log('Данные перед завершением смены:', d);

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

        console.log('Записываем в историю:', shiftRecord);

        database.ref('shifts').push(shiftRecord).then(() => {
            console.log('✅ История записана успешно');
            
            console.log('Обнуляем стол...');
            return database.ref(`tables/${tableKey}`).update({
                dealer: null,
                shiftStarted: false,
                shiftStartTime: null,
                dealsCount: 0,
                sitOpen: [false, false, false, false, false, false, false, false, false]
            });
        }).then(() => {
            console.log('✅ Стол обнулен');
            console.log('Очищаем localStorage и переходим на dealer.html');
            localStorage.clear();
            window.location.href = 'dealer.html';
        }).catch((error) => {
            console.error('❌ Ошибка при завершении смены:', error);
            alert('Произошла ошибка при завершении смены. Попробуйте ещё раз.');
        });
    }).catch((error) => {
        console.error('❌ Ошибка получения данных стола:', error);
        alert('Не удалось получить данные стола.');
    });
});
