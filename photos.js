// Photos page: an open book. The left and right pages scroll separately.
//
// Photos come from assets/images/photos/photos.json, in this order:
//   { "small": "small/lake.jpg", "large": "large/lake.jpg", "w": 2400, "h": 1600,
//     "title": "Lake Louise", "color": "#64788a" }
// "small" is at most 1000px on its longest side. title and color are optional.
// color fills the space until the photo has loaded.
(() => {
    const FOLDER = 'assets/images/photos/';

    // How each photo sits on its page, repeating down the page.
    // full: edge to edge. inner: half width, against the fold. outer: half width, at the outside edge.
    const LEFT = ['full', 'inner', 'full', 'outer'];
    const RIGHT = ['inner', 'full', 'outer', 'full'];

    const $ = id => document.getElementById(id);
    const pages = [$('page-left'), $('page-right')];

    // ---------- Photos ----------
    function print(p, number, layout) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = `print ${layout}`;
        if (layout === 'full' && p.h >= p.w) el.classList.add('tall');

        const img = document.createElement('img');
        img.width = p.w;
        img.height = p.h;
        img.alt = p.title || `Photo ${number}`;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.draggable = false;
        if (p.color) img.style.background = p.color;
        if (p.large) {
            const smallWidth = Math.round(p.w * Math.min(1, 1000 / Math.max(p.w, p.h)));
            const half = layout !== 'full';
            img.sizes = half ? '(max-aspect-ratio: 9/10) 62vw, 25vw' : '(max-aspect-ratio: 9/10) 100vw, 50vw';
            img.srcset = `${encodeURI(p.small)} ${smallWidth}w, ${encodeURI(p.large)} ${p.w}w`;
        }
        img.src = p.small;
        el.append(img);

        el.addEventListener('click', () => enlarge(p, el));
        return el;
    }

    // Photos go left, right, left, right, in the order of the list.
    function show(list) {
        pages.forEach(page => { page.replaceChildren(); page.scrollTop = 0; });
        $('book-empty').hidden = list.length > 0;
        list.forEach((p, i) => {
            const side = i % 2, place = Math.floor(i / 2);
            const layouts = side ? RIGHT : LEFT;
            pages[side].append(print(p, i + 1, layouts[place % layouts.length]));
        });
    }

    // ---------- One photo, large ----------
    let openedFrom = null;

    function enlarge(p, from) {
        openedFrom = from;
        $('enlarged-img').src = p.large || p.small;
        $('enlarged-img').alt = p.title || '';
        $('enlarged-title').textContent = p.title || '';
        $('enlarged').hidden = false;
        $('enlarged-close').focus({ preventScroll: true });
        if (window.setCursorLabel) window.setCursorLabel('Close');
    }

    function shrink() {
        if ($('enlarged').hidden) return;
        $('enlarged').hidden = true;
        $('enlarged-img').removeAttribute('src');
        if (openedFrom) openedFrom.focus({ preventScroll: true });
        if (window.setCursorLabel) window.setCursorLabel('View');
    }

    $('enlarged').addEventListener('click', shrink);
    addEventListener('keydown', e => {
        if ($('enlarged').hidden) return;
        if (e.key === 'Escape') shrink();
        // Close is the only control in here, so keep the focus on it.
        if (e.key === 'Tab') e.preventDefault();
    });

    // ---------- Scrolling ----------
    pages.forEach(page => {
        // Arrow keys and Page Up / Down move whichever page the mouse is on.
        page.addEventListener('pointerenter', e => {
            if (e.pointerType !== 'mouse' || document.activeElement === page) return;
            page.classList.add('by-mouse');    // no focus outline when the mouse did it
            page.focus({ preventScroll: true });
        });
        page.addEventListener('blur', () => page.classList.remove('by-mouse'));
    });

    fetch(FOLDER + 'photos.json', { cache: 'no-cache' })
        .then(r => (r.ok ? r.json() : []))
        .catch(() => [])
        .then(list => show(list.map(p => ({ ...p, small: FOLDER + p.small, large: FOLDER + p.large }))));
})();
