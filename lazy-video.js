// Loads and plays a video only when it is on screen or about to be, and pauses it when it is not.
// Use it on a looping clip by writing data-lazy and preload="none" in place of autoplay.
// Clips inside a hidden tab count as off screen, so they wait until the tab is opened.
(() => {
    const watcher = new IntersectionObserver(entries => {
        entries.forEach(({ target, isIntersecting }) => {
            if (isIntersecting) target.play().catch(() => {});
            else target.pause();
        });
    }, { rootMargin: '50% 0px' });    // start half a screen early
    document.querySelectorAll('video[data-lazy]').forEach(video => watcher.observe(video));
})();
