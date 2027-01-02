// Her, Between Brothers and Angel: a silent loop plays until the visitor presses Play, then the full
// film takes over the window with sound. The Play link's address says which film: a YouTube link opens
// YouTube's player in the page, and anything else is a video file played here.
(() => {
    const film = document.querySelector('.film');
    const video = film.querySelector('video');
    const play = film.querySelector('.play');
    const youtube = play.href.match(/youtube\.com\/watch\?v=([\w-]+)/);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!calm) video.play().catch(() => {});

    play.addEventListener('click', e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        film.classList.add('playing');
        if (youtube) playYouTube(youtube[1]);
        else playFile();
    });

    function playYouTube(id) {
        const frame = document.createElement('iframe');
        frame.src = `https://www.youtube.com/embed/${id}?autoplay=1`;
        frame.title = document.querySelector('h1').textContent;
        frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        video.remove();
        film.append(frame);
        frame.focus();
    }

    function playFile() {
        const root = document.documentElement;
        const bar = film.querySelector('.bar');
        const [toggle, full] = bar.querySelectorAll('button');
        const seek = bar.querySelector('input');
        const time = bar.querySelector('.time');
        const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
        const flip = () => { if (video.paused) video.play().catch(() => {}); else video.pause(); };
        let dragging = false, timer;

        // The controls leave when nothing moves, and come back when something does
        function wake() {
            root.classList.remove('idle');
            clearTimeout(timer);
            timer = setTimeout(() => { if (!video.paused && !dragging) root.classList.add('idle'); }, 2200);
        }
        function show(t) {
            const at = t / video.duration;
            seek.value = at * 1000;
            seek.style.setProperty('--at', at * 100 + '%');
            time.textContent = `${clock(t)} / ${clock(video.duration)}`;
        }

        video.addEventListener('timeupdate', () => { if (video.duration && !dragging) show(video.currentTime); });
        ['play', 'pause'].forEach(e => video.addEventListener(e, () => {
            toggle.textContent = video.paused ? 'Play' : 'Pause';
            wake();
        }));
        seek.addEventListener('input', () => { dragging = true; if (video.duration) show(seek.value / 1000 * video.duration); });
        seek.addEventListener('change', () => { dragging = false; if (video.duration) video.currentTime = seek.value / 1000 * video.duration; wake(); });
        toggle.addEventListener('click', flip);
        // On a touch screen the first tap only brings the controls back
        let asleep = false;
        video.addEventListener('pointerdown', () => { asleep = root.classList.contains('idle'); }, true);
        video.addEventListener('click', e => { if (e.pointerType !== 'touch' || !asleep) flip(); });
        full.addEventListener('click', () => {
            if (document.fullscreenElement) document.exitFullscreen();
            else if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
            else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();    // iPhone
        });
        document.addEventListener('fullscreenchange', () => { full.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });
        addEventListener('keydown', e => {
            if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); flip(); }
        });
        ['pointermove', 'pointerup', 'keydown', 'focusin'].forEach(e => addEventListener(e, wake));

        video.src = innerWidth <= 850 ? play.dataset.phone : play.href;     // phones get a lighter copy
        video.loop = false;
        video.muted = false;
        bar.hidden = false;
        video.play().catch(() => {});
        toggle.focus({ preventScroll: true });
    }
})();
