/* Page behaviour: hero name, microphone, navigation, journal, contribution graph */
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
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

/* ===================== SPLASH =====================
   sculpture.js reads window.splashAct to know which shape to hold. Any key, click,
   tap or scroll skips it. Reading a journal link goes straight to the page. */
(function initSplash() {
    const splash = $('splash');
    const root = document.documentElement;
    let lifted = false;
    const timers = [];

    function finish() {
        splash.hidden = true;
        root.classList.remove('splashing');
    }
    function lift() {
        if (lifted) return;
        lifted = true;
        timers.forEach(clearTimeout);
        window.splashAct = '';
        splash.classList.add('lift');
        dispatchEvent(new Event('splash-lift'));
        setTimeout(finish, 1000);
        ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(e => removeEventListener(e, lift));
    }

    if (STILL || location.hash) {
        lifted = true;
        window.splashAct = '';
        finish();
        return;
    }
    root.classList.add('splashing');
    window.splashAct = 'wave';
    ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(e => addEventListener(e, lift, { passive: true }));
    // The clock starts with the first particle frame, so a slow phone still sees all of it
    const waiting = setTimeout(lift, 4000);
    timers.push(waiting);
    addEventListener('sculpture-ready', () => {
        if (lifted) return;
        clearTimeout(waiting);
        timers.push(setTimeout(() => { window.splashAct = 'name'; }, 1500), setTimeout(lift, 3300));
    }, { once: true });
})();

/* ===================== MICROPHONE =====================
   Audio is measured in the browser and never recorded or sent. The sculpture and
   the hero letters read window.voice. */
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

/* ===================== HERO NAME =====================
   Each letter's width axis moves with the pointer, or with the visitor's voice.
   Widths are balanced against each other so the line always keeps its length. */
(function initName() {
    const lines = [...document.querySelectorAll('.name-line')].map(line => {
        const letters = [...line.textContent].map(ch => {
            const span = document.createElement('span');
            span.textContent = ch;
            return span;
        });
        line.replaceChildren(...letters);
        return { el: line, letters, widths: letters.map(() => 100) };
    });
    const name = $('name');
    if (STILL) return;

    const pointer = { x: 0, y: 0, active: false };
    // The sweep through the letters starts as the splash lifts
    let intro = $('splash').hidden ? performance.now() + 250 : Infinity;
    addEventListener('splash-lift', () => { intro = performance.now() + 300; });
    let visible = true, running = false;

    function frame(now) {
        const swept = (now - intro) / 1500;
        let moving = swept < 1.3 || window.voice.on;
        lines.forEach(line => {
            const n = line.letters.length;
            const box = pointer.active ? line.el.getBoundingClientRect() : null;
            const near = box ? Math.max(0, 1 - Math.abs(pointer.y - (box.top + box.height / 2)) / (box.height * 1.4)) : 0;
            const raw = line.letters.map((_, i) => {
                const at = (i + 0.5) / n;
                if (window.voice.on) return window.voice.bands[1 + Math.floor(at * 10)] * 1.6;
                if (swept < 1.3) return Math.exp(-Math.pow((at - swept) * 4.5, 2));
                return box ? near * Math.exp(-Math.pow((at - (pointer.x - box.left) / box.width) * 4, 2)) : 0;
            });
            const mean = raw.reduce((a, b) => a + b, 0) / n;
            line.letters.forEach((span, i) => {
                const goal = Math.max(62, Math.min(125, 100 + (raw[i] - mean) * 72));
                const next = line.widths[i] + (goal - line.widths[i]) * 0.16;
                if (Math.abs(next - line.widths[i]) > 0.05) {
                    moving = true;
                    line.widths[i] = next;
                    span.style.fontStretch = next.toFixed(1) + '%';
                }
            });
        });
        running = moving && visible;
        if (running) requestAnimationFrame(frame);
    }
    const wake = () => { if (!running && visible) { running = true; requestAnimationFrame(frame); } };
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(name);
    addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = true;
        wake();
    }, { passive: true });
    $('mic').addEventListener('click', () => setTimeout(wake, 400));
    setInterval(() => { if (window.voice.on) wake(); }, 500);
    wake();
})();

/* ===================== NAVIGATION ===================== */
(function initNav() {
    const nav = $('nav');
    const toggle = $('menu-toggle');
    const panels = [...document.querySelectorAll('[data-ink]')];
    let queued = false;

    // The bar takes the colour of whichever panel is behind it
    function paint() {
        queued = false;
        const under = panels.find(p => {
            const r = p.getBoundingClientRect();
            return r.height && r.top <= 32 && r.bottom > 32;
        });
        if (!under) return;
        const style = getComputedStyle(under);
        nav.style.setProperty('--bg', style.getPropertyValue('--bg'));
        nav.style.setProperty('--fg', style.getPropertyValue('--fg'));
    }
    window.paintNav = paint;
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true });
    addEventListener('resize', paint);
    paint();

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
        window.paintNav();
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
            window.paintNav();
        } else target.scrollIntoView();
        // Move keyboard focus along with the view
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
    });

    addEventListener('popstate', route);
    route();
})();

/* ===================== CONTRIBUTIONS ===================== */
(function initContributions() {
    const graph = $('graph');
    const total = $('graph-total');
    fetch('https://github-contributions-api.jogruber.de/v4/JyotirmoyLaha?y=last')
        .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(data => {
            const days = data.contributions;
            const cells = document.createDocumentFragment();
            const lead = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
            days.forEach((day, i) => {
                const cell = document.createElement('i');
                cell.className = 'l' + Number(day.level);
                cell.title = `${day.count} on ${day.date}`;
                if (i === 0) cell.style.gridRowStart = lead + 1;
                cells.append(cell);
            });
            graph.replaceChildren(cells);
            const count = Number(data.total.lastYear).toLocaleString('en-IN');
            total.textContent = `${count} contributions on GitHub in the last year`;
            graph.setAttribute('aria-label', total.textContent);
            graph.scrollLeft = graph.scrollWidth;
        })
        .catch(() => {
            graph.hidden = true;
            total.textContent = 'See my contributions on GitHub';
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
