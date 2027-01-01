/* Smaller objects for the rest of the page */
import * as THREE from 'three';
import { glyph } from './inflate.js';
import { quality } from './studio.js';
import { TAU, clamp, mix, ramp, ease, Spring, gloss, satin, metal, mesh, group, box, ball, puck, turned, contact, catcher, bars, bake } from './kit.js';
import { makeVan, makePhone, makeMic, makeIcons, makeCar, makeCloud, makeSun } from './projects.js';
import { sound } from './sound.js';
import { cloth, steel } from './surfaces.js';

const CORAL = '#ff5b42';

function ground(object, color, y, w = 1.5, d = 1) {
    const floor = catcher(color, 0.18);
    floor.position.y = y;
    object.add(floor, contact(color, w, d, 0, y, 0, 0.26));
}

/* Research: a flask on a hot plate. The button turns the heat up until it boils */
export function makeFlask() {
    const clear = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide, depthWrite: false });
    const wall = [[0, -0.8], [0.62, -0.8], [0.7, -0.76], [0.71, -0.68], [0.66, -0.56], [0.24, 0.2], [0.2, 0.32], [0.2, 0.72], [0.24, 0.76], [0.26, 0.8]];
    const jar = mesh(turned(wall, 72), clear);
    jar.renderOrder = 5;
    const lip = mesh(new THREE.TorusGeometry(0.235, 0.036, 14, 56).rotateX(Math.PI / 2), gloss('#ffffff'), 0, 0.79, 0);
    const paint = gloss('#5b73ff', { roughness: 0.2 });
    const juice = mesh(turned([[0, -0.77], [0.6, -0.77], [0.665, -0.73], [0.67, -0.67], [0.62, -0.56], [0.41, -0.16], [0.38, -0.14], [0, -0.14]], 72), paint);
    return { flask: group(juice, jar, lip), paint };
}
export function flask() {
    const object = group(), { flask: jar, paint } = makeFlask(), white = gloss('#ffffff'), dark = satin('#333a4a');
    const cold = new THREE.Color('#5b73ff'), hot = new THREE.Color(CORAL), plate = metal('#aab2c6', { metalness: 0.9, emissive: CORAL, emissiveIntensity: 0, ...steel(1, 2, 0.6) }), needle = gloss(CORAL);
    const bubbles = Array.from({ length: 16 }, (_, i) => mesh(ball(0.035 + (i % 3) * 0.018, 20), gloss(i % 3 ? '#8fa0ff' : CORAL)));
    const stand = bake(mesh(box(1.75, 0.3, 1.45, 0.11, 5), white, 0, -0.97, 0), mesh(box(1.5, 0.05, 1.2, 0.02), dark, 0, -1.13, 0));
    const dial = bake(mesh(puck(0.1, 0.06, 0.02), dark), mesh(box(0.024, 0.075, 0.02, 0.008), needle, 0, 0.045, 0.036));
    dial.position.set(0.42, -0.97, 0.745);
    const light = mesh(ball(0.032, 20), gloss('#dfe4ee', { emissive: CORAL, emissiveIntensity: 0 }), -0.5, -0.97, 0.725);
    const whole = group(jar, stand, dial, light, mesh(puck(0.72, 0.05, 0.02, 64).rotateX(Math.PI / 2), plate, 0, -0.81, 0), ...bubbles);
    whole.scale.setScalar(0.84);
    whole.position.y = 0.08;
    object.add(whole);
    ground(object, '#6a5fa8', -0.89, 2, 1.5);
    let heat = 0, now = 0, lit = -99, rise = 0;
    return {
        object,
        press() { lit = now; sound.pluck(3); sound.whoosh(); },
        update({ t, dt }) {
            now = t;
            heat = ease(heat, t - lit < 4.2 ? 1 : 0, t - lit < 4.2 ? 2.4 : 0.9, dt);
            rise += dt * (0.26 + heat * 0.75);
            jar.rotation.z = Math.sin(t * 1.4) * 0.012 + Math.sin(t * 38) * 0.011 * heat;
            jar.position.y = Math.abs(Math.sin(t * 19)) * 0.014 * heat;
            paint.color.copy(cold).lerp(hot, ramp(0.1, 0.95, heat));
            plate.emissiveIntensity = heat * 0.95;
            light.material.emissiveIntensity = heat * 1.6;
            dial.rotation.z = -heat * 2.4;
            bubbles.forEach((b, i) => {
                const k = (rise + i * 0.618) % 1, a = i * 2.4 + t * 0.6, r = mix(0.26, 0.07, ramp(0, 0.45, k)) * (0.5 + 0.5 * ((i * 0.37) % 1)) * (1 + ramp(0.75, 1, k) * heat * 2.4);
                b.position.set(Math.cos(a) * r, mix(-0.16, 1.12 + heat * 0.22, k), Math.sin(a) * r);
                b.scale.setScalar(Math.max(0.001, ramp(0, 0.1, k) * ramp(1, 0.86, k) * (i < 8 ? 1 : heat) * (1 + heat * 0.35)));
            });
        }
    };
}

