/* Turns anything that can be drawn on a 2D canvas into a puffy, balloon-like solid.

   The drawing is read as a grid. A membrane is stretched over it and blown up (the Poisson
   equation, solved on the grid), which gives a height u with no creases. The surface is then
   z = k * sqrt(u), so it meets the outline standing straight up, like a real balloon, and its
   normals can be worked out exactly instead of being guessed from the triangles. */
import { BufferGeometry, Float32BufferAttribute } from 'three';

const FONT = 'Archivo, Arial, sans-serif';

export function inflate(w, h, paint, { puff = 0.8, unit = 1 / h } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    paint(pen);
    const pixels = pen.getImageData(0, 0, w, h).data;
    let a = new Float32Array(w * h);
    for (let i = 0; i < a.length; i++) a[i] = pixels[i * 4 + 3] / 255;

    // Soften the edge a little, so the outline can be placed between grid points accurately
    for (let pass = 0; pass < 2; pass++) for (const step of [1, w]) {
        const b = new Float32Array(a.length);
        for (let i = step; i < a.length - step; i++) b[i] = (a[i - step] + 2 * a[i] + a[i + step]) / 4;
        a = b;
    }

    const cells = [], IN = 0.5;
    for (let i = w; i < a.length - w; i++) if (a[i] > IN) cells.push(i);

    // Distance from each point to its neighbours, or to the outline if that comes first
    const near = [-1, 1, -w, w];
    const arms = new Float32Array(cells.length * 4), pull = new Float32Array(cells.length * 5);
    cells.forEach((i, n) => {
        near.forEach((d, k) => { arms[n * 4 + k] = a[i + d] > IN ? 1 : Math.max(0.12, (a[i] - IN) / (a[i] - a[i + d])); });
        const [l, r, t, b] = arms.subarray(n * 4, n * 4 + 4);
        const c = [2 / (l * (l + r)), 2 / (r * (l + r)), 2 / (t * (t + b)), 2 / (b * (t + b))];
        pull.set(c, n * 5);
        pull[n * 5 + 4] = c[0] + c[1] + c[2] + c[3];
    });
    const u = new Float32Array(a.length);
    for (let pass = 0; pass < 110; pass++) for (let n = 0; n < cells.length; n++) {
        const i = cells[n], c = n * 5;
        const goal = (pull[c] * u[i - 1] + pull[c + 1] * u[i + 1] + pull[c + 2] * u[i - w] + pull[c + 3] * u[i + w] + 1) / pull[c + 4];
        u[i] += (goal - u[i]) * 1.75;
    }

    /* ---------- Mesh ---------- */
    const pos = [], nor = [], index = [];
    const front = new Int32Array(a.length).fill(-1), back = new Int32Array(a.length).fill(-1), rims = new Map();
    const k = Math.SQRT2 * puff;
    const add = (x, y, z, nx, ny, nz) => {
        const l = Math.hypot(nx, ny, nz) || 1;
        pos.push((x - (w - 1) / 2) * unit, ((h - 1) / 2 - y) * unit, z * unit);
        nor.push(nx / l, -ny / l, nz / l);
        return pos.length / 3 - 1;
    };
    cells.forEach((i, n) => {
        const [l, r, t, b] = arms.subarray(n * 4, n * 4 + 4), here = u[i];
        const slope = (before, after, p, q) => ((after - here) * p * p + (here - before) * q * q) / (p * q * (p + q));
        const sx = slope(u[i - 1], u[i + 1], l, r), sy = slope(u[i - w], u[i + w], t, b);
        const x = i % w, y = (i - x) / w, z = k * Math.sqrt(Math.max(0, here));
        front[i] = add(x, y, z, -k * k * sx, -k * k * sy, 2 * z);
        back[i] = add(x, y, -z, -k * k * sx, -k * k * sy, -2 * z);
    });
    const rim = (i, j) => {
        const key = Math.min(i, j) * 2 + (Math.abs(i - j) === 1 ? 0 : 1);
        if (!rims.has(key)) {
            const f = (a[i] - IN) / (a[i] - a[j]), at = (c, d) => c + (d - c) * f;
            const xi = i % w, yi = (i - xi) / w, xj = j % w, yj = (j - xj) / w;
            const gx = m => a[m + 1] - a[m - 1], gy = m => a[m + w] - a[m - w];
            rims.set(key, add(at(xi, xj), at(yi, yj), 0, -at(gx(i), gx(j)), -at(gy(i), gy(j)), 0));
        }
        return rims.get(key);
    };
    for (let y = 1; y < h - 2; y++) for (let x = 1; x < w - 2; x++) {
        const o = y * w + x, corners = [o, o + 1, o + w + 1, o + w], loop = [];
        for (let c = 0; c < 4; c++) {
            const i = corners[c], j = corners[(c + 1) % 4], iIn = a[i] > IN, jIn = a[j] > IN;
            if (iIn) loop.push([front[i], back[i]]);
            if (iIn !== jIn) { const e = rim(iIn ? i : j, iIn ? j : i); loop.push([e, e]); }
        }
        for (let c = 1; c < loop.length - 1; c++) {
            index.push(loop[0][0], loop[c + 1][0], loop[c][0]);
            index.push(loop[0][1], loop[c][1], loop[c + 1][1]);
        }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    g.setIndex(index);
    return g;
}

/* One character, one unit per em, centred on its own ink. x and y say where that centre
   sits from the start of the character and from the baseline. */
export function glyph(ch, { weight = 800, cells = 120, puff = 0.8 } = {}) {
    const ruler = document.createElement('canvas').getContext('2d');
    ruler.font = `${weight} ${cells}px ${FONT}`;
    const m = ruler.measureText(ch), pad = 5;
    const w = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + pad * 2;
    const h = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + pad * 2;
    const geometry = inflate(w, h, pen => {
        pen.font = ruler.font;
        pen.fillText(ch, pad + m.actualBoundingBoxLeft, pad + m.actualBoundingBoxAscent);
    }, { puff, unit: 1 / cells });
    return {
        geometry,
        x: (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2 / cells,
        y: (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 / cells
    };
}

/* A line of text as separate letters, with the font's own spacing. Measured in ems */
export function line(text, { weight = 800, spacing = 0, ...rest } = {}) {
    const ruler = document.createElement('canvas').getContext('2d');
    ruler.font = `${weight} 200px ${FONT}`;
    const wide = s => ruler.measureText(s).width / 200;
    const made = {};
    const letters = [...text].map((ch, i) => {
        const g = made[ch] || (made[ch] = glyph(ch, { weight, ...rest }));
        return { ...g, ch, x: wide(text.slice(0, i + 1)) - wide(ch) + spacing * i + g.x };
    });
    return { letters, width: wide(text) + spacing * (text.length - 1) };
}
