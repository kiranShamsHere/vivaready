# VivaReady

A calm, responsive web app where university students practise oral vivas by voice or text with an AI examiner.

Built by **Kiran Shams**.

## Features

- **Warm-up loader (`/`)**: Deep green exam hall entry screen with animated SVG examiner orb, rotating setup prompts, spoken welcome via `speechSynthesis`, live captions, and a Skip option.
- **Home (`/home`)**: Responsive landing page with left slide-in mobile navigation drawer, hero orb preview, 3-step guide, features, viva tips, and FAQ accordion.
- **Practice room (`/practice`)**:
  - Subject input and optional PDF/TXT notes upload (max **3 MB** total).
  - Examiner style selector: **Friendly**, **Normal**, or **Strict**.
  - Language selector: **English** or **Roman Urdu**.
  - Live microphone input with real-time transcript (`SpeechRecognition`) and full typing fallback.
  - Spoken examiner questions with mute toggle and replay button.
  - Structured feedback after every answer: score out of 10, what was right, what was missed, one tip, and the next question.
  - Hints, end-of-viva report (overall score, strong topics, weak topics, 3 things to revise), and clearly labelled **Demo Mode** (5 sample questions) when `/api/examiner` is unavailable.

## Tech Stack

- Vite + React + TypeScript
- React Router (`react-router-dom`)
- CSS + inline SVG (no image files)
- Vercel serverless function at `/api/examiner` using `@google/genai` and `gemini-3.5-flash-lite`
- Express dev/preview server (`server.ts`) mounting the same `/api/examiner` handler

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Gemini API key:
   ```bash
   GEMINI_API_KEY="your-gemini-api-key"
   ```
3. Start the server (serves both the frontend and `/api/examiner` on port `3000`):
   ```bash
   npm run dev
   ```
4. Build and lint:
   ```bash
   npm run lint
   npm run build
   ```

## Deploying to Vercel

1. Push this repository to GitHub and import it in Vercel.
2. Add the environment variable `GEMINI_API_KEY` in **Project Settings → Environment Variables**.
3. `vercel.json` is already configured so refreshing `/home` and `/practice` serves `index.html` while keeping `/api/*` routed to serverless functions.

## Privacy Note

Uploaded class notes are never stored by VivaReady. When using the live examiner, they are sent solely to Google's Gemini API via `/api/examiner` to generate viva questions and feedback (`store: false`).
