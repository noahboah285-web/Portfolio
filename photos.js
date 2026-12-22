// Photos page: every photo is cut into strips and the strips are shuffled into one wall.
// Point at a strip and its photo pulls itself back together; click it to see it full size.
//
// Photos come from assets/images/photos/photos.json, a list of:
//   { "small": "small/lake.jpg", "large": "large/lake.jpg", "w": 2400, "h": 1600,
//     "title": "Lake Louise", "color": "#64788a" }
// title and color are optional. color fills the strips until the photo has loaded.
(() => {
    const FOLDER = 'assets/images/photos/';
    const EDGE = 26;      // room left at each end for the other strips while a photo is open
    const GAP = 10;       // space around an assembled photo

    const $ = id => document.getElementById(id);
    const wall = $('wall'), canvas = $('wall-canvas'), ctx = canvas.getContext('2d');
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const touch = matchMedia('(hover: none)').matches;

    let photos = [], strips = [];
    let W = 0, H = 0, dpr = 1;
    let across = true;    // true: strips stand side by side. false (tall screens): strips are stacked.
    let active = -1;      // photo being assembled, or -1
    let open = false;     // true when the active photo is full size
    let anchor = 0;       // where along the wall the photo assembles
    let rect = null;      // target position of the assembled photo
    let frame = 0, lastTime = 0, leaveTimer = 0;

    // Same shuffle on every visit, so the wall keeps its look.
    function random(seed) {
        return () => {
            seed = (seed + 0x6d2b79f5) | 0;
            let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function shuffled(list, rnd) {
        const a = list.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(rnd() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    // Each round deals one strip of every photo, so a photo's strips spread over the whole wall.
    function cut() {
        strips = [];
        if (!photos.length) return;
        const rnd = random(7);
        const wanted = across ? 110 : 76;
        const parts = Math.max(3, Math.min(12, Math.round(wanted / photos.length)));
        const partOrder = photos.map(() => shuffled([...Array(parts).keys()], rnd));
        for (let round = 0; round < parts; round++) {
            const deal = shuffled(photos.map((_, i) => i), rnd);
            if (deal.length > 1 && strips.length && strips[strips.length - 1].photo === deal[0]) {
                deal.push(deal.shift());
            }
            for (const photo of deal) {
                strips.push({
                    photo, parts, part: partOrder[photo][round],
                    speed: 6 + rnd() * 6, phase: rnd() * 6.283,
                    pos: 0, len: 0, off: 0, thick: 0,
                    to: { pos: 0, len: 0, off: 0, thick: 0 }
                });
            }
        }
    }

    // Work out where every strip should be. "pos/len" run along the wall, "off/thick" across it.
    function aim(time) {
        const M = across ? W : H, C = across ? H : W;

        if (active < 0) {
            rect = null;
            let total = 0;
            const weights = strips.map((s, i) => {
                const wave = reduceMotion ? 0 : time * 0.00035;
                const w = 1 + 0.55 * Math.sin(i * 0.21 + wave) + 0.35 * Math.sin(s.phase + wave * 1.7);
                total += w;
                return w;
            });
            let pos = 0;
            strips.forEach((s, i) => {
                const len = weights[i] / total * M;
                Object.assign(s.to, { pos, len, off: 0, thick: C });
                pos += len;
            });
            return;
        }

        const p = photos[active];
        const roomM = open ? M - (EDGE + GAP) * 2 : M * (across ? 0.56 : 0.5);
        const roomC = open ? C : C * (across ? 0.88 : 1);
        const scale = Math.min(roomM / (across ? p.w : p.h), roomC / (across ? p.h : p.w));
        const len = (across ? p.w : p.h) * scale, thick = (across ? p.h : p.w) * scale;
        const start = open
            ? (M - len) / 2
            : Math.max(0, Math.min(M - len, anchor - len / 2));
        rect = { pos: start, len, off: (C - thick) / 2, thick };

        // Everyone else is squeezed into what is left, or right out to the ends when open.
        const others = strips.filter(s => s.photo !== active);
        const before = open ? EDGE : Math.max(0, start - GAP);
        const after = open ? EDGE : Math.max(0, M - start - len - GAP);
        const nBefore = Math.round(others.length * before / Math.max(1, before + after));
        others.forEach((s, i) => {
            const first = i < nBefore;
            const each = first ? before / nBefore : after / (others.length - nBefore);
            Object.assign(s.to, {
                pos: first ? i * each : M - after + (i - nBefore) * each,
                len: each, off: 0, thick: C
            });
        });
        for (const s of strips) {
            if (s.photo !== active) continue;
            const each = len / s.parts;
            Object.assign(s.to, { pos: start + s.part * each, len: each, off: rect.off, thick });
        }
    }

    // Draw one strip. It shows as much of the photo as fits, centred on its own slice, never stretched.
    function drawStrip(s, snap) {
        const p = photos[s.photo];
        const round = v => Math.round(v * dpr) / dpr;
        const a = snap ? round(s.pos) : s.pos;
        const len = (snap ? round(s.pos + s.len) : s.pos + s.len) - a;
        if (len <= 0 || s.thick <= 0) return;
        const x = across ? a : s.off, y = across ? s.off : a;
        const w = across ? len : s.thick, h = across ? s.thick : len;
        const img = s.photo === active && p.full ? p.full : p.img;
        if (!img) {
            ctx.fillStyle = p.color || '#d9d9d9';
            ctx.fillRect(x, y, w, h);
            return;
        }
        const iw = img.naturalWidth, ih = img.naturalHeight;
        const alongImg = across ? iw : ih, acrossImg = across ? ih : iw;
        const take = Math.min(alongImg, len / s.thick * acrossImg);
        const from = Math.max(0, Math.min(alongImg - take, (s.part + 0.5) / s.parts * alongImg - take / 2));
        if (across) ctx.drawImage(img, from, 0, take, ih, x, y, w, h);
        else ctx.drawImage(img, 0, from, iw, take, x, y, w, h);
    }

    function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        let settled = active >= 0;
        for (const s of strips) {
            if (s.photo !== active) drawStrip(s, false);
            else if (Math.abs(s.pos - s.to.pos) + Math.abs(s.len - s.to.len) + Math.abs(s.thick - s.to.thick) > 0.6) settled = false;
        }
        if (active < 0) return;
        const p = photos[active], img = p.full || p.img;
        if (settled && img) {
            // Everything has landed: draw the photo in one piece so no seams show.
            if (across) ctx.drawImage(img, rect.pos, rect.off, rect.len, rect.thick);
            else ctx.drawImage(img, rect.off, rect.pos, rect.thick, rect.len);
        } else {
            for (const s of strips) if (s.photo === active) drawStrip(s, true);
        }
    }

    function tick(time) {
        const dt = Math.min(0.05, (time - lastTime) / 1000);
        lastTime = time;
        aim(time);
        for (const s of strips) {
            const k = reduceMotion ? 1 : 1 - Math.exp(-dt * s.speed);
            for (const key of ['pos', 'len', 'off', 'thick']) s[key] += (s.to[key] - s[key]) * k;
        }
        draw();
        frame = reduceMotion ? 0 : requestAnimationFrame(tick);
    }

    // With reduced motion nothing runs on its own; redraw only when something changes.
    function refresh() {
        if (!frame) frame = requestAnimationFrame(tick);
    }

    function resize() {
        const box = wall.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const wasAcross = across, first = !W;
        W = box.width;
        H = box.height;
        dpr = Math.min(2, devicePixelRatio || 1);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        across = W >= H * 0.9;
        if (first || across !== wasAcross || !strips.length) {
            cut();
            enter();
        }
        refresh();
    }

    // Opening move: the strips grow out of the middle line.
    function enter() {
        aim(performance.now());
        for (const s of strips) {
            Object.assign(s, s.to);
            s.off = (across ? H : W) / 2;
            s.thick = 0;
        }
    }

    function describe() {
        const p = photos[active];
        $('caption').textContent = !photos.length ? ''
            : p ? p.title || ''
            : touch ? 'Slide a finger over the strips' : 'Move over the strips, click to open';
        $('count').textContent = !photos.length ? ''
            : p ? `${active + 1} / ${photos.length}`
            : `${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}`;
        document.body.classList.toggle('photo-open', open);
        // The square cursor's label says what a click will do.
        if (window.setCursorLabel) window.setCursorLabel(open ? 'Close' : 'View');
    }

    function assemble(i, at) {
        clearTimeout(leaveTimer);
        if (i !== active) {
            active = i;
            anchor = at;
        }
        describe();
        refresh();
    }

    function openPhoto(i) {
        active = i;
        open = true;
        const p = photos[i];
        if (!p.full && !p.loadingFull && p.large) {
            p.loadingFull = true;
            const img = new Image();
            img.onload = () => { p.full = img; refresh(); };
            img.onerror = () => { p.loadingFull = false; };
            img.src = p.large;
        }
        describe();
        refresh();
    }

    function scatter() {
        clearTimeout(leaveTimer);
        active = -1;
        open = false;
        canvas.classList.remove('photo-ready');
        describe();
        refresh();
    }

    function closePhoto() {
        open = false;
        anchor = (across ? W : H) / 2;
        scatter();
    }

    const step = d => openPhoto((active + d + photos.length) % photos.length);

    // Which photo is at this spot? Uses where strips are heading, so moving strips never flicker.
    function photoAt(m, c) {
        if (rect && m >= rect.pos && m <= rect.pos + rect.len) return active;
        const s = strips.find(s => s.photo !== active && m >= s.to.pos && m <= s.to.pos + s.to.len);
        return s ? s.photo : active;
    }

    const inPhoto = (m, c) => !!rect && m >= rect.pos && m <= rect.pos + rect.len && c >= rect.off && c <= rect.off + rect.thick;

    function spot(e) {
        const box = canvas.getBoundingClientRect();
        const x = e.clientX - box.left, y = e.clientY - box.top;
        return across ? [x, y] : [y, x];
    }

    let down = null;

    function follow(e) {
        const [m, c] = spot(e);
        if (!open) {
            const i = photoAt(m, c);
            if (i >= 0) assemble(i, m);
        }
        canvas.classList.toggle('photo-ready', active >= 0);
    }

    canvas.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const [m, c] = spot(e);
        down = { x: e.clientX, y: e.clientY, moved: 0, ready: !open && active >= 0 && inPhoto(m, c) };
        if (e.pointerType !== 'mouse') {
            canvas.setPointerCapture(e.pointerId);
            follow(e);
        }
    });

    canvas.addEventListener('pointermove', e => {
        if (down) down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x, e.clientY - down.y));
        if (e.pointerType === 'mouse' || down) follow(e);
    });

    canvas.addEventListener('pointerup', e => {
        if (!down) return;
        const { x, moved, ready } = down;
        const dx = e.clientX - x;
        down = null;
        if (open) {
            if (e.pointerType !== 'mouse' && Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
            else if (moved < 10) closePhoto();
            return;
        }
        // A mouse has already assembled the photo by hovering. On touch the first tap assembles, the second opens.
        if (moved < 10 && active >= 0 && (e.pointerType === 'mouse' || ready)) openPhoto(active);
    });

    canvas.addEventListener('pointercancel', () => { down = null; });

    canvas.addEventListener('pointerleave', e => {
        if (e.pointerType !== 'mouse' || open) return;
        down = null;
        leaveTimer = setTimeout(scatter, 250);
    });

    $('prev').addEventListener('click', () => step(-1));
    $('next').addEventListener('click', () => step(1));
    $('close').addEventListener('click', closePhoto);

    addEventListener('keydown', e => {
        if (!photos.length) return;
        if (e.key === 'Escape' && active >= 0) closePhoto();
        else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            const d = e.key === 'ArrowRight' ? 1 : -1;
            if (open) step(d);
            else assemble(active < 0 ? 0 : (active + d + photos.length) % photos.length, (across ? W : H) / 2);
        } else if (e.key === 'Enter' && !open && active >= 0 && e.target === document.body) openPhoto(active);
    });

    // Load a list of photos and rebuild the wall.
    function show(list) {
        photos = list.map(p => ({ ...p }));
        active = -1;
        open = false;
        $('wall-empty').hidden = photos.length > 0;
        $('photo-keys').replaceChildren(...photos.map((p, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = p.title || `Photo ${i + 1}`;
            b.addEventListener('focus', () => { if (!open) assemble(i, (across ? W : H) * (i + 0.5) / photos.length); });
            b.addEventListener('click', () => openPhoto(i));
            return b;
        }));
        photos.forEach(p => {
            const img = new Image();
            img.onload = () => { p.img = img; refresh(); };
            img.src = p.small;
        });
        strips = [];
        describe();
        resize();
    }

    new ResizeObserver(resize).observe(wall);

    fetch(FOLDER + 'photos.json', { cache: 'no-cache' })
        .then(r => (r.ok ? r.json() : []))
        .catch(() => [])
        .then(list => show(list.map(p => ({ ...p, small: FOLDER + p.small, large: FOLDER + p.large }))));
})();
