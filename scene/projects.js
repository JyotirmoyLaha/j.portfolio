/* The six project scenes. Every builder returns { object, update(s) } in a box from -1 to 1.
   s: t seconds, dt, p how far through the section (0 to 1), pointer (x, y from the middle), voice */
import * as THREE from 'three';
import { glyph, inflate } from './inflate.js';
import { quality } from './studio.js';
import {
    TAU, clamp, mix, ramp, ease, Spring, gloss, satin, chalk, glass, metal, lamp, mesh, group, box, ball, pill, puck, turned,
    outline, tile, slab, melt, contact, catcher, bars
} from './kit.js';

const CORAL = '#ff5b42';
const matrix = new THREE.Matrix4(), spot = new THREE.Vector3(), turnQ = new THREE.Quaternion(), size = new THREE.Vector3(), tint = new THREE.Color();
const place = (m, i, x, y, z, s = 1, q = turnQ.identity()) => m.setMatrixAt(i, matrix.compose(spot.set(x, y, z), q, size.setScalar(s)));

/* ---------- Ambulance: driving, tracked, with the search widening around it ---------- */
export function ambulance() {
    const object = group(), van = group(), GROUND = -0.56, HALF = 0.37, WHEELS = [-0.58, 0.6];
    const white = gloss('#ffffff'), coral = gloss(CORAL), dark = satin('#333a4a'), window_ = glass('#2a4168');

    // One side view, with arches cut out for the wheels, given the width of the van
    const side = new THREE.Shape(), R = 0.235, axle = -0.37, sill = -0.35;
    side.moveTo(-0.92, sill);
    WHEELS.forEach(x => {
        const a = Math.acos(0.02 / R);
        side.lineTo(x - R * Math.sin(a), sill);
        side.absarc(x, axle, R, Math.PI / 2 + a, Math.PI / 2 - a, true);
    });
    side.lineTo(0.94, sill);
    side.quadraticCurveTo(1, sill, 1, sill + 0.07);
    side.lineTo(0.985, -0.08);
    side.quadraticCurveTo(0.97, 0.03, 0.87, 0.045);
    side.lineTo(0.76, 0.07);
    side.quadraticCurveTo(0.7, 0.085, 0.66, 0.14);
    side.lineTo(0.45, 0.43);
    side.quadraticCurveTo(0.38, 0.53, 0.27, 0.53);
    side.lineTo(-0.88, 0.53);
    side.quadraticCurveTo(-1, 0.53, -1, 0.41);
    side.lineTo(-1, sill + 0.08);
    side.quadraticCurveTo(-1, sill, -0.92, sill);
    van.add(mesh(slab(side, HALF * 2, 0.06, 20), white));
    van.add(mesh(box(1.86, 0.34, 0.4, 0.04), dark, -0.02, -0.24, 0));

    const pane = outline([[0.17, 0.09, 0.05], [0.63, 0.09, 0.06], [0.42, 0.39, 0.07], [0.17, 0.39, 0.05]]);
    [1, -1].forEach(s => {
        const z = s * (HALF + 0.002);
        van.add(mesh(slab(pane, 0.02, 0.008), window_, 0, 0, z));
        van.add(mesh(box(1.86, 0.075, 0.018, 0.009), coral, -0.03, -0.065, z));
        van.add(mesh(box(1.7, 0.026, 0.016, 0.008), coral, -0.1, -0.135, z));
        van.add(mesh(box(0.36, 0.115, 0.03, 0.015), coral, -0.44, 0.22, z), mesh(box(0.115, 0.36, 0.03, 0.015), coral, -0.44, 0.22, z));
        van.add(mesh(box(0.1, 0.026, 0.026, 0.012), metal(), 0.24, 0.02, z));
        van.add(mesh(box(0.07, 0.13, 0.06, 0.026), white, 0.64, 0.2, s * (HALF + 0.07)));
        van.add(mesh(box(0.035, 0.1, 0.15, 0.016), lamp('#fff3c9', { emissiveIntensity: 0.9 }), 0.985, -0.1, s * 0.25));
        van.add(mesh(box(0.03, 0.14, 0.07, 0.014), lamp(CORAL), -0.995, -0.05, s * 0.29));
    });
    const screen = mesh(box(0.35, 0.02, HALF * 2 - 0.12, 0.009), window_, 0.56, 0.29, 0);
    screen.rotation.z = Math.atan2(-0.29, 0.21);
    van.add(screen, mesh(box(0.03, 0.075, 0.24, 0.014), dark, 0.995, -0.12, 0));
    van.add(mesh(box(0.1, 0.09, 0.78, 0.04), satin('#dfe4ee'), 0.97, -0.3, 0), mesh(box(0.08, 0.08, 0.74, 0.035), satin('#dfe4ee'), -0.98, -0.3, 0));

    const lights = [CORAL, '#4d8dff'].map((c, i) => {
        const l = mesh(box(0.17, 0.11, 0.2, 0.05), lamp(c), 0.1, 0.595, i ? 0.13 : -0.13);
        van.add(l);
        return l.material;
    });
    van.add(mesh(box(0.24, 0.045, 0.54, 0.02), satin('#dfe4ee'), 0.1, 0.545, 0));

    const tyre = puck(0.19, 0.15, 0.05), hub = puck(0.115, 0.02, 0.01), nut = puck(0.017, 0.02, 0.006, 12);
    const wheels = WHEELS.flatMap(x => [1, -1].map(s => {
        const w = group(mesh(tyre, chalk('#3a4152')), mesh(hub, white, 0, 0, s * 0.075), mesh(puck(0.035, 0.03, 0.012), coral, 0, 0, s * 0.085));
        for (let k = 0; k < 5; k++) w.add(mesh(nut, dark, 0.075 * Math.cos(TAU * k / 5), 0.075 * Math.sin(TAU * k / 5), s * 0.084));
        w.position.set(x, axle, s * (HALF - 0.075));
        object.add(w);
        return w;
    }));

    // Road markings running past, and rings spreading out from the pickup
    const dashes = [0, 1, 2, 3, 4].map(() => mesh(box(0.3, 0.012, 0.045, 0.006), satin('#ffffff'), 0, GROUND + 0.006, 0.86));
    const ringShape = new THREE.RingGeometry(0.965, 1, 96).rotateX(-Math.PI / 2);
    const rings = [0, 1, 2].map(() => {
        const r = new THREE.Mesh(ringShape, new THREE.MeshBasicMaterial({ color: CORAL, transparent: true, depthWrite: false, toneMapped: false }));
        r.position.y = GROUND + 0.004;
        return r;
    });
    const drop = [[0, -0.3], [0.036, -0.238], [0.072, -0.175], [0.107, -0.114]];
    for (let i = 0; i <= 18; i++) { const a = -Math.PI / 6 + i / 18 * (Math.PI * 2 / 3); drop.push([0.165 * Math.cos(a), 0.03 + 0.165 * Math.sin(a)]); }
    const pin = group(mesh(turned(drop), coral), mesh(puck(0.07, 0.05, 0.02), white, 0, 0.04, 0.15), mesh(puck(0.07, 0.05, 0.02), white, 0, 0.04, -0.15));
    object.add(van, pin, ...dashes, ...rings, contact('#a33a28', 2.5, 1.35, 0, GROUND, 0, 0.36));
    const floor = catcher('#b8452f', 0.24);
    floor.position.y = GROUND;
    object.add(floor);

    return {
        object,
        update({ t, p }) {
            const roll = t * 2.6 + p * 5;
            wheels.forEach(w => { w.rotation.z = -roll / 0.19 * 0.5; });
            van.position.y = Math.sin(t * 9) * 0.004 + Math.sin(t * 3.1) * 0.006;
            van.rotation.z = Math.sin(t * 2.3) * 0.006;
            lights.forEach((m, i) => { m.emissiveIntensity = 0.25 + 2 * Math.pow(Math.max(0, Math.sin(t * 7 + i * Math.PI)), 3); });
            dashes.forEach((d, i) => {
                const x = 1.5 - ((roll * 0.5 + i * 0.6) % 3);
                d.position.x = x;
                d.scale.setScalar(Math.max(0.001, ramp(1.5, 1.1, Math.abs(x))));
            });
            rings.forEach((r, i) => {
                const k = (t * 0.28 + i / 3) % 1;
                r.scale.setScalar(mix(0.9, 1.35 + p * 0.75, k));
                r.material.opacity = 0.55 * Math.sin(Math.PI * k);
            });
            pin.position.set(-0.44, 0.87 + Math.abs(Math.sin(t * 2.4)) * 0.08, 0);
            pin.scale.setScalar(0.86);
            pin.rotation.y = t * 1.3;
        }
    };
}

