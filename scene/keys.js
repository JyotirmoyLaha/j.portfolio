/* The stack as a keyboard: one key for each tool, one colour for each group. Every key plays a note,
   and the labels come from the list in the page itself */
import * as THREE from 'three';
import { TAU, clamp, mix, ramp, ease, Spring, gloss, mesh, group, box, tile, slab, catcher } from './kit.js';
import { sound } from './sound.js';

const COLOURS = ['#ff5b42', '#25c78b', '#5b73ff', '#ff6fae', '#ffb21f'];
const FONT = 'Archivo, Arial, sans-serif', ATLAS = 2048;

export function keys(el, { wake }) {
    const object = group(), readout = document.getElementById('key-name'), rest = readout.textContent;
    const groups = [...document.querySelectorAll('#stack dl > div')].map((d, i) => ({ title: d.querySelector('dt').textContent.trim(), items: d.querySelector('dd').textContent.split(',').map(s => s.trim()), colour: new THREE.Color(COLOURS[i % COLOURS.length]) }));
    const ruler = document.createElement('canvas').getContext('2d'), page = document.createElement('canvas');
    page.width = page.height = ATLAS;
    const marks = new THREE.CanvasTexture(page);
    marks.anisotropy = 8;
    const PLAIN = new THREE.Color('#f6f7fd'), tint = new THREE.Color(), m4 = new THREE.Matrix4(), hit = new THREE.Vector3(), ray = new THREE.Raycaster(), flip = new THREE.Matrix4();
    let all = [], caps = null, tray = null, unit = 1, tall = 0, wide = 0, age = 0, over = null, waves = [], queue = [], now = 0;

    const floor = catcher('#5b6796', 0.24, { w: 1, d: 1 });
    object.add(floor);

    /* ---------- Where every key goes, in CSS pixels ---------- */
    function arrange(W) {
        const phone = W < 700, size = phone ? 13.5 : clamp(W * 0.0132, 13, 23), pitch = phone ? 46 : clamp(W * 0.057, 54, 98), gap = phone ? 5 : pitch * 0.09, pad = phone ? 11 : size * 1.05;
        const wideOf = (text, weight) => { ruler.font = `${weight} ${size}px ${FONT}`; return ruler.measureText(text).width; };
        const least = pitch - gap, list = [];
        const side = phone ? 0 : Math.max(...groups.map(g => wideOf(g.title, 700))) + pad * 2.2;
        let row = 0;
        groups.forEach((g, n) => {
            if (phone) list.push({ text: g.title, group: n, title: true, x: 0, y: row++ * pitch, w: W, h: least });
            const room = W - (phone ? 0 : side + gap), natural = g.items.map(text => Math.max(least, wideOf(text, 620) + pad * 2));
            const sum = natural.reduce((a, b) => a + b + gap, -gap), lines = Math.ceil(sum / room), start = row;
            // Share the keys between the lines evenly, then widen each line to the full width
            for (let count = lines, i = 0, line = 0; line < count; line++, row++) {
                const left = natural.slice(i).reduce((a, b) => a + b + gap, 0), goal = left / (count - line);
                let used = -gap, j = i;
                while (j < natural.length && (line === count - 1 || used + gap + natural[j] * 0.5 <= goal) && (used + gap + natural[j] <= room + 0.5 || j === i)) used += gap + natural[j++];
                if (line === count - 1 && j < natural.length) count++;
                const extra = (room - used) / (j - i);
                for (let x = phone ? 0 : side + gap; i < j; i++) { const w = natural[i] + extra; list.push({ text: g.items[i], group: n, x, y: row * pitch, w, h: least }); x += w + gap; }
            }
            if (!phone) list.push({ text: g.title, group: n, title: true, x: 0, y: start * pitch, w: side, h: (row - start) * pitch - gap });
        });
        return { list, size, pitch, least, depth: row * pitch - gap };
    }

    /* ---------- One set of key caps, stretched to size, with the labels printed on top ---------- */
    function build(W) {
        const { list, size, pitch, least, depth } = arrange(W);
        unit = 2 / W;
        wide = W;
        const cap = least * unit, high = pitch * 0.42 * unit, lip = cap * 0.09;
        tall = high;
        const g = box(cap, high, cap, cap * 0.13, 4), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * lip); p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * lip * 0.8 - lip * 0.25); }

        const pen = page.getContext('2d'), k = Math.min(3, 2 * Math.max(1, 20 / size)), line = Math.ceil(size * k * 1.5);
        pen.clearRect(0, 0, ATLAS, ATLAS);
        pen.fillStyle = '#fff';
        pen.textBaseline = 'middle';
        const grow = [], mark = [], area = [], light = [];
        let ax = 4, ay = 4;
        all = list.map((key, i) => {
            pen.font = `${key.title ? 700 : 620} ${size * k}px ${FONT}`;
            const w = Math.ceil(pen.measureText(key.text).width) + 12;
            if (ax + w > ATLAS) { ax = 4; ay += line + 4; }
            pen.fillText(key.text, ax + 6, ay + line / 2);
            mark.push(ax / ATLAS, 1 - (ay + line) / ATLAS, w / ATLAS, line / ATLAS);
            area.push(w / k * unit, line / k * unit);
            ax += w + 4;
            grow.push((key.w - least) * unit, (key.h - least) * unit);
            light.push(key.title && key.group !== 4 ? 1 : 0);
            return { ...key, i, cx: (key.x + key.w / 2) * unit - 1, cz: (key.y + key.h / 2 - depth / 2) * unit, hw: key.w * unit / 2, hh: key.h * unit / 2, press: new Spring(0, 420, 17), glow: 0, note: 0 };
        });
        marks.needsUpdate = true;
        let step = 0;
        [...all].filter(a => !a.title).sort((a, b) => b.cz - a.cz || a.cx - b.cx).forEach((a, i, list) => { a.note = Math.round(i / list.length * 13) + (step++ % 3); });

        g.setAttribute('grow', new THREE.InstancedBufferAttribute(new Float32Array(grow), 2));
        g.setAttribute('mark', new THREE.InstancedBufferAttribute(new Float32Array(mark), 4));
        g.setAttribute('area', new THREE.InstancedBufferAttribute(new Float32Array(area), 2));
        g.setAttribute('light', new THREE.InstancedBufferAttribute(new Float32Array(light), 1));
        const coat = gloss('#ffffff', { roughness: 0.52, clearcoat: 0.22 });
        const stretch = shader => { shader.vertexShader = 'attribute vec2 grow;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz += sign(position.xz) * grow * .5;'); };
        coat.onBeforeCompile = shader => {
            stretch(shader);
            shader.uniforms.marks = { value: marks };
            shader.vertexShader = 'attribute vec4 mark; attribute vec2 area; attribute float light; varying vec4 vMark; varying vec2 vSpot; varying float vUp, vLight;\n' + shader.vertexShader
                .replace('#include <project_vertex>', `vMark = mark; vLight = light; vUp = normal.y; vSpot = vec2(transformed.x, -transformed.z - ${(lip * 0.25).toFixed(5)}) / area + .5;\n#include <project_vertex>`);
            shader.fragmentShader = 'uniform sampler2D marks; varying vec4 vMark; varying vec2 vSpot; varying float vUp, vLight;\n' + shader.fragmentShader
                .replace('#include <color_fragment>', `#include <color_fragment>
                float printed = texture2D(marks, vMark.xy + clamp(vSpot, 0., 1.) * vMark.zw).a * step(.6, vUp);
                diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.0110, .0144, .0296), vec3(1.), vLight), printed);`)
                // Ink does not shine, so the labels stay readable where the softbox catches the caps
                .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
                material.specularColorBlended *= 1. - printed;
                material.specularF90 *= 1. - printed;
                #ifdef USE_CLEARCOAT
                    material.clearcoat *= 1. - printed;
                #endif`);
        };
        if (caps) { object.remove(caps, tray); caps.geometry.dispose(); caps.material.dispose(); caps.dispose(); tray.geometry.dispose(); }
        caps = new THREE.InstancedMesh(g, coat, all.length);
        caps.customDepthMaterial = new THREE.MeshDepthMaterial();
        caps.customDepthMaterial.onBeforeCompile = stretch;
        caps.castShadow = caps.receiveShadow = true;
        caps.frustumCulled = false;
        all.forEach((a, i) => { caps.setMatrixAt(i, m4.makeTranslation(a.cx, 0, a.cz)); caps.setColorAt(i, PLAIN); });
        const brim = (W < 700 ? 9 : pitch * 0.2) * unit;
        tray = mesh(slab(tile(2 + brim * 2, depth * unit + brim * 2, brim * 1.9), high * 0.75, high * 0.16, 18).rotateX(-Math.PI / 2), gloss('#c5cff5'), 0, -high * 0.62, 0);
        floor.position.y = -high * 1.05;
        floor.scale.set(2.9, depth * unit * 1.45, 1);
        object.add(tray, caps);
        // The page keeps exactly the room the keyboard needs when it is tilted towards the reader
        const phone = W < 700;
        object.rotation.x = phone ? 0.34 : 0; // a tall board is held up more, so its far end stays readable
        el.style.height = `${Math.round(depth * (phone ? 1.02 : 0.92) + pitch * (phone ? 0.6 : 1.25))}px`;
    }

    function strike(key, quiet) {
        key.press.speed -= 21;
        key.glow = 1;
        waves.push({ x: key.cx, z: key.cz, at: now, colour: groups[key.group].colour });
        if (waves.length > 6) waves.shift();
        if (!quiet) { sound.pluck(key.note, { gain: 0.16 }); readout.textContent = key.title ? key.text : `${key.text}, ${groups[key.group].title.replace(/^(?!AI)./, c => c.toLowerCase())}`; }
    }
    const run = (list, gap) => list.forEach((key, i) => queue.push({ key, at: now + i * gap }));
    function find(aim) {
        ray.setFromCamera(aim.at, aim.camera);
        ray.ray.applyMatrix4(flip.copy(object.matrixWorld).invert());
        const k = (tall / 2 - ray.ray.origin.y) / ray.ray.direction.y;
        hit.copy(ray.ray.direction).multiplyScalar(k).add(ray.ray.origin);
        return all.find(a => Math.abs(hit.x - a.cx) < a.hw && Math.abs(hit.z - a.cz) < a.hh) || null;
    }

    return {
        object, flat: true, still: 0.22, swing: 0.62,
        layout() { if (el.clientWidth && el.clientWidth !== wide) build(el.clientWidth); wake(); },
        tap({ aim }) {
            const key = find(aim);
            if (!key) return;
            strike(key);
            if (key.title) run(all.filter(a => a.group === key.group && !a.title), 0.075);
        },
        press() { run([...all].filter(a => !a.title).sort((a, b) => a.cx - b.cx).filter((a, i) => i % 2 === 0), 0.13); },
        update({ t, dt, still, aim }) {
            if (!caps) return;
            now = t;
            age = still ? 9 : age + dt;
            queue = queue.filter(q => { if (still || t >= q.at) { strike(q.key); return false; } return true; });
            const was = over;
            over = aim ? find(aim) : null;
            if (over !== was) {
                el.style.cursor = over ? 'pointer' : '';
                if (over && !queue.length) readout.textContent = over.title ? over.text : `${over.text}, ${groups[over.group].title.replace(/^(?!AI)./, c => c.toLowerCase())}`;
                else if (!over && !queue.length) readout.textContent = rest;
            }
            waves = waves.filter(w => t - w.at < 1.3);
            all.forEach((a, i) => {
                const k = clamp(age * 1.25 - (a.cx + 1) * 0.36 - a.y / wide * 0.6), up = 1 - Math.pow(1 - k, 3) * Math.cos(k * 6);
                a.press.goal = a === over ? -0.16 : 0;
                let y = a.press.step(dt), shine = 0;
                tint.copy(a.title ? groups[a.group].colour : PLAIN);
                a.glow = ease(a.glow, a === over ? 0.85 : 0, a === over ? 16 : 3.4, dt);
                if (!a.title) tint.lerp(groups[a.group].colour, clamp(a.glow));
                for (const w of waves) {
                    const life = t - w.at, d = Math.hypot(a.cx - w.x, a.cz - w.z) - life * 1.5, bump = Math.exp(-d * d * 90) * ramp(1.3, 0.2, life) * ramp(0, 0.12, life);
                    y += bump * 0.34;
                    shine = Math.max(shine, bump);
                    if (!a.title) tint.lerp(w.colour, bump * 0.5);
                }
                caps.setMatrixAt(i, m4.makeTranslation(a.cx, clamp(y, -0.52, 0.6) * tall + (1 - up) * -tall * 1.1, a.cz));
                caps.setColorAt(i, tint);
            });
            caps.instanceMatrix.needsUpdate = caps.instanceColor.needsUpdate = true;
        }
    };
}
