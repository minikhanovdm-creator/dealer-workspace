// Проверка авторизации
function checkAuth(required = true) {
    return new Promise((resolve) => {
        firebase.auth().onAuthStateChanged((user) => {
            if (required && !user) {
                // Не авторизован — редирект на login
                window.location.href = 'login.html';
            } else {
                resolve(user);
            }
        });
    });
}

// Выход из системы
function logout() {
    firebase.auth().signOut().then(() => {
        console.log('✅ Выход выполнен');
        window.location.href = 'login.html';
    }).catch((error) => {
        console.error('❌ Ошибка выхода:', error);
        alert('Ошибка при выходе из системы');
    });
}

// Получить текущего пользователя
function getCurrentUser() {
    return firebase.auth().currentUser;
}

// Добавить кнопку выхода в хедер
function addLogoutButton() {
    const header = document.querySelector('.workspace-header') || document.querySelector('.manager-header');
    if (!header) return;

    const logoutBtn = document.createElement('button');
    logoutBtn.textContent = '🚪 Выйти';
    logoutBtn.className = 'logout-btn';
    logoutBtn.addEventListener('click', logout);
    header.appendChild(logoutBtn);
}

// Экспорт функций
window.checkAuth = checkAuth;
window.logout = logout;
window.getCurrentUser = getCurrentUser;
window.addLogoutButton = addLogoutButton;