/* ---------- Smart Dialer: a call on screen, with a scanner checking the voice ---------- */
export function dialer() {
    const object = group(), phone = group(), white = gloss('#ffffff'), green = gloss('#19b985'), coral = gloss(CORAL);
    phone.add(mesh(slab(tile(0.98, 1.92, 0.19), 0.15, 0.05, 18), white));
    phone.add(mesh(slab(tile(0.88, 1.82, 0.15), 0.02, 0.008, 18), gloss('#1fc08c', { roughness: 0.22 }), 0, 0, 0.073));
    phone.add(mesh(box(0.22, 0.05, 0.02, 0.025), satin('#ffffff'), 0, 0.82, 0.086));
    phone.add(mesh(box(0.03, 0.22, 0.06, 0.014), white, 0.495, 0.32, 0), mesh(box(0.03, 0.12, 0.06, 0.014), white, -0.495, 0.42, 0));

    // Whoever is calling
    phone.add(mesh(puck(0.19, 0.05, 0.02), gloss('#d8fbec'), 0, 0.53, 0.1), mesh(ball(0.068), green, 0, 0.575, 0.16));
    const chest = mesh(new THREE.SphereGeometry(0.115, 32, 16, 0, TAU, 0, Math.PI / 2), green, 0, 0.42, 0.13);
    chest.scale.set(1, 0.95, 0.5);
    phone.add(chest);

    const handset = inflate(120, 64, pen => {
        pen.lineWidth = 17;
        pen.lineCap = 'round';
        pen.beginPath();
        pen.arc(60, 78, 56, Math.PI * 1.22, Math.PI * 1.78);
        pen.stroke();
        [[17, 40, -0.55], [103, 40, 0.55]].forEach(([x, y, r]) => { pen.save(); pen.translate(x, y); pen.rotate(r); pen.beginPath(); pen.roundRect(-13, -9, 26, 25, 7); pen.fill(); pen.restore(); });
    }, { puff: 0.7, unit: 0.0021 });
    const hang = group(mesh(puck(0.15, 0.08, 0.035), coral), mesh(handset, white, 0, 0.012, 0.055));
    hang.position.set(0, -0.62, 0.12);
    phone.add(hang);

    // The voice, as bars standing off the glass
    const N = 15, plain = new THREE.Color('#ffffff'), waiting = new THREE.Color('#8fe6c4'), flagged = new THREE.Color(CORAL);
    const wave = bars(pill(0.036, 0.0001, 18), gloss('#ffffff'), N);
    const scan = mesh(new THREE.TorusGeometry(0.4, 0.022, 16, 72), gloss('#0e8f64', { roughness: 0.2 }));
    scan.rotation.y = Math.PI / 2;
    const call = group(wave, scan);
    call.position.set(0, -0.06, 0.36);

    // The verdict
    const tick = inflate(90, 80, pen => {
        pen.lineWidth = 19;
        pen.lineCap = pen.lineJoin = 'round';
        pen.beginPath();
        pen.moveTo(17, 42);
        pen.lineTo(37, 61);
        pen.lineTo(73, 20);
        pen.stroke();
    }, { puff: 0.7, unit: 0.0031 });
    const badge = group(mesh(puck(0.19, 0.1, 0.045), green), mesh(tick, white, 0, 0, 0.07));
    badge.position.set(0.56, 0.66, 0.3);
    const pop = new Spring(0, 210, 13);
    object.add(phone, call, badge, contact('#0e7a56', 1.7, 0.9, 0, -1.08, 0.1, 0.26));
    const floor = catcher('#138a62', 0.2);
    floor.position.y = -1.08;
    object.add(floor);

    return {
        object,
        update({ t, dt, voice }) {
            const lap = (t % 5.2) / 5.2, at = mix(-1.1, 1.1, ramp(0.08, 0.72, lap));
            scan.position.x = at;
            scan.scale.setScalar(Math.max(0.001, ramp(0.02, 0.1, lap) * ramp(0.8, 0.72, lap)));
            for (let i = 0; i < N; i++) {
                const x = (i - (N - 1) / 2) * 0.128, u = i / (N - 1);
                const beat = Math.abs(Math.sin(t * 3.1 + i * 1.7) * 0.55 + Math.sin(t * 5.3 + i * 0.9) * 0.45);
                const h = 0.05 + (0.11 + 0.4 * beat) * Math.sin(Math.PI * clamp(u * 0.9 + 0.05)) + (voice ? voice.bands[i] * 0.5 : 0);
                place(wave, i, x, -h / 2, 0);
                wave.heights.setX(i, h);
                const checked = ramp(-0.03, 0.05, at - x) * ramp(1, 0.92, lap);
                wave.setColorAt(i, tint.copy(waiting).lerp(i > 8 && i < 12 ? flagged : plain, checked));
            }
            wave.instanceMatrix.needsUpdate = wave.instanceColor.needsUpdate = wave.heights.needsUpdate = true;
            pop.goal = lap > 0.74 && lap < 0.97 ? 1 : 0;
            badge.scale.setScalar(Math.max(0.001, pop.step(dt)));
            badge.rotation.z = (1 - pop.value) * -0.9;
            phone.position.y = Math.sin(t * 1.2) * 0.025;
            call.position.y = -0.06 + Math.sin(t * 1.2 + 0.5) * 0.035;
        }
    };
}

