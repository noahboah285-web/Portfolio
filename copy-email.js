// Clicking an email address copies it and shows a short "Email copied" notification.
// If the browser won't allow copying, the link opens the visitor's mail app as usual.
(() => {
    const SHOW_FOR = 2000; // ms the notification stays up

    const note = document.createElement('div');
    note.setAttribute('role', 'status'); // read out by screen readers
    note.style.cssText = 'position:fixed;left:50%;bottom:calc(32px + env(safe-area-inset-bottom, 0px));z-index:900;'
        + 'padding:12px 18px;background:#111111;color:#ffffff;border:1px solid rgba(255,255,255,0.25);'
        + "font:500 14px/1.2 'Inter',-apple-system,BlinkMacSystemFont,sans-serif;white-space:nowrap;"
        + 'pointer-events:none;opacity:0;transform:translate(-50%,8px);transition:opacity 0.2s,transform 0.2s';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) note.style.transition = 'none';
    document.body.append(note);

    let timer;
    function notify(text) {
        clearTimeout(timer);
        note.textContent = text;
        note.style.opacity = 1;
        note.style.transform = 'translate(-50%,0)';
        timer = setTimeout(() => {
            note.style.opacity = 0;
            note.style.transform = 'translate(-50%,8px)';
        }, SHOW_FOR);
    }

    document.addEventListener('click', async e => {
        const link = e.target instanceof Element && e.target.closest('a[href^="mailto:"]');
        if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        try {
            await navigator.clipboard.writeText(link.href.slice('mailto:'.length));
            notify('Email copied');
        } catch {
            location.href = link.href;
        }
    });
})();
