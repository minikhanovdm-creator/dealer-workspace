console.log('🚀 login.js начал загружаться');

function initLogin() {
    console.log('✅ initLogin вызван');

    let selectedTable = null;
    const dealerNameInput = document.getElementById('dealerName');
    const startBtn = document.getElementById('startBtn');
    const tableButtons = document.querySelectorAll('.table-btn');

    console.log('Найдено кнопок столов:', tableButtons.length);

    if (!dealerNameInput || !startBtn) {
        console.error('❌ Не найдены необходимые элементы!');
        return;
    }

    tableButtons.forEach((btn, index) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            console.log('👆 Клик по кнопке:', btn.dataset.table);
            
            tableButtons.forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            selectedTable = btn.dataset.table;
            
            console.log('✅ Выбран стол:', selectedTable);
            
            checkFormValidity();
        });
    });

    function checkFormValidity() {
        const name = dealerNameInput.value.trim();
        const isValid = name && selectedTable;
        startBtn.disabled = !isValid;
        
        console.log('📋 Проверка формы:', { name, selectedTable, isValid });
    }

    dealerNameInput.addEventListener('input', () => {
        console.log('✏️ Ввод имени:', dealerNameInput.value);
        checkFormValidity();
    });

    startBtn.addEventListener('click', (e) => {
        e.preventDefault();
        
        const dealerName = dealerNameInput.value.trim();
        
        console.log('🚀 Клик по кнопке "Начать смену"', { dealerName, selectedTable });
        
        if (!dealerName || !selectedTable) {
            console.warn('⚠️ Форма не заполнена');
            alert('Введите имя и выберите стол');
            return;
        }

        const tableKey = selectedTable === 'final' ? 'table_final' : `table_${selectedTable}`;
        
        console.log('🔑 tableKey:', tableKey);
        
        startBtn.disabled = true;
        startBtn.textContent = 'Подключение...';

        localStorage.setItem('dealerName', dealerName);
        localStorage.setItem('tableId', selectedTable);

        console.log('💾 Запись в Firebase...');

        database.ref(`tables/${tableKey}`).update({
            dealer: dealerName,
            shiftStarted: true,
            shiftStartTime: new Date().toISOString(),
            dealsCount: 0,
            sitOpen: [false, false, false, false, false, false, false, false, false]
        }).then(() => {
            console.log('✅ Смена записана, переход на workspace');
            
            // Используем replace вместо href чтобы избежать Back-Forward Cache
            setTimeout(() => {
                window.location.replace('workspace.html');
            }, 300);
        }).catch((error) => {
            console.error('❌ Ошибка записи:', error);
            alert('Не удалось начать смену: ' + error.message);
            startBtn.disabled = false;
            startBtn.textContent = 'Начать смену';
            localStorage.removeItem('dealerName');
            localStorage.removeItem('tableId');
        });
    });

    console.log('✅ login.js полностью инициализирован');
}

if (document.readyState === 'loading') {
    console.log('⏳ DOM ещё загружается, ждём...');
    document.addEventListener('DOMContentLoaded', initLogin);
} else {
    console.log('✅ DOM уже готов, запускаем сразу');
    initLogin();
}
