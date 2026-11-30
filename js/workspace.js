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
const newDealBtn = document.getElementById('newDealBtn');
const endShiftBtn = document.getElementById('endShiftBtn');
const sitOpenButtons = document.querySelectorAll('.sit-open-btn');

// Расставляем кнопки по кругу
function positionButtons() {
    const circle = document.querySelector('.sit-open-circle');
    if (!circle) return;
    const radius = circle.offsetWidth / 2 - 50;
    const centerX = circle.offsetWidth / 2;
    const centerY = circle.offsetHeight / 2;

    sitOpenButtons.forEach((btn, index) => {
        const angle = (index * 40 - 90) * (Math.PI / 180);
        const x = centerX + radius * Math.cos(angle) - btn.offsetWidth / 2;
        const y = centerY + radius * Math.sin(angle) - btn.offsetHeight / 2;
        btn.style.left = `${x}px`;
        btn.style.top = `${y}px`;
    });
}

positionButtons();
window.addEventListener('resize', positionButtons);

// Флаг: данные загружены
let dataLoaded = false;

// Слушаем изменения по своему столу
database.ref(`tables/${tableKey}`).on('value', (snapshot) => {
    const data = snapshot.val();
    
    // Если данных нет — ждём (возможно, login.js ещё не записал)
    if (!data) {
        console.log('Данные стола ещё не загружены, ждём...');
        return;
    }

    dataLoaded = true;
    console.log('Данные стола загружены:', data);

    dealsCountElement.textContent = data.dealsCount || 0;

    // Обновляем состояние кнопок sit open
    if (data.sitOpen) {
        sitOpenButtons.forEach((btn, index) => {
            btn.classList.toggle('active', !!data.sitOpen[index]);
        });
    }
});

// Таймаут: если данные не загрузились за 10 секунд — показываем предупреждение
setTimeout(() => {
    if (!dataLoaded) {
        console.warn('Данные не загружены за 10 секунд');
        // Не редиректим, просто показываем сообщение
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

// Новая раздача
newDealBtn.addEventListener('click', () => {
    if (!dataLoaded) {
        alert('Данные ещё не загружены. Подождите несколько секунд.');
        return;
    }
    
    database.ref(`tables/${tableKey}/dealsCount`).transaction((currentCount) => {
        return (currentCount || 0) + 1;
    });

    newDealBtn.style.transform = 'scale(0.95)';
    setTimeout(() => { newDealBtn.style.transform = 'scale(1)'; }, 100);
});

// Кнопки sit open
sitOpenButtons.forEach((btn, index) => {
    btn.addEventListener('click', () => {
        if (!dataLoaded) {
            alert('Данные ещё не загружены. Подождите несколько секунд.');
            return;
        }
        database.ref(`tables/${tableKey}/sitOpen/${index}`).set(true);
    });
});

// Завершение смены — СОХРАНЯЕМ ИСТОРИЮ, потом обнуляем стол
endShiftBtn.addEventListener('click', () => {
    if (!confirm('Вы уверены, что хотите завершить смену?')) return;

    // Сначала получаем текущие данные
    database.ref(`tables/${tableKey}`).once('value').then((snap) => {
        const d = snap.val() || {};
        
        console.log('Данные перед завершением смены:', d);

        // Пишем запись в историю
        const startTime = d.shiftStartTime || new Date().toISOString();
        const endTime = new Date().toISOString();
        const durationMinutes = Math.max(
            0,
            Math.round((new Date(endTime) - new Date(startTime)) / 60000)
        );

        const shiftRecord = {
            dealer: d.dealer || dealerName, // Используем имя из localStorage как запасной вариант
            tableId: tableId,
            tableTitle: tableId === 'final' ? 'Финальный стол' : `Стол ${tableId}`,
            startTime: startTime,
            endTime: endTime,
            durationMinutes: durationMinutes,
            dealsCount: d.dealsCount || 0
        };

        console.log('Записываем в историю:', shiftRecord);

        // Записываем в историю
        database.ref('shifts').push(shiftRecord).then(() => {
            console.log('История записана успешно');
            
            // Теперь обнуляем текущий стол
            return database.ref(`tables/${tableKey}`).update({
                dealer: null,
                shiftStarted: false,
                shiftStartTime: null,
                dealsCount: 0,
                sitOpen: [false, false, false, false, false, false, false, false, false]
            });
        }).then(() => {
            console.log('Стол обнулен');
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
