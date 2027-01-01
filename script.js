/* Page behaviour: microphone, things arriving, navigation, journal, contribution graph.
   The 3D objects are in scene/ and read window.voice and window.contributions. */
const $ = id => document.getElementById(id);

// Refreshing always starts from the top of the page, unless a journal entry is open
history.scrollRestoration = 'manual';
if (performance.getEntriesByType('navigation')[0]?.type === 'reload' && !location.hash.startsWith('#blog')) {
    history.replaceState(null, '', location.pathname + location.search);
}

function escapeHTML(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/* ===================== MICROPHONE =====================
   Audio is measured in the browser and never recorded or sent. The letters and
   the 3D objects read window.voice. */
(function initVoice() {
    const button = $('mic');
    const note = $('mic-note');
    const BANDS = 16;
    const restText = note.textContent;
    window.voice = { level: 0, bands: new Float32Array(BANDS), on: false };
    let stream, context, raf;

    function stop() {
        cancelAnimationFrame(raf);
        if (stream) stream.getTracks().forEach(track => track.stop());
        if (context) context.close();
        stream = context = null;
        window.voice.on = false;
        window.voice.level = 0;
        window.voice.bands.fill(0);
        button.setAttribute('aria-pressed', 'false');
        button.textContent = 'Talk to it';
        note.textContent = restText;
    }

    async function start() {
        button.disabled = true;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            context = new AudioContext();
            const analyser = context.createAnalyser();
            analyser.fftSize = 1024;
            analyser.smoothingTimeConstant = 0.75;
            context.createMediaStreamSource(stream).connect(analyser);
            const data = new Uint8Array(analyser.frequencyBinCount);
            // Speech sits below about 5 kHz, so spread the bands over that range
            const top = Math.min(data.length, Math.round(5000 / (context.sampleRate / analyser.fftSize)));
            const edge = i => Math.floor(Math.pow(i / BANDS, 1.6) * top);
            window.voice.on = true;
            (function read() {
                analyser.getByteFrequencyData(data);
                let sum = 0;
                for (let i = 0; i < BANDS; i++) {
                    const a = edge(i), b = Math.max(a + 1, edge(i + 1));
                    let v = 0;
                    for (let k = a; k < b; k++) v += data[k];
                    v = Math.max(0, v / (b - a) / 255 - 0.22) * 1.25;
                    window.voice.bands[i] = v;
                    sum += v;
                }
                window.voice.level = sum / BANDS;
                raf = requestAnimationFrame(read);
            })();
            button.setAttribute('aria-pressed', 'true');
            button.textContent = 'Stop listening';
            note.textContent = 'Listening. Say your name.';
        } catch (err) {
            stop();
            note.textContent = err && err.name === 'NotAllowedError'
                ? 'Microphone access is blocked. Allow it in your browser to try this.'
                : 'No microphone found on this device.';
        }
        button.disabled = false;
    }
    button.addEventListener('click', () => (window.voice.on ? stop() : start()));
    // Never keep the microphone open in a tab nobody is looking at
    document.addEventListener('visibilitychange', () => { if (document.hidden && window.voice.on) stop(); });
})();

/* ===================== ARRIVING =====================
   Text rises into place the first time it comes into view, one item after another. */
(function initArrivals() {
    const groups = ['.hero-foot > *', '.about-text > *', '.chapter-text > *', '.control', '.head > *', '.stack dl > div', '.journal-side > h2, .journal-list li, .journal-list > .button', '.contact-main > *'];
    const watch = new IntersectionObserver(entries => {
        entries.filter(e => e.isIntersecting).forEach(e => {
            e.target.classList.add('in');
            watch.unobserve(e.target);
        });
    }, { rootMargin: '0px 0px -8% 0px' });
    window.addArrivals = () => groups.forEach(selector => document.querySelectorAll(selector).forEach(el => {
        if (el.classList.contains('rise')) return;
        el.classList.add('rise');
        el.style.setProperty('--i', Math.min(7, [...el.parentElement.children].indexOf(el)));
        if (el.closest('.hero')) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
        else watch.observe(el);
    }));
})();

/* ===================== NAVIGATION ===================== */
(function initNav() {
    const nav = $('nav');
    const toggle = $('menu-toggle');
    const links = [...nav.querySelectorAll('nav a[href^="#"]')].map(a => ({ a, section: document.querySelector(a.hash) }));
    let queued = false;

    // Mark the section being read
    function mark() {
        queued = false;
        links.forEach(({ a, section }) => {
            const r = section.getBoundingClientRect(), on = r.height > 0 && r.top <= innerHeight * 0.45 && r.bottom > innerHeight * 0.45;
            if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        });
    }
    window.markNav = mark;
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
    addEventListener('resize', mark);
    mark();

    function setMenu(open) {
        nav.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.textContent = open ? 'Close' : 'Menu';
    }
    toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); toggle.focus(); }
    });
})();

/* ===================== JOURNAL ===================== */
function postRow(post) {
    return `<li><a href="#blog/${Number(post.id)}">
        <span class="row-title">${escapeHTML(post.title)}</span>
        <span class="row-meta">${escapeHTML(post.category)}</span>
        <span class="row-meta">${escapeHTML(post.date)}</span></a></li>`;
}

