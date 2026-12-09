// Глобальное управление темой
(function() {
    'use strict';

    // Применяем сохранённую тему при загрузке любой страницы
    function applySavedTheme() {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme === 'dark') {
            document.body.classList.add('dark-theme');
        } else {
            document.body.classList.remove('dark-theme');
        }
    }

    // Запускаем как можно раньше
    applySavedTheme();

    // Экспортируем функцию для использования в других скриптах
    window.applyTheme = applySavedTheme;
})();
