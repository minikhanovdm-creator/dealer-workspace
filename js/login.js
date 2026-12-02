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

    tableButtons.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            tableButtons.forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            selectedTable = btn.dataset.table;
            
            checkFormValidity();
        });
    });

    function checkFormValidity() {
        const name = dealerNameInput.value.trim();
        const isValid = name && selectedTable;
        startBtn.disabled = !isValid;
    }

    dealerNameInput.addEventListener('input', checkFormValidity);

    // Главная функция: проверка и запуск смены
    startBtn.addEventListener('click', (e) => {
        e.preventDefault();
        
        const dealerName = dealerNameInput.value.trim();
        
        if (!dealerName || !selectedTable) {
            alert('Введите имя и выберите стол');
            return;
        }

        const tableKey = selectedTable === 'final' ? 'table_final' : `table_${selectedTable}`;
        
        startBtn.disabled = true;
        startBtn.textContent = 'Проверка стола...';

        console.log('🔍 Проверяем состояние стола:', tableKey);

        // Сначала читаем текущее состояние стола
        database.ref(`tables/${tableKey}`).once('value').then((snapshot) => {
            const currentData = snapshot.val();
            
            console.log('📋 Текущее состояние стола:', currentData);

            // Если на столе уже есть активная смена другого дилера
            if (currentData && currentData.shiftStarted && currentData.dealer && currentData.dealer !== dealerName) {
                console.log('⚠️ На столе уже есть активная смена дилера:', currentData.dealer);
                
                const forceClose = confirm(
                    `На этом столе уже работает дилер "${currentData.dealer}".\n\n` +
                    `Завершить его смену автоматически и начать свою?\n\n` +
                    `Раздач у предыдущего дилера: ${currentData.dealsCount || 0}`
                );

                if (!forceClose) {
                    console.log('❌ Пользователь отменил принудительное завершение');
                    startBtn.disabled = false;
                    startBtn.textContent = 'Начать смену';
                    return;
                }

                // Записываем предыдущую смену в историю как принудительно завершённую
                return forceClosePreviousShift(currentData, tableKey, selectedTable)
                    .then(() => {
                        console.log('✅ Предыдущая смена закрыта, начинаем новую');
                        return startNewShift(dealerName, tableKey, selectedTable);
                    });
            }

            // Если стол свободен или это тот же дилер — просто начинаем смену
            console.log('✅ Стол свободен, начинаем смену');
            return startNewShift(dealerName, tableKey, selectedTable);

        }).catch((error) => {
            console.error('❌ Ошибка проверки стола:', error);
            alert('Не удалось проверить состояние стола. Проверьте подключение.');
            startBtn.disabled = false;
            startBtn.textContent = 'Начать смену';
        });
    });

    console.log('✅ login.js полностью инициализирован');
}

// Принудительное завершение предыдущей смены
function forceClosePreviousShift(currentData, tableKey, tableId) {
    console.log('🛑 Принудительное завершение смены дилера:', currentData.dealer);

    const startTime = currentData.shiftStartTime || new Date().toISOString();
    const endTime = new Date().toISOString();
    const durationMinutes = Math.max(
        0,
        Math.round((new Date(endTime) - new Date(startTime)) / 60000)
    );

    const shiftRecord = {
        dealer: currentData.dealer,
        tableId: tableId,
        tableTitle: tableId === 'final' ? 'Финальный стол' : `Стол ${tableId}`,
        startTime: startTime,
        endTime: endTime,
        durationMinutes: durationMinutes,
        dealsCount: currentData.dealsCount || 0,
        endedBy: 'auto', // помечаем что закрыто автоматически
        previousDealer: currentData.dealer // для истории
    };

    console.log('💾 Записываем принудительно закрытую смену в историю:', shiftRecord);

    // Записываем в историю и обнуляем стол
    return database.ref('shifts').push(shiftRecord)
        .then(() => {
            console.log('✅ Запись в историю успешна');
            return database.ref(`tables/${tableKey}`).update({
                dealer: null,
                shiftStarted: false,
                shiftStartTime: null,
                dealsCount: 0,
                sitOpen: [false, false, false, false, false, false, false, false, false]
            });
        })
        .then(() => {
            console.log('✅ Стол обнулён после принудительного завершения');
        });
}

// Начало новой смены
function startNewShift(dealerName, tableKey, tableId) {
    console.log('🚀 Начинаем новую смену для:', dealerName, 'на столе:', tableId);

    localStorage.setItem('dealerName', dealerName);
    localStorage.setItem('tableId', tableId);

    const startBtn = document.getElementById('startBtn');
    startBtn.textContent = 'Подключение...';

    return database.ref(`tables/${tableKey}`).update({
        dealer: dealerName,
        shiftStarted: true,
        shiftStartTime: new Date().toISOString(),
        dealsCount: 0,
        sitOpen: [false, false, false, false, false, false, false, false, false]
    }).then(() => {
        console.log('✅ Смена успешно записана, переход на workspace');
        setTimeout(() => {
            window.location.replace('workspace.html');
        }, 300);
    }).catch((error) => {
        console.error('❌ Ошибка записи в Firebase:', error);
        alert('Не удалось начать смену: ' + error.message);
        startBtn.disabled = false;
        startBtn.textContent = 'Начать смену';
        localStorage.removeItem('dealerName');
        localStorage.removeItem('tableId');
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLogin);
} else {
    initLogin();
}
