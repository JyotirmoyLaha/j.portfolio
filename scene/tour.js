/* The tour: the page plays itself like a short film, with music. Any scroll, key or press stops it. */
import { clamp, ease, mix } from './kit.js';
import { music } from './sound.js';

/* Section, where to be when arriving and leaving (in screen heights past its top), seconds spent
   getting there and staying, and when during the stay to press the object's button */
const SHOTS = [
    ['about', 0, 0.06, 2.2, 2.4],
    ['ambulance', 0.36, 1.1, 3, 4.6, 0.3],
    ['smart-dialer', 0.36, 1.1, 2.8, 4.6, 0.8],
    ['audio-insight', 0.36, 1.1, 2.8, 4.2, 0.4],
    ['social-pulse', 0.36, 1.1, 2.8, 4.6, 2.2],
    ['phatak-live', 0.36, 1.1, 2.8, 4.8, 0.3],
    ['skycast', 0.36, 1.1, 2.8, 4.8, 3],
    ['experience', 0, 0.04, 2.6, 3.2, 0.2],
    ['education', 0, 0.04, 2.4, 3.2, 0.2],
    ['stack', 0, 0.04, 2.4, 4.6, 0.2],
    ['activity', 0, 0.04, 2.2, 3],
    ['journal', 0, 0.04, 2.2, 2.6, 0.5],
    ['contact', 0, 0, 2.4, 3.4, 0.4]
];
const LENGTH = SHOTS.reduce((sum, s) => sum + s[3] + s[4], 0);
const smooth = k => k * k * (3 - 2 * k);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createTour({ stages, make, lenis, restOf }) {
    const root = document.documentElement, film = document.getElementById('film'), time = document.getElementById('film-time');
    const play = document.getElementById('play'), end = document.getElementById('stop');
    let on = false, shot = 0, at = 0, total = 0, last = 0, from = 0, y = 0, pressed = false, hush = () => {};

    function begin() {
        on = true;
        shot = at = total = 0;
        last = 0;
        pressed = false;
        from = y = scrollY;
        lenis.stop();
        film.hidden = false;
        requestAnimationFrame(() => root.classList.add('filming'));
        hush = music();
        end.focus({ preventScroll: true });
    }
    function stop() {
        if (!on) return;
        on = false;
        root.classList.remove('filming');
        setTimeout(() => { if (!on) film.hidden = true; }, 900);
        hush();
        lenis.start();
        if (document.activeElement === end) play.focus({ preventScroll: true });
    }

    play.addEventListener('click', begin);
    end.addEventListener('click', stop);
    addEventListener('wheel', stop, { passive: true });
    addEventListener('touchmove', stop, { passive: true });
    addEventListener('pointerdown', e => { if (on && !end.contains(e.target)) stop(); });
    addEventListener('keydown', e => { if (on && !((e.key === 'Enter' || e.key === ' ') && document.activeElement === end)) stop(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

    return {
        stop,
        get on() { return on; },
        step(ms) {
            if (!on) return;
            const dt = last ? clamp((ms - last) / 1000, 0, 0.1) : 0.016;
            last = ms;
            at += dt;
            total += dt;
            const [id, arrive, leave, travel, stay, press] = SHOTS[shot], el = document.getElementById(id), top = restOf(el) + (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
            const H = innerHeight, most = root.scrollHeight - H, wide = el.offsetHeight > H * 1.5;
            // On phones a project is not pinned, so stop with its object near the top instead
            const a = Math.min(most, top + (wide || arrive === 0 ? arrive : 0) * H), b = Math.min(most, top + (wide || leave < 0.1 ? leave : 0.15) * H);
            const goal = at < travel ? mix(from, a, smooth(at / travel)) : mix(a, b, clamp((at - travel) / stay));
            y = ease(y, goal, 9, dt);
            lenis.scrollTo(y, { immediate: true, force: true });
            if (press !== undefined && !pressed && at > travel + press) {
                pressed = true;
                const s = stages.find(s => el.contains(s.el));
                if (s) { make(s); if (s.piece.press) s.piece.press({ tour: true }); }
            }
            time.textContent = `${clock(total)} / ${clock(LENGTH)}`;
            if (at >= travel + stay) {
                at = 0;
                from = goal;
                pressed = false;
                if (++shot === SHOTS.length) stop();
            }
        }
    };
}