/* Study: a graduation cap with a swinging tassel. The button throws it in the air */
export function makeCap() {
    const hat = group(), felt = satin('#3f55d8', { roughness: 0.42, ...cloth(9, 9, 0.8) }), gold = gloss('#ffb21f');
    const board = mesh(box(1.3, 0.075, 1.3, 0.035, 4), felt, 0, 0.18, 0);
    board.rotation.y = Math.PI / 4;
    hat.add(board, mesh(turned([[0, -0.32], [0.44, -0.32], [0.48, -0.29], [0.47, 0.16], [0, 0.16]], 64), felt), mesh(puck(0.055, 0.04, 0.015).rotateX(Math.PI / 2), gold, 0, 0.23, 0));
    const cord = new THREE.CatmullRomCurve3([[0, 0.235, 0], [0.35, 0.235, 0.14], [0.76, 0.23, 0.28], [0.82, 0.2, 0.3]].map(v => new THREE.Vector3(...v)));
    hat.add(mesh(new THREE.TubeGeometry(cord, 40, 0.016, 10), gold));
    const tassel = group(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 10), gold, 0, -0.13, 0), mesh(ball(0.05, 24), gold, 0, -0.28, 0), mesh(turned([[0, -0.52], [0.075, -0.52], [0.085, -0.5], [0.04, -0.3], [0, -0.3]], 28), gold));
    const body = bake(hat), swing = bake(tassel);
    swing.position.set(0.82, 0.2, 0.3);
    return { hat: group(body, swing), tassel: swing };
}
export function cap() {
    const object = group(), { hat, tassel } = makeCap(), COUNT = 70, AIR = 1.9;
    // Confetti: small curled slips that fly up with the cap and flutter down
    const slips = new THREE.InstancedMesh(box(0.055, 0.012, 0.085, 0.005, 1), gloss('#ffffff', { roughness: 0.5 }), COUNT), colours = [CORAL, '#5b73ff', '#ffb21f', '#25c78b', '#ff6fae'].map(c => new THREE.Color(c));
    slips.castShadow = true;
    slips.frustumCulled = false;
    const seeds = Array.from({ length: COUNT }, (_, i) => { const a = i * 2.39996, f = 0.35 + 0.65 * ((i * 0.618) % 1); slips.setColorAt(i, colours[i % 5]); return { x: Math.cos(a) * f, z: Math.sin(a) * f * 0.7, up: 2.5 + 1.5 * ((i * 0.377) % 1), turn: i * 1.7, life: 2 + (i % 7) * 0.12 }; });
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), size = new THREE.Vector3(), swing = new Spring(0, 60, 3.2);
    object.add(hat, slips);
    ground(object, '#b98248', -0.78, 1.9, 1.3);
    let now = 0, thrown = -99, up = false;
    return {
        object,
        press() { if (now - thrown > AIR) { thrown = now; up = true; sound.whoosh(); sound.chord([5, 7, 9, 10], 0.09); } },
        update({ t, dt }) {
            now = t;
            const age = t - thrown, k = clamp(age / AIR), high = 4 * k * (1 - k), fly = k > 0 && k < 1;
            if (up && !fly && age > AIR) { up = false; swing.speed = 7; sound.pop(0.8); }
            hat.position.y = 0.06 + high * 0.58 + (fly ? 0 : Math.sin(t * 1.3) * 0.05);
            hat.rotation.set(fly ? -TAU * (k * k * (3 - 2 * k)) : 0, fly ? TAU * k : 0, -0.1 + Math.sin(t * 1.1) * 0.04);
            hat.scale.setScalar(1 - high * 0.2);
            tassel.rotation.z = 0.1 + Math.sin(t * 1.9) * 0.2 + swing.step(dt) * 0.12 + (fly ? Math.sin(t * 14) * 0.5 : 0);
            tassel.rotation.x = Math.sin(t * 1.5) * 0.12;
            slips.visible = age < 3;
            if (slips.visible) {
                seeds.forEach((s, i) => {
                    const a = Math.max(0, age - 0.08), drag = 1 - Math.exp(-a * 2.2);
                    const y = 0.1 + s.up * drag * 0.5 - 0.42 * a * a * 0.9;
                    m4.compose(at.set(s.x * drag * 1.25 + Math.sin(a * 4 + i) * 0.05, Math.max(-0.76, y), s.z * drag), q.setFromEuler(e.set(a * 5 + s.turn, a * 3.4 + i, a * 4.1)), size.setScalar(Math.max(0.001, ramp(0, 0.12, a) * ramp(s.life + 0.3, s.life - 0.4, age))));
                    slips.setMatrixAt(i, m4);
                });
                slips.instanceMatrix.needsUpdate = true;
            }
        }
    };
}

