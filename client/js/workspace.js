// Получаем данные из localStorage
const dealerName = localStorage.getItem('dealerName');
const tableId = localStorage.getItem('tableId');

if (!dealerName || !tableId) {
    window.location.href = 'index.html';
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

// Слушаем изменения в Firebase
database.ref(`tables/${tableKey}`).on('value', (snapshot) => {
    const data = snapshot.val();
    if (data) {
        dealsCountElement.textContent = data.dealsCount || 0;
        
        // Обновляем состояние кнопок sit open
        if (data.sitOpen) {
            sitOpenButtons.forEach((btn, index) => {
                if (data.sitOpen[index]) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });
        }
    }
});

// Новая раздача
newDealBtn.addEventListener('click', () => {
    database.ref(`tables/${tableKey}/dealsCount`).transaction((currentCount) => {
        return (currentCount || 0) + 1;
    });
    
    // Визуальная обратная связь
    newDealBtn.style.transform = 'scale(0.95)';
    setTimeout(() => {
        newDealBtn.style.transform = 'scale(1)';
    }, 100);
});

// Кнопки sit open
sitOpenButtons.forEach((btn, index) => {
    btn.addEventListener('click', () => {
        database.ref(`tables/${tableKey}/sitOpen/${index}`).set(true);
    });
});

// Завершение смены
endShiftBtn.addEventListener('click', () => {
    if (confirm('Вы уверены, что хотите завершить смену?')) {
        database.ref(`tables/${tableKey}`).update({
            dealer: null,
            shiftStarted: false,
            shiftStartTime: null,
            dealsCount: 0,
            sitOpen: [false, false, false, false, false, false, false, false, false]
        });
        localStorage.clear();
        window.location.href = 'index.html';
    }
});