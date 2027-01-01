/* Surfaces with real texture, drawn in code. Each one starts as a height map, which gives the
   normal map (how light catches it) and, where it matters, the roughness map (how sharply it shines) */
import * as THREE from 'three';
import { quality } from './studio.js';

function maps(w, h, height, { depth = 2, rough } = {}) {
    const field = new Float32Array(w * h), normal = new Uint8Array(w * h * 4), shine = rough && new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) field[y * w + x] = height(x / w, y / h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, at = (a, b) => field[((b + h) % h) * w + (a + w) % w];
        const dx = (at(x - 1, y) - at(x + 1, y)) * depth, dy = (at(x, y - 1) - at(x, y + 1)) * depth, l = Math.hypot(dx, dy, 1);
        normal.set([(dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], i);
        if (shine) shine.set([0, Math.min(255, rough(field[y * w + x]) * 255), 0, 255], i);
    }
    const texture = data => {
        const t = new THREE.DataTexture(data, w, h);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.magFilter = THREE.LinearFilter;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.generateMipmaps = true;
        t.anisotropy = 8;
        t.needsUpdate = true;
        return t;
    };
    return { normalMap: texture(normal), ...(shine && { roughnessMap: texture(shine) }) };
}
const once = make => { let made; return () => (made = made || make()); };
const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const wave = (v, n) => Math.sin(v * n * Math.PI * 2);

// Threads going over and under each other
const weave = once(() => maps(128, 128, (u, v) => {
    const n = 8, a = u * n, b = v * n, over = (Math.floor(a) + Math.floor(b)) % 2, fa = a % 1 - 0.5, fb = b % 1 - 0.5;
    const across = Math.sqrt(Math.max(0, 1 - fb * fb * 4.4)) * (0.55 + 0.45 * Math.cos(fa * Math.PI)), along = Math.sqrt(Math.max(0, 1 - fa * fa * 4.4)) * (0.55 + 0.45 * Math.cos(fb * Math.PI));
    return (over ? across : along) + noise(Math.floor(u * 128), Math.floor(v * 128)) * 0.12;
}, { depth: 1.1, rough: h => 0.62 + (1 - h) * 0.3 }));
// Fine lines all running one way, like brushed steel
const brushed = once(() => {
    const lines = Array.from({ length: 256 }, (_, i) => noise(i, 3) * 0.6 + noise(Math.floor(i / 5), 9) * 0.4);
    return maps(64, 256, (u, v) => lines[Math.floor(v * 256)] + noise(Math.floor(u * 5), Math.floor(v * 256)) * 0.25, { depth: 0.55, rough: h => 0.26 + h * 0.34 });
});
// Blocks and grooves round the middle of a tyre
const tread = once(() => maps(64, 256, (u, v) => {
    if (v < 0.47 || v > 0.53) return 1;
    const y = (v - 0.47) / 0.06, side = y < 0.5 ? u : u + 0.5, groove = Math.abs((side + Math.abs(y - 0.5) * 0.5) % 1 - 0.5) < 0.13;
    return groove || Math.abs(y - 0.5) < 0.05 ? 0 : 1;
}, { depth: 1.6 }));
// Growth rings along pale wood
const grain = once(() => maps(256, 128, (u, v) => {
    const bend = wave(u, 1) * 0.05 + wave(u, 3) * 0.015, r = (v + bend) * 11;
    return Math.pow(0.5 + 0.5 * Math.sin(r * Math.PI * 2), 3) * 0.7 + noise(Math.floor(u * 40), Math.floor(v * 128)) * 0.3;
}, { depth: 0.5, rough: h => 0.42 + h * 0.3 }));

function surface(source, u, v, strength) {
    if (quality.lite) return {};
    const out = {};
    Object.entries(source()).forEach(([key, map]) => { const m = map.clone(); m.repeat.set(u, v); m.needsUpdate = true; out[key] = m; });
    if (out.roughnessMap) out.roughness = 1;
    return { ...out, normalScale: new THREE.Vector2(strength, strength) };
}
export const cloth = (u, v = u, strength = 0.7) => surface(weave, u, v, strength);
export const steel = (u = 1, v = 1, strength = 0.5) => surface(brushed, u, v, strength);
export const rubber = (around = 34, strength = 1) => surface(tread, around, 1, strength);
export const wood = (u = 1, v = 1, strength = 0.35) => surface(grain, u, v, strength);
