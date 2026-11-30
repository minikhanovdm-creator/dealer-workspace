# Рабочее место дилера (GitHub Pages + Firebase)

Система для управления работой дилеров в казино с real-time синхронизацией через Firebase.

## Настройка Firebase

1. Создайте проект на https://console.firebase.google.com/
2. Включите Realtime Database
3. Скопируйте конфигурацию из настроек проекта
4. Вставьте конфигурацию в файл `client/js/firebase-config.js`
5. Настройте правила безопасности базы данных:

```json
{
  "rules": {
    "tables": {
      ".read": true,
      ".write": true
    }
  }
}