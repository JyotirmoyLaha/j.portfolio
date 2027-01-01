/* The opening: sound bars that turn into the name, and the sphere that listens */
import * as THREE from 'three';
import { line } from './inflate.js';
import { TAU, clamp, ramp, ease, Spring, gloss, mesh, group, ball, pill, tile, slab, catcher, bars } from './kit.js';
import { PX, SMALL, quality } from './studio.js';
import { sound } from './sound.js';

const CORAL = '#ff5b42';

/* The name sits exactly where the page's own heading is: one 3D line for each .name-line */
export function name(el) {
    const object = group(), rows = [...el.querySelectorAll('.name-line')];
    const coat = gloss(CORAL, { roughness: 0.27, clearcoat: 1, clearcoatRoughness: 0.09 });
    const bar = pill(0.5, 1, 20);
    const letters = [];
    const lines = rows.map((row, r) => {
        const { letters: made, width } = line(row.textContent.trim(), { weight: 800, spacing: 0.012, cells: quality.lite ? 54 : SMALL ? 78 : 100, puff: 0.86 });
        const home = group();
        object.add(home);
        made.forEach((g, i) => {
            const at = group(), solid = mesh(g.geometry, coat), beat = mesh(bar, coat);
            at.position.set(g.x, 0, 0);
            at.add(solid, beat);
            home.add(at);
            letters.push({ at, solid, beat, x: g.x, y: g.y, n: letters.length, along: i / (made.length - 1), row: r, grow: new Spring(0, 130, 10.5), lift: new Spring(0, 90, 9), tiltX: new Spring(0, 90, 10), tiltY: new Spring(0, 90, 10), seen: false });
        });
        return { row, home, width };
    });
    const wall = catcher('#6d83bd', 0.2, { wall: true, w: 1, d: 1 });
    wall.position.z = -0.62;
    object.add(wall);
    let em = 1, start = null;

    return {
        object, free: true,
        layout({ W, H }) {
            // The heading may be scrolled away, so measure it against its own box
            const box = el.getBoundingClientRect(), cx = box.left + box.width / 2, cy = box.top + box.height / 2;
            em = parseFloat(getComputedStyle(el).fontSize) * PX;
            wall.scale.set(box.width * PX * 1.7, box.height * PX * 2.4, 1);
            lines.forEach(({ row, home, width }) => {
                const r = row.getBoundingClientRect();
                home.scale.setScalar(em);
                home.position.set((r.left - cx) * PX, -(r.top + r.height / 2 - cy) * PX - 0.345 * em, 0);
                home.userData.left = r.left;
                home.userData.wide = width * em / PX;
            });
        },
        // The letters are thirteen keys: each one hops and plays its note
        tap({ x, y }) {
            const box = el.getBoundingClientRect(), cy = box.top + box.height / 2;
            let best = null, near = 0.55;
            letters.forEach(l => {
                const home = l.at.parent, px = home.userData.left + l.x * em / PX, py = cy - home.position.y / PX - 0.345 * em / PX, d = Math.hypot((x - px) * PX / em * 1.3, (y - py) * PX / em);
                if (d < near) { near = d; best = l; }
            });
            if (best) { best.lift.speed += 7; best.tiltX.speed -= 5; sound.pluck(best.n + 2, { gain: 0.2 }); }
        },
        update({ t, dt, voice, screen, still }) {
            if (start === null) start = t;
            const age = still ? 99 : t - start - 0.5, // the camera is still inside the pearl
                listening = voice && voice.on;
            letters.forEach(l => {
                const turn = 1.05 + l.along * 0.5 + l.row * 0.18, in_ = ramp(l.along * 0.3, l.along * 0.3 + 0.35, age);
                // Before its turn each letter is a bar in a sound wave
                const out = ramp(turn, turn - 0.16, age), h = 0.2 + 0.52 * Math.abs(Math.sin(age * 5.2 + l.n * 0.85) * Math.sin(age * 2.3 + l.n * 0.4));
                l.beat.visible = out > 0.01 && in_ > 0.01;
                l.beat.position.y = 0.345;
                l.beat.scale.set(0.15 * out * in_, h * out * in_ / 2 + 0.001, 0.15 * out * in_);
                l.grow.goal = age > turn ? 1 : 0;
                if (still) l.grow.jump(1);
                const g = l.grow.step(dt), here = l.at.parent.userData;
                l.solid.visible = g > 0.01;

                let push = 0, tx = 0, ty = 0;
                if (screen && age > 2) {
                    const px = here.left + l.x * em / PX, py = screen.y0 - l.at.parent.position.y / PX - 0.345 * em / PX;
                    const dx = (screen.x - px) * PX / em, dy = (screen.y - py) * PX / em, near = Math.exp(-(dx * dx + dy * dy) * 2.4);
                    push = -near * 0.24;
                    ty = clamp(dx, -0.6, 0.6) * near * 1.1;
                    tx = clamp(dy, -0.6, 0.6) * near * 1.1;
                }
                const loud = listening ? voice.bands[1 + Math.floor(l.along * 11)] : 0;
                l.lift.goal = push + loud * 0.5;
                l.tiltX.goal = tx;
                l.tiltY.goal = ty;
                const sway = still ? 0 : 1;
                l.solid.position.set(0, l.y + Math.sin(t * 1.15 + l.n * 0.75) * 0.012 * sway, l.lift.step(dt) + (1 - g) * 0.5);
                l.solid.rotation.set(l.tiltX.step(dt) + Math.sin(t * 0.9 + l.n) * 0.035 * sway, l.tiltY.step(dt) + (1 - g) * -1.9 + Math.sin(t * 0.7 + l.n * 0.6) * 0.06 * sway, 0);
                l.solid.scale.setScalar(Math.max(0.001, g * (1 + loud * 0.2)));
            });
        }
    };
}

