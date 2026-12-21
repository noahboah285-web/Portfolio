// Custom cursor: one small dot on the pointer.
// Over a film it opens into a label (set CURSOR_LABEL to 'View' or 'Play').
(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const root = document.documentElement;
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
        root.classList.toggle('cursor-film', !dragging && !!el && !!el.closest('.piece'));
    });
    document.addEventListener('mouseleave', () => root.classList.add('cursor-out'));
    window.setCursorLabel = t => { label.textContent = t; };
})();