/* A year on GitHub as a small city: one block a day, one street a weekday */
export function city(el, { wake }) {
    const object = group(), SHADES = ['#e7eaf3', '#ffd0c4', '#ffa48f', '#ff7a5f', '#ff4e33'].map(c => new THREE.Color(c)), PICKED = new THREE.Color('#5b73ff');
    let blocks = [], solid = null, weeks = 53, cell = 1, age = 0, picked = null, data = null;
    const box3 = new THREE.Box3(), ray = new THREE.Raycaster(), flip = new THREE.Matrix4(), hit = new THREE.Vector3(), m4 = new THREE.Matrix4();
    const floor = catcher('#5b6796', 0.22, { w: 2.6, d: 0.46 });
    object.add(floor);

    function build() {
        if (!data) return;
        const days = data, first = new Date(days[0].date + 'T00:00:00Z').getUTCDay(), total = Math.ceil((first + days.length) / 7);
        const wide = el.clientWidth;
        weeks = Math.min(total, wide < 560 ? 26 : wide < 900 ? 40 : 53);
        cell = 2 / (weeks + 1);
        const most = Math.max(1, ...days.map(d => d.count)), tallest = cell * (wide < 560 ? 4.4 : 5.6), side = cell * 0.84;
        blocks = days.map((d, i) => ({ ...d, week: Math.floor((i + first) / 7) - (total - weeks), day: (i + first) % 7, now: 0 })).filter(b => b.week >= 0);
        blocks.forEach(b => {
            b.tall = b.count ? cell * 0.4 + Math.sqrt(b.count / most) * tallest : 0;
            b.x = (b.week - (weeks - 1) / 2) * cell;
            b.z = (b.day - 3) * cell;
        });
        if (solid) { object.remove(solid); solid.dispose(); }
        solid = bars(box(side, cell * 0.24, side, cell * 0.1, 1), gloss('#ffffff', { roughness: 0.42, clearcoat: 0.4 }), blocks.length);
        blocks.forEach((b, i) => { solid.setMatrixAt(i, m4.makeTranslation(b.x, cell * 0.12, b.z)); solid.setColorAt(i, SHADES[b.level]); });
        object.add(solid);
        age = 0;
    }
    addEventListener('contributions', e => { data = e.detail; build(); wake(); });
    if (window.contributions) { data = window.contributions; build(); }

    return {
        object, flat: true, still: 0.3, swing: 0.34,
        layout() { if (data && Math.min(53, el.clientWidth < 560 ? 26 : el.clientWidth < 900 ? 40 : 53) !== weeks) build(); },
        update({ dt, still, aim }) {
            if (!solid) return;
            age = still ? 9 : age + dt;
            let best = null, nearest = Infinity;
            if (aim) {
                ray.setFromCamera(aim.at, aim.camera);
                ray.ray.applyMatrix4(flip.copy(object.matrixWorld).invert());
                const s = cell * 0.5;
                blocks.forEach(b => {
                    box3.min.set(b.x - s, 0, b.z - s);
                    box3.max.set(b.x + s, cell * 0.24 + b.now, b.z + s);
                    if (!ray.ray.intersectBox(box3, hit)) return;
                    const d = hit.distanceToSquared(ray.ray.origin);
                    if (d < nearest) { nearest = d; best = b; }
                });
            }
            if (best !== picked) {
                picked = best;
                dispatchEvent(new CustomEvent('contribution-picked', { detail: best }));
            }
            blocks.forEach((b, i) => {
                const k = clamp(age * 1.1 - b.week / weeks * 1.3 - b.day * 0.03), up = k <= 0 ? 0 : 1 - Math.pow(1 - k, 3) * Math.cos(k * 5);
                b.now = ease(b.now, b.tall * up + (b === picked ? cell * 0.5 : 0), still ? 999 : 16, dt);
                solid.heights.setX(i, b.now);
                solid.setColorAt(i, b === picked ? PICKED : SHADES[b.level]);
            });
            solid.heights.needsUpdate = solid.instanceColor.needsUpdate = true;
        }
    };
}