/* ---------- Audio Insight: a microphone, and the sound travelling out from it ---------- */
export function audio() {
    const object = group(), Y = -0.5, spots = [], gap = 0.122;
    for (let row = -10; row <= 10; row++) for (let col = -11; col <= 11; col++) {
        const x = (col + (row & 1) / 2) * gap, z = row * gap * 0.866, r = Math.hypot(x, z);
        if (r < 1.16 && r > 0.29) spots.push({ x, z, r, a: Math.atan2(z, x) });
    }
    const field = bars(pill(0.047, 0.0001, quality.lite ? 8 : 12, quality.lite ? 2 : 4), gloss('#ffffff', { roughness: 0.4 }), spots.length);
    spots.forEach((s, i) => place(field, i, s.x, Y + 0.04, s.z));
    const low = new THREE.Color('#c3c9ff'), mid = new THREE.Color('#6474ff'), high = new THREE.Color(CORAL);

    const base = mesh(turned([[0, -0.1], [1.2, -0.1], [1.26, -0.07], [1.28, -0.02], [1.26, 0.03], [1.2, 0.05], [0, 0.05]], 96), gloss('#f1f2ff'), 0, Y, 0);

    // Dots pressed into the grille
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const pen = c.getContext('2d');
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, 32, 32);
    pen.fillStyle = '#000';
    [[8, 8], [24, 24]].forEach(([x, y]) => { pen.beginPath(); pen.arc(x, y, 6.4, 0, TAU); pen.fill(); });
    const dots = new THREE.CanvasTexture(c);
    dots.wrapS = dots.wrapT = THREE.RepeatWrapping;
    dots.repeat.set(26, 15);
    dots.anisotropy = 4;
    const mic = group(
        mesh(turned([[0, 0], [0.1, 0], [0.115, 0.02], [0.17, 0.62], [0.2, 0.68], [0.2, 0.72], [0, 0.72]]), gloss('#ffffff')),
        mesh(turned([[0, 0.7], [0.225, 0.7], [0.245, 0.72], [0.245, 0.78], [0.225, 0.8], [0, 0.8]]), gloss(CORAL)),
        mesh(ball(0.262, 56), metal('#cfd5f5', { roughness: 0.36, metalness: 0.7, bumpMap: dots, bumpScale: 3 }), 0, 0.98, 0),
        mesh(new THREE.TorusGeometry(0.264, 0.017, 12, 64).rotateX(Math.PI / 2), metal('#f4f6ff'), 0, 0.98, 0),
        mesh(box(0.05, 0.13, 0.03, 0.02), gloss('#6474ff'), 0, 0.42, 0.147)
    );
    mic.position.y = Y + 0.03;
    object.add(base, field, mic, contact('#4351c9', 3.3, 3.1, 0, Y - 0.1, 0, 0.3));
    const floor = catcher('#4351c9', 0.2);
    floor.position.y = Y - 0.1;
    object.add(floor);

    return {
        object,
        update({ t, p, voice }) {
            const loud = voice ? voice.level * 2 : 0;
            spots.forEach((s, i) => {
                const speaker = 0.55 + 0.45 * Math.sin(s.a * 3 + t * 0.5);
                const ring = Math.pow(0.5 + 0.5 * Math.sin(s.r * 8.5 - t * 3.2), 2.2);
                const fine = 0.5 + 0.5 * Math.sin(s.a * 9 - t * 1.4 + s.r * 6);
                const h = (0.05 + ring * (0.2 + 0.26 * speaker) * (0.7 + 0.5 * fine)) * (1.15 - s.r * 0.35) * (0.85 + p * 0.35) + loud * (1.2 - s.r) * 0.6;
                field.heights.setX(i, h);
                const k = clamp(h / 0.52);
                field.setColorAt(i, k < 0.55 ? tint.copy(low).lerp(mid, k / 0.55) : tint.copy(mid).lerp(high, ramp(0.66, 0.95, k)));
            });
            field.heights.needsUpdate = field.instanceColor.needsUpdate = true;
            mic.rotation.z = Math.sin(t * 1.3) * 0.035;
            mic.rotation.x = Math.cos(t * 1.1) * 0.03;
        }
    };
}

