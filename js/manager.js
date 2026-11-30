const tablesGrid = document.getElementById('tablesGrid');
const statusDot = document.querySelector('.status-dot');
const statusText = document.querySelector('.status-text');

let tablesData = {};

// Создание карточки стола
function createTableCard(tableId, tableData) {
    const card = document.createElement('div');
    card.className = `table-card ${tableData.shiftStarted ? 'active' : ''} ${tableId === 'final' ? 'final' : ''}`;
    card.id = `table-${tableId}`;

    const tableTitle = tableId === 'final' ? 'Финальный стол' : `Стол ${tableId}`;
    const sitOpen = tableData.sitOpen || [];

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
            ${[0,1,2,3,4,5,6,7,8].map(index => `
                <button class="seat-btn ${sitOpen[index] ? 'active' : ''}" 
                        data-table="${tableId}" 
                        data-seat="${index}">
                    SIT ${index + 1}
                </button>
            `).join('')}
        </div>
    `;

    return card;
}

// Отрисовка всех столов
function renderTables(tables) {
    tablesGrid.innerHTML = '';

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

// Обработчики сброса SIT OPEN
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

// Инициализация столов в Firebase (если их ещё нет)
function initTablesInFirebase() {
    const initialData = {};
    for (let i = 1; i <= 12; i++) {
        initialData[`table_${i}`] = {
            id: i,
            dealer: null,
            shiftStarted: false,
            shiftStartTime: null,
            dealsCount: 0,
            sitOpen: [false, false, false, false, false, false, false, false, false]
        };
    }
    initialData['table_final'] = {
        id: 'final',
        dealer: null,
        shiftStarted: false,
        shiftStartTime: null,
        dealsCount: 0,
        sitOpen: [false, false, false, false, false, false, false, false, false]
    };

    database.ref('tables').transaction((current) => {
        if (current === null) {
            return initialData;
        }
        return undefined; // не менять существующие данные
    });
}

// Слушаем изменения в Firebase
database.ref('tables').on('value', (snapshot) => {
    const tables = snapshot.val();

    if (!tables || Object.keys(tables).length === 0) {
        // База пустая — инициализируем столы
        initTablesInFirebase();
        return;
    }

    tablesData = tables;
    renderTables(tables);
});

// Реальный статус подключения к Firebase
database.ref('.info/connected').on('value', (snapshot) => {
    if (snapshot.val() === true) {
        statusDot.classList.remove('disconnected');
        statusText.textContent = 'Подключено';
    } else {
        statusDot.classList.add('disconnected');
        statusText.textContent = 'Нет соединения';
    }
});
