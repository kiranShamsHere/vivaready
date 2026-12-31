<div align="center">

<img src="public/icon-192.png" width="96" alt="VivaReady logo" />

# VivaReady

**Practise your oral viva with an AI examiner before the real one.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-vivaready--six.vercel.app-7c5cff?style=for-the-badge)](https://vivaready-six.vercel.app)

[![CI](https://github.com/kiranShamsHere/vivaready/actions/workflows/ci.yml/badge.svg)](https://github.com/kiranShamsHere/vivaready/actions)
![React](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178c6)
![Vite](https://img.shields.io/badge/Vite-8-646cff)
![License](https://img.shields.io/badge/License-MIT-green)

[Features](#-features) • [Architecture](#-architecture) • [Algorithms](#-algorithms) • [Setup](#-getting-started) • [API](#-api) • [Contributing](#-contributing)

</div>

---

## 📸 Screenshots

| Home | Setup |
|---|---|
| ![Home page](docs/home.png) | ![Card deck setup](docs/setup.png) |
| **Live viva** | **Results** |
| ![Live viva](docs/viva.png) | ![Results page](docs/results.png) |

<sub>Viva and results screens use sample data. Refresh them from the **Screenshots** workflow under Actions.</sub>

## 🎯 The problem

Students often know the answer but freeze in a viva. Reading notes does not train speaking. VivaReady asks questions aloud, listens, follows up and shows what to revise.

## ✨ Features

| | Feature | What it does |
|---|---|---|
| 🎓 | Practice mode | Hints, repeat and spoken feedback after each answer |
| 📝 | Exam mode | No hints, repeats or spoken scores |
| 🃏 | Card deck setup | Examiner, voice, speed, subject, files, topics, timer, count, type, style |
| 🧑‍🏫 | 3D examiner | Girl or boy, blinks, lip movement, pointer tracking, matching voice |
| 💬 | Synced captions | Words highlight as they are spoken |
| 🖼️ | Three layouts | Call, Split and Orbit, switchable mid viva |
| ⏸️ | Pause and edit | Change settings and resume the same question |
| 🎙️ | Voice or typing | Speech recognition with a typing fallback |
| 📚 | Your material | Up to 20 PDF or TXT files, 3 MB total |
| 🌐 | English or Urdu | Urdu shows Roman text with Gemini speech |
| 📊 | Results | Scores, feedback, speaking stats, model answers, topic lessons |
| 🗂️ | History | Past vivas, progress chart, weak topic practice, export |
| 🔊 | Mic check | Test speaker and mic before starting |
| 📱 | Installable | Responsive progressive web app |

## 🔄 User flow

```mermaid
flowchart LR
  A([Loader]) --> B[Home] --> C{Mode}
  C -->|Practice| D[Card deck setup]
  C -->|Exam| D
  D --> E[Live viva]
  E <-->|pause and edit| D
  E --> F[Results]
  F --> G[(Local history)]
  F -->|weak topics| E
```

## 🏗 Architecture

```mermaid
flowchart TB
  subgraph Browser
    UI[React UI] --> SR[Speech recognition]
    UI --> SS[Speech synthesis]
    UI --> GL[Three.js WebGL]
    UI --> LS[(localStorage)]
  end
  UI -->|POST /api/examiner| FN[Vercel serverless function]
  FN --> RL[Rate limiter]
  RL --> T[Gemini text model]
  RL --> V[Gemini TTS models]
```

The API key stays on the server. The browser never receives it.

### One question, end to end

```mermaid
sequenceDiagram
  participant S as Student
  participant A as App
  participant F as /api/examiner
  participant G as Gemini
  A->>F: start (setup and notes)
  F->>G: prompt and JSON schema
  G-->>F: greeting and question
  F-->>A: JSON
  A-->>S: speaks and shows captions
  S->>A: answers
  A->>F: answer and history
  F->>G: evaluate
  G-->>A: score, feedback, next question
```

## 🧠 Algorithms

| Problem | Approach |
|---|---|
| Reliable AI output | JSON schema responses, parsed and score clamped on the server |
| Repeated words from the mic | Rebuild the transcript from all final results and merge cumulative phrases |
| Caption sync | Word boundary events, with a timed estimate when the voice sends none |
| Urdu audio | 24 kHz 16 bit PCM wrapped in a WAV header in the browser |
| Voice quota | In memory audio cache and a fallback TTS model |
| Voice gender | Name based matching, since browsers do not report gender |
| Speaking stats | Word count, filler matching, response delay and words per minute |
| Abuse control | Sliding window, 60 requests per 10 minutes per IP, per server instance |
| Particles | GPU instancing, 90 meshes in one draw call |

## 🛠 Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, React Router 7 |
| Styling | CSS, Tailwind CSS 4 |
| Motion and 3D | GSAP, ScrollTrigger, Three.js, SVG |
| AI | `@google/genai`, `gemini-3.5-flash-lite`, Gemini TTS |
| Browser APIs | Web Speech, HTML Audio, Service Worker, localStorage |
| Server | Vercel Functions, Express for local development |
| CI | GitHub Actions with Bun |

## 🚀 Getting started

**Requirements:** Node.js 22 or newer and a [Gemini API key](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/kiranShamsHere/vivaready.git
cd vivaready
npm install --legacy-peer-deps
cp .env.example .env      # add GEMINI_API_KEY
npm run dev               # http://localhost:3000
```

| Command | Purpose |
|---|---|
| `npm run dev` | App and API on port 3000 |
| `npm run lint` | Type check |
| `npm run build` | Production build |

## ☁️ Deployment

1. Import the repo at [vercel.com/new](https://vercel.com/new).
2. Add `GEMINI_API_KEY` under Environment Variables.
3. Deploy. Pushes to `main` redeploy automatically.

## 🔌 API

`POST /api/examiner` with a JSON body. The `action` field selects the task.

| Action | Returns |
|---|---|
| `start` | Greeting and first question |
| `answer` | Score, feedback and next question |
| `hint` | A hint |
| `report` | Overall score, strong and weak topics, revisions |
| `model` | A model answer |
| `lesson` | A short topic explanation |
| `tts` | Base64 Urdu audio |

## 📁 Project structure

```text
api/examiner.ts        serverless AI endpoint
public/                manifest, service worker, icons
src/components/        3D examiner, captions, art, chart, mic check
src/pages/             Loader, Home, Viva
src/lib/               speech, history, Urdu audio, types
server.ts              local development server
```

## 🔒 Privacy

The app does not store uploaded files. They are sent to Google's Gemini API to generate questions, with `store: false`. History stays in your browser. Google's API terms apply, so avoid uploading private material.

## ⚠️ Known limitations

* Voice input works best in Chrome.
* The free Gemini tier has a small daily limit for Urdu speech.
* Available voices depend on the device.
* AI scores and model answers can be wrong. Check them against your notes.

## 🗺 Roadmap

- [ ] Automated tests
- [ ] Shared rate limit store
- [ ] DOCX and PPTX upload
- [ ] Sindhi support
- [ ] Teacher dashboard

## 🤝 Contributing

1. Fork the repo and create a branch: `git checkout -b feat/short-name`.
2. Run `npm run lint` and `npm run build`.
3. Use [Conventional Commits](https://www.conventionalcommits.org/).
4. Open a pull request that says what changed and how you tested it.

Found a bug or have an idea? [Open an issue](https://github.com/kiranShamsHere/vivaready/issues).

## 📄 License

Released under the [MIT License](LICENSE).

## 👩‍💻 Author

**Kiran Shams**, BS Computer Science, Sindh Agriculture University, Tandojam.
[GitHub](https://github.com/kiranShamsHere)
