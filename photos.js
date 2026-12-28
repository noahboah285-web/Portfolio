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
            img.sizes = half ? '(max-width: 760px) 100vw, (max-aspect-ratio: 9/10) 62vw, 25vw' : '(max-width: 760px) 100vw, (max-aspect-ratio: 9/10) 100vw, 50vw';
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
            const el = print(p, i + 1, layouts[place % layouts.length]);
            el.style.order = i;    // phones show both pages as one list (photos-style.css)
            pages[side].append(el);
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

    // ---------- Hidden video ----------
    // One click on 부산 plays it, with sound. It closes itself at the end.
    function playClip() {
        const video = $('clip-video');
        $('clip').hidden = false;
        $('clip-close').focus({ preventScroll: true });
        if (window.setCursorLabel) window.setCursorLabel('Close');
        video.currentTime = 0;
        // Refused with sound (some phone settings): play it silently instead.
        video.muted = false;
        video.play().catch(e => {
            if (e.name !== 'NotAllowedError' || $('clip').hidden) return;
            video.muted = true;
            video.play().catch(() => {});
        });
    }

    function closeClip() {
        if ($('clip').hidden) return;
        $('clip-video').pause();
        $('clip').hidden = true;
        $('busan').focus({ preventScroll: true });
        if (window.setCursorLabel) window.setCursorLabel('View');
    }

    $('busan').addEventListener('click', playClip);
    $('clip').addEventListener('click', closeClip);
    $('clip-video').addEventListener('ended', closeClip);
    addEventListener('keydown', e => {
        if ($('clip').hidden) return;
        if (e.key === 'Escape') closeClip();
        if (e.key === 'Tab') e.preventDefault();
    });

    // ---------- Scrolling ----------
    // The small text at the top is black on white paper and light photos, white on dark photos.
    const labels = [...document.querySelectorAll('.header > *')];
    const GRID = 24;
    const tones = new WeakMap();    // photo -> brightness of each cell in a GRID x GRID map

    function brightness(img, across, down) {
        if (!img.complete || !img.naturalWidth) return 1;
        if (!tones.has(img)) {
            const c = document.createElement('canvas');
            c.width = c.height = GRID;
            const ctx = c.getContext('2d');
            let map = null;
            try {
                ctx.drawImage(img, 0, 0, GRID, GRID);
                const d = ctx.getImageData(0, 0, GRID, GRID).data;
                map = Array.from({ length: GRID * GRID }, (_, i) => (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255);
            } catch { /* The browser will not let us read this photo: use its average colour below. */ }
            tones.set(img, map);
        }
        const map = tones.get(img);
        const cell = v => Math.max(0, Math.min(GRID - 1, Math.floor(v * GRID)));
        if (map) return map[cell(down) * GRID + cell(across)];
        const rgb = (img.style.backgroundColor.match(/\d+/g) || [255, 255, 255]).map(Number);
        return (rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11) / 255;
    }

    function colourLabels() {
        for (const label of labels) {
            const box = label.getBoundingClientRect();
            const y = 18, spots = 7;
            let light = 0;    // average along the length of the text
            for (let i = 0; i < spots; i++) {
                const x = box.left + box.width * (i + 0.5) / spots;
                const under = document.elementsFromPoint(x, y).find(el => el.classList.contains('print'));
                if (!under) { light += 1 / spots; continue; }
                const img = under.firstElementChild, r = img.getBoundingClientRect();
                // Full-page photos are cropped to fit, so find the spot on the whole photo.
                const nw = img.naturalWidth || 1, nh = img.naturalHeight || 1;
                const scale = Math.max(r.width / nw, r.height / nh), w = nw * scale, h = nh * scale;
                light += brightness(img, (x - r.left + (w - r.width) / 2) / w, (y - r.top + (h - r.height) / 2) / h) / spots;
            }
            label.style.color = light < 0.45 ? '#ffffff' : '#111111';
        }
    }

    let queued = false;
    function queueLabels() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; colourLabels(); });
    }
    addEventListener('resize', queueLabels);

    pages.forEach(page => {
        page.addEventListener('scroll', queueLabels, { passive: true });
        page.addEventListener('load', queueLabels, true);    // photos finishing loading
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