/* The journal: a book whose pages turn when an entry is pointed at */
export function book() {
    const object = group(), W = 0.86, H = 1.16, COLS = 18, cover = satin('#3f55d8', { roughness: 0.6, ...cloth(14, 14, 0.75) }), paper = satin('#ffffff', { roughness: 0.78 });
    // Lines of writing, drawn once and shared by every page
    const c = document.createElement('canvas');
    c.width = 256; c.height = 345;
    const pen = c.getContext('2d');
    pen.fillStyle = '#fff'; pen.fillRect(0, 0, 256, 345);
    pen.fillStyle = '#5b73ff'; pen.beginPath(); pen.roundRect(30, 34, 118, 17, 8); pen.fill();
    pen.fillStyle = '#c3cbe2';
    for (let i = 0; i < 13; i++) { pen.beginPath(); pen.roundRect(30, 74 + i * 18, [196, 186, 192, 120][i % 4], 7, 3.5); pen.fill(); }
    const print = new THREE.CanvasTexture(c);
    print.colorSpace = THREE.SRGBColorSpace;
    print.anisotropy = 8;
    const written = new THREE.MeshStandardMaterial({ map: print, roughness: 0.78, side: THREE.DoubleSide });

    const boards = bake(mesh(box(W + 0.07, 0.045, H + 0.1, 0.02, 4), cover, -W / 2 - 0.02, -0.06, 0), mesh(box(W + 0.07, 0.045, H + 0.1, 0.02, 4), cover, W / 2 + 0.02, -0.06, 0), mesh(box(0.12, 0.05, H + 0.1, 0.02, 4), cover, 0, -0.068, 0));
    // A sheet from the spine outwards. bend(u) gives the angle of the paper at u, from 0 at the spine to 1 at the edge
    const sheet = material => {
        const g = new THREE.PlaneGeometry(1, 1, COLS, 1), m = mesh(g, material);
        m.frustumCulled = false;
        m.shape = (bend, lift = 0) => {
            const p = g.attributes.position;
            let x = 0, y = lift;
            for (let i = 0; i <= COLS; i++) {
                if (i) { const a = bend((i - 0.5) / COLS); x += Math.cos(a) * W / COLS; y += Math.sin(a) * W / COLS; }
                p.setXYZ(i, x, y, -H / 2);
                p.setXYZ(i + COLS + 1, x, y, H / 2);
            }
            p.needsUpdate = true;
            g.computeVertexNormals();
        };
        return m;
    };
    const flipU = m => { const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); return m; };
    const right = sheet(written), left = flipU(sheet(written));
    right.shape(u => 0.5 * Math.pow(1 - u, 3) - 0.02, 0.05);
    left.shape(u => Math.PI - 0.5 * Math.pow(1 - u, 3) + 0.02, 0.05);
    const wedge = side => { const m = mesh(box(W - 0.02, 0.085, H - 0.01, 0.02, 3), paper, side * W / 2, 0, 0); return m; };
    const pages = Array.from({ length: 4 }, () => ({ m: sheet(written), at: -99 }));
    pages.forEach(p => { p.m.visible = false; });
    const ribbon = mesh(box(0.05, 0.008, 0.34, 0.004), gloss(CORAL), 0.12, -0.05, H / 2 + 0.16);
    const whole = group(boards, bake(wedge(1), wedge(-1)), right, left, ribbon, ...pages.map(p => p.m));
    object.add(whole);
    ground(object, '#4f8f8a', -0.5, 2.3, 1.5);
    let now = 0, n = 0;
    const turn = quiet => { const p = pages[n++ % 4]; if (now - p.at < 0.9) return; p.at = now; if (!quiet) sound.pop(1.7); };
    addEventListener('journal-row', () => turn(true));

    return {
        object,
        press() { turn(); },
        update({ t }) {
            now = t;
            whole.position.y = Math.sin(t * 1.1) * 0.03;
            whole.rotation.z = Math.sin(t * 0.8) * 0.02;
            pages.forEach(({ m, at }) => {
                const k = clamp((t - at) / 0.95);
                m.visible = k > 0 && k < 1;
                if (!m.visible) return;
                const e = k * k * (3 - 2 * k), a = Math.PI * e, curl = Math.sin(a);
                m.shape(u => a + curl * (0.75 - e) * 1.5 * (0.5 - u) * (e < 0.5 ? 1 : 0.7), 0.055);
            });
        }
    };
}

