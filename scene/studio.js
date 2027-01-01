/* The photo studio: renderer, softboxes, key light, seamless paper backdrop and camera.
   One unit in the scene is 100 CSS pixels at the depth of the page. */
import * as THREE from 'three';

export const PX = 0.01;
export const SMALL = matchMedia('(max-width: 760px)').matches;
export const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Some browsers draw WebGL on the processor, because graphics acceleration is switched off.
   They get the same scenes with simpler materials, smaller shadows and lighter meshes. */
export const quality = { lite: false };

/* three samples a soft shadow five times, which is grainy at this size. Objects get 8 samples;
   floors and walls (WIDE_SHADOW) get up to 22 over a much bigger radius, like a large softbox. */
const chunk = THREE.ShaderChunk, name = 'shadowmap_pars_fragment';
const from = chunk[name].indexOf('shadow = (\n'), to = chunk[name].indexOf(') * 0.2;', from);
if (from > 0 && to > 0) {
    chunk[name] = chunk[name].slice(0, from) + `
        #ifdef WIDE_SHADOW
            const int TAPS = WIDE_SHADOW; radius *= 4.5;
        #else
            const int TAPS = SELF_SHADOW;
        #endif
        shadow = 0.;
        for (int i = 0; i < TAPS; i ++) shadow += textureLod( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, TAPS, phi ) * radius, shadowCoord.z ), 0. );
        shadow /= float( TAPS );` + chunk[name].slice(to + ') * 0.2;'.length);
}

/* Colour grading, done where three turns light into screen colours, so it costs no extra pass.
   The dark tones lean towards the colour of the paper and the light ones pick up a trace of it,
   which makes every project look shot on its own film. All materials share these six numbers */
