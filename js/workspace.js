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

// Слушаем изменения по своему столу
database.ref(`tables/${tableKey}`).on('value', (snapshot) => {
    const data = snapshot.val();
    if (!data) return;

    dealsCountElement.textContent = data.dealsCount || 0;

    // Если смена где-то завершилась (например, менеджер или другой дилер) — выходим
    if (!data.shiftStarted && localStorage.getItem('tableId')) {
        localStorage.clear();
        window.location.href = 'dealer.html';
    }

    if (data.sitOpen) {
        sitOpenButtons.forEach((btn, index) => {
            btn.classList.toggle('active', !!data.sitOpen[index]);
        });
    }
});

// Новая раздача
newDealBtn.addEventListener('click', () => {
    database.ref(`tables/${tableKey}/dealsCount`).transaction((currentCount) => {
        return (currentCount || 0) + 1;
    });

    newDealBtn.style.transform = 'scale(0.95)';
    setTimeout(() => { newDealBtn.style.transform = 'scale(1)'; }, 100);
});

// Кнопки sit open
sitOpenButtons.forEach((btn, index) => {
    btn.addEventListener('click', () => {
        database.ref(`tables/${tableKey}/sitOpen/${index}`).set(true);
    });
});

// Завершение смены — СОХРАНЯЕМ ИСТОРИЮ, потом обнуляем стол
endShiftBtn.addEventListener('click', () => {
    if (!confirm('Вы уверены, что хотите завершить смену?')) return;

    database.ref(`tables/${tableKey}`).once('value').then((snap) => {
        const d = snap.val() || {};

        // Пишем запись в историю только если реально была смена с дилером
        if (d.dealer && d.shiftStarted) {
            const startTime = d.shiftStartTime || new Date().toISOString();
            const endTime = new Date().toISOString();
            const durationMinutes = Math.max(
                0,
                Math.round((new Date(endTime) - new Date(startTime)) / 60000)
            );

            database.ref('shifts').push({
                dealer: d.dealer,
                tableId: tableId,
                tableTitle: tableId === 'final' ? 'Финальный стол' : `Стол ${tableId}`,
                startTime: startTime,
                endTime: endTime,
                durationMinutes: durationMinutes,
                dealsCount: d.dealsCount || 0
            });
        }

        // Теперь обнуляем текущий стол
        database.ref(`tables/${tableKey}`).update({
            dealer: null,
            shiftStarted: false,
            shiftStartTime: null,
            dealsCount: 0,
            sitOpen: [false, false, false, false, false, false, false, false, false]
        });

        localStorage.clear();
        window.location.href = 'dealer.html';
    });
});
