/* Puts the 3D objects on the page.

   Every [data-stage] element is a place for one object: the object is built when it is needed,
   follows the element as the page scrolls, and pops up when it comes into view. Objects can be
   grabbed and spun, and the button under each one makes it do its own thing. On wide screens every
   project opens with a close shot in the middle of the screen before the object takes its place. */
import * as THREE from 'three';
import Lenis from 'lenis';
import { createStudio, grade, PX, STILL, quality } from './studio.js';
import { TAU, Spring, clamp, ramp, mix, ease } from './kit.js';
import { sound } from './sound.js';
import { createTour } from './tour.js';
import { name, voice, portrait } from './hero.js';
import { ambulance, dialer, audio, social, crossing, weather } from './projects.js';
import { flask, cap, city, book, at } from './pieces.js';
import { keys } from './keys.js';

const BUILD = { name, voice, portrait, ambulance, dialer, audio, social, crossing, weather, flask, cap, keys, city, book, at };
const OPENING = 1.75; // seconds the camera takes to back out of the pearl
const root = document.documentElement;
const smooth = k => k * k * k * (k * (k * 6 - 15) + 10);

function start() {
    const canvas = document.getElementById('studio');
    const studio = createStudio(canvas);
    const { renderer, scene, camera, paper, bounce, view } = studio;

    let dirty = true;
    const wake = () => { dirty = true; };
    const sections = [...document.querySelectorAll('.panel')].map(el => ({ el, colour: new THREE.Color(), own: new THREE.Vector2() }));
    const stages = [...document.querySelectorAll('[data-stage]')].map(el => {
        const scenery = el.closest('.scene'), said = scenery && scenery.querySelector('.said:not([role])');
        return {
            el, name: el.dataset.stage, yaw: +el.dataset.yaw || 0, pitch: +el.dataset.pitch || 0, zoom: +el.dataset.zoom || 1,
            pin: el.closest('.chapter'), section: sections.find(s => s.el.contains(el)), poke: scenery && scenery.querySelector('.poke'),
            say: text => { if (said && said.textContent !== text) said.textContent = text; },
            pop: new Spring(0, 62, 10.5), p: 0, dock: 0, piece: null, holder: new THREE.Group(), tilt: new THREE.Group(),
            spinX: new Spring(0, 46, 9), spinY: new Spring(0, 26, 7.5), held: null
        };
    });
    stages.forEach(s => { s.holder.add(s.tilt); s.holder.visible = false; scene.add(s.holder); });

    function make(s) {
        if (s.piece) return;
        const began = performance.now();
        s.piece = BUILD[s.name](s.el, { wake, onLoad: wake, say: s.say, visit });
        if (import.meta.env?.DEV) performance.measure(`build ${s.name}`, { start: began });
        s.tilt.add(s.piece.object);
        if (s.piece.layout) s.piece.layout(view);
        wake();
    }

    /* ---------- Scrolling: the wheel glides, and links glide to their section ---------- */
    const lenis = STILL ? null : new Lenis({ lerp: 0.115, wheelMultiplier: 1, autoRaf: false });
    const restOf = el => el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
    function visit(el) {
        if (lenis) lenis.scrollTo(restOf(el), { duration: 1.5, easing: smooth, force: true });
        else scrollTo(0, restOf(el));
    }
    window.glide = visit;

    /* ---------- Paper ---------- */
    const readPaper = () => sections.forEach(s => s.colour.setStyle(getComputedStyle(s.el).getPropertyValue('--paper').trim(), THREE.LinearSRGBColorSpace));
    const bounceNow = new THREE.Color(), bow = new Spring(0, 95, 9);

    /* ---------- Pointer, or the tilt of a phone ---------- */
    const pointer = { x: 0, y: 0, px: 0, py: 0, on: false }, eye = { x: 0, y: 0 };
    if (!STILL) {
        if (matchMedia('(hover: hover)').matches) {
            addEventListener('pointermove', e => {
                if (e.pointerType === 'touch') return;
                Object.assign(pointer, { x: e.clientX / view.W - 0.5, y: e.clientY / view.H - 0.5, px: e.clientX, py: e.clientY, on: true });
            }, { passive: true });
            root.addEventListener('pointerleave', () => { Object.assign(pointer, { x: 0, y: 0, on: false }); });
        } else {
            let rest = null;
            addEventListener('deviceorientation', e => {
                if (e.gamma === null) return;
                rest = rest || { x: e.gamma, y: e.beta };
                rest.x += (e.gamma - rest.x) * 0.01;
                rest.y += (e.beta - rest.y) * 0.01;
                pointer.x = clamp((e.gamma - rest.x) / 40, -0.5, 0.5);
                pointer.y = clamp((e.beta - rest.y) / 40, -0.5, 0.5);
            });
        }
    } else addEventListener('pointermove', e => { Object.assign(pointer, { px: e.clientX, py: e.clientY, on: true }); wake(); }, { passive: true });
    const aim = { at: new THREE.Vector2(), camera };
    const aimAt = (x, y) => { aim.at.set(x / view.W * 2 - 1, 1 - y / view.H * 2); return aim; };

    /* ---------- Grabbing: drag to spin, let go and it swings back. A press without a drag is a tap ---------- */
    stages.forEach(s => {
        const { el } = s, flat = () => s.piece && (s.piece.flat || s.piece.free);
        el.addEventListener('pointerdown', e => {
            if (e.button || !s.piece) return;
            s.held = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, speed: 0, at: e.timeStamp };
            if (!flat()) { try { el.setPointerCapture(e.pointerId); } catch { /* already gone */ } root.classList.add('holding'); }
        });
        el.addEventListener('pointermove', e => {
            const h = s.held;
            if (!h || h.id !== e.pointerId) return;
            const dx = e.clientX - h.x, dy = e.clientY - h.y, gap = Math.max(1, e.timeStamp - h.at);
            Object.assign(h, { x: e.clientX, y: e.clientY, at: e.timeStamp, far: h.far + Math.abs(dx) + Math.abs(dy), speed: mix(h.speed, dx / gap, 0.5) });
            if (flat() || STILL) return;
            const reach = s.piece.still ? 0.004 : 0.011;
            s.spinY.value += dx * reach;
            if (e.pointerType !== 'touch') s.spinX.value = clamp(s.spinX.value + dy * reach * 0.6, -0.7, 0.7);
            wake();
        });
        const release = e => {
            const h = s.held;
            if (!h || h.id !== e.pointerId) return;
            s.held = null;
            root.classList.remove('holding');
            // A flick carries on turning, and always settles facing the same way
            const flick = flat() || e.timeStamp - h.at > 90 ? 0 : clamp(h.speed * 11, -16, 16);
            s.spinY.speed = flick;
            s.spinY.goal = s.piece.still ? 0 : Math.round((s.spinY.value + flick * 0.22) / TAU) * TAU;
            s.spinX.goal = s.spinX.speed = 0;
            if (h.far < 7 && e.type === 'pointerup') { (s.piece.tap || s.piece.press || (() => {}))({ aim: aimAt(e.clientX, e.clientY), x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' }); wake(); }
        };
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
        if (s.poke) s.poke.addEventListener('click', () => { make(s); if (s.piece.press) s.piece.press({ button: s.poke }); wake(); });
    });

    function relayout() {
        studio.resize();
        stages.forEach(s => { if (s.piece && s.piece.layout) s.piece.layout(view); });
        readPaper();
        wake();
    }
    let W = 0, H = 0;
    new ResizeObserver(() => { if (root.clientWidth !== W || innerHeight !== H) { W = root.clientWidth; H = innerHeight; relayout(); } }).observe(root);
    addEventListener('resize', relayout);
    readPaper();
    if (STILL) addEventListener('scroll', wake, { passive: true });

    const tour = STILL ? null : createTour({ stages, make, lenis, restOf });

    /* ---------- Every frame ---------- */
    let last = 0, clock = 0, slow = 0, counted = 0, poor = 0, settled = 0, loaded = false, before = scrollY, opened = -Infinity;
    const lean = new Spring(0, 70, 11);
    function frame(ms) {
        requestAnimationFrame(frame);
        const gap = (ms - last) / 1000, dt = STILL ? 1 : clamp(gap, 0.001, 0.1);
        last = ms;
        if (tour) tour.step(ms);
        if (lenis) lenis.raf(ms);
        if (STILL && !dirty) return;
        dirty = false;
        clock = STILL ? 3.3 : clock + dt;
        const t = clock;

        // Read the whole page first, then move things
        const sheets = [];
        for (const s of sections) {
            const r = s.el.getBoundingClientRect();
            s.lit = Infinity;
            s.pool = s.own;
            if (!r.height || r.bottom <= 0 || r.top >= view.H) continue;
            const above = sheets[sheets.length - 1];
            if (above && above.colour.equals(s.colour)) { s.pool = above.pool; continue; } // one sheet for both
            if (sheets.length < 4) { s.top = r.top; s.pool.set(view.W * 0.5, r.top + Math.min(r.height, view.H) * 0.4); sheets.push(s); }
        }
        stages.forEach(s => {
            s.box = s.el.getBoundingClientRect();
            if (s.pin) s.pinBox = s.pin.getBoundingClientRect();
        });

        // Quick scrolling makes the objects lean and the paper edges bow. A jump does not count
        const moved = scrollY - before, pace = Math.abs(moved) > view.H * 0.7 ? 0 : clamp(moved / dt / 2600, -1, 1);
        before = scrollY;
        lean.goal = bow.goal = STILL ? 0 : pace;
        lean.step(dt);
        paper.bow.value = clamp(bow.step(dt), -1.2, 1.2) * view.H * 0.085;

        eye.x = ease(eye.x, pointer.x, 5, dt);
        eye.y = ease(eye.y, pointer.y, 5, dt);
        studio.look(eye.x * 1.5, -eye.y * 0.9);
        camera.updateMatrixWorld();

        const heard = window.voice && window.voice.on ? window.voice : null;
        let shown = 0;
        for (const s of stages) {
            const r = s.box, margin = view.H * 0.25, { piece } = s;
            const on = r.width > 0 && r.bottom > -margin && r.top < view.H + margin;
            s.holder.visible = on && !!piece;
            if (!on) { if (r.top > view.H || !r.width) { s.pop.jump(0); s.p = s.dock = 0; } continue; }
            if (!piece) { make(s); s.holder.visible = true; }
            shown++;
            const { free, flat, still } = s.piece, turn = still ?? 1;
            const cx = r.left + r.width / 2, cy = r.top + r.height * (s.poke ? 0.47 : 0.5), off = (cy - view.H / 2) / view.H;
            const scale = free ? 1 : flat || s.name === 'portrait' ? r.width * PX / 2 * s.zoom : Math.min(r.width, r.height * 1.2) * PX / 2 * s.zoom;
            s.pop.goal = r.top < view.H * 0.86 ? 1 : 0;
            if (STILL || free) s.pop.jump(1);
            const pop = s.pop.step(dt);

            /* The close shot. k is 1 while the object fills the middle of the screen and 0 once it is in place */
            let goal = clamp(1 - (r.top + r.height * 0.5) / view.H * 0.8), pinned = false, k = 0, close = 0.4;
            if (s.pin) {
                const room = s.pinBox.height - view.H;
                pinned = room > view.H * 0.3;
                if (pinned) {
                    goal = clamp(-s.pinBox.top / room);
                    s.dock = STILL ? 1 : ease(s.dock, ramp(0.03, 0.34, -s.pinBox.top / view.H), 8, dt);
                    k = 1 - s.dock;
                }
                s.pin.classList.toggle('docked', !pinned || s.dock > (s.pin.classList.contains('docked') ? 0.35 : 0.6));
            }
            s.p = STILL ? goal : ease(s.p, goal, 6, dt);
            if (s.name === 'voice' && clock - opened < OPENING) { k = (1 - smooth(clamp((clock - opened - 0.25) / (OPENING - 0.25)))) * clamp(1 - scrollY / view.H * 2.5); close = 0; }

            // Coming closer is a real move towards the camera, so the perspective opens up too
            const px = mix(cx, view.W / 2, k), py = mix(cy, s.pin ? s.pinBox.top + Math.max(0, -s.pinBox.top) + view.H * 0.53 : view.H / 2, k);
            const lift = view.far * (1 - 1 / (1 + close * k)), near = (view.far - lift) / view.far;
            s.holder.position.set((px - view.W / 2) * PX * near, -(py - view.H / 2) * PX * near, lift);
            s.holder.scale.setScalar(scale * (close ? 1 : 1 + k * Math.hypot(view.W, view.H) * PX / scale * 0.5));
            // Objects away from the middle turn to face the viewer, so none of them looks skewed
            if (!free && turn === 1 && !flat) s.holder.rotation.set(Math.atan2(s.holder.position.y, view.far), Math.atan2(-s.holder.position.x, view.far), 0, 'YXZ');
            if (!s.held) { s.spinX.step(dt); s.spinY.step(dt); }
            if (!free) {
                s.tilt.scale.setScalar(flat ? 1 : Math.max(0.001, 0.25 + 0.75 * pop));
                s.tilt.position.y = flat ? 0 : (1 - pop) * -0.55;
                s.tilt.rotation.x = s.pitch + eye.y * 0.3 * turn + clamp(off, -1, 1) * 0.22 * turn + s.spinX.value + lean.value * 0.16 * (flat ? 0.4 : turn)
                    - (s.piece.swing && !STILL ? s.piece.swing * (1 - ramp(0, 0.5, s.p)) : 0);
                s.tilt.rotation.y = s.yaw + eye.x * 0.55 * turn + s.spinY.value + (flat ? 0 : (1 - pop) * -1.3 * turn) + (pinned ? (s.p - 0.5) * 0.45 : 0)
                    + (close ? k * 0.85 : 0) + (STILL ? 0 : Math.sin(t * 0.5) * 0.06 * turn);
            }
            s.holder.updateMatrixWorld(true);
            // The nearest object to the middle lights the paper it stands on
            if (s.section && Math.abs(off) < s.section.lit && !free) { s.section.lit = Math.abs(off); s.section.pool.set(px, py); }

            const inside = pointer.on && pointer.px > r.left && pointer.px < r.right && pointer.py > r.top - 40 && pointer.py < r.bottom + 40;
            s.piece.update({
                t, dt, p: s.p, pinned, still: STILL, voice: heard, opening: k,
                screen: pointer.on ? { x: pointer.px, y: pointer.py, y0: cy } : null,
                aim: inside ? aimAt(pointer.px, pointer.py) : null,
                near: inside && !STILL ? { x: (pointer.px - cx) * PX / scale, y: -(pointer.py - cy) * PX / scale } : null
            });
        }

        for (let i = 0; i < 4; i++) {
            const s = sheets[Math.min(i, sheets.length - 1)];
            if (!s) break;
            paper.colours.value[i].copy(s.colour);
            paper.pools.value[i].copy(s.pool);
            if (i) paper.edges.value[i - 1] = i < sheets.length ? s.top : 1e6;
        }
        if (sheets.length) {
            const main = sheets.find((s, i) => (sheets[i + 1] ? sheets[i + 1].top : view.H) > view.H * 0.5) || sheets[0];
            ['r', 'g', 'b'].forEach(c => { bounceNow[c] = settled ? ease(bounceNow[c], main.colour[c], 4.5, dt) : main.colour[c]; });
            grade(bounceNow);
            paper.dim.value = ease(paper.dim.value, tour && tour.on ? 0.13 : 0, 2.5, dt);
            bounce.groundColor.setRGB(bounceNow.r, bounceNow.g, bounceNow.b, THREE.SRGBColorSpace);
        }
        settled++;

        // On a page with no objects and no movement there is nothing new to draw
        const idle = !shown && !moved && Math.abs(bow.value) < 0.002;
        if (idle && settled > 90 && canvas.dataset.idle) return;
        canvas.dataset.idle = idle ? '1' : '';
        if (quality.lite) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = settled % 2 === 1; }
        renderer.clear();
        renderer.render(scene, camera);

        // If this computer cannot keep up, draw fewer pixels. Loading is always slow, so that does not count
        if (!STILL && !quality.lite && loaded && gap < 0.2) {
            slow += gap;
            if (++counted === 90) {
                poor = slow / counted > 0.027 ? poor + 1 : 0;
                if (poor === 3 && view.ratio > 0.85) { view.ratio = Math.max(0.85, view.ratio - 0.2); studio.resize(); poor = 0; }
                slow = counted = 0;
            }
        }
    }

    // First what is on screen, then the rest one at a time while the visitor is reading
    const first = stages.filter(s => { const r = s.el.getBoundingClientRect(); return r.width && r.top < innerHeight * 1.3; });
    first.forEach(s => { make(s); s.holder.visible = true; });
    const queue = stages.filter(s => !first.includes(s)), later = window.requestIdleCallback || (f => setTimeout(f, 250));
    function next() {
        const s = queue.shift();
        loaded = !s;
        if (s) later(() => { make(s); renderer.compileAsync(s.holder, camera, scene).catch(() => {}).then(next); }, { timeout: 1500 });
    }
    renderer.compileAsync(scene, camera).catch(() => {}).then(() => {
        renderer.render(scene, camera); // the first drawing is the slow one, so it happens behind the loading bars
        root.classList.add('gl', 'ready');
        performance.mark('studio-ready');
        requestAnimationFrame(ms => {
            last = ms;
            if (!STILL && scrollY < innerHeight * 0.3 && first.some(s => s.name === 'voice')) opened = 0;
            frame(ms);
        });
        setTimeout(next, STILL ? 0 : 3200); // after the opening has played
    });

    /* ---------- The sound switch ---------- */
    const speaker = document.getElementById('sound');
    const showSound = () => speaker.setAttribute('aria-pressed', String(sound.on));
    speaker.addEventListener('click', () => { sound.on = !sound.on; showSound(); sound.pluck(7); });
    showSound();

    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (tour) tour.stop(); flat(); });
    if (import.meta.env?.DEV) window.studio = { ...studio, stages, THREE, lenis, tour };
}

// Without WebGL the page still works: the name, photo and text are ordinary HTML
function flat() {
    root.classList.remove('gl');
    dispatchEvent(new Event('no-gl'));
}

if (root.classList.contains('gl')) {
    Promise.race([document.fonts.load('800 100px Archivo'), new Promise(r => setTimeout(r, 2500))])
        .then(start)
        .catch(err => { console.error(err); flat(); });
}
