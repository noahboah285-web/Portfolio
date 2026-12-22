// Photos page: one photo is whole, and every other photo waits beside it cut into thin strips.
// Scroll, drag, swipe, or use the arrow keys and the photo falls into strips while the next one
// comes together. Click any strip to jump to that photo.
//
// Photos come from assets/images/photos/photos.json, shown in this order:
//   { "small": "small/lake.jpg", "large": "large/lake.jpg", "w": 2400, "h": 1600,
//     "title": "Lake Louise", "color": "#64788a" }
// title and color are optional. color fills the strips until the photo has loaded.
(() => {
    const FOLDER = 'assets/images/photos/';
    const GAP = 10;               // space on each side of the whole photo
    const WHEEL_PER_PHOTO = 500;  // scroll distance that moves one photo

    const $ = id => document.getElementById(id);
    const wall = $('wall'), canvas = $('wall-canvas'), ctx = canvas.getContext('2d');
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const touch = matchMedia('(hover: none)').matches;

    let photos = [], strips = [];
    let W = 0, H = 0, dpr = 1;
    let across = true;            // true: strips stand side by side. false (tall screens): stacked.
    let pos = 0, goal = 0;        // where we are and where we are heading; 2.5 is halfway from photo 2 to 3
    let shown = -1;               // photo named in the caption
    let grow = 0;                 // opening animation, 0 to 1
    let frame = 0, lastTime = 0, snapTimer = 0;

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const smooth = t => t * t * (3 - 2 * t);
    const last = () => photos.length - 1;

    // Same shuffle on every visit, so the wall keeps its look.
    function random(seed) {
        return () => {
            seed = (seed + 0x6d2b79f5) | 0;
            let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    // Photos keep their order. Inside each photo the strips are shuffled.
    function cut() {
        const rnd = random(7);
        const parts = clamp(Math.round(160 / Math.max(1, photos.length)), 5, 11);
        strips = photos.flatMap((_, photo) => {
            const slots = [...Array(parts).keys()];
            for (let i = parts - 1; i > 0; i--) {
                const j = Math.floor(rnd() * (i + 1));
                [slots[i], slots[j]] = [slots[j], slots[i]];
            }
            return slots.map((slot, part) => ({ photo, part, parts, slot, late: rnd() }));
        });
    }

    // The layout when photo k is whole. Photos further away get thinner strips.
    function layout(k) {
        const M = across ? W : H, C = across ? H : W;
        const p = photos[k];
        const scale = Math.min(M * 0.72 / (across ? p.w : p.h), C / (across ? p.h : p.w));
        const len = (across ? p.w : p.h) * scale, thick = (across ? p.h : p.w) * scale;
        const weight = photos.map((_, i) => (i === k ? 0 : 1 / Math.pow(Math.abs(i - k), 0.8)));
        const left = weight.slice(0, k).reduce((a, b) => a + b, 0);
        const right = weight.slice(k + 1).reduce((a, b) => a + b, 0);
        const gaps = (left ? GAP : 0) + (right ? GAP : 0);
        const unit = left + right ? (M - len - gaps) / (left + right) : 0;
        const start = left + right ? left * unit + (left ? GAP : 0) : (M - len) / 2;

        const size = photos.map((_, i) => (i === k ? len : weight[i] * unit));
        const from = [];
        let at = 0;
        photos.forEach((_, i) => {
            if (i === k) at = start;
            from.push(at);
            at += size[i];
            if (i === k) at += GAP;
        });
        return { k, from, size, len, thick, off: (C - thick) / 2, C };
    }

    function place(s, l) {
        const whole = s.photo === l.k, each = l.size[s.photo] / s.parts;
        return {
            pos: l.from[s.photo] + (whole ? s.part : s.slot) * each,
            len: each,
            off: whole ? l.off : 0,
            thick: whole ? l.thick : l.C
        };
    }

    const picture = p => p.full || p.img;

    // Draw one strip. It shows as much of the photo as fits, centred on its own slice, never stretched.
    function drawStrip(s, r) {
        const p = photos[s.photo];
        const g = grow >= 1 ? 1 : smooth(clamp(grow * 1.8 - s.late * 0.8, 0, 1));
        const thick = r.thick * g, off = r.off + (r.thick - thick) / 2;
        const a = Math.round(r.pos * dpr) / dpr, b = Math.round((r.pos + r.len) * dpr) / dpr;
        const len = Math.max(b - a, 1 / dpr);
        if (thick <= 0) return;
        const x = across ? a : off, y = across ? off : a;
        const w = across ? len : thick, h = across ? thick : len;
        const img = picture(p);
        if (!img) {
            ctx.fillStyle = p.color || '#d9d9d9';
            ctx.fillRect(x, y, w, h);
            return;
        }
        const iw = img.naturalWidth, ih = img.naturalHeight;
        const alongImg = across ? iw : ih, acrossImg = across ? ih : iw;
        const take = Math.min(alongImg, len / r.thick * acrossImg);
        const from = clamp((s.part + 0.5) / s.parts * alongImg - take / 2, 0, alongImg - take);
        if (across) ctx.drawImage(img, from, 0, take, ih, x, y, w, h);
        else ctx.drawImage(img, 0, from, iw, take, x, y, w, h);
    }

    function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        if (!photos.length) return;

        const here = reduceMotion ? Math.round(pos) : pos;
        const k = clamp(Math.floor(here), 0, last()), t = here - k;
        const a = layout(k), b = t > 0 && k < last() ? layout(k + 1) : null;
        const moving = [];
        for (const s of strips) {
            const near = s.photo === k || s.photo === k + 1;
            let r = place(s, a);
            if (b) {
                // The two photos changing places let go of their strips one by one.
                const f = smooth(near ? clamp(t * 1.5 - s.late * 0.5, 0, 1) : t);
                const to = place(s, b);
                for (const key in r) r[key] += (to[key] - r[key]) * f;
            }
            if (near) moving.push([s, r]);
            else drawStrip(s, r);
        }
        const img = picture(photos[k]);
        for (const [s, r] of moving) {
            if (!b && grow >= 1 && img && s.photo === k) continue;
            drawStrip(s, r);
        }
        if (!b && grow >= 1 && img) {
            // At rest the photo is drawn in one piece so no seams show.
            if (across) ctx.drawImage(img, a.from[k], a.off, a.len, a.thick);
            else ctx.drawImage(img, a.off, a.from[k], a.thick, a.len);
        }
    }

    function tick(time) {
        const dt = clamp((time - lastTime) / 1000, 0, 0.05);
        lastTime = time;
        grow = reduceMotion ? 1 : Math.min(1, grow + dt / 1.1);
        pos += (goal - pos) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 8));
        if (Math.abs(goal - pos) < 0.002) pos = goal;
        describe();
        draw();
        frame = pos !== goal || grow < 1 ? requestAnimationFrame(tick) : 0;
    }

    // Nothing runs while the wall is still.
    function refresh() {
        if (frame) return;
        lastTime = performance.now();
        frame = requestAnimationFrame(tick);
    }

    function describe() {
        const i = clamp(Math.round(goal), 0, Math.max(0, last()));
        if (i === shown || !photos.length) return;
        shown = i;
        $('caption').textContent = photos[i].title || '';
        $('count').textContent = `${i + 1} / ${photos.length}`;
        $('prev').disabled = i === 0;
        $('next').disabled = i === last();
        [i, i + 1, i - 1].forEach(loadLarge);
    }

    function loadLarge(i) {
        const p = photos[i];
        if (!p || !p.large || p.asked) return;
        p.asked = true;
        const img = new Image();
        img.onload = () => { p.full = img; refresh(); };
        img.src = p.large;
    }

    function go(i) {
        clearTimeout(snapTimer);
        goal = clamp(i, 0, Math.max(0, last()));
        refresh();
    }

    const step = d => go(Math.round(goal) + d);

    // Free movement from a scroll or a drag. Once it stops, finish on the photo it was heading for.
    let restedAt = 0;
    function nudge(amount) {
        goal = clamp(goal + amount, 0, Math.max(0, last()));
        refresh();
    }
    function settle() {
        const moved = goal - restedAt;
        const target = moved > 0.08 ? Math.ceil(goal - 0.08) : moved < -0.08 ? Math.floor(goal + 0.08) : Math.round(restedAt);
        go(target);
        restedAt = goal;
    }

    wall.addEventListener('wheel', e => {
        if (e.ctrlKey) return;    // leave browser zoom alone
        e.preventDefault();
        const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (!snapTimer) restedAt = Math.round(goal);
        nudge(d * (e.deltaMode ? 33 : 1) / WHEEL_PER_PHOTO);
        clearTimeout(snapTimer);
        snapTimer = setTimeout(() => { snapTimer = 0; settle(); }, 140);
    }, { passive: false });

    // Which photo is under the pointer?
    function photoAt(e) {
        if (!photos.length) return -1;
        const box = canvas.getBoundingClientRect();
        const m = across ? e.clientX - box.left : e.clientY - box.top;
        const l = layout(clamp(Math.round(pos), 0, last()));
        return photos.findIndex((_, i) => m >= l.from[i] && m <= l.from[i] + l.size[i]);
    }

    let down = null;

    canvas.addEventListener('pointerdown', e => {
        if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
        canvas.setPointerCapture(e.pointerId);
        clearTimeout(snapTimer);
        snapTimer = 0;
        restedAt = Math.round(goal);
        down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: 0 };
    });

    canvas.addEventListener('pointermove', e => {
        if (!down) {
            const i = photoAt(e), current = Math.round(goal);
            canvas.classList.toggle('photo-ready', i >= 0 && !(i === current && current === last()));
            // The square cursor's label says what a click will do.
            if (window.setCursorLabel) window.setCursorLabel(i === current ? 'Next' : 'View');
            return;
        }
        if (!e.isPrimary) return;
        down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x, e.clientY - down.y));
        const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
        down.lx = e.clientX;
        down.ly = e.clientY;
        // On a phone the wall runs downwards, but a sideways swipe works too.
        const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
        if (down.moved > 6) nudge(-d / ((across ? W : H) * 0.4));
    });

    canvas.addEventListener('pointerup', e => {
        if (!down || !e.isPrimary) return;
        const click = down.moved <= 6;
        down = null;
        if (!click) return settle();
        const i = photoAt(e);
        if (i === Math.round(goal)) step(1);
        else if (i >= 0) go(i);
    });

    canvas.addEventListener('pointercancel', () => {
        if (down) settle();
        down = null;
    });

    $('prev').addEventListener('click', () => step(-1));
    $('next').addEventListener('click', () => step(1));

    addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const onButton = e.target.closest && e.target.closest('a, button');
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') step(1);
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') step(-1);
        else if (e.key === ' ' && !onButton) step(e.shiftKey ? -1 : 1);
        else if (e.key === 'Home') go(0);
        else if (e.key === 'End') go(last());
        else return;
        e.preventDefault();
    });

    function resize() {
        const box = wall.getBoundingClientRect();
        if (!box.width || !box.height) return;
        W = box.width;
        H = box.height;
        dpr = Math.min(2, devicePixelRatio || 1);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        across = W >= H * 0.9;
        draw();
        refresh();
    }

    // Load a list of photos and rebuild the wall.
    function show(list) {
        photos = list.map(p => ({ ...p }));
        pos = goal = grow = 0;
        shown = -1;
        document.body.classList.toggle('has-photos', photos.length > 0);
        $('wall-empty').hidden = photos.length > 0;
        $('hint').textContent = touch ? 'Swipe to go through' : 'Scroll, drag or use the arrow keys';
        photos.forEach(p => {
            const img = new Image();
            img.onload = () => { p.img = img; refresh(); };
            img.src = p.small;
        });
        cut();
        resize();
    }

    new ResizeObserver(resize).observe(wall);

    fetch(FOLDER + 'photos.json', { cache: 'no-cache' })
        .then(r => (r.ok ? r.json() : []))
        .catch(() => [])
        .then(list => show(list.map(p => ({ ...p, small: FOLDER + p.small, large: FOLDER + p.large }))));
})();
