// The "← BACK" link returns to the page on this site the visitor came from, the same way the
// browser's own back button does. Opened straight from a link elsewhere, there is no such page,
// so it goes where its href points: the homepage.
// Loaded in the <head>, so the link is never on screen without it, however slow the connection.
(() => {
    if (!document.referrer) return;
    const from = new URL(document.referrer);
    if (from.origin !== location.origin || from.pathname === location.pathname) return;

    // Is that page really one step back? False in a new tab, or if the browser skipped a step.
    // Browsers that can't tell us are taken at their word.
    function isOneStepBack() {
        if (history.length < 2) return false;
        if (!window.navigation || !navigation.currentEntry) return true;
        const previous = navigation.entries()[navigation.currentEntry.index - 1];
        return !!previous && previous.url.split('#')[0] === from.href;
    }

    // The real address, for opening the link in a new tab
    document.addEventListener('DOMContentLoaded', () => {
        document.querySelector('.home-link').href = from.href;
    });

    document.addEventListener('click', e => {
        if (!e.target.closest('.home-link') || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (!isOneStepBack()) { location.href = from.href; return; }
        // An embedded video can use up the step back. If we are still here shortly after, go by address.
        const still = setTimeout(() => { location.href = from.href; }, 1000);
        addEventListener('pagehide', () => clearTimeout(still), { once: true });
        history.back();
    });
})();
