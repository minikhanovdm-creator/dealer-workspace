// САМОЕ ПЕРВОЕ СООБЩЕНИЕ — чтобы понять, загрузился ли скрипт
console.log('🚀 manager.js начал загружаться');
console.log('📍 document.readyState:', document.readyState);

// Ждём полной загрузки DOM
document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ DOMContentLoaded сработал');
    console.log('🔍 Проверяем элементы...');
    console.log('  - tablesGrid:', document.getElementById('tablesGrid') ? 'найден' : 'НЕ НАЙДЕН');
    console.log('  - soundToggle:', document.getElementById('soundToggle') ? 'найден' : 'НЕ НАЙДЕН');
    console.log('  - connectionStatus:', document.getElementById('connectionStatus') ? 'найден' : 'НЕ НАЙДЕН');
    console.log('  - historyBody:', document.getElementById('historyBody') ? 'найден' : 'НЕ НАЙДЕН');
    console.log('  - activeShifts:', document.getElementById('activeShifts') ? 'найден' : 'НЕ НАЙДЕН');
    console.log('  - todayDeals:', document.getElementById('todayDeals') ? 'найден' : 'НЕ НАЙДЕН');
    console.log('  - todayShifts:', document.getElementById('todayShifts') ? 'найден' : 'НЕ НАЙДЕН');
    console.log('  - exportCsv:', document.getElementById('exportCsv') ? 'найден' : 'НЕ НАЙДЕН');
    
    // Проверяем Firebase
    console.log('🔥 database:', typeof database !== 'undefined' ? 'определён' : 'НЕ ОПРЕДЕЛЁН');
    console.log('🔥 firebase:', typeof firebase !== 'undefined' ? 'определён' : 'НЕ ОПРЕДЕЛЁН');
    
    initManager();
});

