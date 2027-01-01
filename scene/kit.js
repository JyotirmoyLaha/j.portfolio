/* Materials, basic solids and small helpers shared by every object */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { quality } from './studio.js';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const ramp = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const ease = (now, goal, rate, dt) => goal + (now - goal) * Math.exp(-rate * dt);

/* A value on a spring. step() moves it towards the goal and lets it overshoot a little */
export class Spring {
    constructor(value = 0, stiff = 120, damp = 13) { Object.assign(this, { value, goal: value, speed: 0, stiff, damp }); }
    step(dt) {
        for (let left = dt; left > 0; left -= 0.008) {
            const h = Math.min(left, 0.008);
            this.speed += ((this.goal - this.value) * this.stiff - this.speed * this.damp) * h;
            this.value += this.speed * h;
        }
        return this.value;
    }
    jump(v) { this.value = this.goal = v; this.speed = 0; }
}

/* ---------- Materials ---------- */
const coated = options => {
    if (!quality.lite) return new THREE.MeshPhysicalMaterial(options);
    const { clearcoat, clearcoatRoughness, iridescence, iridescenceIOR, iridescenceThicknessRange, ...plain } = options;
    return new THREE.MeshStandardMaterial(plain);
};
export const gloss = (color, more) => coated({ color, roughness: 0.34, clearcoat: 0.75, clearcoatRoughness: 0.16, ...more });
export const satin = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...more });
export const chalk = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...more });
export const glass = (color = '#22365c', more) => coated({ color, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, ...more });
export const metal = (color = '#d7dce6', more) => new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.85, ...more });
export const lamp = (color, more) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.35, ...more });

/* ---------- Solids ---------- */
export function mesh(geometry, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    return m;
}
/* Models that appear twice on the page are built once; every use gets copies that share the geometry */
export const once = make => { let made; return () => (made = made || make()); };
export const group = (...kids) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g; };
export const box = (w, h, d, r = 0.02, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const ball = (r, detail = 40) => new THREE.SphereGeometry(r, detail, Math.round(detail * 0.7));
export const pill = (r, length, sides = 14, round = 6) => new THREE.CapsuleGeometry(r, length, round, sides);

/* Parts that never move against each other, joined into one mesh per material, so a model with
   sixty parts is drawn in six steps */
export function bake(...parts) {
    const whole = group(...parts), byMaterial = new Map();
    whole.updateMatrixWorld(true);
    whole.traverse(m => {
        if (!m.isMesh) return;
        let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        Object.keys(g.attributes).forEach(k => { if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); });
        if (!m.material.bumpMap && !m.material.normalMap && !m.material.map) g.deleteAttribute('uv');
        g.applyMatrix4(m.matrixWorld);
        if (!byMaterial.has(m.material)) byMaterial.set(m.material, []);
        byMaterial.get(m.material).push(g);
    });
    return group(...[...byMaterial].map(([material, list]) => mesh(list.length > 1 ? mergeGeometries(list) : list[0], material)));
}

/* A disc or a wheel with rounded edges, facing z */
export function puck(r, depth, soft = 0.03, sides = 48) {
    const s = Math.min(soft, depth / 2, r), pts = [[0, -depth / 2]];
    for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI / 2; pts.push([r - s + s * Math.cos(a), -depth / 2 + s + s * Math.sin(a)]); }
    for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push([r - s + s * Math.cos(a), depth / 2 - s + s * Math.sin(a)]); }
    pts.push([0, depth / 2]);
    return turned(pts, sides).rotateX(Math.PI / 2);
}

/* A profile spun around the y axis */
export function turned(points, sides = 48) {
    return toCreasedNormals(new THREE.LatheGeometry(points.map(p => new THREE.Vector2(Math.max(0, p[0]), p[1])), sides), 0.7);
}

