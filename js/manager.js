const tablesGrid = document.getElementById('tablesGrid');
const statusDot = document.querySelector('.status-dot');
const statusText = document.querySelector('.status-text');
const historyBody = document.getElementById('historyBody');

const activeShiftsEl = document.getElementById('activeShifts');
const todayDealsEl = document.getElementById('todayDeals');
const todayShiftsEl = document.getElementById('todayShifts');
const exportCsvBtn = document.getElementById('exportCsv');

const ALL_TABLE_KEYS = [];
for (let i = 1; i <= 12; i++) ALL_TABLE_KEYS.push(`table_${i}`);
ALL_TABLE_KEYS.push('table_final');

function defaultTable(key) {
    const id = key === 'table_final' ? 'final' : parseInt(key.split('_')[1]);
    return {
        id: id,
        dealer: null,
        shiftStarted: false,
        shiftStartTime: null,
        dealsCount: 0,
        sitOpen: [false, false, false, false, false, false, false, false, false]
    };
}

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

function renderTables(tables) {
    tablesGrid.innerHTML = '';

    // Собираем только активные столы
    const activeTables = [];
    
    ALL_TABLE_KEYS.forEach(tableKey => {
        const tableData = tables[tableKey];
        if (tableData && tableData.shiftStarted) {
            const tableId = tableKey === 'table_final' ? 'final' : tableKey.split('_')[1];
            activeTables.push({ tableId, tableData });
        }
    });

    // Если нет активных столов
    if (activeTables.length === 0) {
        tablesGrid.innerHTML = '<p class="placeholder">Нет активных смен</p>';
    } else {
        // Сортируем по номеру стола
        activeTables.sort((a, b) => {
            if (a.tableId === 'final') return 1;
            if (b.tableId === 'final') return -1;
            return parseInt(a.tableId) - parseInt(b.tableId);
        });

        // Рендерим только активные
        activeTables.forEach(({ tableId, tableData }) => {
            tablesGrid.appendChild(createTableCard(tableId, tableData));
        });
    }

    attachSeatButtonListeners();
    updateSummary(tables);
}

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

// Создаём недостающие столы (не перезаписываем существующие)
function ensureTablesExist(tables) {
    ALL_TABLE_KEYS.forEach(key => {
        if (!tables[key]) {
            database.ref(`tables/${key}`).set(defaultTable(key));
        }
    });
}

function isToday(iso) {
    if (!iso) return false;
    const d = new Date(iso);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() &&
           d.getMonth() === now.getMonth() &&
           d.getDate() === now.getDate();
}

function updateSummary(tables) {
    let active = 0;
    ALL_TABLE_KEYS.forEach(key => {
        if (tables[key] && tables[key].shiftStarted) active++;
    });
    activeShiftsEl.textContent = active;
}

// Формат времени для таблицы
function fmt(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    return `${d.toLocaleDateString('ru-RU')} ${d.toLocaleTimeString('ru-RU', {hour:'2-digit',minute:'2-digit'})}`;
}

function renderHistory(shifts) {
    if (!shifts || Object.keys(shifts).length === 0) {
        historyBody.innerHTML = '<tr><td colspan="6" class="placeholder">История пуста</td></tr>';
        todayDealsEl.textContent = 0;
        todayShiftsEl.textContent = 0;
        return;
    }

    // Сортируем по времени окончания (новые сверху)
    const rows = Object.entries(shifts)
        .map(([id, s]) => ({ id, ...s }))
        .sort((a, b) => new Date(b.endTime) - new Date(a.endTime));

    historyBody.innerHTML = rows.map(s => `
        <tr>
            <td>${s.dealer || '—'}</td>
            <td>${s.tableTitle || '—'}</td>
            <td>${fmt(s.startTime)}</td>
            <td>${fmt(s.endTime)}</td>
            <td>${s.durationMinutes ?? '—'}</td>
            <td>${s.dealsCount ?? 0}</td>
        </tr>
    `).join('');

    // Сводка за сегодня
    const today = rows.filter(s => isToday(s.endTime));
    const dealsToday = today.reduce((sum, s) => sum + (s.dealsCount || 0), 0);
    todayDealsEl.textContent = dealsToday;
    todayShiftsEl.textContent = today.length;
}

// Экспорт истории в CSV (для дальнейшего анализа)
exportCsvBtn.addEventListener('click', () => {
    const rows = [['Дилер','Стол','Начало','Конец','Длит. мин','Раздач']];
    Object.values(currentShifts || {}).forEach(s => {
        rows.push([
            s.dealer || '',
            s.tableTitle || '',
            fmt(s.startTime),
            fmt(s.endTime),
            s.durationMinutes ?? '',
            s.dealsCount ?? 0
        ]);
    });

    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `shifts_${new Date().toISOString().slice(0,10)}.csv`;
    link.click();
});

let currentShifts = null;

// Слушаем столы
database.ref('tables').on('value', (snapshot) => {
    const tables = snapshot.val() || {};
    ensureTablesExist(tables);
    renderTables(tables);
});

// Слушаем историю
database.ref('shifts').on('value', (snapshot) => {
    currentShifts = snapshot.val();
    renderHistory(currentShifts);
});

// Реальный статус подключения
database.ref('.info/connected').on('value', (snapshot) => {
    if (snapshot.val() === true) {
        statusDot.classList.remove('disconnected');
        statusText.textContent = 'Подключено';
    } else {
        statusDot.classList.add('disconnected');
        statusText.textContent = 'Нет соединения';
    }
});
