/* Smaller objects for the rest of the page */
import * as THREE from 'three';
import { glyph } from './inflate.js';
import { quality } from './studio.js';
import { TAU, clamp, mix, ramp, ease, gloss, satin, mesh, group, box, ball, pill, puck, turned, contact, catcher, bars } from './kit.js';

const CORAL = '#ff5b42';

function ground(object, color, y, w = 1.5, d = 1) {
    const floor = catcher(color, 0.18);
    floor.position.y = y;
    object.add(floor, contact(color, w, d, 0, y, 0, 0.26));
}

/* Research: a flask on the go */
export function flask() {
    const object = group();
    const clear = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide, depthWrite: false });
    const wall = [[0, -0.8], [0.62, -0.8], [0.7, -0.76], [0.71, -0.68], [0.66, -0.56], [0.24, 0.2], [0.2, 0.32], [0.2, 0.72], [0.24, 0.76], [0.26, 0.8]];
    const jar = mesh(turned(wall, 72), clear);
    jar.renderOrder = 5;
    jar.castShadow = true;
    const lip = mesh(new THREE.TorusGeometry(0.235, 0.036, 14, 56).rotateX(Math.PI / 2), gloss('#ffffff'), 0, 0.79, 0);
    const juice = mesh(turned([[0, -0.77], [0.6, -0.77], [0.665, -0.73], [0.67, -0.67], [0.62, -0.56], [0.41, -0.16], [0.38, -0.14], [0, -0.14]], 72), gloss('#5b73ff', { roughness: 0.2 }));
    const bubbles = Array.from({ length: 9 }, (_, i) => mesh(ball(0.035 + (i % 3) * 0.018, 20), gloss(i % 3 ? '#8fa0ff' : CORAL)));
    object.add(juice, jar, lip, ...bubbles);
    ground(object, '#5b6796', -0.8);
    return {
        object,
        update({ t }) {
            object.rotation.z = Math.sin(t * 1.4) * 0.05;
            bubbles.forEach((b, i) => {
                const k = (t * 0.26 + i * 0.618) % 1, a = i * 2.4 + t * 0.6, r = mix(0.24, 0.07, ramp(0, 0.45, k)) * (0.5 + 0.5 * ((i * 0.37) % 1));
                b.position.set(Math.cos(a) * r, mix(-0.16, 1.12, k), Math.sin(a) * r);
                b.scale.setScalar(Math.max(0.001, ramp(0, 0.1, k) * ramp(1, 0.86, k)));
            });
        }
    };
}

/* Study: a graduation cap with a swinging tassel */
export function cap() {
    const object = group(), hat = group(), cloth = satin('#3f55d8', { roughness: 0.42 }), gold = gloss('#ffb21f');
    const board = mesh(box(1.3, 0.075, 1.3, 0.035, 4), cloth, 0, 0.18, 0);
    board.rotation.y = Math.PI / 4;
    hat.add(board, mesh(turned([[0, -0.32], [0.44, -0.32], [0.48, -0.29], [0.47, 0.16], [0, 0.16]], 64), cloth), mesh(puck(0.055, 0.04, 0.015).rotateX(Math.PI / 2), gold, 0, 0.23, 0));
    const cord = new THREE.CatmullRomCurve3([[0, 0.235, 0], [0.35, 0.235, 0.14], [0.76, 0.23, 0.28], [0.82, 0.2, 0.3]].map(v => new THREE.Vector3(...v)));
    hat.add(mesh(new THREE.TubeGeometry(cord, 40, 0.016, 10), gold));
    const tassel = group(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 10), gold, 0, -0.13, 0), mesh(ball(0.05, 24), gold, 0, -0.28, 0), mesh(turned([[0, -0.52], [0.075, -0.52], [0.085, -0.5], [0.04, -0.3], [0, -0.3]], 28), gold));
    tassel.position.set(0.82, 0.2, 0.3);
    hat.add(tassel);
    object.add(hat);
    ground(object, '#5b6796', -0.72, 1.7, 1.2);
    return {
        object,
        update({ t }) {
            hat.position.y = 0.06 + Math.sin(t * 1.3) * 0.05;
            hat.rotation.z = -0.1 + Math.sin(t * 1.1) * 0.04;
            tassel.rotation.z = 0.1 + Math.sin(t * 1.9) * 0.2;
            tassel.rotation.x = Math.sin(t * 1.5) * 0.12;
        }
    };
}

/* A year on GitHub as a small city: one block a day, one street a weekday */
export function city(el, { wake }) {
    const object = group(), SHADES = ['#e7eaf3', '#ffd0c4', '#ffa48f', '#ff7a5f', '#ff4e33'].map(c => new THREE.Color(c)), PICKED = new THREE.Color('#5b73ff');
    let blocks = [], solid = null, weeks = 53, cell = 1, age = 0, picked = null, data = null;
    const box3 = new THREE.Box3(), ray = new THREE.Raycaster(), flip = new THREE.Matrix4(), hit = new THREE.Vector3(), m4 = new THREE.Matrix4();
    const floor = catcher('#5b6796', 0.22, { w: 3.4, d: 1.6 });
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
        object, flat: true, still: 0.3,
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

/* The at sign, for writing to me */
export function at() {
    const object = group(), sign = mesh(glyph('@', { weight: 800, cells: quality.lite ? 100 : 170, puff: 0.95 }).geometry, gloss(CORAL, { roughness: 0.27, clearcoat: 1, clearcoatRoughness: 0.09 }));
    sign.scale.setScalar(1.62);
    const friends = [[0.13, '#5b73ff', 1.08, 0.42, 0], [0.09, '#ffb21f', 1.14, 0.42, 2.3], [0.065, '#25c78b', 1.02, 0.42, 4.4]].map(([r, c, far, speed, from]) => ({ m: mesh(ball(r, 36), gloss(c)), far, speed, from }));
    object.add(sign, ...friends.map(f => f.m));
    ground(object, '#c2563f', -1.02, 1.8, 0.9);
    return {
        object,
        update({ t }) {
            sign.rotation.y = Math.sin(t * 0.8) * 0.35;
            sign.rotation.z = Math.sin(t * 0.6) * 0.05;
            sign.position.y = Math.sin(t * 1.1) * 0.035;
            friends.forEach(f => {
                const a = t * f.speed + f.from;
                f.m.position.set(Math.cos(a) * f.far, Math.sin(a * 1.3 + f.from) * 0.5, Math.sin(a) * f.far * 0.8);
            });
        }
    };
}
