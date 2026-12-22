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
    renderer.toneMapping = THREE.NeutralToneMapping;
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

    /* The paper: a flat colour with a pool of light on it. Written straight in screen colours */
    const paper = {
        colour: { value: new THREE.Color() }, glow: { value: new THREE.Vector2(0.5, 0.5) }, size: { value: new THREE.Vector2(1, 1) }
    };
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: paper, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: 'varying vec2 at; void main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
        fragmentShader: `uniform vec3 colour; uniform vec2 glow, size; varying vec2 at;
        void main() {
            vec2 d = (at - glow) * vec2(size.x / size.y, 1.);
            vec3 c = mix(colour, vec3(1.), .66 * exp(-dot(d, d) * 2.6));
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
