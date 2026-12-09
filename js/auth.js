// Проверка авторизации и роли
async function checkAuth(requiredRole = null) {
    return new Promise((resolve, reject) => {
        const unsubscribe = firebase.auth().onAuthStateChanged(async (user) => {
            unsubscribe(); // Отписываемся, чтобы не вызывать многократно
            
            if (!user) {
                if (requiredRole) {
                    window.location.replace('login.html');
                } else {
                    resolve(null);
                }
                return;
            }

            try {
                // Получаем роль из базы данных
                const userRef = firebase.database().ref(`users/${user.uid}`);
                const snapshot = await userRef.once('value');
                let userData = snapshot.val();

                // Если пользователя нет в базе - создаем запись с ролью dealer по умолчанию
                if (!userData) {
                    userData = {
                        email: user.email,
                        role: 'dealer',
                        createdAt: new Date().toISOString()
                    };
                    await userRef.set(userData);
                    console.log('🆕 Создан новый пользователь с ролью dealer:', user.email);
                }

                // Проверка роли
                if (requiredRole && userData.role !== requiredRole) {
                    console.warn(`⛔ Доступ запрещен. Требуется роль: ${requiredRole}, получена: ${userData.role}`);
                    alert('У вас нет прав доступа к этой странице.');
                    window.location.replace('index.html');
                    return;
                }

                // Сохраняем данные пользователя в глобальную переменную для удобства
                window.currentUser = { uid: user.uid, ...userData };
                resolve(window.currentUser);

            } catch (error) {
                console.error('❌ Ошибка проверки роли:', error);
                reject(error);
            }
        });
    });
}

// Выход из системы
function logout() {
    firebase.auth().signOut().then(() => {
        window.location.replace('login.html');
    }).catch((error) => {
        console.error('Ошибка выхода:', error);
    });
}

window.checkAuth = checkAuth;
window.logout = logout;
