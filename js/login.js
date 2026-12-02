console.log('🚀 login.js начал загружаться');

document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ DOMContentLoaded сработал');

    let selectedTable = null;
    const dealerNameInput = document.getElementById('dealerName');
    const startBtn = document.getElementById('startBtn');
    const tableButtons = document.querySelectorAll('.table-btn');

    console.log('Найдено кнопок столов:', tableButtons.length);

    // Выбор стола
    tableButtons.forEach((btn, index) => {
        console.log(`Кнопка ${index}:`, btn.dataset.table);
        
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            console.log('Клик по кнопке:', btn.dataset.table);
            
            tableButtons.forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            selectedTable = btn.dataset.table;
            
            console.log('Выбран стол:', selectedTable);
            
            checkFormValidity();
        });
    });

    // Проверка заполнения формы
    function checkFormValidity() {
        const name = dealerNameInput.value.trim();
        const isValid = name && selectedTable;
        startBtn.disabled = !isValid;
        
        console.log('Проверка формы:', { name, selectedTable, isValid });
    }

    dealerNameInput.addEventListener('input', checkFormValidity);

    // Начало смены
    startBtn.addEventListener('click', (e) => {
        e.preventDefault();
        
        const dealerName = dealerNameInput.value.trim();
        
        console.log('Клик по кнопке "Начать смену"', { dealerName, selectedTable });
        
        if (!dealerName || !selectedTable) {
            console.warn('Форма не заполнена');
            return;
        }

        const tableKey = selectedTable === 'final' ? 'table_final' : `table_${selectedTable}`;
        
        startBtn.disabled = true;
        startBtn.textContent = 'Подключение...';

        localStorage.setItem('dealerName', dealerName);
        localStorage.setItem('tableId', selectedTable);

        database.ref(`tables/${tableKey}`).update({
            dealer: dealerName,
            shiftStarted: true,
            shiftStartTime: new Date().toISOString(),
            dealsCount: 0,
            sitOpen: [false, false, false, false, false, false, false, false, false]
        }).then(() => {
            console.log('✅ Смена успешно записана, переходим на workspace');
            window.location.href = 'workspace.html';
        }).catch((error) => {
            console.error('❌ Ошибка записи в Firebase:', error);
            alert('Не удалось начать смену. Проверьте подключение к интернету.');
            startBtn.disabled = false;
            startBtn.textContent = 'Начать смену';
            localStorage.removeItem('dealerName');
            localStorage.removeItem('tableId');
        });
    });

    console.log('✅ login.js полностью инициализирован');
});
