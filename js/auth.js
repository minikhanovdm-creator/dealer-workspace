// Проверка авторизации
function checkAuth(required = true) {
    console.log('🔐 checkAuth вызван, required =', required);
    return new Promise((resolve) => {
        firebase.auth().onAuthStateChanged((user) => {
            console.log('👤 onAuthStateChanged:', user ? user.email : 'не авторизован');
            if (required && !user) {
                console.log('➡️ Редирект на login.html');
                window.location.href = 'login.html';
            } else {
                resolve(user);
            }
        });
    });
}

// Выход из системы
function logout() {
    console.log('🚪 logout вызван');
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

// Экспорт в глобальную область
window.checkAuth = checkAuth;
window.logout = logout;
window.getCurrentUser = getCurrentUser;

console.log('✅ auth.js загружен, функции экспортированы');
