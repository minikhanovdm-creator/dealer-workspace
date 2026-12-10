// Service Worker для фоновых уведомлений
const CACHE_NAME = 'dealer-workspace-v1';

self.addEventListener('install', (event) => {
    console.log('[SW] Установлен');
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    console.log('[SW] Активирован');
    event.waitUntil(clients.claim());
});

// Обработка уведомлений при клике — открывает панель менеджера
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            // Если есть открытая вкладка менеджера — фокусируем её
            for (const client of clientList) {
                if (client.url.includes('manager.html') && 'focus' in client) {
                    return client.focus();
                }
            }
            // Иначе открываем новую
            if (clients.openWindow) {
                return clients.openWindow('manager.html');
            }
        })
    );
});