const film = { low: new Float32Array([1, 1, 1]), high: new Float32Array([1, 1, 1]) };
THREE.ShaderLib.physical.uniforms.gradeLow = { value: film.low };
THREE.ShaderLib.physical.uniforms.gradeHigh = { value: film.high };
chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
    uniform vec3 gradeLow, gradeHigh;
    vec3 CustomToneMapping( vec3 color ) {
        color = NeutralToneMapping( color );
        float light = dot( color, vec3( .2126, .7152, .0722 ) );
        color = max( mix( vec3( light ), color, 1.09 ), 0. );
        return color * mix( gradeLow, gradeHigh, smoothstep( 0., .5, light ) );
    }`);
export function grade(paper) {
    const top = Math.max(paper.r, paper.g, paper.b) || 1;
    ['r', 'g', 'b'].forEach((c, i) => {
        const hue = Math.pow(paper[c] / top, 2.2);
        film.low[i] = 1 + (hue - 1) * 0.42;
        film.high[i] = 1 + (hue - 1) * 0.06;
    });
}

function softboxes(renderer) {
    const room = new THREE.Scene();
    const glow = (v, side) => new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: side || THREE.DoubleSide });
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), glow(0.8, THREE.BackSide)));
    const panel = (w, h, x, y, z, v) => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(v));
        p.position.set(x, y, z);
        p.lookAt(0, 0, 0);
        room.add(p);
    };
    panel(13, 9, -5, 12, 5, 4.2);    // overhead key
    panel(3, 14, -14, 2, 5, 3.2);    // long strip, left
    panel(2.2, 14, 14, 3, 3, 3.4);   // long strip, right
    panel(10, 3, 5, 3, 15, 1.1);     // low fill, front
    panel(26, 20, 0, 0, -17, 1.15);  // the bright paper behind, which lights the edges
    panel(40, 40, 0, -14, 0, 0.86);  // floor
    const pmrem = new THREE.PMREMGenerator(renderer);
    const map = pmrem.fromScene(room, 0.012).texture;
    pmrem.dispose();
    return map;
}

export function createStudio(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    quality.lite = /basic render|swiftshader|llvmpipe|software/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
    chunk[name] = `#define SELF_SHADOW ${quality.lite ? 3 : 8}\n` + chunk[name];
    renderer.debug.checkShaderErrors = !!import.meta.env?.DEV; // checking makes every shader wait its turn
    renderer.toneMapping = THREE.CustomToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.autoClear = false;

    const scene = new THREE.Scene();
    scene.environment = softboxes(renderer);
    scene.environmentIntensity = 0.8;

    const key = new THREE.DirectionalLight('#fffaf4', 1.7);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(quality.lite ? 768 : SMALL ? 1024 : 2048);
    key.shadow.radius = quality.lite ? 2.2 : 5;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    scene.add(key, key.target);
    // Light bounced up from the paper, so every object picks up the colour it stands on
    const bounce = new THREE.HemisphereLight('#ffffff', '#ffffff', 0.55);
    scene.add(bounce);

    const camera = new THREE.PerspectiveCamera(26, 1, 1, 60);

    /* The paper: every section is its own coloured sheet with a pool of light on it. A sheet lies on
       top of the one above it on the page, throws a soft shadow there, and its edge bows while the
       page is moving. Written straight in screen colours; edges are in CSS pixels from the top */
    const paper = {
        colours: { value: [0, 1, 2, 3].map(() => new THREE.Color()) }, pools: { value: [0, 1, 2, 3].map(() => new THREE.Vector2(0.5, 0.5)) },
        edges: { value: [1e6, 1e6, 1e6] }, bow: { value: 0 }, dim: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }
    };
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: paper, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: 'varying vec2 at; void main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
        fragmentShader: `uniform vec3 colours[4]; uniform vec2 pools[4], size; uniform float edges[3], bow, dim; varying vec2 at;
        vec3 sheet(vec3 colour, vec2 px, vec2 pool) {
            vec2 d = (px - pool) / size.y;
            return mix(colour, vec3(1.), .66 * exp(-dot(d, d) * 2.6));
        }
        void main() {
            vec2 px = vec2(at.x, 1. - at.y) * size;
            float across = at.x * 2. - 1., bend = bow * (1. - across * across);
            vec3 c = sheet(colours[0], px, pools[0]);
            for (int i = 0; i < 3; i ++) {
                float d = px.y - edges[i] + bend;
                c *= 1. - .11 * exp(min(d, 0.) / 34.) - .07 * exp(min(d, 0.) / 7.);
                c = mix(c, sheet(colours[i + 1], px, pools[i + 1]), smoothstep(-.8, .8, d));
            }
            c *= 1. - dim * smoothstep(.45, 1.25, length((at - .5) * vec2(2., 1.7))); // darker corners while the tour plays
            float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
            gl_FragColor = vec4(c + (grain - .5) / 255., 1.);
        }`
    }));
    backdrop.frustumCulled = false;
    backdrop.renderOrder = -100;
    scene.add(backdrop);

    const view = { W: 1, H: 1, ratio: quality.lite ? 0.8 : Math.min(devicePixelRatio || 1, SMALL ? 1.75 : 1.5) };
    function resize() {
        const W = view.W = Math.max(1, document.documentElement.clientWidth), H = view.H = Math.max(1, innerHeight);
        renderer.setPixelRatio(view.ratio);
        renderer.setSize(W, H, false);
        camera.aspect = W / H;
        view.far = H * PX / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        paper.size.value.set(W, H);
        const reach = key.shadow.camera, x = W * PX / 2 + 1.5, y = H * PX / 2 + 2.5;
        Object.assign(reach, { left: -x, right: x, top: y, bottom: -y, near: 1, far: 40 });
        reach.updateProjectionMatrix();
    }
    key.position.set(-4.6, 12, 8);

    // The camera slides sideways while the page's own depth stays exactly in place
    function look(x, y) {
        camera.position.set(x, y, view.far);
        camera.setViewOffset(view.W, view.H, -x / PX, y / PX, view.W, view.H);
    }
    resize();

    return { renderer, scene, camera, key, bounce, paper, view, resize, look };
}