/* ---------- Social Pulse: posts that sort themselves into topics ---------- */
export function social() {
    const object = group(), COLOURS = ['#ff6fae', '#ffb02e', '#8b7bff'];
    const paint = COLOURS.map(c => gloss(c)), white = gloss('#ffffff');
    const heart = inflate(110, 100, pen => {
        pen.beginPath();
        pen.moveTo(55, 90);
        pen.bezierCurveTo(-18, 46, 10, 2, 38, 10);
        pen.bezierCurveTo(48, 13, 53, 20, 55, 27);
        pen.bezierCurveTo(57, 20, 62, 13, 72, 10);
        pen.bezierCurveTo(100, 2, 128, 46, 55, 90);
        pen.fill();
    }, { puff: 0.75, unit: 0.02 });
    const bubble = inflate(120, 104, pen => {
        pen.beginPath();
        pen.roundRect(8, 8, 104, 68, 32);
        pen.fill();
        pen.beginPath();
        pen.moveTo(28, 62);
        pen.lineTo(26, 97);
        pen.lineTo(60, 70);
        pen.fill();
    }, { puff: 0.62, unit: 0.0185 });
    const hash = glyph('#', { cells: 110, puff: 0.95 }).geometry.scale(2.1, 2.1, 2.1);
    const icons = [heart, bubble, hash], sphere = ball(1, 36);

    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const HOMES = [[-0.56, 0.36, 0.1], [0.6, 0.3, -0.05], [0.02, -0.5, 0.15]];
    const items = Array.from({ length: 48 }, (_, i) => {
        const topic = i % 3, icon = i < 3, r = icon ? 0.27 : i < 9 ? 0.18 : 0.07 + rand() * 0.085;
        const m = mesh(icon ? icons[topic] : sphere, icon ? white : paint[topic]);
        m.scale.setScalar(icon ? r * 0.98 : r);
        object.add(m);
        return { m, r, topic, icon, x: rand() * 2 - 1, y: rand() * 2 - 1, z: rand() - 0.5, vx: 0, vy: 0, vz: 0 };
    });
    object.add(contact('#a83c7c', 2.2, 1.3, 0, -1.12, 0, 0.22));
    const floor = catcher('#b8478a', 0.17);
    floor.position.y = -1.12;
    object.add(floor);
    let apart = 0;

    return {
        object,
        update({ t, dt, p, pinned, near }) {
            const sorted = pinned ? ramp(0.18, 0.5, p) : ramp(-0.3, 0.3, Math.sin(t * 0.7));
            apart = ease(apart, sorted, 5, dt);
            const steps = Math.max(1, Math.round(dt / 0.016));
            for (let step = 0; step < steps; step++) {
                items.forEach(b => {
                    const home = HOMES[b.topic], k = 0.0052;
                    b.vx += (home[0] * apart - b.x) * k;
                    b.vy += (home[1] * apart + Math.sin(t * 1.1 + b.topic * 2) * 0.03 - b.y) * k;
                    b.vz += (home[2] * apart + (b.icon ? 0.62 : -0.05) - b.z) * k * 1.4; // icons ride at the front
                    if (near) { // the pointer pushes through them
                        const dx = b.x - near.x, dy = b.y - near.y, d = Math.hypot(dx, dy, b.z * 0.6) || 1, reach = 0.36 + b.r;
                        if (d < reach) { const f = (reach - d) * 0.045 / d; b.vx += dx * f; b.vy += dy * f; b.vz -= f * 0.05; }
                    }
                    b.vx *= 0.93; b.vy *= 0.93; b.vz *= 0.9;
                    b.x += b.vx; b.y += b.vy; b.z += b.vz;
                });
                for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
                    const a = items[i], b = items[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, gap = a.r + b.r + 0.006, d2 = dx * dx + dy * dy + dz * dz;
                    if (d2 >= gap * gap || !d2) continue;
                    const d = Math.sqrt(d2), k = (gap - d) / d * 0.5, wa = b.r / (a.r + b.r) * 2 * k, wb = a.r / (a.r + b.r) * 2 * k;
                    a.x -= dx * wa; a.y -= dy * wa; a.z -= dz * wa;
                    b.x += dx * wb; b.y += dy * wb; b.z += dz * wb;
                }
            }
            items.forEach((b, i) => {
                b.m.position.set(b.x, b.y, b.z);
                if (b.icon) b.m.rotation.set(Math.sin(t * 0.9 + i) * 0.14, Math.sin(t * 0.7 + i * 2) * 0.2, Math.sin(t * 0.8 + i * 3) * 0.1);
            });
        }
    };
}

