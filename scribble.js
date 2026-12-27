// Pen underline: hovering clickable text draws a scribbled line under it, across and then
// back again. It comes out a little different every time. Mouse and keyboard focus only.
(() => {
    const SPEED = 480;       // ms for a word or two; longer text takes a little longer
    const THICKNESS = 0.062; // pen width, as a share of the text size

    // Links and buttons, plus the labels on the All Work wall (hovering the picture counts).
    const TARGETS = '.piece, a, button';
    // 부산 on the photo gallery is a secret, so it gives nothing away.
    const SKIP = '#busan, .print';

    const SVG = 'http://www.w3.org/2000/svg';
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const rand = (a, b) => a + Math.random() * (b - a);

    // A smooth curve through a few hand-placed points
    function curve(p, n = 14) {
        const out = [];
        for (let i = 0; i < p.length - 1; i++) {
            const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
            for (let k = 0; k < n; k++) {
                const t = k / n, t2 = t * t, t3 = t2 * t;
                out.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t
                    + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
            }
        }
        out.push(p[p.length - 1]);
        return out;
    }

    // One nearly straight pass of the pen. f is the text size.
    function pass(x0, x1, y0, y1, f) {
        const n = Math.max(3, Math.round(Math.abs(x1 - x0) / (f * 1.6))), bow = rand(-0.07, 0.1) * f;
        return Array.from({ length: n + 1 }, (_, i) => {
            const t = i / n;
            return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bow + rand(-0.032, 0.032) * f];
        });
    }

    // The whole mark for a line of text w wide: across, round the corner, most of the way back
    const doubleBack = (w, f) => curve([
        ...pass(-0.04 * f, w + 0.02 * f, 0.08 * f, 0.02 * f, f),
        [w + 0.12 * f, 0.08 * f],
        ...pass(w - 0.04 * f, w * rand(0.1, 0.24), 0.18 * f, rand(0.25, 0.32) * f, f)
    ]);

    // Where the words are on screen, one box per line. Footnote numbers and a closing comma are left out.
    function textLines(el) {
        const lines = [], range = document.createRange();
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let node; (node = walker.nextNode());) {
            if (node.parentElement.closest('sup')) continue;
            const start = node.data.search(/\S/), end = node.data.replace(/[\s,]+$/, '').length;
            if (start < 0 || end <= start) continue;
            range.setStart(node, start);
            range.setEnd(node, end);
            for (const r of range.getClientRects()) {
                if (!r.width) continue;
                const line = lines.find(l => Math.abs(l.bottom - r.bottom) < r.height / 2);
                if (line) {
                    line.left = Math.min(line.left, r.left);
                    line.right = Math.max(line.right, r.right);
                } else lines.push({ left: r.left, right: r.right, bottom: r.bottom, height: r.height });
            }
        }
        return lines;
    }

    function erase(mark) {
        mark.el.style.textDecoration = '';
        mark.svg.style.opacity = 0;
        mark.gone = true;
        setTimeout(() => mark.svg.remove(), 200);
    }

    function draw(el) {
        const style = getComputedStyle(el), f = parseFloat(style.fontSize);
        const svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('width', 1);
        svg.setAttribute('height', 1);
        svg.setAttribute('aria-hidden', 'true');
        svg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;pointer-events:none;'
            + 'fill:none;stroke:currentColor;stroke-linecap:round;transition:opacity 0.18s';
        if (style.position === 'static') el.style.position = 'relative';
        el.style.textDecoration = 'none'; // the pen replaces any ordinary underline
        el.append(svg);

        // Measured against the svg itself, so it works at any zoom of the wall.
        const origin = svg.getBoundingClientRect(), zoom = origin.width || 1;
        const segments = [];
        let width = 0;
        for (const line of textLines(el)) {
            const x = (line.left - origin.left) / zoom, w = (line.right - line.left) / zoom;
            const y = (line.bottom - line.height * 0.2 - origin.top) / zoom + f * 0.11; // just under the letters
            const points = doubleBack(w, f), last = points.length - 1, phase = rand(0, 6);
            width += w;
            for (let i = 0; i < last; i++) {
                const t = i / last, [ax, ay] = points[i], [bx, by] = points[i + 1];
                // The pen lands, presses more and less along the way, then lifts off.
                const press = (0.82 + 0.2 * Math.sin(t * 7 + phase) + 0.08 * Math.sin(t * 23 + phase))
                    * Math.min(1, 0.55 + t * 9) * Math.min(1, 0.35 + (1 - t) * 7);
                segments.push({
                    d: `M${(x + ax).toFixed(2)} ${(y + ay).toFixed(2)}L${(x + bx).toFixed(2)} ${(y + by).toFixed(2)}`,
                    size: Math.max(1.05, f * THICKNESS) * press,
                    length: Math.hypot(bx - ax, by - ay)
                });
            }
        }

        const mark = { el, svg, gone: false };
        const total = segments.reduce((sum, s) => sum + s.length, 0);
        const time = calm.matches ? 0 : SPEED * Math.min(1.35, 0.7 + width / (f * 18));
        let i = 0, drawn = 0, start;
        const step = now => {
            if (mark.gone) return;
            start ??= now;
            const k = time ? Math.min(1, (now - start) / time) : 1;
            const eased = 0.2 * k + 0.8 * (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k));
            while (i < segments.length && (k === 1 || drawn < total * eased)) {
                const s = segments[i++], path = document.createElementNS(SVG, 'path');
                path.setAttribute('d', s.d);
                path.setAttribute('stroke-width', s.size.toFixed(2));
                svg.append(path);
                drawn += s.length;
            }
            if (i < segments.length) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        return mark;
    }

    // The text to underline for whatever is under the pointer, or null
    function textFor(node) {
        const target = node instanceof Element && node.closest(TARGETS);
        if (!target || target.matches(SKIP)) return null;
        let el = target.matches('.piece') ? target.querySelector('.wall-label b') : target;
        // A heading inside a link has its own size and colour, so the pen follows the heading.
        const heading = el && el.querySelector('h1, h2, h3');
        if (heading) el = heading;
        return el && /\p{L}/u.test(el.textContent) ? el : null;
    }

    let current = null;
    function underline(el) {
        if (el === (current && current.el)) return;
        if (current) erase(current);
        current = el ? draw(el) : null;
    }

    document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') underline(textFor(e.target)); });
    document.documentElement.addEventListener('pointerleave', () => underline(null));
    document.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) underline(textFor(e.target)); });
    document.addEventListener('focusout', () => underline(null));
})();
