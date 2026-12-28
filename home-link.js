// The "← BACK" link returns to the page on this site the visitor came from, the same way the
// browser's own back button does. Opened straight from a link elsewhere, there is no such page,
// so it goes where its href points: the homepage.
(() => {
    const link = document.querySelector('.home-link');
    if (!link || !document.referrer) return;
    const from = new URL(document.referrer);
    if (from.origin !== location.origin || from.pathname === location.pathname) return;

    link.href = from.href;    // for a page opened in its own tab, which has nothing to go back to
    link.addEventListener('click', e => {
        if (history.length < 2 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        history.back();
    });
})();
