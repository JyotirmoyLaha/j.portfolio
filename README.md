# Jyotirmoy Laha

My portfolio: [jyotirmoy-portfolio.onrender.com](https://jyotirmoy-portfolio.onrender.com)

<a href="https://jyotirmoy-portfolio.onrender.com"><img src="images/portfolio.webp" alt="Portfolio hero: the name Jyotirmoy Laha in large letters with a particle sphere" width="100%"></a>

One particle sculpture follows you down the page and rebuilds itself for each project: a voice sphere, an ambulance, a phone handset, a spectrum, a rail crossing, the weather. Press **Talk to it** and the sphere and the letters move with your voice. The sound is measured in your browser and is never recorded or sent.

## Work

| Project | What it does | Built with |
|---|---|---|
| **Ambulance** | One app for patients and drivers: book, agree the fare, track the ambulance | React Native, Expo, FastAPI, PostgreSQL |
| **Smart Dialer** | Internet calling with an on-device check for deepfake voices | Kotlin, Jetpack Compose, WebRTC, ONNX Runtime |
| **Audio Insight** | Speech and audio analysis: clean-up, speaker separation, timed transcripts | Python, FastAPI, PyTorch, React |
| **Social Pulse** | Dashboard for social media trends: topics, grouped posts, mood, email alerts | React, Node.js, FastAPI, PostgreSQL |
| **[Phatak Live](https://github.com/JyotirmoyLaha/phatak-live)** | Whether a rail gate is open, when it reopens, and the train behind it | Kotlin, Jetpack Compose |
| **[SkyCast](https://j-weather.onrender.com)** | Weather, air quality and forecast ([code](https://github.com/JyotirmoyLaha/j.weather)) | JavaScript |

The page opens with those particles as a sound wave that turns into my name. Any key, tap or scroll skips it.

## How it is made

Plain HTML, CSS and JavaScript, with no framework or animation library.

| File | Purpose |
|---|---|
| `index.html` | All page content |
| `styles.css` | Layout, colour panels and type (Archivo, self-hosted in `fonts/`) |
| `sculpture.js` | The WebGL particles. Add `data-shape` to an element to give them a place to form, and `data-ink` to a panel to set their colour there |
| `script.js` | Hero letters, microphone, navigation, journal, contribution graph |
| `blog-posts.js` | Journal entries, shown at `#blog` and `#blog/:id` |
| `portfolio-chatbot/` | Chat widget and its FastAPI + Groq backend |
| `resume/resume.html` | Source of the résumé PDF. Edit it, then print to PDF (A4, no margins) as `Jyotirmoy_Laha_Resume.pdf` |
| `cli-card/` | The `npx jyotirmoy-laha` terminal card |

With `prefers-reduced-motion` on, the splash is skipped, the particles hold still and nothing animates.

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
<summary><b>Chatbot backend</b></summary>
<br/>

```bash
cd portfolio-chatbot/backend
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

Create `portfolio-chatbot/backend/.env` (see `.env.example`):

```env
GROQ_API_KEY=your_groq_api_key
PORTFOLIO_URL=http://localhost:5173
ALLOWED_ORIGIN=http://localhost:5173
# optional — defaults to openai/gpt-oss-120b
GROQ_MODEL=openai/gpt-oss-120b
```

```bash
uvicorn main:app --reload --port 8000
```

> [!IMPORTANT]
> Get a free key at [console.groq.com](https://console.groq.com). The API allows 20 requests per hour per visitor and 300 per hour in total (`GLOBAL_RATE_LIMIT`).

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
- Journal entries and chatbot replies are HTML-escaped; chatbot links only allow `http(s):` and `mailto:`
- The chatbot API caps request size, limits requests per visitor and overall, and treats page text as untrusted data

> [!IMPORTANT]
> Two protections only work as real HTTP response headers, not `<meta>` tags. On Render: **Static Site → Settings → Headers**, path `/*`:
>
> | Header | Value |
> |---|---|
> | `X-Frame-Options` | `DENY` |
> | `Content-Security-Policy` | `frame-ancestors 'none'` |