/* An outline with rounded corners: points are [x, y, radius] */
export function outline(points) {
    const s = new THREE.Shape(), n = points.length;
    points.forEach(([x, y, r = 0], i) => {
        const [px, py] = points[(i + n - 1) % n], [qx, qy] = points[(i + 1) % n];
        const a = Math.hypot(px - x, py - y), b = Math.hypot(qx - x, qy - y), k = Math.min(r, a / 2, b / 2);
        const ax = x + (px - x) / a * k, ay = y + (py - y) / a * k;
        if (i) s.lineTo(ax, ay); else s.moveTo(ax, ay);
        s.quadraticCurveTo(x, y, x + (qx - x) / b * k, y + (qy - y) / b * k);
    });
    s.closePath();
    return s;
}
export const tile = (w, h, r) => outline([[-w / 2, -h / 2, r], [w / 2, -h / 2, r], [w / 2, h / 2, r], [-w / 2, h / 2, r]]);

/* An outline given thickness, with soft edges. Centred on z */
export function slab(shape, depth, soft = 0.03, curve = 14) {
    const g = new THREE.ExtrudeGeometry(shape, {
        depth: depth - soft * 2, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: 5, curveSegments: curve
    });
    g.translate(0, 0, -(depth - soft * 2) / 2);
    return toCreasedNormals(g, 0.55);
}

/* Several balls melted into one smooth body, seen from the middle outwards */
export function melt(balls, soften = 0.09, detail = 110) {
    const field = (x, y, z) => {
        let sum = 0;
        for (const [bx, by, bz, r] of balls) sum += Math.exp(-(Math.hypot(x - bx, y - by, z - bz) - r) / soften);
        return -Math.log(sum + 1e-30) * soften;
    };
    const g = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.62)), p = g.attributes.position, n = g.attributes.normal, e = 0.004;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        let r = 1.6;
        for (let k = 0; k < 60; k++) { const d = field(x * r, y * r, z * r); r -= d * 0.7; if (d < 0.0008) break; }
        const a = x * r, b = y * r, c = z * r;
        p.setXYZ(i, a, b, c);
        const v = new THREE.Vector3(field(a + e, b, c) - field(a - e, b, c), field(a, b + e, c) - field(a, b - e, c), field(a, b, c + e) - field(a, b, c - e)).normalize();
        n.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
}

/* ---------- Ground ---------- */
let soft;
function halo() {
    if (soft) return soft;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const pen = c.getContext('2d'), g = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [0.35, 0.62], [0.65, 0.2], [1, 0]].forEach(([at, v]) => g.addColorStop(at, `rgba(255,255,255,${v})`));
    pen.fillStyle = g;
    pen.fillRect(0, 0, 128, 128);
    return (soft = new THREE.CanvasTexture(c));
}
/* The dark patch right under an object, where hardly any light gets in */
export function contact(color, w, d, x = 0, y = 0, z = 0, opacity = 0.3) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color, map: halo(), transparent: true, opacity, depthWrite: false, toneMapped: false }));
    m.position.set(x, y + 0.002, z);
    m.renderOrder = -10;
    return m;
}
/* An invisible floor (or wall) that only shows the shadow falling on it, in a tint of the paper.
   It fades out towards its edge, so no object ever throws a shadow onto the next section */
export function catcher(color, opacity = 0.2, { wall = false, w = 4.6, d = 4.6 } = {}) {
    const material = new THREE.ShadowMaterial({ color, opacity, depthWrite: false, toneMapped: false });
    material.defines = { WIDE_SHADOW: quality.lite ? 5 : 22 };
    material.onBeforeCompile = shader => {
        shader.vertexShader = 'varying vec2 reach;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nreach = uv * 2. - 1.;');
        shader.fragmentShader = 'varying vec2 reach;\n' + shader.fragmentShader.replace('( 1.0 - getShadowMask() )', '( 1.0 - getShadowMask() ) * ( 1.0 - smoothstep( .35, 1., length( reach ) ) )');
    };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
    if (!wall) m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    m.renderOrder = -20;
    return m;
}

/* ---------- Bars that grow without squashing their rounded ends ----------
   Everything above the middle of the shape moves up by each copy's own height. */
export function bars(geometry, material, count) {
    const heights = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    heights.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('grow', heights);
    const patch = shader => {
        shader.vertexShader = 'attribute float grow;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += step(0., position.y) * grow;');
    };
    material.onBeforeCompile = patch;
    const m = new THREE.InstancedMesh(geometry, material, count);
    m.customDepthMaterial = new THREE.MeshDepthMaterial();
    m.customDepthMaterial.onBeforeCompile = patch;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.heights = heights;
    return m;
}