/* ---------- Phatak Live: a train on a loop, and gates that close for it ---------- */
export function crossing() {
    const object = group(), R = 0.78, TOP = 0, white = gloss('#ffffff'), coral = gloss(CORAL), blue = gloss('#3f7df6'), cream = gloss('#fff3cf');
    object.add(mesh(turned([[0, -0.2], [1.16, -0.2], [1.22, -0.17], [1.24, -0.1], [1.22, -0.03], [1.16, 0], [0, 0]], 96), cream));
    object.add(mesh(puck(1.15, 0.03, 0.014, 96).rotateX(Math.PI / 2), satin('#b5e8bd'), 0, 0.004, 0));
    const steel = metal('#c9cfdd');
    [R - 0.075, R + 0.075].forEach(r => object.add(mesh(new THREE.TorusGeometry(r, 0.013, 10, 128).rotateX(Math.PI / 2), steel, 0, 0.05, 0)));
    const sleepers = new THREE.InstancedMesh(box(0.27, 0.022, 0.05, 0.009, 2), satin('#e0a94a'), 44);
    sleepers.castShadow = sleepers.receiveShadow = true;
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
    for (let i = 0; i < 44; i++) { const a = TAU * i / 44; place(sleepers, i, R * Math.cos(a), 0.027, R * Math.sin(a), 1, q.setFromAxisAngle(up, -a)); }
    object.add(sleepers);

    // The road over it, front to middle
    object.add(mesh(box(0.42, 0.045, 0.78, 0.02), satin('#8f98b3'), 0, 0.024, 0.83));
    [0.5, 0.64, 0.95, 1.09].forEach(z => object.add(mesh(box(0.028, 0.006, 0.08, 0.003), white, 0, 0.049, z)));

    // Two striped gates, one from each side
    const arms = [[-0.3, 1.02, 1], [0.3, 0.53, -1]].map(([x, z, dir]) => {
        const post = group(mesh(box(0.13, 0.2, 0.13, 0.03), white, 0, 0.1, 0), mesh(puck(0.05, 0.17, 0.02), coral, 0, 0.19, 0));
        const arm = group();
        for (let k = 0; k < 7; k++) arm.add(mesh(k === 6 ? pill(0.026, 0.05) : new THREE.CylinderGeometry(0.026, 0.026, 0.0902, 18), k % 2 ? white : coral, dir * (0.045 + k * 0.09), 0, 0));
        arm.children.forEach(m => { m.rotation.z = Math.PI / 2; });
        arm.add(mesh(box(0.11, 0.1, 0.09, 0.025), satin('#5b6480'), -dir * 0.1, 0, 0));
        arm.position.y = 0.19;
        post.add(arm);
        post.position.set(x, TOP, z);
        object.add(post);
        return { arm, dir, spring: new Spring(0, 46, 9) };
    });

    // Signal: red while the gate is shut, green when the road is clear
    const stop = lamp('#ff4a33'), go = lamp('#25c78b');
    const signal = group(
        mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.62, 18), white, 0, 0.31, 0),
        mesh(box(0.17, 0.32, 0.1, 0.045), satin('#424b66'), 0, 0.68, 0),
        mesh(ball(0.052), stop, 0, 0.755, 0.045), mesh(ball(0.052), go, 0, 0.61, 0.045)
    );
    signal.position.set(0.42, 0, 1.0);
    object.add(signal);

    // Trees and a small station in the middle
    [[-0.22, -0.26, 0.15, 0.2], [0.02, -0.4, 0.11, 0.13], [-0.4, -0.05, 0.1, 0.12]].forEach(([x, z, r, y]) =>
        object.add(mesh(new THREE.CylinderGeometry(0.02, 0.024, y, 12), satin('#c98b4a'), x, y / 2, z), mesh(ball(r), chalk('#35bd7c'), x, y + r * 0.75, z), mesh(ball(r * 0.68), chalk('#55d294'), x + r * 0.5, y + r * 0.45, z + r * 0.4)));
    const roof = mesh(slab(outline([[-0.26, 0, 0.02], [0.26, 0, 0.02], [0, 0.17, 0.05]]), 0.34, 0.02), coral, 0, 0.23, 0);
    const house = group(mesh(box(0.42, 0.24, 0.28, 0.03), white, 0, 0.12, 0), roof, mesh(box(0.1, 0.15, 0.02, 0.01), blue, 0, 0.08, 0.14),
        mesh(box(0.08, 0.08, 0.02, 0.01), glass(), -0.13, 0.13, 0.14), mesh(box(0.08, 0.08, 0.02, 0.01), glass(), 0.13, 0.13, 0.14));
    house.position.set(0.2, 0, -0.12);
    house.rotation.y = -0.25;
    object.add(house);

    // An engine and two coaches
    const body = slab(tile(0.34, 0.22, 0.05), 0.2, 0.04), roofShape = box(0.3, 0.04, 0.16, 0.018), pane = box(0.06, 0.07, 0.206, 0.012), wheel = puck(0.036, 0.19, 0.01, 20);
    const cars = [0, 1, 2].map(i => {
        const car = group(mesh(body, i ? blue : coral, 0, 0.18, 0), mesh(roofShape, white, 0, 0.295, 0), mesh(box(0.335, 0.03, 0.204, 0.01), white, 0, 0.115, 0));
        [-0.1, 0, 0.1].forEach(x => { if (i || x < 0.05) car.add(mesh(pane, glass(), x, 0.2, 0)); });
        [-0.1, 0.1].forEach(x => car.add(mesh(wheel, satin('#424b66'), x, 0.076, 0)));
        if (!i) car.add(mesh(box(0.02, 0.08, 0.15, 0.009), glass(), 0.166, 0.21, 0), mesh(ball(0.02, 16), lamp('#fff3c9', { emissiveIntensity: 1.6 }), 0.17, 0.125, 0.055), mesh(ball(0.02, 16), lamp('#fff3c9', { emissiveIntensity: 1.6 }), 0.17, 0.125, -0.055));
        object.add(car);
        return car;
    });
    object.add(contact('#a87a10', 3.2, 3, 0, -0.2, 0, 0.34));
    const floor = catcher('#b07f12', 0.22);
    floor.position.y = -0.2;
    object.add(floor);

    return {
        object,
        update({ t, dt }) {
            // Angle 0 is the far right; the road crosses at a quarter turn, nearest the viewer
            const head = t * 0.72;
            cars.forEach((car, i) => {
                const a = head - i * 0.49;
                car.position.set(R * Math.cos(a), 0.012, R * Math.sin(a));
                car.rotation.y = -a - Math.PI / 2;
            });
            const before = ((Math.PI / 2 - head) % TAU + TAU) % TAU; // how far the engine still has to go
            const shut = before < 1.5 || before > TAU - 1.55;
            arms.forEach(({ arm, dir, spring }) => {
                spring.goal = shut ? 0.02 : 1.2;
                arm.rotation.z = dir * spring.step(dt);
            });
            stop.emissiveIntensity = shut ? 1.1 + Math.sin(t * 8) * 0.7 : 0;
            stop.color.set(shut ? '#ff4a33' : '#8d5a5c');
            go.emissiveIntensity = shut ? 0 : 1.2;
            go.color.set(shut ? '#4d7a72' : '#25c78b');
        }
    };
}