function initManager() {
    console.log('🎯 initManager запущен');
    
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
    
    let tablesData = {};
    let currentShifts = null;
    let previousTables = {};
    
    // ============================================
    // 🔊 ЗВУКОВЫЕ УВЕДОМЛЕНИЯ
    // ============================================
    console.log('🔊 Инициализация звуковой системы...');
    
    let soundEnabled = false;
    let audioContext = null;
    
    function initAudio() {
        console.log('🎵 initAudio вызван');
        try {
            if (!audioContext) {
                const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                if (!AudioContextClass) {
                    console.warn('⚠️ Web Audio API не поддерживается');
                    return false;
                }
                audioContext = new AudioContextClass();
                console.log('✅ AudioContext создан, state:', audioContext.state);
            }
            if (audioContext.state === 'suspended') {
                audioContext.resume().then(() => {
                    console.log('✅ AudioContext resumed');
                });
            }
            return true;
        } catch (error) {
            console.error('❌ Ошибка инициализации AudioContext:', error);
            return false;
        }
    }
    
    function playTone(frequency, duration, type = 'sine', delay = 0) {
        if (!soundEnabled || !audioContext) {
            console.log('🔇 Звук выключен или AudioContext не готов');
            return;
        }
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
            console.log(`🎵 Тон: ${frequency}Hz, ${duration}s, ${type}`);
        } catch (error) {
            console.error('❌ Ошибка воспроизведения:', error);
        }
    }
    
    function playSitOpenSound() {
        console.log('🔔 playSitOpenSound');
        playTone(880, 0.15, 'square', 0);
        playTone(660, 0.15, 'square', 0.15);
    }
    
    function playShiftStartSound() {
        console.log('🎵 playShiftStartSound');
        playTone(523, 0.1, 'sine', 0);
        playTone(659, 0.1, 'sine', 0.1);
        playTone(784, 0.2, 'sine', 0.2);
    }
    
    function playShiftEndSound() {
        console.log('🎶 playShiftEndSound');
        playTone(784, 0.1, 'sine', 0);
        playTone(659, 0.1, 'sine', 0.1);
        playTone(523, 0.2, 'sine', 0.2);
    }
    
    // Кнопка звука
    const soundToggleBtn = document.getElementById('soundToggle');
    console.log('🔘 soundToggleBtn:', soundToggleBtn ? 'найден' : 'НЕ НАЙДЕН');
    
    if (soundToggleBtn) {
        soundToggleBtn.addEventListener('click', () => {
            console.log('👆 КЛИК по кнопке звука!');
            soundEnabled = !soundEnabled;
            
            if (soundEnabled) {
                const ok = initAudio();
                if (ok) {
                    soundToggleBtn.textContent = '🔊 Звук включен';
                    soundToggleBtn.classList.add('active');
                    setTimeout(() => playTone(440, 0.3, 'sine'), 100);
                    console.log('✅ ЗВУК ВКЛЮЧЕН');
                } else {
                    soundEnabled = false;
                    alert('Не удалось инициализировать звук');
                }
            } else {
                soundToggleBtn.textContent = '🔇 Звук выключен';
                soundToggleBtn.classList.remove('active');
                console.log('🔇 Звук выключен');
            }
        });
        console.log('✅ Обработчик клика на кнопку звука установлен');
    } else {
        console.error('❌ Кнопка звука не найдена в DOM!');
    }
    
    // ============================================
    // 📋 РАБОТА СО СТОЛАМИ
    // ============================================
    console.log('📋 Инициализация столов...');
    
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
    
    function createTableCard(tableId, tableData) {
        const card = document.createElement('div');
        card.className = `table-card active ${tableId === 'final' ? 'final' : ''}`;
        card.id = `table-${tableId}`;
        const tableTitle = tableId === 'final' ? 'Финальный стол' : `Стол ${tableId}`;
        const sitOpen = tableData.sitOpen || [];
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
                playShiftStartSound();
            }
            if (oldData.shiftStarted && !newData.shiftStarted) {
                playShiftEndSound();
            }
            if (newData.sitOpen && oldData.sitOpen) {
                const tableId = tableKey === 'table_final' ? 'final' : tableKey.split('_')[1];
                newData.sitOpen.forEach((isOpen, index) => {
                    const wasOpen = oldData.sitOpen[index];
                    if (!wasOpen && isOpen) {
                        playSitOpenSound();
                        const card = document.getElementById(`table-${tableId}`);
                        if (card) {
                            card.classList.remove('flash');
                            void card.offsetWidth;
                            card.classList.add('flash');
                        }
                    }
                });
            }
        });
        previousTables = JSON.parse(JSON.stringify(newTables));
    }
    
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
    
    function renderHistory(shifts) {
        if (!shifts || Object.keys(shifts).length === 0) {
            historyBody.innerHTML = '<tr><td colspan="6" class="placeholder">История пуста</td></tr>';
            todayDealsEl.textContent = 0;
            todayShiftsEl.textContent = 0;
            return;
        }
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
        const today = rows.filter(s => isToday(s.endTime));
        const dealsToday = today.reduce((sum, s) => sum + (s.dealsCount || 0), 0);
        todayDealsEl.textContent = dealsToday;
        todayShiftsEl.textContent = today.length;
    }
    
    exportCsvBtn.addEventListener('click', () => {
        if (!currentShifts) {
            alert('Нет данных для экспорта');
            return;
        }
        const rows = [['Дилер','Стол','Начало','Конец','Длит. мин','Раздач']];
        Object.values(currentShifts).forEach(s => {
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
    
    // ============================================
    // 🔥 FIREBASE LISTENERS
    // ============================================
    console.log('🔥 Подключение к Firebase...');
    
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
        renderHistory(currentShifts);
    });
    
    database.ref('.info/connected').on('value', (snapshot) => {
        if (snapshot.val() === true) {
            statusDot.classList.remove('disconnected');
            statusText.textContent = 'Подключено';
        } else {
            statusDot.classList.add('disconnected');
            statusText.textContent = 'Нет соединения';
        }
    });
    
    console.log('✅ manager.js полностью инициализирован');
}
