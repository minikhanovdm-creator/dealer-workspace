console.log('🚀 manager.js начал загружаться');

// Универсальная функция запуска, работающая в любом состоянии DOM
function startManager() {
    console.log('✅ startManager вызван');

    const tablesGrid = document.getElementById('tablesGrid');
    const statusDot = document.querySelector('.status-dot');
    const statusText = document.querySelector('.status-text');
    const historyBody = document.getElementById('historyBody');
    const activeShiftsEl = document.getElementById('activeShifts');
    const todayDealsEl = document.getElementById('todayDeals');
    const todayShiftsEl = document.getElementById('todayShifts');
    const exportCsvBtn = document.getElementById('exportCsv');
    const eventsList = document.getElementById('eventsList');
    const eventsCount = document.getElementById('eventsCount');

    if (!tablesGrid || !historyBody) {
        console.error('❌ Критические элементы DOM не найдены! Проверьте manager.html');
        return;
    }

    console.log('✅ Все критические элементы DOM найдены');

    const ALL_TABLE_KEYS = [];
    for (let i = 1; i <= 12; i++) ALL_TABLE_KEYS.push(`table_${i}`);
    ALL_TABLE_KEYS.push('table_final');

    let currentShifts = null;
    let previousTables = {};
    let filtersInitialized = false;

    // Активные события: tableKey → { seatIndex → eventData }
    const activeEventsMap = new Map();

    // События уровня стола (stacks_counted): tableKey → eventData
    const tableEventsMap = new Map();

    // Словарь событий
    const EVENT_CONFIG = {
        sit_open: { icon: '🚪', label: 'SIT OPEN', priority: 1 },
        hand_of_day: { icon: '🌟', label: 'Рука дня', priority: 2 },
        combo_72: { icon: '7️⃣2️⃣', label: '7 и 2', priority: 3 },
        combo_102: { icon: '🔟2️⃣', label: '10 и 2', priority: 3 },
        quads: { icon: '💎', label: 'Каре', priority: 4 },
        straight_flush: { icon: '💠', label: 'Стрит флеш', priority: 5 },
        royal_flush: { icon: '👑', label: 'Роял флеш', priority: 6 },
        stacks_counted: { icon: '📊', label: 'Стеки пересчитаны', priority: 1 }
    };

    // Форматирование стека: 15000 → "15 000"
    function formatStack(val) {
        if (val === null || val === undefined || val === '') return '';
        const n = parseInt(val, 10);
        if (isNaN(n)) return '';
        return n.toLocaleString('ru-RU');
    }

    // ============================================
    // 🔊 ЗВУКОВЫЕ УВЕДОМЛЕНИЯ
    // ============================================
    let soundEnabled = false;
    let audioContext = null;

    function initAudio() {
        try {
            if (!audioContext) {
                const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                if (!AudioContextClass) return false;
                audioContext = new AudioContextClass();
            }
            if (audioContext.state === 'suspended') audioContext.resume();
            return true;
        } catch (error) {
            console.error('❌ Ошибка инициализации AudioContext:', error);
            return false;
        }
    }

    function playTone(frequency, duration, type = 'sine', delay = 0) {
        if (!soundEnabled || !audioContext) return;
        try {
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            oscillator.type = type;
            oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime + delay);
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime + delay);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + delay + duration);
            oscillator.start(audioContext.currentTime + delay);
            oscillator.stop(audioContext.currentTime + delay + duration);
        } catch (error) {
            console.error('❌ Ошибка воспроизведения:', error);
        }
    }

    function playSoundForEvent(eventType) {
        switch (eventType) {
            case 'sit_open':
                playTone(880, 0.15, 'square', 0);
                playTone(660, 0.15, 'square', 0.15);
                break;
            case 'hand_of_day':
                playTone(523, 0.1, 'sine', 0);
                playTone(659, 0.1, 'sine', 0.1);
                break;
            case 'combo_72':
            case 'combo_102':
                playTone(440, 0.15, 'triangle', 0);
                playTone(554, 0.15, 'triangle', 0.15);
                playTone(659, 0.15, 'triangle', 0.3);
                break;
            case 'quads':
                playTone(523, 0.2, 'sine', 0);
                playTone(659, 0.2, 'sine', 0.2);
                playTone(784, 0.3, 'sine', 0.4);
                break;
            case 'straight_flush':
                playTone(523, 0.15, 'square', 0);
                playTone(659, 0.15, 'square', 0.15);
                playTone(784, 0.15, 'square', 0.3);
                playTone(1047, 0.4, 'square', 0.45);
                break;
            case 'royal_flush':
                playTone(523, 0.2, 'sawtooth', 0);
                playTone(659, 0.2, 'sawtooth', 0.2);
                playTone(784, 0.2, 'sawtooth', 0.4);
                playTone(1047, 0.2, 'sawtooth', 0.6);
                playTone(1319, 0.5, 'sawtooth', 0.8);
                break;
            case 'stacks_counted':
                // Тихий нейтральный сигнал — просто информационный
                playTone(659, 0.12, 'sine', 0);
                playTone(784, 0.18, 'sine', 0.12);
                break;
        }
    }

    const soundToggleBtn = document.getElementById('soundToggle');
    if (soundToggleBtn) {
        soundToggleBtn.addEventListener('click', () => {
            soundEnabled = !soundEnabled;
            if (soundEnabled) {
                const ok = initAudio();
                if (ok) {
                    soundToggleBtn.textContent = '🔊 Звук включен';
                    soundToggleBtn.classList.add('active');
                    setTimeout(() => playTone(440, 0.3, 'sine'), 100);
                } else {
                    soundEnabled = false;
                    alert('Не удалось инициализировать звук');
                }
            } else {
                soundToggleBtn.textContent = '🔇 Звук выключен';
                soundToggleBtn.classList.remove('active');
            }
        });
    }

    // ============================================
    // 🔔 PUSH-УВЕДОМЛЕНИЯ
    // ============================================
    let notificationsEnabled = false;
    const notifyToggleBtn = document.getElementById('notifyToggle');

    const savedNotifications = localStorage.getItem('notificationsEnabled');
    if (savedNotifications === 'true') {
        notificationsEnabled = true;
    } else if (savedNotifications === null && 'Notification' in window && Notification.permission === 'granted') {
        notificationsEnabled = true;
        localStorage.setItem('notificationsEnabled', 'true');
        console.log('🔔 Уведомления включены автоматически (разрешение уже есть)');
    }

    async function updateNotificationButton() {
        if (!('Notification' in window)) {
            if (notifyToggleBtn) {
                notifyToggleBtn.textContent = '⚠️ Браузер не поддерживает';
                notifyToggleBtn.disabled = true;
            }
            return;
        }

        const permission = Notification.permission;
        console.log('🔔 Статус разрешений уведомлений:', permission);

        if (notifyToggleBtn) {
            if (permission === 'granted' && notificationsEnabled) {
                notifyToggleBtn.textContent = '🔔 Уведомления включены';
                notifyToggleBtn.classList.add('active');
            } else if (permission === 'denied') {
                notifyToggleBtn.textContent = '🚫 Уведомления заблокированы';
                notifyToggleBtn.disabled = true;
            } else {
                notifyToggleBtn.textContent = '🔔 Уведомления выключены';
                notifyToggleBtn.classList.remove('active');
            }
        }
    }

    async function requestNotificationPermission() {
        if (!('Notification' in window)) {
            alert('Ваш браузер не поддерживает уведомления');
            return false;
        }
        if (Notification.permission === 'granted') return true;
        if (Notification.permission === 'denied') {
            alert('Уведомления заблокированы. Разрешите их в настройках браузера.');
            return false;
        }
        const permission = await Notification.requestPermission();
        return permission === 'granted';
    }

    function sendNotification(title, body, eventType = 'info') {
        console.log('🔔 [DEBUG] sendNotification вызван:', { title, body, eventType, notificationsEnabled });

        if (!notificationsEnabled) {
            console.warn('⚠️ Уведомления отключены (notificationsEnabled = false)');
            return;
        }
        if (!('Notification' in window)) {
            console.warn('⚠️ Notification API не поддерживается');
            return;
        }
        if (Notification.permission !== 'granted') {
            console.warn('⚠️ Разрешение не получено:', Notification.permission);
            return;
        }

        const icons = {
            sit_open: '🚪',
            hand_of_day: '🌟',
            combo_72: '7️⃣',
            combo_102: '🔟',
            quads: '💎',
            straight_flush: '💠',
            royal_flush: '👑',
            stacks_counted: '📊',
            info: 'ℹ️'
        };

        const icon = icons[eventType] || '🃏';

        try {
            const notification = new Notification(`${icon} ${title}`, {
                body: body,
                icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🃏</text></svg>',
                badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🃏</text></svg>',
                tag: `event-${Date.now()}`,
                requireInteraction: eventType === 'royal_flush' || eventType === 'straight_flush',
                silent: false
            });

            if (eventType !== 'royal_flush' && eventType !== 'straight_flush') {
                setTimeout(() => notification.close(), 10000);
            }

            console.log('🔔 Уведомление отправлено:', title);
        } catch (error) {
            console.error('❌ Ошибка уведомления:', error);
        }
    }

    if (notifyToggleBtn) {
        notifyToggleBtn.addEventListener('click', async () => {
            if (notificationsEnabled) {
                notificationsEnabled = false;
                localStorage.setItem('notificationsEnabled', 'false');
            } else {
                const granted = await requestNotificationPermission();
                if (granted) {
                    notificationsEnabled = true;
                    localStorage.setItem('notificationsEnabled', 'true');
                    sendNotification('Уведомления включены', 'Вы будете получать оповещения о событиях за столами', 'info');
                }
            }
            updateNotificationButton();
        });
        updateNotificationButton();
    }

    // ============================================
    // 📋 РАБОТА СО СТОЛАМИ
    // ============================================
    function defaultTable(key) {
        const id = key === 'table_final' ? 'final' : parseInt(key.split('_')[1]);
        return {
            id: id,
            dealer: null,
            shiftStarted: false,
            shiftStartTime: null,
            dealsCount: 0,
            players: Array(9).fill(''),
            stacks: Array(9).fill(null)
        };
    }

    function createTableCard(tableId, tableData) {
        const card = document.createElement('div');
        card.className = `table-card active ${tableId === 'final' ? 'final' : ''}`;
        card.id = `table-${tableId}`;

        const tableKey = tableId === 'final' ? 'table_final' : `table_${tableId}`;
        const tableTitle = tableId === 'final' ? 'Финальный стол' : `Стол ${tableId}`;
        const players = tableData.players || Array(9).fill('');
        // Безопасное преобразование stacks в массив из 9 элементов
let stacks = tableData.stacks;
if (!stacks || typeof stacks !== 'object') {
    stacks = Array(9).fill(null);
} else if (Array.isArray(stacks)) {
    // Если массив — дополняем до 9 элементов null
    while (stacks.length < 9) stacks.push(null);
    stacks = stacks.slice(0, 9);
} else {
    // Если объект (Firebase сохранил как {0: 15000, 2: 8500}) — преобразуем в массив
    const arr = Array(9).fill(null);
    Object.keys(stacks).forEach(key => {
        const idx = parseInt(key, 10);
        if (idx >= 0 && idx < 9) {
            arr[idx] = stacks[key];
        }
    });
    stacks = arr;
}
        const playersCount = players.filter(p => p && p.trim()).length;

        const tableEvents = activeEventsMap.get(tableKey) || {};
        const stacksEvent = tableEventsMap.get(tableKey);

        // Общая сумма стеков
        const totalStacks = stacks.reduce((sum, s) => sum + (parseInt(s, 10) || 0), 0);

        card.innerHTML = `
            <div class="table-header">
                <div class="table-title">${tableTitle}</div>
                <div class="table-status active">Активен</div>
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
                <div class="info-row">
                    <span class="info-label">Игроков:</span>
                    <span class="info-value">${playersCount} / 9</span>
                </div>
                ${totalStacks > 0 ? `
                    <div class="info-row">
                        <span class="info-label">Стеки:</span>
                        <span class="info-value stack-total">🪙 ${totalStacks.toLocaleString('ru-RU')}</span>
                    </div>
                ` : ''}
                ${stacksEvent ? `
                    <div class="info-row">
                        <span class="info-label">Пересчёт:</span>
                        <span class="info-value">${new Date(stacksEvent.timestamp).toLocaleTimeString('ru-RU')}</span>
                    </div>
                ` : ''}
                ${tableData.shiftStartTime ? `
                    <div class="info-row">
                        <span class="info-label">Начало смены:</span>
                        <span class="info-value">${new Date(tableData.shiftStartTime).toLocaleTimeString('ru-RU')}</span>
                    </div>
                ` : ''}
            </div>
            <button class="btn-players" data-table="${tableId}">
                ✏️ Редактировать игроков
            </button>
            <div class="sit-open-grid">
                ${[0,1,2,3,4,5,6,7,8].map(index => {
                    const playerName = players[index] ? players[index].trim() : '';
                    const stack = stacks[index];
                    const stackStr = formatStack(stack);
                    const activeEvent = tableEvents[index];
                    let btnClass = 'seat-btn';

                    if (activeEvent) {
                        btnClass += ` event-${activeEvent.type}`;
                    } else if (playerName) {
                        btnClass += ' occupied';
                    } else {
                        btnClass += ' empty';
                    }

                    const icon = activeEvent ? EVENT_CONFIG[activeEvent.type].icon : '';

                    return `
                        <button class="${btnClass}"
                                data-table="${tableId}"
                                data-seat="${index}">
                            <span class="seat-number">${icon ? icon + ' ' : ''}SIT ${index + 1}</span>
                            ${playerName ? `<span class="seat-player-name">${playerName}</span>` : ''}
                            ${stackStr ? `<span class="seat-stack">🪙 ${stackStr}</span>` : ''}
                        </button>
                    `;
                }).join('')}
            </div>
        `;
        return card;
    }

    function renderTables(tables) {
        tablesGrid.innerHTML = '';
        const activeTables = [];
        ALL_TABLE_KEYS.forEach(tableKey => {
            const tableData = tables[tableKey];
            if (tableData && tableData.shiftStarted) {
                const tableId = tableKey === 'table_final' ? 'final' : tableKey.split('_')[1];
                activeTables.push({ tableId, tableData });
            }
        });
        if (activeTables.length === 0) {
            tablesGrid.innerHTML = '<p class="placeholder">Нет активных смен</p>';
        } else {
            activeTables.sort((a, b) => {
                if (a.tableId === 'final') return 1;
                if (b.tableId === 'final') return -1;
                return parseInt(a.tableId) - parseInt(b.tableId);
            });
            activeTables.forEach(({ tableId, tableData }) => {
                tablesGrid.appendChild(createTableCard(tableId, tableData));
            });
        }
        attachSeatButtonListeners();
        attachPlayersButtonListeners();
        updateSummary(tables);
    }

    function attachSeatButtonListeners() {
        document.querySelectorAll('.seat-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.className.includes('event-')) return;
            });
        });
    }

    function attachPlayersButtonListeners() {
        document.querySelectorAll('.btn-players').forEach(btn => {
            btn.addEventListener('click', () => {
                openPlayersModal(btn.dataset.table);
            });
        });
    }

    function ensureTablesExist(tables) {
        ALL_TABLE_KEYS.forEach(key => {
            if (!tables[key]) {
                database.ref(`tables/${key}`).set(defaultTable(key));
            }
        });
    }

    function detectAndPlaySounds(newTables) {
        ALL_TABLE_KEYS.forEach(tableKey => {
            const oldData = previousTables[tableKey] || {};
            const newData = newTables[tableKey] || {};
            if (!oldData.shiftStarted && newData.shiftStarted) {
                playTone(523, 0.1, 'sine', 0);
                playTone(659, 0.1, 'sine', 0.1);
                playTone(784, 0.2, 'sine', 0.2);
            }
            if (oldData.shiftStarted && !newData.shiftStarted) {
                playTone(784, 0.1, 'sine', 0);
                playTone(659, 0.1, 'sine', 0.1);
                playTone(523, 0.2, 'sine', 0.2);
            }
        });
        previousTables = JSON.parse(JSON.stringify(newTables));
    }

    // ============================================
    // 📊 СВОДКА
    // ============================================
    function updateSummary(tables) {
        let active = 0;
        ALL_TABLE_KEYS.forEach(key => {
            if (tables[key] && tables[key].shiftStarted) active++;
        });
        activeShiftsEl.textContent = active;
    }

    function isToday(iso) {
        if (!iso) return false;
        const d = new Date(iso);
        const now = new Date();
        return d.getFullYear() === now.getFullYear() &&
               d.getMonth() === now.getMonth() &&
               d.getDate() === now.getDate();
    }

    function fmt(iso) {
        if (!iso) return '—';
        const d = new Date(iso);
        return `${d.toLocaleDateString('ru-RU')} ${d.toLocaleTimeString('ru-RU', {hour:'2-digit',minute:'2-digit'})}`;
    }

    function fmtTime(iso) {
        if (!iso) return '—';
        const d = new Date(iso);
        return d.toLocaleTimeString('ru-RU', {hour:'2-digit',minute:'2-digit',second:'2-digit'});
    }

    // ============================================
    // 🔍 ФИЛЬТРЫ
    // ============================================
    const currentFilters = { dealer: '', table: '', dateFrom: '', dateTo: '' };

    function initFilters() {
        const filterDealer = document.getElementById('filterDealer');
        const filterTable = document.getElementById('filterTable');
        const filterDateFrom = document.getElementById('filterDateFrom');
        const filterDateTo = document.getElementById('filterDateTo');
        const resetFiltersBtn = document.getElementById('resetFilters');

        if (!filterDealer || !filterTable) return;

        filterDealer.addEventListener('change', (e) => { currentFilters.dealer = e.target.value; renderHistory(currentShifts); });
        filterTable.addEventListener('change', (e) => { currentFilters.table = e.target.value; renderHistory(currentShifts); });
        filterDateFrom.addEventListener('change', (e) => { currentFilters.dateFrom = e.target.value; renderHistory(currentShifts); });
        filterDateTo.addEventListener('change', (e) => { currentFilters.dateTo = e.target.value; renderHistory(currentShifts); });
        resetFiltersBtn.addEventListener('click', () => {
            currentFilters.dealer = ''; currentFilters.table = '';
            currentFilters.dateFrom = ''; currentFilters.dateTo = '';
            filterDealer.value = ''; filterTable.value = '';
            filterDateFrom.value = ''; filterDateTo.value = '';
            renderHistory(currentShifts);
        });
    }

    function updateDealerFilter(shifts) {
        const filterDealer = document.getElementById('filterDealer');
        if (!filterDealer) return;

        const currentDealers = new Set();
        if (shifts) Object.values(shifts).forEach(s => { if (s.dealer) currentDealers.add(s.dealer); });
        const currentValue = filterDealer.value;
        filterDealer.innerHTML = '<option value="">Все дилеры</option>';
        Array.from(currentDealers).sort().forEach(dealer => {
            const option = document.createElement('option');
            option.value = dealer; option.textContent = dealer;
            filterDealer.appendChild(option);
        });
        filterDealer.value = currentValue;
    }

    function applyFilters(shifts) {
        if (!shifts) return [];
        let rows = Object.entries(shifts).map(([id, s]) => ({ id, ...s }));
        if (currentFilters.dealer) rows = rows.filter(s => s.dealer === currentFilters.dealer);
        if (currentFilters.table) rows = rows.filter(s => s.tableId === currentFilters.table);
        if (currentFilters.dateFrom) {
            const fromDate = new Date(currentFilters.dateFrom);
            rows = rows.filter(s => s.endTime && new Date(s.endTime) >= fromDate);
        }
        if (currentFilters.dateTo) {
            const toDate = new Date(currentFilters.dateTo);
            toDate.setHours(23, 59, 59, 999);
            rows = rows.filter(s => s.endTime && new Date(s.endTime) <= toDate);
        }
        rows.sort((a, b) => new Date(b.endTime) - new Date(a.endTime));
        return rows;
    }

    // ============================================
    // 📜 ИСТОРИЯ СМЕН
    // ============================================
    function renderHistory(shifts) {
        updateDealerFilter(shifts);
        const allRows = shifts ? Object.entries(shifts).map(([id, s]) => ({ id, ...s })) : [];
        const filteredRows = applyFilters(shifts);

        const totalCountEl = document.getElementById('totalCount');
        const filteredCountEl = document.getElementById('filteredCount');

        if (totalCountEl) totalCountEl.textContent = allRows.length;
        if (filteredCountEl) filteredCountEl.textContent = filteredRows.length;

        if (filteredRows.length === 0) {
            historyBody.innerHTML = '<tr><td colspan="7" class="placeholder">Нет записей по выбранным фильтрам</td></tr>';
            todayDealsEl.textContent = 0;
            todayShiftsEl.textContent = 0;
            return;
        }

        historyBody.innerHTML = filteredRows.map(s => `
            <tr>
                <td>${s.dealer || '—'}</td>
                <td>${s.tableTitle || '—'}</td>
                <td>${fmt(s.startTime)}</td>
                <td>${fmt(s.endTime)}</td>
                <td>${s.durationMinutes ?? '—'}</td>
                <td>${s.dealsCount ?? 0}</td>
                <td><button class="btn-delete" data-id="${s.id}">🗑 Удалить</button></td>
            </tr>
        `).join('');

        document.querySelectorAll('.btn-delete').forEach(btn => {
            btn.addEventListener('click', () => deleteShiftRecord(btn.dataset.id));
        });

        const today = filteredRows.filter(s => isToday(s.endTime));
        todayDealsEl.textContent = today.reduce((sum, s) => sum + (s.dealsCount || 0), 0);
        todayShiftsEl.textContent = today.length;
    }

    function deleteShiftRecord(recordId) {
        if (!confirm('Вы уверены, что хотите удалить эту запись?')) return;
        database.ref(`shifts/${recordId}`).remove()
            .then(() => console.log('✅ Запись удалена:', recordId))
            .catch((error) => { console.error('❌ Ошибка удаления:', error); alert('Ошибка при удалении'); });
    }

    if (exportCsvBtn) {
        exportCsvBtn.addEventListener('click', () => {
            const filteredRows = applyFilters(currentShifts);
            if (filteredRows.length === 0) { alert('Нет данных для экспорта'); return; }
            const rows = [['Дилер','Стол','Начало','Конец','Длит. мин','Раздач']];
            filteredRows.forEach(s => {
                rows.push([s.dealer || '', s.tableTitle || '', fmt(s.startTime), fmt(s.endTime), s.durationMinutes ?? '', s.dealsCount ?? 0]);
            });
            const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
            const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `shifts_${new Date().toISOString().slice(0,10)}${currentFilters.dealer ? '_' + currentFilters.dealer : ''}.csv`;
            link.click();
        });
    }

    // ============================================
    // 👥 МОДАЛКА ИГРОКОВ
    // ============================================
    function openPlayersModal(tableId) {
        const tableKey = tableId === 'final' ? 'table_final' : `table_${tableId}`;
        const tableTitle = tableId === 'final' ? 'Финальный стол' : `Стол ${tableId}`;

        database.ref(`tables/${tableKey}/players`).once('value').then((snap) => {
            const players = snap.val() || Array(9).fill('');

            const modal = document.createElement('div');
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>👥 Игроки за столом: ${tableTitle}</h3>
                        <button class="modal-close" id="modalClose">✕</button>
                    </div>
                    <div class="modal-body">
                        <p class="modal-hint">Введите имена игроков. Пустые поля = свободное место.</p>
                        <div class="players-list">
                            ${[0,1,2,3,4,5,6,7,8].map(index => `
                                <div class="player-input-row">
                                    <span class="player-number">Место ${index + 1}</span>
                                    <input type="text" class="player-name-input" data-index="${index}" value="${players[index] || ''}" placeholder="Имя игрока">
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn-cancel" id="modalCancel">Отмена</button>
                        <button class="btn-save" id="modalSave">💾 Сохранить</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);

            setTimeout(() => {
                const firstEmpty = modal.querySelector('.player-name-input[value=""]');
                if (firstEmpty) firstEmpty.focus();
            }, 100);

            document.getElementById('modalClose').addEventListener('click', () => modal.remove());
            document.getElementById('modalCancel').addEventListener('click', () => modal.remove());
            modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
            document.addEventListener('keydown', (e) => { if (e.key === 'Escape') modal.remove(); });

            document.getElementById('modalSave').addEventListener('click', () => {
                const inputs = modal.querySelectorAll('.player-name-input');
                const newPlayers = Array.from(inputs).map(input => input.value.trim());
                database.ref(`tables/${tableKey}/players`).set(newPlayers)
                    .then(() => { console.log('✅ Игроки сохранены:', newPlayers); modal.remove(); })
                    .catch((error) => { console.error('❌ Ошибка:', error); alert('Ошибка при сохранении'); });
            });
        });
    }

    // ============================================
    // 🔔 АКТИВНЫЕ СОБЫТИЯ
    // ============================================
    function renderActiveEvents() {
        const allEvents = [];

        // События по местам
        activeEventsMap.forEach((seatMap, tableKey) => {
            Object.entries(seatMap).forEach(([seatIndex, eventData]) => {
                allEvents.push({
                    eventId: eventData.eventId,
                    tableKey,
                    seatIndex: parseInt(seatIndex),
                    type: eventData.type,
                    timestamp: eventData.timestamp,
                    dealer: eventData.dealer,
                    playerName: eventData.playerName,
                    tableTitle: eventData.tableTitle,
                    seatNumber: eventData.seatNumber,
                    stacksCount: null
                });
            });
        });

        // События уровня стола (stacks_counted)
        tableEventsMap.forEach((eventData, tableKey) => {
            allEvents.push({
                eventId: eventData.eventId,
                tableKey,
                seatIndex: -1,
                type: eventData.type,
                timestamp: eventData.timestamp,
                dealer: eventData.dealer,
                playerName: '',
                tableTitle: eventData.tableTitle,
                seatNumber: 0,
                stacksCount: eventData.stacksCount
            });
        });

        allEvents.sort((a, b) => {
            const pa = EVENT_CONFIG[a.type]?.priority || 0;
            const pb = EVENT_CONFIG[b.type]?.priority || 0;
            if (pa !== pb) return pb - pa;
            return new Date(b.timestamp) - new Date(a.timestamp);
        });

        if (eventsCount) eventsCount.textContent = allEvents.length;

        if (allEvents.length === 0) {
            eventsList.innerHTML = '<p class="placeholder">Нет активных событий</p>';
            return;
        }

        eventsList.innerHTML = allEvents.map(ev => {
            const config = EVENT_CONFIG[ev.type] || { icon: '❓', label: ev.type };
            let details = '';
            if (ev.type === 'stacks_counted') {
                details = `${ev.tableTitle} • ${ev.stacksCount} игроков • ${ev.dealer}`;
            } else {
                const playerInfo = ev.playerName ? ` • ${ev.playerName}` : '';
                details = `${ev.tableTitle} • SIT ${ev.seatNumber}${playerInfo} • ${ev.dealer}`;
            }
            return `
                <div class="event-item type-${ev.type}">
                    <span class="event-item-icon">${config.icon}</span>
                    <div class="event-item-info">
                        <div class="event-item-type">${config.label}</div>
                        <div class="event-item-details">${details}</div>
                    </div>
                    <div class="event-item-time">${fmtTime(ev.timestamp)}</div>
                    <button class="event-item-handle" data-event-id="${ev.eventId}">✓ Обработано</button>
                </div>
            `;
        }).join('');

        document.querySelectorAll('.event-item-handle').forEach(btn => {
            btn.addEventListener('click', () => handleEvent(btn.dataset.eventId));
        });
    }

    function handleEvent(eventId) {
        console.log('✅ Обработка события:', eventId);
        database.ref(`events/${eventId}/handled`).set(true)
            .then(() => console.log('✅ Событие помечено как обработанное'))
            .catch((error) => {
                console.error('❌ Ошибка:', error);
                alert('Ошибка при обработке события');
            });
    }

    // ============================================
    // 🔥 FIREBASE LISTENERS
    // ============================================
    console.log('🔥 Установка слушателей Firebase...');

    database.ref('tables').on('value', (snapshot) => {
        console.log('📊 Получены данные tables');
        const tables = snapshot.val() || {};
        ensureTablesExist(tables);
        if (Object.keys(previousTables).length > 0) {
            detectAndPlaySounds(tables);
        } else {
            previousTables = JSON.parse(JSON.stringify(tables));
        }
        renderTables(tables);
    });

    database.ref('shifts').on('value', (snapshot) => {
        console.log('📜 Получены данные shifts');
        currentShifts = snapshot.val();
        if (!filtersInitialized) { initFilters(); filtersInitialized = true; }
        renderHistory(currentShifts);
    });

    // Listener событий
    database.ref('events').orderByChild('handled').equalTo(false).on('child_added', (snapshot) => {
        const ev = snapshot.val();
        if (!ev) return;

        const tableKey = ev.tableId === 'final' ? 'table_final' : `table_${ev.tableId}`;

        if (ev.type === 'stacks_counted') {
            // Событие уровня стола — храним отдельно
            tableEventsMap.set(tableKey, {
                eventId: snapshot.key,
                type: ev.type,
                timestamp: ev.timestamp,
                dealer: ev.dealer,
                tableTitle: ev.tableTitle,
                stacksCount: ev.stacksCount || 0
            });
        } else {
            // Событие места
            if (!activeEventsMap.has(tableKey)) {
                activeEventsMap.set(tableKey, {});
            }
            const seatMap = activeEventsMap.get(tableKey);
            seatMap[ev.seatIndex] = {
                eventId: snapshot.key,
                type: ev.type,
                timestamp: ev.timestamp,
                dealer: ev.dealer,
                playerName: ev.playerName,
                tableTitle: ev.tableTitle,
                seatNumber: ev.seatNumber
            };
        }

        playSoundForEvent(ev.type);

        const eventLabel = EVENT_CONFIG[ev.type]?.label || ev.type;
        let notifBody;
        if (ev.type === 'stacks_counted') {
            notifBody = `${ev.stacksCount || 0} игроков • Дилер: ${ev.dealer}`;
        } else {
            const playerInfo = ev.playerName ? ` • ${ev.playerName}` : '';
            notifBody = `SIT ${ev.seatNumber}${playerInfo} • Дилер: ${ev.dealer}`;
        }
        sendNotification(`${eventLabel} — ${ev.tableTitle}`, notifBody, ev.type);

        renderActiveEvents();
        renderTables(previousTables);
    });

    database.ref('events').on('child_changed', (snapshot) => {
        const ev = snapshot.val();
        if (!ev || !ev.handled) return;

        const tableKey = ev.tableId === 'final' ? 'table_final' : `table_${ev.tableId}`;

        if (ev.type === 'stacks_counted') {
            const stored = tableEventsMap.get(tableKey);
            if (stored && stored.eventId === snapshot.key) {
                tableEventsMap.delete(tableKey);
            }
        } else {
            const seatMap = activeEventsMap.get(tableKey);
            if (seatMap && seatMap[ev.seatIndex]) {
                delete seatMap[ev.seatIndex];
                if (Object.keys(seatMap).length === 0) {
                    activeEventsMap.delete(tableKey);
                }
            }
        }

        renderActiveEvents();
        renderTables(previousTables);
    });

    database.ref('.info/connected').on('value', (snapshot) => {
        if (snapshot.val() === true) {
            statusDot.classList.remove('disconnected');
            statusText.textContent = 'Подключено';
            console.log('🟢 Статус подключения: ПОДКЛЮЧЕНО');
        } else {
            statusDot.classList.add('disconnected');
            statusText.textContent = 'Нет соединения';
            console.log('🔴 Статус подключения: ОТКЛЮЧЕНО');
        }
    });

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            firebase.auth().signOut().then(() => { window.location.href = 'login.html'; })
                .catch((error) => console.error('Ошибка выхода:', error));
        });
    }

    console.log('✅ manager.js полностью инициализирован');
}

// Проверяем текущее состояние документа
if (document.readyState === 'loading') {
    console.log('⏳ DOM ещё загружается, ждём события...');
    document.addEventListener('DOMContentLoaded', startManager);
} else {
    console.log('✅ DOM уже готов (interactive или complete), запускаем немедленно');
    startManager();
}
