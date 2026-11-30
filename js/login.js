let selectedTable = null;
const dealerNameInput = document.getElementById('dealerName');
const startBtn = document.getElementById('startBtn');
const tableButtons = document.querySelectorAll('.table-btn');

// Выбор стола
tableButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        tableButtons.forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedTable = btn.dataset.table;
        checkFormValidity();
    });
});

// Проверка заполнения формы
function checkFormValidity() {
    const name = dealerNameInput.value.trim();
    startBtn.disabled = !(name && selectedTable);
}

dealerNameInput.addEventListener('input', checkFormValidity);

// Начало смены
startBtn.addEventListener('click', () => {
    const dealerName = dealerNameInput.value.trim();
    
    if (!dealerName || !selectedTable) return;

    const tableKey = selectedTable === 'final' ? 'table_final' : `table_${selectedTable}`;
    
    // Блокируем кнопку на время записи
    startBtn.disabled = true;
    startBtn.textContent = 'Подключение...';

    // Сохраняем данные в localStorage СРАЗУ (до записи в Firebase)
    localStorage.setItem('dealerName', dealerName);
    localStorage.setItem('tableId', selectedTable);

    // Ждём завершения записи в Firebase
    database.ref(`tables/${tableKey}`).update({
        dealer: dealerName,
        shiftStarted: true,
        shiftStartTime: new Date().toISOString(),
        dealsCount: 0,
        sitOpen: [false, false, false, false, false, false, false, false, false]
    }).then(() => {
        // Только после успешной записи переходим на рабочее место
        console.log('Смена успешно записана, переходим на workspace');
        window.location.href = 'workspace.html';
    }).catch((error) => {
        console.error('Ошибка записи в Firebase:', error);
        alert('Не удалось начать смену. Проверьте подключение к интернету.');
        startBtn.disabled = false;
        startBtn.textContent = 'Начать смену';
        localStorage.removeItem('dealerName');
        localStorage.removeItem('tableId');
    });
});
