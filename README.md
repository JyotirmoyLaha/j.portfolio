# Jyotirmoy Laha

My portfolio: [jyotirmoy-portfolio.onrender.com](https://jyotirmoy-portfolio.onrender.com)

<a href="https://jyotirmoy-portfolio.onrender.com"><img src="images/portfolio.webp" alt="Portfolio hero: the name Jyotirmoy Laha in glossy 3D letters beside a pearl sphere" width="100%"></a>

A small 3D studio runs behind the whole page. It opens inside a pearl, and the camera backs out as a sound wave turns into my name. Each project starts with a close shot before its object takes its place, and each section slides over the last like a sheet of studio paper.

Everything can be played with:

- **Grab** any object to spin it, or press the button under it: sound the siren, check the next caller's voice, send a train and watch the gate, change the weather
- **Play the tour** and the page runs itself as a short film, with music
- **Talk to it** and the sphere and the letters move with your voice. The sound is measured in your browser and is never recorded or sent
- **The stack is a keyboard.** Every tool is a key with its own note
- My year on GitHub is a city you can hover over, and at the end everything from the page comes back to circle the @

## Work

| Project | What it does | Built with |
|---|---|---|
| **Ambulance** | One app for patients and drivers: book, agree the fare, track the ambulance | React Native, Expo, FastAPI, PostgreSQL |
| **Smart Dialer** | Internet calling with an on-device check for deepfake voices | Kotlin, Jetpack Compose, WebRTC, ONNX Runtime |
| **Audio Insight** | Speech and audio analysis: clean-up, speaker separation, timed transcripts | Python, FastAPI, PyTorch, React |
| **Social Pulse** | Dashboard for social media trends: topics, grouped posts, mood, email alerts | React, Node.js, FastAPI, PostgreSQL |
| **[Phatak Live](https://github.com/JyotirmoyLaha/phatak-live)** | Whether a rail gate is open, when it reopens, and the train behind it | Kotlin, Jetpack Compose |
| **[SkyCast](https://j-weather.onrender.com)** | Weather, air quality and forecast ([code](https://github.com/JyotirmoyLaha/j.weather)) | JavaScript |

## How it is made

Plain HTML, CSS and JavaScript, with [Three.js](https://threejs.org) for the 3D and [Lenis](https://github.com/darkroomengineering/lenis) for the scrolling. There are no model files: every object is built in code, and the balloon letters are inflated from the page's own font.

| File | Purpose |
|---|---|
| `index.html` | All page content |
| `styles.css` | Layout, type (Archivo, self-hosted in `fonts/`) and the `--paper` colour behind each section |
| `scene/main.js` | Puts an object wherever the page has a `data-stage` element, and handles the camera moves, grabbing and scrolling |
| `scene/studio.js` | Renderer, softbox lighting, soft shadows, camera, paper backdrop and the colour grade each section gets |
| `scene/inflate.js` | Turns letters and drawings into balloon-like solids |
| `scene/hero.js`, `scene/projects.js`, `scene/pieces.js` | The objects themselves |
| `scene/keys.js` | The stack keyboard. Its keys come from the list in `index.html`, so edit the list and the keyboard follows |
| `scene/surfaces.js` | Cloth, brushed steel, tyre tread and wood: normal and roughness maps drawn in code |
| `scene/tour.js` | The tour: which section, for how long, and what gets pressed |
| `scene/sound.js` | Every sound and the tour's music, made with Web Audio |
| `scene/kit.js` | Materials and basic shapes they share |
| `script.js` | Microphone, navigation, journal and text arriving on scroll |
| `boot.js` | Checks for WebGL before the first paint, so the plain version never flashes up |
| `blog-posts.js` | Journal entries, shown at `#blog` and `#blog/:id` |
| `resume/resume.html` | Source of the résumé PDF. Edit it, then print to PDF (A4, no margins) as `Jyotirmoy_Laha_Resume.pdf` |
| `cli-card/` | The `npx jyotirmoy-laha` terminal card |

With `prefers-reduced-motion` on, the scenes hold still and nothing animates. Without WebGL the page falls back to ordinary text and pictures, and when a browser draws 3D on the processor it gets lighter versions of the same scenes.

## Run it

<details open>
<summary><b>Site</b></summary>
<br/>

```bash
git clone https://github.com/JyotirmoyLaha/j.portfolio.github.git
cd j.portfolio.github
npm install
npm run dev          # → http://localhost:5173
```

```bash
npm run build        # tsc → vite build → postbuild.cjs copies static assets into dist/
```

</details>

<details>
<summary><b>CLI card</b></summary>
<br/>

```bash
cd cli-card
node bin/index.js     # or: npm link && jyotirmoy-laha
```

</details>

## Security

- The Content-Security-Policy in `index.html` allows no inline scripts and only the hosts the page uses
- Journal entries are HTML-escaped before they are shown

> [!IMPORTANT]
> Two protections only work as real HTTP response headers, not `<meta>` tags. On Render: **Static Site → Settings → Headers**, path `/*`:
>
> | Header | Value |
> |---|---|
> | `X-Frame-Options` | `DENY` |
> | `Content-Security-Policy` | `frame-ancestors 'none'` |
