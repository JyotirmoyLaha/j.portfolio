/* Every sound on the page, made on the spot. Nothing plays until the visitor presses something. */
let context, out, room, on = true;
try { on = localStorage.getItem('sound') !== 'off'; } catch { /* private window */ }

const SCALE = [0, 2, 4, 7, 9]; // no two of these notes clash
export const note = (step, base = 220) => base * Math.pow(2, Math.floor(step / 5) + SCALE[((step % 5) + 5) % 5] / 12);

function ready() {
    if (!on) return null;
    if (!context) {
        context = new AudioContext();
        out = context.createGain();
        out.gain.value = 0.5;
        const soft = context.createDynamicsCompressor();
        out.connect(soft).connect(context.destination);
        // A small room for the notes to ring in: noise that dies away
        const length = context.sampleRate * 1.6, tail = context.createBuffer(2, length, context.sampleRate);
        for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2); }
        room = context.createConvolver();
        room.buffer = tail;
        const wet = context.createGain();
        wet.gain.value = 0.35;
        room.connect(wet).connect(out);
    }
    if (context.state === 'suspended') context.resume();
    return context;
}

function voice({ type = 'sine', from, to = from, gain = 0.2, attack = 0.005, length = 0.5, delay = 0, filter = 0, glide = length, dry = false, into = out }) {
    const t = context.currentTime + delay, tone = context.createOscillator(), level = context.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(from, t);
    if (to !== from) tone.frequency.exponentialRampToValueAtTime(to, t + glide);
    level.gain.setValueAtTime(0.0001, t);
    level.gain.exponentialRampToValueAtTime(gain, t + attack);
    level.gain.exponentialRampToValueAtTime(0.0001, t + length);
    let last = tone.connect(level);
    if (filter) { const f = context.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; last = last.connect(f); }
    last.connect(into);
    if (!dry) last.connect(room);
    tone.start(t);
    tone.stop(t + length + 0.05);
}

function air({ from, to, gain = 0.1, length = 0.6 }) {
    const t = context.currentTime, n = context.sampleRate * length, b = context.createBuffer(1, n, context.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = context.createBufferSource(), f = context.createBiquadFilter(), g = context.createGain();
    s.buffer = b;
    f.type = 'bandpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + length * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(out);
    s.start(t);
}

const made = fn => (...args) => { if (ready()) fn(...args); };
export const sound = {
    get on() { return on; },
    set on(v) {
        on = v;
        try { localStorage.setItem('sound', v ? 'on' : 'off'); } catch { /* private window */ }
        if (!v && context) context.suspend();
    },
    // A soft mallet: a round body and a short bright knock
    pluck: made((step, { gain = 0.2, delay = 0, base = 220 } = {}) => {
        const f = note(step, base);
        voice({ from: f, gain, length: 0.9, delay });
        voice({ type: 'triangle', from: f * 2, gain: gain * 0.22, length: 0.32, delay });
        voice({ from: f * 5.4, gain: gain * 0.09, length: 0.07, delay, dry: true });
    }),
    pop: made((pitch = 1) => voice({ from: 520 * pitch, to: 180 * pitch, gain: 0.2, length: 0.16 })),
    whoosh: made((up = true) => air(up ? { from: 300, to: 2400 } : { from: 2200, to: 260 })),
    siren: made(() => { for (let i = 0; i < 6; i++) voice({ type: 'triangle', from: i % 2 ? 587 : 784, gain: 0.07, attack: 0.03, length: 0.42, delay: i * 0.4, filter: 1800 }); }),
    horn: made(() => [311, 370, 466].forEach(f => { voice({ type: 'sawtooth', from: f, gain: 0.05, attack: 0.05, length: 0.32, filter: 1500 }); voice({ type: 'sawtooth', from: f, gain: 0.06, attack: 0.05, length: 0.8, delay: 0.4, filter: 1500 }); })),
    thunder: made(() => { air({ from: 420, to: 60, gain: 0.5, length: 1.5 }); voice({ from: 90, to: 38, gain: 0.3, length: 1.2 }); }),
    chord: made((steps, gain = 0.12) => steps.forEach((s, i) => sound.pluck(s, { gain, delay: i * 0.045 })))
};

/* Music for the tour: four slow chords with a small melody on top, played a little ahead of time */
export function music() {
    if (!ready()) return () => {};
    const bus = context.createGain(), BEAT = 60 / 92 / 2, CHORDS = [[174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 329.6], [164.8, 196, 246.9, 293.7], [220, 261.6, 329.6, 392]];
    const TUNE = [0, 2, 3, 1, 2, 3, 0, 3];
    bus.gain.setValueAtTime(0.0001, context.currentTime);
    bus.gain.exponentialRampToValueAtTime(0.9, context.currentTime + 2);
    bus.connect(out);
    let step = 0, next = context.currentTime + 0.1;
    const timer = setInterval(() => {
        while (next < context.currentTime + 0.35) {
            const delay = Math.max(0, next - context.currentTime), chord = CHORDS[Math.floor(step / 16) % 4];
            if (step % 16 === 0) {
                chord.forEach(f => voice({ type: 'triangle', from: f, gain: 0.05, attack: 0.9, length: BEAT * 17, delay, filter: 900, into: bus }));
                voice({ from: chord[0] / 2, gain: 0.14, attack: 0.05, length: BEAT * 14, delay, into: bus });
            }
            if (step > 15 && (step % 2 === 0 || step % 16 === 13)) voice({ from: chord[TUNE[(step >> 1) % 8]] * 2, gain: 0.055, length: 0.7, delay, into: bus });
            if (step > 31 && step % 4 === 2) voice({ from: chord[TUNE[(step >> 2) % 8]] * 4, gain: 0.02, length: 0.4, delay, into: bus });
            step++;
            next += BEAT;
        }
    }, 90);
    return () => {
        clearInterval(timer);
        const t = context.currentTime;
        bus.gain.cancelScheduledValues(t);
        bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), t);
        bus.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
        setTimeout(() => bus.disconnect(), 1600);
    };
}