/* The at sign, for writing to me, with everything from the page going round it */
export function at(el, { visit }) {
    const object = group(), sign = mesh(glyph('@', { weight: 800, cells: quality.lite ? 100 : 170, puff: 0.95 }).geometry, gloss(CORAL, { roughness: 0.27, clearcoat: 1, clearcoatRoughness: 0.09 }));
    sign.scale.setScalar(1.4);
    const white = gloss('#ffffff'), blue = gloss('#5b73ff'), [heart] = makeIcons(), { truck, body, wheels } = makeVan(), { phone } = makePhone(), { sun } = makeSun(), { hat } = makeCap(), cloud = makeCloud();
    sun.position.set(0.42, 0.42, -0.4);
    const small = (parts, size, turnY = 0, turnX = 0.18, y = 0) => { const g = bake(...parts), hold = group(g); g.position.y = y; g.rotation.set(turnX, turnY, 0); g.scale.setScalar(size); return hold; };
    const cast = [
        ['ambulance', small([truck], 0.3, -0.6, 0.24)],
        ['smart-dialer', small([phone], 0.3, 0.4, 0.06)],
        ['audio-insight', small([makeMic()], 0.42, 0, 0.25, -0.24)],
        ['social-pulse', small([mesh(heart, gloss('#ff6fae'))], 0.24, 0.2, 0)],
        ['phatak-live', small([makeCar(0, { white, coral: gloss(CORAL), blue })], 1.35, -0.6, 0.3, -0.24)],
        ['skycast', small([cloud, sun], 0.27, 0, 0)],
        ['experience', small([makeFlask().flask], 0.31, 0, 0.1)],
        ['education', small([hat], 0.3, -0.35, 0.3)]
    ].map(([id, m], i) => ({ id, m, grow: new Spring(1, 180, 12), i }));

    // A paper plane that leaves with the message
    const tri = new Float32Array([0, 0, 0.34, -0.24, 0.05, -0.2, -0.03, 0.05, -0.2, 0, 0, 0.34, 0.03, 0.05, -0.2, 0.24, 0.05, -0.2, 0, 0, 0.34, -0.03, 0.05, -0.2, 0, -0.1, -0.2, 0, 0, 0.34, 0, -0.1, -0.2, 0.03, 0.05, -0.2]);
    const folded = new THREE.BufferGeometry();
    folded.setAttribute('position', new THREE.BufferAttribute(tri, 3));
    folded.computeVertexNormals();
    const plane = mesh(folded, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide }));
    const way = new THREE.CatmullRomCurve3([[0, 0, 0.25], [-0.75, 0.25, 0.75], [-0.35, 0.95, 0.4], [0.65, 0.7, 0.55], [0.4, -0.1, 1.2], [-0.8, 0.1, 1.5], [-2.4, 1.5, 1.2], [-4.6, 3.6, 0.6]].map(v => new THREE.Vector3(...v)));
    const ring = group(...cast.map(c => c.m));
    ring.rotation.x = 0.1;
    object.add(sign, ring, plane);
    ground(object, '#c2563f', -1.06, 2, 1.1);

    const spot = new THREE.Vector3(), ahead = new THREE.Vector3();
    let now = 0, sent = -99, around = 0;
    // The model under the pointer, measured on screen
    function under({ at: p, camera }) {
        let best = null, near = 0.0062;
        cast.forEach(c => {
            c.m.getWorldPosition(spot).project(camera);
            const dx = (spot.x - p.x) * camera.aspect, dy = spot.y - p.y, d = dx * dx + dy * dy;
            if (d < near * 1.6) { best = c; near = d / 1.6; }
        });
        return best;
    }
    return {
        object,
        // On a narrow screen the ring shrinks until it fits
        layout() { const w = el.clientWidth, size = Math.min(w, el.clientHeight * 1.2) / 2 * (+el.dataset.zoom || 1); if (w) object.scale.setScalar(Math.min(1, (w / 2 + 12) / (1.72 * size))); },
        tap({ aim }) { const c = under(aim); if (c) { sound.pluck(c.i + 4); visit(document.getElementById(c.id)); } else this.press({ tour: true }); },
        press({ tour, button } = {}) {
            sent = now;
            sound.whoosh();
            if (tour) return;
            const rest = 'Copy my address', done = text => { button.textContent = text; setTimeout(() => { button.textContent = rest; }, 1800); };
            navigator.clipboard.writeText(document.querySelector('.mail').textContent).then(() => done('Copied'), () => done('Could not copy'));
        },
        update({ t, dt, still, aim }) {
            now = t;
            const over = aim ? under(aim) : null;
            el.style.cursor = over ? 'pointer' : '';
            around += still ? 0 : dt * (over ? 0.03 : 0.2);
            sign.rotation.y = Math.sin(t * 0.8) * 0.28;
            sign.rotation.z = Math.sin(t * 0.6) * 0.04;
            sign.position.y = Math.sin(t * 1.1) * 0.03;
            cast.forEach((c, i) => {
                const a = around + TAU * i / cast.length;
                c.grow.goal = c === over ? 1.35 : 1;
                c.m.position.set(Math.cos(a) * 1.34, Math.sin(t * 1.2 + i * 2) * 0.035, Math.sin(a) * 1.34);
                c.m.rotation.y = Math.sin(t * 0.7 + i * 1.3) * 0.35;
                c.m.scale.setScalar(c.grow.step(dt));
            });
            const k = clamp((t - sent) / 2.6);
            plane.visible = k > 0 && k < 1;
            if (plane.visible) {
                const e = k * k * 0.55 + k * 0.45;
                way.getPoint(e, plane.position);
                way.getPoint(Math.min(1, e + 0.02), ahead);
                plane.lookAt(plane.parent.localToWorld(ahead));
                plane.scale.setScalar(ramp(0, 0.12, k) * 1.15 + 0.001);
            }
        }
    };
}
