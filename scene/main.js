/* Puts the 3D objects on the page.

   Every [data-stage] element is a place for one object: the object is built when it is needed,
   follows the element as the page scrolls, and pops up when it comes into view. The paper behind
   everything takes the --paper colour of whichever section is in the middle of the screen. */
import * as THREE from 'three';
import { createStudio, PX, STILL, quality } from './studio.js';
import { Spring, clamp, ease } from './kit.js';
import { name, voice, portrait } from './hero.js';
import { ambulance, dialer, audio, social, crossing, weather } from './projects.js';
import { flask, cap, city, at } from './pieces.js';

const BUILD = { name, voice, portrait, ambulance, dialer, audio, social, crossing, weather, flask, cap, city, at };
const root = document.documentElement;

function start() {
    const canvas = document.getElementById('studio');
    const studio = createStudio(canvas);
    const { renderer, scene, camera, paper, bounce, view } = studio;

    let dirty = true;
    const wake = () => { dirty = true; };
    const stages = [...document.querySelectorAll('[data-stage]')].map(el => ({
        el, name: el.dataset.stage, yaw: +el.dataset.yaw || 0, pitch: +el.dataset.pitch || 0, zoom: +el.dataset.zoom || 1,
        pin: el.closest('.chapter'), pop: new Spring(0, 62, 10.5), p: 0, piece: null, holder: new THREE.Group(), tilt: new THREE.Group()
    }));
    stages.forEach(s => { s.holder.add(s.tilt); s.holder.visible = false; scene.add(s.holder); });

    function make(s) {
        if (s.piece) return;
        s.piece = BUILD[s.name](s.el, { wake, onLoad: wake });
        s.tilt.add(s.piece.object);
        if (s.piece.layout) s.piece.layout(view);
        wake();
    }

    /* ---------- Paper ---------- */
    const sections = [...document.querySelectorAll('.panel')].map(el => ({ el, colour: new THREE.Color() }));
    const readPaper = () => sections.forEach(s => s.colour.setStyle(getComputedStyle(s.el).getPropertyValue('--paper').trim(), THREE.LinearSRGBColorSpace));
    readPaper();
    const now = paper.colour.value, bounceNow = new THREE.Color();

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

    function relayout() {
        studio.resize();
        stages.forEach(s => { if (s.piece && s.piece.layout) s.piece.layout(view); });
        readPaper();
        wake();
    }
    let W = 0, H = 0;
    new ResizeObserver(() => { if (root.clientWidth !== W || innerHeight !== H) { W = root.clientWidth; H = innerHeight; relayout(); } }).observe(root);
    addEventListener('resize', relayout);
    if (STILL) addEventListener('scroll', wake, { passive: true });

    /* ---------- Every frame ---------- */
    let last = 0, clock = 0, slow = 0, counted = 0, poor = 0, settled = 0, loaded = false;
    function frame(ms) {
        requestAnimationFrame(frame);
        const gap = (ms - last) / 1000, dt = STILL ? 1 : clamp(gap, 0.001, 0.1);
        last = ms;
        if (STILL && !dirty) return;
        dirty = false;
        clock = STILL ? 3.3 : clock + dt;
        const t = clock;

        // Read the whole page first, then move things
        let mid = null, best = Infinity;
        for (const s of sections) {
            const r = s.el.getBoundingClientRect();
            if (!r.height) continue;
            const d = r.top > view.H * 0.55 ? r.top - view.H * 0.55 : r.bottom < view.H * 0.55 ? view.H * 0.55 - r.bottom : 0;
            if (d < best) { best = d; mid = s; }
        }
        stages.forEach(s => {
            s.box = s.el.getBoundingClientRect();
            if (s.pin) s.pinBox = s.pin.getBoundingClientRect();
        });

        if (mid) {
            const rate = settled ? 4.5 : 999;
            ['r', 'g', 'b'].forEach(c => { now[c] = ease(now[c], mid.colour[c], rate, dt); });
            settled++;
            bounceNow.setRGB(now.r, now.g, now.b, THREE.SRGBColorSpace);
            bounce.groundColor.copy(bounceNow);
        }

        eye.x = ease(eye.x, pointer.x, 5, dt);
        eye.y = ease(eye.y, pointer.y, 5, dt);
        studio.look(eye.x * 1.5, -eye.y * 0.9);
        camera.updateMatrixWorld();

        const heard = window.voice && window.voice.on ? window.voice : null;
        let shown = 0, lit = null, gapToMiddle = Infinity;
        for (const s of stages) {
            const r = s.box, margin = view.H * 0.25;
            const on = r.width > 0 && r.bottom > -margin && r.top < view.H + margin;
            s.holder.visible = on && !!s.piece;
            if (!on) { if (r.top > view.H) { s.pop.jump(0); s.p = 0; } continue; }
            if (!s.piece) { make(s); s.holder.visible = true; }
            shown++;
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2, off = (cy - view.H / 2) / view.H;
            const free = s.piece.free, scale = free ? 1 : s.piece.flat || s.name === 'portrait' ? r.width * PX / 2 * s.zoom : Math.min(r.width, r.height * 1.2) * PX / 2 * s.zoom;
            s.pop.goal = r.top < view.H * 0.86 ? 1 : 0;
            if (STILL || free) s.pop.jump(1);
            const pop = s.pop.step(dt);

            let goal = clamp(1 - (r.top + r.height * 0.5) / view.H * 0.8), pinned = false;
            if (s.pin) {
                const room = s.pinBox.height - view.H;
                if (room > view.H * 0.3) { goal = clamp(-s.pinBox.top / room); pinned = true; }
            }
            s.p = STILL ? goal : ease(s.p, goal, 6, dt);

            s.holder.position.set((cx - view.W / 2) * PX, -(cy - view.H / 2) * PX, 0);
            s.holder.scale.setScalar(scale);
            const turn = s.piece.still ?? 1;
            // Objects away from the middle turn to face the viewer, so none of them looks skewed
            if (!free && turn === 1 && !s.piece.flat) s.holder.rotation.set(Math.atan2(s.holder.position.y, view.far), Math.atan2(-s.holder.position.x, view.far), 0, 'YXZ');
            if (!free) {
                const flat = s.piece.flat;
                s.tilt.scale.setScalar(flat ? 1 : Math.max(0.001, 0.25 + 0.75 * pop));
                s.tilt.position.y = flat ? 0 : (1 - pop) * -0.55;
                s.tilt.rotation.x = s.pitch + eye.y * 0.3 * turn + clamp(off, -1, 1) * 0.22 * turn;
                s.tilt.rotation.y = s.yaw + eye.x * 0.55 * turn + (flat ? 0 : (1 - pop) * -1.3 * turn) + (pinned ? (s.p - 0.5) * 0.45 : 0) + (STILL ? 0 : Math.sin(t * 0.5) * 0.06 * turn);
            }
            s.holder.updateMatrixWorld(true);

            const inside = pointer.on && pointer.px > r.left && pointer.px < r.right && pointer.py > r.top - 40 && pointer.py < r.bottom + 40;
            if (inside) aim.at.set(pointer.px / view.W * 2 - 1, 1 - pointer.py / view.H * 2);
            s.piece.update({
                t, dt, p: s.p, pinned, still: STILL, voice: heard,
                screen: pointer.on ? { x: pointer.px, y: pointer.py, y0: cy } : null,
                aim: inside ? aim : null,
                near: inside && !STILL ? { x: (pointer.px - cx) * PX / scale, y: -(pointer.py - cy) * PX / scale } : null
            });
            if (Math.abs(off) < gapToMiddle && !free) { gapToMiddle = Math.abs(off); lit = s; }
        }
        const gx = lit ? (lit.box.left + lit.box.width / 2) / view.W : 0.5, gy = lit ? 1 - (lit.box.top + lit.box.height * 0.5) / view.H : 0.6;
        paper.glow.value.set(ease(paper.glow.value.x, gx, 4, dt), ease(paper.glow.value.y, clamp(gy, 0.1, 0.9), 4, dt));

        // On a page with no objects, stop drawing once the paper has its colour
        if (!shown && settled > 90 && mid && Math.abs(now.r - mid.colour.r) + Math.abs(now.g - mid.colour.g) + Math.abs(now.b - mid.colour.b) < 0.002 && canvas.dataset.idle) return;
        canvas.dataset.idle = shown ? '' : '1';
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
    const first = stages.filter(s => { const r = s.el.getBoundingClientRect(); return r.width && r.top < innerHeight; });
    first.forEach(s => { make(s); s.holder.visible = true; });
    const queue = stages.filter(s => !first.includes(s)), later = window.requestIdleCallback || (f => setTimeout(f, 250));
    function next() {
        const s = queue.shift();
        loaded = !s;
        if (s) later(() => { make(s); renderer.compileAsync(s.holder, camera, scene).catch(() => {}).then(next); }, { timeout: 1500 });
    }
    renderer.compileAsync(scene, camera).catch(() => {}).then(() => {
        root.classList.add('gl', 'ready');
        performance.mark('studio-ready');
        requestAnimationFrame(ms => { last = ms; frame(ms); });
        setTimeout(next, STILL ? 0 : 2600); // after the opening has played
    });

    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); flat(); });
    if (import.meta.env?.DEV) window.studio = { ...studio, stages, THREE };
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
