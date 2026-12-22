// Photos page: an open book. The left and right pages scroll separately.
//
// Photos come from assets/images/photos/photos.json, in this order:
//   { "small": "small/lake.jpg", "large": "large/lake.jpg", "w": 2400, "h": 1600,
//     "title": "Lake Louise", "color": "#64788a" }
// "small" is at most 1000px on its longest side. title and color are optional.
// color fills the space until the photo has loaded.
(() => {
    const FOLDER = 'assets/images/photos/';
    const SHEET_EVERY = 3;    // a coloured sheet after this many photos on a page. 0 for none.

    const $ = id => document.getElementById(id);
    const pages = [$('page-left'), $('page-right')];
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- Coloured sheets ----------
    const BLUE = '#2450a4', RED = '#d8432b', YELLOW = '#eeb01f', CREAM = '#efe8d8', GREEN = '#1f6b4a', PINK = '#e9a3b0';

    // Shapes are drawn in a 200 x 200 box centred on 0,0.
    const ring = (n, draw, offset = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(i + offset) * 360 / n})">${draw}</g>`).join('');
    const dot = (r, fill) => `<circle r="${r}" fill="${fill}"/>`;
    const petal = (len, wide, fill) => `<path d="M0 0C${-wide} ${-len * 0.45} ${-wide * 0.7} ${-len * 0.8} 0 ${-len}C${wide * 0.7} ${-len * 0.8} ${wide} ${-len * 0.45} 0 0" fill="${fill}"/>`;
    const SHEETS = [
        { paper: BLUE, art: ring(4, `<path d="M0 0V-96A96 96 0 0 1 96 0Z" fill="${CREAM}"/><path d="M0 0V-64A64 64 0 0 1 64 0Z" fill="${RED}"/><path d="M0 0V-32A32 32 0 0 1 32 0Z" fill="${YELLOW}"/>`) + ring(2, `<path d="M0 0V-96A96 96 0 0 1 96 0Z" fill="${PINK}"/>`) },
        { paper: RED, art: ring(16, `<path d="M-9 -56L0 -98L9 -56Z" fill="${CREAM}"/>`) + dot(50, YELLOW) + `<path d="M-50 0A50 50 0 0 0 50 0Z" fill="${BLUE}"/>` },
        { paper: YELLOW, art: ring(12, petal(98, 24, GREEN)) + ring(12, petal(66, 18, PINK), 0.5) + dot(24, CREAM) },
        { paper: GREEN, art: ring(6, `<circle cy="-60" r="36" fill="${PINK}"/>`) + ring(6, `<circle cy="-60" r="15" fill="${RED}"/>`) + dot(34, CREAM) + dot(14, GREEN) },
        { paper: PINK, art: ring(8, petal(98, 30, BLUE)) + ring(8, `<circle cy="-62" r="9" fill="${CREAM}"/>`) + dot(26, RED) }
    ];
    let sheetCount = 0;

    function sheet() {
        const { paper, art } = SHEETS[sheetCount++ % SHEETS.length];
        const el = document.createElement('div');
        el.className = 'sheet';
        el.style.background = paper;
        el.setAttribute('aria-hidden', 'true');
        el.innerHTML = `<svg viewBox="-100 -100 200 200">${art}</svg>`;
        return el;
    }

    // ---------- Photos ----------
    function print(p, number) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'print';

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
            img.sizes = '(max-aspect-ratio: 9/10) 100vw, 50vw';
            img.srcset = `${encodeURI(p.small)} ${smallWidth}w, ${encodeURI(p.large)} ${p.w}w`;
        }
        img.src = p.small;
        el.append(img);

        if (p.title) {
            const caption = document.createElement('span');
            caption.textContent = p.title;
            el.append(caption);
        }
        el.addEventListener('click', () => enlarge(p, el));
        return el;
    }

    // Each photo goes on whichever page is shorter so far, so both pages last about as long.
    function show(list) {
        pages.forEach(page => { page.replaceChildren(); page.scrollTop = 0; });
        sheetCount = 0;
        $('book-empty').hidden = list.length > 0;

        const length = [1, 0], photos = [0, 0];
        pages[0].append(sheet());
        list.forEach((p, i) => {
            const side = length[0] < length[1] ? 0 : 1;
            const wanted = side === 0 ? 0 : 2;    // the two pages change colour at different moments
            if (SHEET_EVERY && photos[side] && photos[side] % SHEET_EVERY === wanted) {
                pages[side].append(sheet());
                length[side] += 1;
            }
            pages[side].append(print(p, i + 1));
            length[side] += p.h / p.w;
            photos[side]++;
        });
    }

    // ---------- One photo, large ----------
    let openedFrom = null;

    function enlarge(p, from) {
        openedFrom = from;
        $('enlarged-img').src = p.large || p.small;
        $('enlarged-img').alt = p.title || '';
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
        // The cut-out shapes turn as their page moves.
        if (!reduceMotion) {
            page.addEventListener('scroll', () => {
                page.style.setProperty('--turn', `${page.scrollTop * 0.12}deg`);
            }, { passive: true });
        }
    });

    fetch(FOLDER + 'photos.json', { cache: 'no-cache' })
        .then(r => (r.ok ? r.json() : []))
        .catch(() => [])
        .then(list => show(list.map(p => ({ ...p, small: FOLDER + p.small, large: FOLDER + p.large }))));
})();
