export function initErrorHandlers() {
    window.addEventListener('error', e => {
        try {
            const t = document.getElementById('toast');
            if (!t) return;
            t.textContent = 'Ошибка: ' + (e.message || '?') + ' (' + (e.lineno || 0) + ')';
            t.classList.add('show');
            clearTimeout(window.__et);
            window.__et = setTimeout(() => t.classList.remove('show'), 8000);
        } catch (_) {}
    });

    window.addEventListener('unhandledrejection', e => {
        try {
            const t = document.getElementById('toast');
            if (!t) return;
            t.textContent = 'Ошибка: ' + (e.reason && e.reason.message || e.reason);
            t.classList.add('show');
        } catch (_) {}
    });
}
