// Custom cursor: one small square on the pointer. Used on the film pages, not Engineering.
// Over a film it opens into a label (set CURSOR_LABEL to 'View' or 'Play').
(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const root = document.documentElement;
    // Things that show the label: films on the All Work wall, the film links on the home page
    // the photos in the book on the Photos page, and the episodes on a series page. Reels that loop on their own don't.
    const FILMS = '.piece:not(.autoplay), .work-item[data-video], .print, .enlarged, .episode:not(.soon)';
    const dot = document.createElement('div');
    dot.className = 'cursor cursor-dot';
    dot.innerHTML = '<span></span>';
    const label = dot.firstChild;
    label.textContent = window.CURSOR_LABEL || 'View';
    document.body.append(dot);
    root.classList.add('has-cursor', 'cursor-out');

    addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        root.classList.remove('cursor-out');
        dot.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
        const room = document.getElementById('gallery-room');
        const dragging = room && room.classList.contains('drag') && e.buttons;
        const el = document.elementFromPoint(e.clientX, e.clientY);
        // Embedded players draw their own cursor, so hide ours over them.
        root.classList.toggle('cursor-out', !!el && el.tagName === 'IFRAME');
        root.classList.toggle('cursor-film', !dragging && !!el && !!el.closest(FILMS));
        root.classList.toggle('cursor-link', !!el && !el.closest(FILMS) && !!el.closest('a, button, [role=button]'));
    });
    document.addEventListener('mouseleave', () => root.classList.add('cursor-out'));
    window.setCursorLabel = t => { label.textContent = t; };
})();