/* A pearl that ripples with the visitor's voice */
export function voice() {
    const object = group(), BANDS = 16;
    const uniforms = { uTime: { value: 0 }, uLevel: { value: 0 }, uBands: { value: new Float32Array(BANDS) } };
    const patch = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
            uniform float uTime, uLevel, uBands[${BANDS}];
            float swell(vec3 d) {
                float slow = sin(d.x * 2.1 + uTime * .9) * sin(d.y * 2.6 - uTime * .7) + .7 * sin(d.z * 3.1 + uTime * 1.1 + d.x * 1.4);
                float x = clamp(abs(d.y) * ${BANDS}. - .5, 0., ${BANDS - 1}.), i = min(floor(x), ${BANDS - 2}.);
                float heard = mix(uBands[int(i)], uBands[int(i) + 1], x - i);
                float fine = sin(d.y * 13. + uTime * 4.) * sin(d.x * 9. - uTime * 3.);
                return slow * (.04 + uLevel * .14) + fine * uLevel * .12 + heard * .34;
            }
            vec3 skin(vec3 d) { return d * (.78 + swell(d)); }`)
            .replace('#include <beginnormal_vertex>', `
            vec3 dir = normalize(position), sideA = normalize(cross(dir, abs(dir.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), sideB = cross(dir, sideA);
            vec3 here = skin(dir);
            vec3 objectNormal = normalize(cross(skin(normalize(dir + sideA * .02)) - here, skin(normalize(dir + sideB * .02)) - here));
            if (dot(objectNormal, dir) < 0.) objectNormal = -objectNormal;`)
            .replace('#include <begin_vertex>', 'vec3 transformed = skin(normalize(position));');
    };
    // Thin colours slide over the pearl as it moves, like oil on water
    const pearl = quality.lite ? new THREE.MeshStandardMaterial({ color: '#a9bcff', roughness: 0.2, metalness: 0.25 })
        : new THREE.MeshPhysicalMaterial({ color: '#e9e4ff', roughness: 0.17, metalness: 0.62, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [300, 300] });
    pearl.onBeforeCompile = shader => {
        patch(shader);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', 'varying vec3 film;\n#include <common>').replace('#include <project_vertex>', 'film = transformed;\n#include <project_vertex>');
        shader.fragmentShader = 'varying vec3 film;\nuniform float uTime;\n' + shader.fragmentShader.replace('#include <lights_fragment_begin>',
            `#ifdef USE_IRIDESCENCE
                material.iridescenceThickness = 330. + 120. * sin(film.y * 2.6 + film.x * 1.7 + uTime * .5) + 60. * sin(film.z * 4. - film.y * 3. + uTime * .35);
            #endif
            #include <lights_fragment_begin>`);
    };
    const orb = mesh(ball(1, quality.lite ? 56 : SMALL ? 80 : 120), pearl);
    orb.receiveShadow = false;
    orb.frustumCulled = false;
    orb.customDepthMaterial = new THREE.MeshDepthMaterial();
    orb.customDepthMaterial.onBeforeCompile = shader => { patch(shader); shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = skin(normalize(position));'); };

    const moons = [[0.13, CORAL, 1.04, 0.5, 0], [0.075, '#5b73ff', 1.12, -0.38, 2.4], [0.05, '#ffb21f', 0.98, 0.7, 4.2]].map(([r, c, far, speed, from]) => ({ m: mesh(ball(r, 32), gloss(c)), far, speed, from }));
    object.add(orb, ...moons.map(o => o.m));
    let kick = 0;

    return {
        object,
        tap() { kick = 1; sound.chord([0, 4, 7, 11]); },
        update({ t, dt, voice: v, opening }) {
            uniforms.uTime.value = t;
            uniforms.uLevel.value = ease(uniforms.uLevel.value, v ? v.level : 0, 14, dt);
            if (v) v.bands.forEach((b, i) => { uniforms.uBands.value[i] = ease(uniforms.uBands.value[i], b, 16, dt); });
            kick = ease(kick, 0, 2.6, dt);
            if (kick > 0.002 && !v) { uniforms.uLevel.value = kick * 0.75; uniforms.uBands.value.fill(kick * 0.12); }
            else if (!v) uniforms.uBands.value.forEach((b, i) => { uniforms.uBands.value[i] = ease(b, 0, 6, dt); });
            orb.castShadow = opening < 0.25; // the camera starts inside it
            orb.rotation.y = t * 0.12;
            moons.forEach(o => {
                const a = t * o.speed + o.from;
                o.m.position.set(Math.cos(a) * o.far, Math.sin(a * 0.8 + o.from) * 0.42, Math.sin(a) * o.far);
            });
        }
    };
}

/* The photograph on a slab of sky, with a voice print circling it */
export function portrait(el, { onLoad }) {
    const object = group(), W = 2, H = W * 624 / 500, TOP = H / 2 - H * 0.11, soft = 0.17;
    const flat = (shape, map, box, z, more) => {
        const g = new THREE.ShapeGeometry(shape, 24), p = g.attributes.position, uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - box[0]) / box[2], (p.getY(i) - box[1]) / box[3]);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, toneMapped: false, ...more }));
        m.position.z = z;
        return m;
    };
    const frame = (x0, y0, x1, y1, r, top) => {
        const s = new THREE.Shape();
        s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
        s.lineTo(x1, y1 - top); if (top) s.quadraticCurveTo(x1, y1, x1 - top, y1); s.lineTo(x0 + top, y1);
        if (top) s.quadraticCurveTo(x0, y1, x0, y1 - top); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
        return s;
    };
    // The ordinary pictures stay on the page until these copies of them are ready to take over
    const photos = [...el.querySelectorAll('img')];
    const [sky, person] = photos.map(img => { const tx = new THREE.Texture(img); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx; });
    object.visible = false;
    Promise.all(photos.map(img => img.decode())).then(() => {
        sky.needsUpdate = person.needsUpdate = object.visible = true;
        el.classList.add('built');
        onLoad();
    }).catch(() => {});
    const high = TOP + H / 2, block = mesh(slab(tile(W + 0.1, high + 0.1, soft + 0.05), 0.2, 0.05, 18), gloss('#ffffff'), 0, (TOP - H / 2) / 2, -0.12);
    const shade = catcher('#2d5f8c', 0.3, { wall: true });
    shade.geometry = new THREE.ShapeGeometry(frame(-1, -H / 2, 1, TOP, soft, soft), 24);
    shade.geometry.attributes.uv.array.fill(0.5);
    shade.position.z = -0.008;
    const cut = flat(frame(-1, -H / 2, 1, H / 2, soft, 0), person, [-1, -H / 2, W, H], 0.03, { transparent: true, alphaTest: 0.45 });
    cut.castShadow = true;
    object.add(block, flat(frame(-1, -H / 2, 1, TOP, soft, soft), sky, [-1, -H / 2, W, high], -0.014), shade, cut);

    const COUNT = SMALL ? 60 : 84, ring = group(), print = bars(pill(0.0145, 0.0001, 12), gloss('#ffffff'), COUNT), q = new THREE.Quaternion();
    const coral = new THREE.Color(CORAL), white = new THREE.Color('#ffffff'), m4 = new THREE.Matrix4(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    ring.add(print);
    ring.position.set(0, -0.5, 0);
    ring.rotation.set(0.2, 0, -0.07);
    object.add(ring);

    const wall = catcher('#4d87b5', 0.24, { wall: true, w: 4.4, d: 4.6 });
    wall.position.set(0.2, -0.3, -0.62);
    object.add(wall);
    return {
        object, still: 0.35,
        update({ t, voice: v }) {
            for (let i = 0; i < COUNT; i++) {
                const a = TAU * i / COUNT, b = a + t * 0.16;
                const h = 0.05 + 0.24 * Math.pow(Math.abs(Math.sin(a * 2.5) * Math.sin(a * 11 + 1) * 0.7 + 0.3 * Math.sin(a * 23)), 0.9) * (0.75 + 0.25 * Math.sin(t * 3 + i)) + (v ? v.bands[i % 16] * 0.3 : 0);
                print.setMatrixAt(i, m4.compose(at.set(Math.cos(b) * 1.24, -h / 2, Math.sin(b) * 0.95), q, one));
                print.heights.setX(i, h);
                print.setColorAt(i, i % 6 === 0 ? white : coral);
            }
            print.instanceMatrix.needsUpdate = print.instanceColor.needsUpdate = print.heights.needsUpdate = true;
        }
    };
}