/* ---------- SkyCast: rain first, then the sun comes out as you scroll ---------- */
export function weather() {
    const object = group(), cloud = group(), white = chalk('#ffffff', { roughness: 0.62 });
    cloud.add(mesh(melt([[-0.5, -0.05, 0, 0.29], [-0.18, 0.15, 0.02, 0.35], [0.22, 0.17, -0.02, 0.31], [0.5, -0.04, 0.02, 0.28], [0.02, -0.1, 0.14, 0.31], [-0.77, -0.15, 0, 0.18], [0.76, -0.15, 0, 0.18], [-0.32, -0.17, 0.12, 0.23], [0.34, -0.17, 0.13, 0.23]], 0.035, quality.lite ? 70 : 130), white));
    const puffy = group(mesh(melt([[-0.17, 0, 0, 0.13], [0, 0.05, 0.02, 0.17], [0.18, 0, 0, 0.12]], 0.028, 64), white));

    const amber = gloss('#ffb21f', { roughness: 0.3 }), sun = group(mesh(ball(0.4, 64), amber));
    const rays = group();
    for (let k = 0; k < 12; k++) {
        const r = mesh(pill(0.036, k % 2 ? 0.07 : 0.14), amber), a = TAU * k / 12;
        r.position.set(0.58 * Math.cos(a), 0.58 * Math.sin(a), 0);
        r.rotation.z = a - Math.PI / 2;
        rays.add(r);
    }
    sun.add(rays);

    const DROPS = 26, drops = new THREE.InstancedMesh(pill(0.02, 0.07), gloss('#3d9bff'), DROPS);
    drops.castShadow = true;
    drops.frustumCulled = false;
    const seeds = Array.from({ length: DROPS }, (_, i) => ({ x: -0.72 + 1.44 * ((i * 0.618) % 1), z: -0.12 + 0.34 * ((i * 0.377) % 1), lag: (i * 0.731) % 1 }));

    object.add(cloud, puffy, sun, drops, contact('#3f7fb5', 2, 1, 0, -1.02, 0, 0.2));
    const floor = catcher('#3f7fb5', 0.17);
    floor.position.y = -1.02;
    object.add(floor);

    return {
        object,
        update({ t, p, pinned }) {
            const fine = pinned ? ramp(0.1, 0.62, p) : 0.5 + 0.5 * Math.sin(t * 0.45);
            cloud.position.set(-0.08 - fine * 0.12, 0.02 - fine * 0.2 + Math.sin(t * 0.9) * 0.025, 0.1);
            puffy.position.set(0.72 + Math.sin(t * 0.5) * 0.08, -0.52 - fine * 0.02, 0.36);
            sun.position.set(0.34 + fine * 0.14, 0.18 + fine * 0.27, -0.42);
            sun.rotation.z = t * 0.22 + fine * 1.6;
            rays.scale.setScalar(0.72 + fine * 0.28 + Math.sin(t * 2) * 0.02);
            const wet = 1 - fine;
            seeds.forEach((d, i) => {
                const k = (t * 0.85 + d.lag) % 1;
                place(drops, i, d.x - 0.12 - k * 0.1, -0.24 - k * k * 0.74, d.z + 0.1, Math.max(0.001, ramp(0, 0.12, k) * ramp(1, 0.9, k) * ramp(d.lag * 0.8, d.lag * 0.8 + 0.2, wet)));
            });
            drops.instanceMatrix.needsUpdate = true;
        }
    };
}
