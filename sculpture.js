/* The particle sculpture. One set of points rearranges itself into a different
   object for each [data-shape] element, and changes colour exactly where one
   coloured panel ([data-ink]) meets the next. Plain WebGL, no library. */
(function () {
    const canvas = document.getElementById('sculpture');
    const gl = canvas && canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return;

    const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const N = innerWidth < 760 ? 8000 : 15000;
    const TAU = Math.PI * 2;
    const MAX_PANELS = 4;
    const BANDS = 16;

    /* ---------- Shapes: each returns [x, y, z, accent] points in a -1..1 box ---------- */

    // Bring any list to exactly N points, spread evenly over the object
    function fit(points) {
        const out = new Float32Array(N * 4);
        for (let i = points.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [points[i], points[j]] = [points[j], points[i]];
        }
        for (let i = 0; i < N; i++) {
            const p = points[i % points.length];
            const jitter = i < points.length ? 0 : 0.012;
            for (let k = 0; k < 3; k++) out[i * 4 + k] = p[k] + (Math.random() - 0.5) * jitter;
            out[i * 4 + 3] = p[3] || 0;
        }
        return out;
    }

    function ball(cx, cy, cz, r, step, accent, keep) {
        const pts = [];
        const rows = Math.max(4, Math.round(Math.PI * r / step));
        for (let i = 0; i <= rows; i++) {
            const lat = Math.PI * i / rows;
            const n = Math.max(1, Math.round(TAU * r * Math.sin(lat) / step));
            for (let j = 0; j < n; j++) {
                const lon = TAU * j / n;
                const p = [cx + r * Math.sin(lat) * Math.cos(lon), cy + r * Math.cos(lat), cz + r * Math.sin(lat) * Math.sin(lon), accent];
                if (!keep || keep(p)) pts.push(p);
            }
        }
        return pts;
    }

    function box(x0, x1, y0, y1, z0, z1, step, accent) {
        const pts = [];
        const range = (a, b) => {
            const n = Math.max(1, Math.round((b - a) / step));
            return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
        };
        const X = range(x0, x1), Y = range(y0, y1), Z = range(z0, z1);
        X.forEach(x => Y.forEach(y => pts.push([x, y, z0, accent], [x, y, z1, accent])));
        X.forEach(x => Z.forEach(z => pts.push([x, y0, z, accent], [x, y1, z, accent])));
        Y.forEach(y => Z.forEach(z => pts.push([x0, y, z, accent], [x1, y, z, accent])));
        return pts;
    }

    const shapes = {
        scatter() {
            return Array.from({ length: N }, () => {
                const a = Math.random() * TAU, u = Math.random() * 2 - 1, r = 1.6 + Math.random() * 1.6, s = Math.sqrt(1 - u * u);
                return [r * s * Math.cos(a), r * u, r * s * Math.sin(a), 0];
            });
        },

        wave() {
            // Thin strands across the whole screen; the shader makes them move
            const strands = 26, each = Math.floor(N / strands), pts = [];
            for (let s = 0; s < strands; s++) for (let i = 0; i < each; i++) {
                pts.push([-1.08 + 2.16 * i / (each - 1), 0, (s / (strands - 1) - 0.5) * 0.7, s % 9 === 4 ? 1 : 0]);
            }
            return pts;
        },

        name() {
            const c = document.createElement('canvas'), w = 1200, h = 190, pts = [];
            c.width = w;
            c.height = h;
            const x = c.getContext('2d', { willReadFrequently: true });
            x.font = '850 170px Archivo, Arial, sans-serif';
            x.textAlign = 'center';
            x.textBaseline = 'middle';
            x.fillText('JYOTIRMOY', w / 2, h / 2 + 6, w - 10);
            const d = x.getImageData(0, 0, w, h).data;
            const step = N > 9000 ? 2.7 : 3.7;
            for (let i = 0; i < w; i += step) for (let j = 0; j < h; j += step) {
                if (d[(Math.floor(j) * w + Math.floor(i)) * 4 + 3] > 128) pts.push([(i / w - 0.5) * 2, (h / 2 - j) / w * 2, 0, 0]);
            }
            return pts;
        },

        voice() {
            const pts = [], rings = 74, total = N;
            let sum = 0;
            for (let i = 0; i < rings; i++) sum += Math.sin(Math.PI * (i + 0.5) / rings);
            for (let i = 0; i < rings; i++) {
                const lat = Math.PI * (i + 0.5) / rings, n = Math.round(total * Math.sin(lat) / sum);
                for (let j = 0; j < n; j++) {
                    const lon = TAU * j / n;
                    pts.push([0.72 * Math.sin(lat) * Math.cos(lon), 0.72 * Math.cos(lat), 0.72 * Math.sin(lat) * Math.sin(lon), i % 12 === 0 ? 1 : 0]);
                }
            }
            return pts;
        },

        ambulance() {
            const pts = [], step = 0.026, half = 0.38;
            const outline = [[-1, -0.36], [-1, 0.52], [0.4, 0.52], [0.56, 0.42], [0.76, 0.08], [0.98, 0], [1, -0.36], [-1, -0.36]];
            const inside = (x, y, poly) => {
                let hit = false;
                for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
                    const [xi, yi] = poly[i], [xj, yj] = poly[j];
                    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
                }
                return hit;
            };
            const cabWindow = [[0.3, 0.08], [0.3, 0.38], [0.5, 0.38], [0.67, 0.08]];
            const wheels = [-0.6, 0.62];
            for (let x = -1; x <= 1; x += step) for (let y = -0.36; y <= 0.52; y += step) {
                if (!inside(x, y, outline) || inside(x, y, cabWindow)) continue;
                if (wheels.some(w => Math.hypot(x - w, y + 0.36) < 0.24)) continue;
                const dx = Math.abs(x + 0.4), dy = Math.abs(y - 0.13);
                const cross = (dx < 0.07 && dy < 0.21) || (dy < 0.07 && dx < 0.21);
                const gap = !cross && dx < 0.26 && dy < 0.26;
                if (!gap) pts.push([x, y, half, cross ? 1 : 0], [x, y, -half, cross ? 1 : 0]);
            }
            for (let i = 0; i < outline.length - 1; i++) {
                const [ax, ay] = outline[i], [bx, by] = outline[i + 1];
                const n = Math.round(Math.hypot(bx - ax, by - ay) / step);
                for (let k = 0; k <= n; k++) {
                    const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n;
                    for (let e = 0; e < 3; e++) pts.push([x, y, half, 0], [x, y, -half, 0]);
                    if (i === 3) continue; // windscreen stays open
                    for (let z = -half; z <= half; z += step * 1.6) pts.push([x, y, z, 0]);
                }
            }
            wheels.forEach(w => [half, half - 0.12, -half, -half + 0.12].forEach(z => {
                for (let r = 0.05; r <= 0.19; r += 0.028) {
                    const n = Math.round(TAU * r / 0.022);
                    for (let k = 0; k < n; k++) pts.push([w + r * Math.cos(TAU * k / n), -0.38 + r * Math.sin(TAU * k / n), z, 0]);
                }
            }));
            return pts.concat(box(0.08, 0.28, 0.54, 0.64, -0.26, 0.26, 0.024, 1));
        },

        handset() {
            const pts = [], R = 0.86, a0 = Math.PI * 1.2, a1 = Math.PI * 1.8, tilt = 0.62;
            const turn = (x, y) => [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)];
            const add = (x, y, z, accent) => { const [u, v] = turn(x, y + 0.42); pts.push([u, v, z, accent]); };
            for (let i = 0; i <= 90; i++) {
                const t = i / 90, a = a0 + (a1 - a0) * t, r = 0.115 + 0.03 * Math.cos((t - 0.5) * TAU);
                for (let j = 0; j < 44; j++) {
                    const b = TAU * j / 44, d = R + r * Math.cos(b);
                    add(d * Math.cos(a), d * Math.sin(a), r * 1.25 * Math.sin(b), 0);
                }
            }
            [a0, a1].forEach(a => {
                const cx = R * Math.cos(a), cy = R * Math.sin(a);
                for (let h = -0.12; h <= 0.24; h += 0.026) {
                    const r = h < 0 ? 0.25 + h * 0.5 : 0.25;
                    for (let k = 0; k < 64; k++) add(cx + r * Math.cos(TAU * k / 64), cy + h, r * Math.sin(TAU * k / 64), 0);
                }
                for (let r = 0.03; r < 0.25; r += 0.03) for (let k = 0, n = Math.round(TAU * r / 0.03); k < n; k++) {
                    add(cx + r * Math.cos(TAU * k / n), cy + 0.24, r * Math.sin(TAU * k / n), 0);
                    add(cx + r * 0.75 * Math.cos(TAU * k / n), cy - 0.12, r * 0.75 * Math.sin(TAU * k / n), 0);
                }
            });
            // Sound leaving the earpiece
            const ex = R * Math.cos(a1), ey = R * Math.sin(a1) + 0.24;
            [0.2, 0.34, 0.48].forEach(r => {
                for (let w = 0; w < 4; w++) for (let k = 0; k <= 80; k++) {
                    const a = Math.PI * (0.22 + 0.56 * k / 80);
                    add(ex + (r + w * 0.012) * Math.cos(a), ey + (r + w * 0.012) * Math.sin(a), 0, 1);
                }
            });
            return pts;
        },

        spectrum() {
            const pts = [], cols = Math.round(Math.sqrt(N * 1.9)), rows = Math.floor(N / cols);
            for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
                pts.push([-1.05 + 2.1 * i / (cols - 1), -0.25, -0.75 + 1.5 * j / (rows - 1), 0]);
            }
            return pts;
        },

        network() {
            // One hub, a ring of topics around it, and smaller posts around each topic
            const pts = ball(0, 0, 0, 0.2, 0.018, 1);
            const link = (a, b) => {
                const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.011);
                for (let k = 0; k <= n; k++) pts.push([0, 1, 2].map(c => a[c] + (b[c] - a[c]) * k / n).concat(0));
            };
            const around = (i, n, r) => {
                const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, s = Math.sqrt(1 - y * y);
                return [r * s * Math.cos(a), r * y, r * s * Math.sin(a)];
            };
            for (let i = 0; i < 9; i++) {
                const topic = around(i, 9, 0.62);
                link([0, 0, 0], topic);
                pts.push(...ball(topic[0], topic[1], topic[2], 0.1, 0.017, 0));
                for (let j = 0; j < 5; j++) {
                    const post = around(j, 5, 0.27).map((v, c) => topic[c] * 1.12 + v);
                    link(topic, post);
                    pts.push(...ball(post[0], post[1], post[2], 0.036, 0.013, j === 0 ? 1 : 0));
                }
            }
            return pts;
        },

        crossing() {
            const pts = [], floor = -0.5;
            [-0.17, 0.17].forEach(z => pts.push(...box(-1.1, 1.1, floor, floor + 0.05, z - 0.02, z + 0.02, 0.018, 0)));
            for (let x = -1.05; x <= 1.06; x += 0.15) pts.push(...box(x - 0.03, x + 0.03, floor - 0.05, floor - 0.02, -0.32, 0.32, 0.026, 0));
            const gate = (x0, dir, z) => {
                pts.push(...box(x0 - 0.06, x0 + 0.06, floor, 0.08, z - 0.06, z + 0.06, 0.026, 0));
                const lift = 0.2;
                for (let d = -0.22; d <= 1.45; d += 0.016) {
                    const red = Math.floor((d + 1) / 0.17) % 2, x = x0 + dir * d * Math.cos(lift), y = 0.02 + d * Math.sin(lift);
                    for (let k = 0; k < 14; k++) pts.push([x, y + 0.045 * Math.sin(TAU * k / 14), z + 0.03 * Math.cos(TAU * k / 14), red]);
                }
                pts.push(...box(x0 - dir * 0.3 - 0.07, x0 - dir * 0.3 + 0.07, -0.12, 0.05, z - 0.07, z + 0.07, 0.026, 0));
            };
            gate(-0.66, 1, 0.52);
            gate(0.66, -1, -0.52);
            pts.push(...box(0.86, 0.9, floor, 0.5, 0.5, 0.54, 0.02, 0));
            pts.push(...ball(0.88, 0.58, 0.52, 0.09, 0.018, 1), ...ball(0.88, 0.36, 0.52, 0.09, 0.022, 0));
            return pts;
        },

        weather() {
            const puffs = [[-0.5, -0.08, 0, 0.3], [-0.12, 0.12, 0.05, 0.4], [0.3, 0, 0.04, 0.33], [0.62, -0.12, 0, 0.22], [-0.78, -0.18, 0, 0.18]];
            const pts = [];
            puffs.forEach((b, i) => pts.push(...ball(b[0], b[1], b[2], b[3], 0.03, 0, p =>
                p[1] > -0.3 && puffs.every((o, j) => j === i || Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) > o[3]))));
            pts.push(...ball(0.42, 0.46, -0.4, 0.36, 0.026, 1));
            for (let k = 0; k < 16; k++) for (let r = 0.46; r < 0.6; r += 0.014) {
                const a = TAU * k / 16;
                pts.push([0.42 + r * Math.cos(a), 0.46 + r * Math.sin(a), -0.4, 1], [0.43 + r * Math.cos(a), 0.46 + r * Math.sin(a), -0.4, 1]);
            }
            for (let k = 0; k < 46; k++) {
                const x = -0.8 + 1.5 * Math.random(), z = -0.2 + 0.4 * Math.random(), y = -0.4 - 0.42 * Math.random();
                for (let d = 0; d < 0.13; d += 0.009) pts.push([x - d * 0.25, y - d, z, 0]);
            }
            return pts;
        },

        at() {
            const c = document.createElement('canvas'), S = 220, pts = [];
            c.width = c.height = S;
            const x = c.getContext('2d', { willReadFrequently: true });
            x.font = '700 200px Archivo, Arial, sans-serif';
            x.textAlign = 'center';
            x.textBaseline = 'middle';
            x.fillText('@', S / 2, S / 2);
            const d = x.getImageData(0, 0, S, S).data;
            const on = (i, j) => i >= 0 && j >= 0 && i < S && j < S && d[(j * S + i) * 4 + 3] > 128;
            for (let i = 0; i < S; i += 2) for (let j = 0; j < S; j += 2) {
                if (!on(i, j)) continue;
                const px = (i / S - 0.5) * 1.9, py = (0.5 - j / S) * 1.9;
                pts.push([px, py, 0.13, 0], [px, py, -0.13, 0]);
                if (!on(i - 2, j) || !on(i + 2, j) || !on(i, j - 2) || !on(i, j + 2)) for (let z = -0.1; z < 0.13; z += 0.035) pts.push([px, py, z, 1]);
            }
            return pts;
        }
    };
    const built = {};
    const shape = name => built[name] || (built[name] = fit(shapes[name]()));

    /* ---------- GL ---------- */
    const VERT = `
    attribute vec4 from; attribute vec4 to; attribute float seed;
    uniform vec2 view, centerA, centerB, pointer;
    uniform float sizeA, sizeB, m, time, dpr, voiceAmt, specAmt, waveAmt, level, dot_;
    uniform vec2 rotA, rotB;
    uniform float bands[${BANDS}];
    varying float accent, depth;
    float band(float t) {
        float x = clamp(t, 0., .999) * ${BANDS}., v = 0.;
        for (int i = 0; i < ${BANDS}; i++) v += bands[i] * max(0., 1. - abs(x - float(i) - .5));
        return v;
    }
    void main() {
        float k = clamp(m * 1.5 - seed * .5, 0., 1.);
        k = k * k * (3. - 2. * k);
        vec3 p = mix(from.xyz, to.xyz, k);
        accent = mix(from.w, to.w, k);
        float burst = sin(k * 3.14159);
        p += burst * .32 * vec3(sin(seed * 91.), sin(seed * 57. + 2.), sin(seed * 133. + 4.));

        vec3 d = normalize(p + 1e-4);
        float ripple = sin(d.y * 9. + time * 1.7) * sin(d.x * 5. - time * 1.1) + .6 * sin(d.z * 7. + time * 1.3);
        float loud = band(abs(d.y));
        p += d * voiceAmt * (ripple * (.045 + level * .16) + loud * .42);

        float ridge = band(abs(p.x) * .9 + .04 + .06 * sin(p.z * 5. - time * 2.));
        float wave = pow(abs(sin(p.x * 7. + sin(p.z * 3. - time * .9) * 1.6)), 3.) * (.5 + .5 * sin(p.z * 6. - time * 1.6 + p.x * 2.));
        float h = wave * .55 * (1. - .45 * abs(p.x)) + ridge * .5;
        p.y += specAmt * h;
        accent = max(accent, specAmt * smoothstep(.2, .5, h));

        float swell = exp(-p.x * p.x * 2.4) * (.55 + .45 * sin(time * 2.6));
        p.y += waveAmt * swell * (.16 * sin(p.x * 11. - time * 7. + p.z * 5.) + .09 * sin(p.x * 23. + time * 5. - p.z * 8.));

        vec2 r = mix(rotA, rotB, k);
        float cy = cos(r.x), sy = sin(r.x), cx = cos(r.y), sx = sin(r.y);
        p = vec3(cy * p.x + sy * p.z, p.y, cy * p.z - sy * p.x);
        p = vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z);
        float persp = 3.6 / (3.6 - p.z);
        depth = clamp(p.z * .5 + .5, 0., 1.);

        float size = mix(sizeA, sizeB, k);
        vec2 at = mix(centerA, centerB, k) + vec2(p.x, -p.y) * persp * size * .5;
        vec2 away = at - pointer;
        float push = exp(-dot(away, away) / (size * size * .012 + 1.));
        at += normalize(away + .001) * push * size * .06;

        gl_Position = vec4(at.x / view.x * 2. - 1., 1. - at.y / view.y * 2., 0., 1.);
        gl_PointSize = max(1.5, dot_ * persp * min(size / 640., 1.6) * (.75 + .5 * depth) + .5) * dpr;
    }`;
    const FRAG = `
    precision highp float;
    uniform float tops[${MAX_PANELS}];
    uniform vec3 inks[${MAX_PANELS}], accents[${MAX_PANELS}];
    uniform float viewH, dpr, alpha;
    varying float accent, depth;
    void main() {
        float d = length(gl_PointCoord - .5);
        float edge = 1. - smoothstep(.38, .5, d);
        float y = viewH - gl_FragCoord.y / dpr;
        vec3 ink = inks[0], hot = accents[0];
        for (int i = 1; i < ${MAX_PANELS}; i++) if (y >= tops[i]) { ink = inks[i]; hot = accents[i]; }
        float a = edge * alpha * mix(.28, 1., depth);
        gl_FragColor = vec4(mix(ink, hot, step(.5, accent)) * a, a);
    }`;

    function compile(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
    }
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const cache = {};
    const U = name => (name in cache ? cache[name] : (cache[name] = gl.getUniformLocation(prog, name)));

    const seeds = Float32Array.from({ length: N }, Math.random);
    const buffers = {};
    function bind(name, data, size) {
        const loc = gl.getAttribLocation(prog, name);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name] || (buffers[name] = gl.createBuffer()));
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    }
    bind('seed', seeds, 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    /* ---------- Page state ---------- */
    const stages = [...document.querySelectorAll('[data-shape]')].map(el => ({
        el, name: el.dataset.shape, yaw: +el.dataset.yaw || 0, pitch: +el.dataset.pitch || 0, zoom: +el.dataset.zoom || 1,
        wide: el.dataset.fit === 'width', splash: !!el.closest('#splash')
    }));
    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
    const splash = document.getElementById('splash');
    const panels = [...document.querySelectorAll('[data-ink]')].filter(el => el !== splash).map(el => ({ el, ink: hex(el.dataset.ink), accent: hex(el.dataset.accent) }));

    let W, H, dpr;
    function resize() {
        dpr = Math.min(devicePixelRatio || 1, 1.75);
        W = canvas.clientWidth;
        H = canvas.clientHeight;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
    }
    addEventListener('resize', resize);
    resize();

    const pointer = { x: -9999, y: -9999, nx: 0, ny: 0, sx: 0, sy: 0 };
    if (matchMedia('(hover: hover)').matches && !STILL) addEventListener('pointermove', e => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.nx = e.clientX / W - 0.5;
        pointer.ny = e.clientY / H - 0.5;
    }, { passive: true });

    const weight = (stage, name) => (stage && stage.name === name ? 1 : 0);
    let fromPts = shape('scatter'), toPts = fromPts;
    const cover = { ink: hex(splash.dataset.ink), accent: hex(splash.dataset.accent) };
    let prev = null, now = null, started = 0, m = 1, alpha = 0, duration = 1500;
    bind('from', fromPts, 4);
    bind('to', toPts, 4);

    // Freeze the points where they are, so a change of target mid-flight never jumps
    function settle() {
        if (m >= 1) return toPts;
        const out = new Float32Array(N * 4);
        for (let i = 0; i < N; i++) {
            let k = Math.min(1, Math.max(0, m * 1.5 - seeds[i] * 0.5));
            k = k * k * (3 - 2 * k);
            for (let c = 0; c < 4; c++) out[i * 4 + c] = fromPts[i * 4 + c] + (toPts[i * 4 + c] - fromPts[i * 4 + c]) * k;
        }
        return out;
    }

    function place(stage, t) {
        const r = stage.el.getBoundingClientRect();
        const spin = STILL ? 0 : stage.name === 'voice' ? t * 0.12 : stage.splash ? 0 : Math.sin(t * 0.35) * 0.28;
        return {
            x: r.left + r.width / 2, y: r.top + r.height / 2,
            size: (stage.wide ? r.width : Math.min(r.width, r.height * 1.25)) * stage.zoom,
            yaw: stage.yaw + spin + pointer.sx * 0.7, pitch: stage.pitch + pointer.sy * 0.45
        };
    }

    const idle = new Float32Array(BANDS);
    let dirty = true;
    if (STILL) ['scroll', 'resize'].forEach(e => addEventListener(e, () => { dirty = true; }, { passive: true }));

    function frame(ms) {
        requestAnimationFrame(frame);
        if (STILL && !dirty) return;
        const t = STILL ? 2 : ms / 1000;
        pointer.sx += (pointer.nx - pointer.sx) * 0.06;
        pointer.sy += (pointer.ny - pointer.sy) * 0.06;

        // The stage nearest the middle of the screen owns the particles
        let best = null, bestGap = Infinity;
        const act = window.splashAct; // 'wave', 'name', or empty once the page is showing
        if (act) best = stages.find(s => s.splash && s.name === act);
        else for (const s of stages) {
            if (s.splash) continue;
            const r = s.el.getBoundingClientRect();
            if (!r.width || r.bottom < 0 || r.top > H) continue;
            const gap = Math.abs((r.top + r.bottom) / 2 - H / 2);
            if (gap < bestGap) { best = s; bestGap = gap; }
        }
        if (best && best !== now) {
            fromPts = settle();
            toPts = shape(best.name);
            bind('from', fromPts, 4);
            bind('to', toPts, 4);
            prev = now;
            now = best;
            started = ms;
            duration = act ? 1050 : 1500;
        }
        m = STILL ? 1 : Math.min(1, (ms - started) / duration);
        alpha = STILL ? (best ? 1 : 0) : alpha + ((best ? 1 : 0) - alpha) * 0.09;
        dirty = false;
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (!now || alpha < 0.01) return;

        const b = place(now, t), a = prev ? place(prev, t) : b;
        const mic = window.voice;
        const bands = mic ? mic.bands : idle;
        const live = mic ? mic.level : 0;
        gl.uniform2f(U('view'), W, H);
        gl.uniform2f(U('centerA'), a.x, a.y);
        gl.uniform2f(U('centerB'), b.x, b.y);
        gl.uniform1f(U('sizeA'), a.size);
        gl.uniform1f(U('sizeB'), b.size);
        gl.uniform2f(U('rotA'), a.yaw, a.pitch);
        gl.uniform2f(U('rotB'), b.yaw, b.pitch);
        gl.uniform2f(U('pointer'), pointer.x, pointer.y);
        gl.uniform1f(U('m'), m);
        gl.uniform1f(U('time'), t);
        gl.uniform1f(U('dpr'), dpr);
        gl.uniform1f(U('dot_'), N > 9000 ? 3.1 : 3.9);
        gl.uniform1f(U('voiceAmt'), weight(prev, 'voice') * (1 - m) + weight(now, 'voice') * m);
        gl.uniform1f(U('specAmt'), weight(prev, 'spectrum') * (1 - m) + weight(now, 'spectrum') * m);
        gl.uniform1f(U('waveAmt'), weight(prev, 'wave') * (1 - m) + weight(now, 'wave') * m);
        gl.uniform1f(U('level'), live);
        gl.uniform1fv(U('bands'), bands);
        gl.uniform1f(U('viewH'), H);
        gl.uniform1f(U('alpha'), alpha);

        const tops = new Float32Array(MAX_PANELS).fill(1e6), inks = new Float32Array(MAX_PANELS * 3), hots = new Float32Array(MAX_PANELS * 3);
        // While the splash lifts, dots above its edge keep its colours and dots below take the page's
        const edge = splash.hidden ? 0 : splash.getBoundingClientRect().bottom;
        let i = 0;
        if (edge > 0) {
            tops[0] = -1;
            inks.set(cover.ink, 0);
            hots.set(cover.accent, 0);
            i = 1;
        }
        for (const p of panels) {
            const r = p.el.getBoundingClientRect();
            if (r.bottom <= edge || r.top >= H || !r.height || i >= MAX_PANELS) continue;
            tops[i] = Math.max(r.top, edge);
            inks.set(p.ink, i * 3);
            hots.set(p.accent, i * 3);
            i++;
        }
        gl.uniform1fv(U('tops'), tops);
        gl.uniform3fv(U('inks'), inks);
        gl.uniform3fv(U('accents'), hots);
        gl.drawArrays(gl.POINTS, 0, N);
    }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.hidden = true; });
    document.fonts.ready.then(() => {
        // Work out the opening shapes before anything moves, so nothing stutters mid-splash
        if (window.splashAct) ['wave', 'name', 'voice'].forEach(shape);
        requestAnimationFrame(ms => {
            frame(ms);
            dispatchEvent(new Event('sculpture-ready'));
        });
    });
})();
