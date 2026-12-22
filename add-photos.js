// Add photos: add, name, reorder and remove the photos on photos.html.
//
// The site has no server, so this page saves straight to the GitHub repository with the owner's
// own key. Without a key that can write to the repository, nothing here can change the site.
// Each Publish is one commit. GitHub Pages then updates the site within a minute or two.
(() => {
    const REPO = 'noahboah285-web/Portfolio', BRANCH = 'main';
    const FOLDER = 'assets/images/photos/', LIST = FOLDER + 'photos.json';
    const API = `https://api.github.com/repos/${REPO}`;
    const LARGE = 2400, SMALL = 1000;    // longest side, in pixels
    const KEY = 'photos-github-key';

    const $ = id => document.getElementById(id);
    let key = '';
    let photos = [];          // what the list shows; new ones also carry their files
    let publishedList = '';   // photos.json as it was when loaded
    let busy = false;

    $('key-link').href = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({
        name: 'Photo gallery', description: 'Adds photos to my portfolio',
        target_name: REPO.split('/')[0], expires_in: '365', contents: 'write'
    });

    const store = {
        get() { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } },
        set(v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* private window: the key lasts until the tab closes */ } }
    };

    function say(text, bad = false) {
        $('status').textContent = text;
        $('status').classList.toggle('bad', bad);
    }

    // ---------- GitHub ----------
    async function github(path, method = 'GET', body) {
        let res;
        try {
            res = await fetch(API + path, {
                method, cache: 'no-store',
                headers: { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
                body: body && JSON.stringify(body)
            });
        } catch {
            throw new Error('Could not reach GitHub. Check your connection and try again.');
        }
        if (res.ok) return res.json();
        const error = new Error(
            res.status === 401 ? 'GitHub did not accept the key. It may have expired.'
            : res.status === 403 || res.status === 404 ? 'This key cannot change the site. Check that it has Portfolio selected and Contents set to Read and write.'
            : `GitHub returned an error (${res.status}). Try again in a minute.`);
        error.status = res.status;
        throw error;
    }

    const decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

    async function readHead() {
        const head = (await github(`/git/ref/heads/${BRANCH}`)).object.sha;
        let list = '[]\n';
        try {
            list = decode((await github(`/contents/${LIST}?ref=${head}`)).content);
        } catch (e) {
            if (e.status !== 404) throw e;
        }
        return { head, list };
    }

    // ---------- Preparing photos ----------
    // Drawing a photo onto a canvas and saving it again keeps the picture only: location, camera
    // details and everything else hidden in the file are left behind.
    function resize(bitmap, longest, quality) {
        const k = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(bitmap.width * k));
        c.height = Math.max(1, Math.round(bitmap.height * k));
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, c.width, c.height);
        return new Promise((done, fail) => c.toBlob(b => (b ? done({ blob: b, w: c.width, h: c.height }) : fail(new Error('no image'))), 'image/jpeg', quality));
    }

    function averageColour(bitmap) {
        const c = document.createElement('canvas');
        c.width = c.height = 16;
        const ctx = c.getContext('2d');
        ctx.drawImage(bitmap, 0, 0, 16, 16);
        const d = ctx.getImageData(0, 0, 16, 16).data, sum = [0, 0, 0];
        d.forEach((v, i) => { if (i % 4 < 3) sum[i % 4] += v / 256; });
        return '#' + sum.map(v => Math.min(255, Math.round(v)).toString(16).padStart(2, '0')).join('');
    }

    async function addFiles(files) {
        if (busy || !files.length) return;
        setBusy(true);
        const failed = [];
        let n = 0;
        for (const file of files) {
            say(`Preparing photo ${++n} of ${files.length}…`);
            try {
                const bitmap = await createImageBitmap(file);
                const large = await resize(bitmap, LARGE, 0.86), small = await resize(bitmap, SMALL, 0.8);
                const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`;
                photos.push({
                    small: `small/${name}`, large: `large/${name}`, w: large.w, h: large.h,
                    color: averageColour(bitmap), files: { small: small.blob, large: large.blob },
                    preview: URL.createObjectURL(small.blob)
                });
                bitmap.close();
            } catch {
                failed.push(file.name);
            }
        }
        setBusy(false);
        render();
        if (failed.length) say(`Could not read ${failed.join(', ')}. Save it as a JPEG and add it again.`, true);
    }

    // ---------- The list ----------
    // Only these fields are saved to photos.json.
    const toList = () => JSON.stringify(photos.map(({ small, large, w, h, title, color }) => ({
        small, large, w, h, ...(title && title.trim() ? { title: title.trim() } : {}), ...(color ? { color } : {})
    })), null, 2) + '\n';

    const compact = text => JSON.stringify(JSON.parse(text || '[]'));
    const changed = () => compact(toList()) !== compact(publishedList);

    function setBusy(on) {
        busy = on;
        $('editor').inert = on;
        update();
    }

    function update() {
        const fresh = photos.filter(p => p.files).length;
        $('publish').disabled = busy || !changed();
        $('forget').disabled = busy;
        if (busy) return;
        say(!changed() ? 'Everything is published.'
            : fresh ? `${fresh} new ${fresh === 1 ? 'photo' : 'photos'}, not published yet.` : 'Changes not published yet.');
    }

    function button(text, label, action, disabled = false) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.setAttribute('aria-label', label);
        b.disabled = disabled;
        b.addEventListener('click', action);
        return b;
    }

    function move(i, d) {
        [photos[i], photos[i + d]] = [photos[i + d], photos[i]];
        render();
        const row = $('photos').children[i + d].querySelectorAll('button');
        (row[d < 0 ? 0 : 1].disabled ? row[d < 0 ? 1 : 0] : row[d < 0 ? 0 : 1]).focus();
    }

    function render() {
        $('none').hidden = photos.length > 0;
        $('photos').replaceChildren(...photos.map((p, i) => {
            const li = document.createElement('li'), n = `photo ${i + 1}`;

            const img = document.createElement('img');
            img.alt = '';
            img.loading = 'lazy';
            img.src = p.preview || FOLDER + p.small;
            // Just published and not on the site yet: read it from GitHub instead.
            img.addEventListener('error', () => { img.src = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${FOLDER}${p.small}`; }, { once: true });

            const title = document.createElement('input');
            title.placeholder = 'Title (optional)';
            title.value = p.title || '';
            title.setAttribute('aria-label', `Title of ${n}`);
            title.addEventListener('input', () => { p.title = title.value; update(); });

            const row = document.createElement('div');
            row.className = 'row';
            row.append(
                button('Earlier', `Move ${n} earlier`, () => move(i, -1), i === 0),
                button('Later', `Move ${n} later`, () => move(i, 1), i === photos.length - 1),
                button('Remove', `Remove ${n}`, () => { photos.splice(i, 1); render(); })
            );
            if (p.files) {
                const tag = document.createElement('span');
                tag.className = 'new';
                tag.textContent = 'New';
                row.append(tag);
            }
            li.append(img, title, row);
            return li;
        }));
        update();
    }

    // ---------- Publishing ----------
    const base64 = blob => new Promise((done, fail) => {
        const r = new FileReader();
        r.onload = () => done(r.result.split(',')[1]);
        r.onerror = () => fail(new Error('Could not read a prepared photo.'));
        r.readAsDataURL(blob);
    });

    async function publish() {
        if (busy || !changed()) return;
        setBusy(true);
        try {
            say('Checking the site…');
            const { head, list } = await readHead();
            if (list !== publishedList) throw new Error('The gallery was changed somewhere else since you opened this page. Reload the page and make your changes again.');

            const next = toList(), before = JSON.parse(publishedList);
            const fresh = photos.filter(p => p.files), tree = [];
            let n = 0;
            for (const p of fresh) {
                say(`Uploading photo ${++n} of ${fresh.length}…`);
                p.uploaded = p.uploaded || {};    // kept, so a retry does not send it twice
                for (const size of ['small', 'large']) {
                    p.uploaded[size] = p.uploaded[size]
                        || (await github('/git/blobs', 'POST', { content: await base64(p.files[size]), encoding: 'base64' })).sha;
                    tree.push({ path: FOLDER + p[size], mode: '100644', type: 'blob', sha: p.uploaded[size] });
                }
            }
            const kept = new Set(photos.map(p => p.small));
            for (const p of before) {
                if (!kept.has(p.small)) for (const size of ['small', 'large']) tree.push({ path: FOLDER + p[size], mode: '100644', type: 'blob', sha: null });
            }
            tree.push({ path: LIST, mode: '100644', type: 'blob', content: next });

            say('Publishing…');
            const base = (await github(`/git/commits/${head}`)).tree.sha;
            const made = await github('/git/trees', 'POST', { base_tree: base, tree });
            const commit = await github('/git/commits', 'POST', { message: 'Update photo gallery', tree: made.sha, parents: [head] });
            try {
                await github(`/git/refs/heads/${BRANCH}`, 'PATCH', { sha: commit.sha, force: false });
            } catch (e) {
                throw e.status === 422 ? new Error('The site changed while publishing. Press Publish again.') : e;
            }

            publishedList = next;
            for (const p of fresh) { delete p.files; delete p.uploaded; }
            setBusy(false);
            render();
            say('Published. The site updates in a minute or two.');
        } catch (e) {
            setBusy(false);
            say(e.message, true);
        }
    }

    // ---------- Connecting ----------
    function showSetup() {
        $('setup').hidden = false;
        $('editor').hidden = true;
        $('bar').hidden = true;
    }

    async function connect(candidate) {
        key = candidate;
        $('bar').hidden = false;
        $('publish').hidden = $('forget').hidden = true;
        say('Connecting…');
        try {
            const repo = await github('');
            if (!repo.permissions || !repo.permissions.push) {
                throw Object.assign(new Error('This key cannot change the site. Check that it has Portfolio selected and Contents set to Read and write.'), { status: 403 });
            }
            const { list } = await readHead();
            photos = JSON.parse(list);
            publishedList = list;
            store.set(key);
            $('setup').hidden = true;
            $('editor').hidden = false;
            $('publish').hidden = $('forget').hidden = false;
            render();
        } catch (e) {
            if (e.status === 401) store.set('');
            showSetup();
            $('bar').hidden = false;
            say(e.message, true);
        }
    }

    $('key-form').addEventListener('submit', e => {
        e.preventDefault();
        const value = $('key').value.trim();
        $('key').value = '';
        if (value) connect(value);
    });

    $('forget').addEventListener('click', () => {
        store.set('');
        key = '';
        photos = [];
        publishedList = '';
        showSetup();
    });

    $('publish').addEventListener('click', publish);
    $('files').addEventListener('change', e => {
        const files = [...e.target.files];
        e.target.value = '';
        addFiles(files);
    });
    for (const type of ['dragover', 'dragleave', 'drop']) {
        addEventListener(type, e => {
            e.preventDefault();
            $('drop').classList.toggle('over', type === 'dragover');
            if (type === 'drop' && !$('editor').hidden) addFiles([...e.dataTransfer.files].filter(f => f.type.startsWith('image/')));
        });
    }
    addEventListener('beforeunload', e => { if (key && changed()) e.preventDefault(); });

    const saved = store.get();
    if (saved) connect(saved);
    else showSetup();
})();
