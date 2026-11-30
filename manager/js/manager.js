const tablesGrid = document.getElementById('tablesGrid');
const connectionStatus = document.getElementById('connectionStatus');
const statusDot = connectionStatus.querySelector('.status-dot');
const statusText = connectionStatus.querySelector('.status-text');

let tablesData = {};

// Создание карточки стола
function createTableCard(tableId, tableData) {
    const card = document.createElement('div');
    card.className = `table-card ${tableData.shiftStarted ? 'active' : ''} ${tableId === 'final' ? 'final' : ''}`;
    card.id = `table-${tableId}`;

    const tableTitle = tableId === 'final' ? 'Финальный стол' : `Стол ${tableId}`;
    
    card.innerHTML = `
        <div class="table-header">
            <div class="table-title">${tableTitle}</div>
            <div class="table-status ${tableData.shiftStarted ? 'active' : 'inactive'}">
                ${tableData.shiftStarted ? 'Активен' : 'Неактивен'}
            </div>
        </div>
        <div class="table-info">
            <div class="info-row">
                <span class="info-label">Дилер:</span>
                <span class="info-value">${tableData.dealer || '—'}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Раздач:</span>
                <span class="info-value">${tableData.dealsCount || 0}</span>
            </div>
            ${tableData.shiftStartTime ? `
                <div class="info-row">
                    <span class="info-label">Начало смены:</span>
                    <span class="info-value">${new Date(tableData.shiftStartTime).toLocaleTimeString('ru-RU')}</span>
                </div>
            ` : ''}
        </div>
        <div class="sit-open-grid">
            ${(tableData.sitOpen || []).map((isOpen, index) => `
                <button class="seat-btn ${isOpen ? 'active' : ''}" 
                        data-table="${tableId}" 
                        data-seat="${index}">
                    SIT ${index + 1}
                </button>
            `).join('')}
        </div>
    `;

    return card;
}

// Инициализация всех столов
function initTables(tables) {
    tablesData = tables;
    tablesGrid.innerHTML = '';

    // Сортируем столы: 1-12, затем финальный
    const tableIds = Object.keys(tables).sort((a, b) => {
        if (a === 'table_final') return 1;
        if (b === 'table_final') return -1;
        return parseInt(a.split('_')[1]) - parseInt(b.split('_')[1]);
    });

    tableIds.forEach(tableKey => {
        const tableId = tableKey === 'table_final' ? 'final' : tableKey.split('_')[1];
        const card = createTableCard(tableId, tables[tableKey]);
        tablesGrid.appendChild(card);
    });

    attachSeatButtonListeners();
}

// Навешивание обработчиков на кнопки мест
function attachSeatButtonListeners() {
    document.querySelectorAll('.seat-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tableId = btn.dataset.table;
            const seatIndex = parseInt(btn.dataset.seat);
            const tableKey = tableId === 'final' ? 'table_final' : `table_${tableId}`;
            
            if (btn.classList.contains('active')) {
                database.ref(`tables/${tableKey}/sitOpen/${seatIndex}`).set(false);
            }
        });
    });
}

// Слушаем все изменения в Firebase
database.ref('tables').on('value', (snapshot) => {
    const tables = snapshot.val() || {};
    
    // Инициализируем столы если их нет
    if (Object.keys(tables).length === 0) {
        for (let i = 1; i <= 12; i++) {
            tables[`table_${i}`] = {
                id: i,
                dealer: null,
                shiftStarted: false,
                shiftStartTime: null,
                dealsCount: 0,
                sitOpen: [false, false, false, false, false, false, false, false, false]
            };
        }
        tables['table_final'] = {
            id: 'final',
            dealer: null,
            shiftStarted: false,
            shiftStartTime: null,
            dealsCount: 0,
            sitOpen: [false, false, false, false, false, false, false, false, false]
        };
    }
    
    initTables(tables);
});

// Статус подключения
database.ref('.info/connected').on('value', (snapshot) => {
    if (snapshot.val() === true) {
        statusDot.classList.remove('disconnected');
        statusText.textContent = 'Подключено';
    } else {
        statusDot.classList.add('disconnected');
        statusText.textContent = 'Отключено';
    }
});