// Prose may use <strong>; that one tag is let back in after escaping
const formatProse = text => escapeHTML(text)
    .replace(/&lt;(\/?)strong&gt;/g, '<$1strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');

function renderPost(content) {
    return content.split('```').map((part, i) => {
        if (i % 2) return `<pre tabindex="0">${escapeHTML(part.trim())}</pre>`;
        let html = '', list = false;
        part.split('\n').map(line => line.trim()).filter(Boolean).forEach(line => {
            const item = line.startsWith('- ');
            if (item !== list) html += item ? '<ul>' : '</ul>';
            list = item;
            html += item ? `<li>${formatProse(line.slice(2))}</li>` : `<p>${formatProse(line)}</p>`;
        });
        return html + (list ? '</ul>' : '');
    }).join('');
}

(function initRoutes() {
    const HOME_POSTS = [13, 12, 11, 6, 1];
    const newest = [...blogPosts].sort((a, b) => b.id - a.id);
    $('home-posts').innerHTML = HOME_POSTS.map(id => blogPosts.find(p => p.id === id)).filter(Boolean).map(postRow).join('');
    $('all-posts').innerHTML = newest.map(postRow).join('');

    window.addArrivals();
    // Pointing at an entry turns a page of the book beside the list
    $('home-posts').addEventListener('pointerover', e => {
        const row = e.target.closest('li');
        if (row && !row.contains(e.relatedTarget)) dispatchEvent(new Event('journal-row'));
    });

    const views = { home: $('home-view'), list: $('blog-list'), post: $('blog-detail') };
    const title = document.title;
    const scrolls = { home: 0, list: 0 };
    let current = 'home';
    const jump = top => scrollTo({ top, behavior: 'instant' });

    addEventListener('scroll', () => { if (current in scrolls) scrolls[current] = scrollY; }, { passive: true });

    function show(view) {
        const was = current;
        current = '';
        Object.entries(views).forEach(([key, el]) => { el.hidden = key !== view; });
        current = view;
        return was;
    }

    function route() {
        const hash = location.hash;
        const post = blogPosts.find(p => hash === `#blog/${p.id}`);
        if (post) {
            $('detail-title').textContent = post.title;
            $('detail-date').textContent = `${post.date}, ${post.category}`;
            $('detail-content').innerHTML = renderPost(post.content);
            show('post');
            document.title = `${post.title} | Jyotirmoy Laha`;
            jump(0);
        } else if (hash.startsWith('#blog')) {
            const top = scrolls.list;
            const was = show('list');
            document.title = 'Journal | Jyotirmoy Laha';
            jump(was === 'post' ? top : 0);
        } else {
            const top = scrolls.home;
            const was = show('home');
            document.title = title;
            const target = hash.length > 1 && document.getElementById(hash.slice(1));
            if (target) target.scrollIntoView({ behavior: 'instant' });
            else if (was !== 'home') jump(top);
            // Section names never stay in the address, so refreshing can't get stuck on one
            if (hash) history.replaceState(null, '', location.pathname + location.search);
        }
        window.markNav();
    }

    // Section links: scroll there without touching the address
    document.addEventListener('click', e => {
        const link = e.target.closest('a[href^="#"]');
        if (!link || link.hash.startsWith('#blog') || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const target = document.getElementById(link.hash.slice(1));
        if (!target) return;
        e.preventDefault();
        if (current !== 'home') {
            history.pushState(null, '', location.pathname + location.search);
            show('home');
            document.title = title;
            target.scrollIntoView({ behavior: 'instant' });
            window.markNav();
        } else if (window.glide) window.glide(target);
        else target.scrollIntoView();
        // Move keyboard focus along with the view
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
    });

    addEventListener('popstate', route);
    route();
})();

/* ===================== CONTRIBUTIONS =====================
   scene/pieces.js builds these into a small city and says which day is under the pointer. */
(function initContributions() {
    const graph = $('graph');
    const total = $('graph-total');
    const dated = date => new Date(date + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    addEventListener('contribution-picked', ({ detail: day }) => { $('graph-day').textContent = day ? `${day.count} on ${dated(day.date)}` : ''; });
    fetch('https://github-contributions-api.jogruber.de/v4/JyotirmoyLaha?y=last')
        .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(data => {
            window.contributions = data.contributions;
            dispatchEvent(new CustomEvent('contributions', { detail: data.contributions }));
            const count = Number(data.total.lastYear).toLocaleString('en-IN');
            total.textContent = count;
            $('graph-link').textContent = 'contributions on GitHub in the last year';
            graph.setAttribute('aria-label', `${count} contributions on GitHub in the last year`);
        })
        .catch(() => {
            graph.hidden = true;
        });
})();

/* ===================== COPY COMMAND ===================== */
$('copy').addEventListener('click', async () => {
    const button = $('copy');
    try {
        await navigator.clipboard.writeText('npx jyotirmoy-laha');
        button.dataset.state = 'Copied';
    } catch {
        button.dataset.state = 'Press Ctrl+C to copy';
        getSelection().selectAllChildren(button.querySelector('code'));
    }
    setTimeout(() => { button.dataset.state = 'Copy'; }, 1800);
});
