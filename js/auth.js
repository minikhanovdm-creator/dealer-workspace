// Проверка авторизации и роли
async function checkAuth(requiredRole = null) {
    return new Promise((resolve, reject) => {
        const unsubscribe = firebase.auth().onAuthStateChanged(async (user) => {
            unsubscribe(); // Отписываемся сразу после получения статуса
            
            if (!user) {
                window.location.replace('login.html');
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

                // ЛОГИКА ПРОВЕРКИ РОЛИ
                if (requiredRole === 'manager') {
                    // Для менеджера строгая проверка
                    if (userData.role !== 'manager') {
                        console.warn(`⛔ Доступ запрещен. Требуется: manager, есть: ${userData.role}`);
                        alert('У вас нет прав доступа к панели менеджера.');
                        window.location.replace('index.html');
                        return;
                    }
                } else if (requiredRole === 'dealer') {
                    // Для дилера проверяем, что это НЕ менеджер (или просто authorized)
                    // Можно разрешить и менеджерам заходить как дилеры, если нужно.
                    // Сейчас сделаем так: доступ есть у всех, кто авторизован.
                    // Если нужно строго только dealer: if (userData.role !== 'dealer') ...
                }

                // Сохраняем данные пользователя глобально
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
