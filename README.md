# SwasthyaVoice

**SwasthyaVoice** is a voice-first multilingual healthcare communication platform designed to help patients and doctors communicate clearly across Indian languages — prioritizing **Telugu ↔ English** consultations in both **Online** and **Face-to-Face** settings.

> **Clinical Safety Boundary:** SwasthyaVoice is strictly a communication and documentation aid. It does **not** perform medical diagnosis or generate prescriptions. Critical clinical terms (medicines, dosages, allergies, negations, durations, severities, and numbers) are highlighted for explicit human verification before confirmation.

---

## Problem and Solution

### The Problem
Across India, millions of patients seek outpatient, specialist, and telehealth care in languages different from their clinician's working language. Miscommunication around symptom duration, severity, drug allergies, dosages, or negations (for example, *"no fever"* vs. *"fever"*) creates direct clinical safety risks. Many existing translation tools neither preserve medical nuance nor verify high-risk details before sending them to the other party.

### The Solution
SwasthyaVoice provides a structured, human-in-the-loop clinical communication workflow:
1. **Explicit Consent First:** Presents bilingual consent disclosures (in both the patient's language and English, with voice read-aloud) before microphone recording is enabled.
2. **Verified Patient-to-Doctor Translation:** Captures spoken Telugu (or typed/code-mixed Telugu-English), lets the speaker review and edit the transcript, flags medical entities for verification, and translates into English while preserving duration, severity, frequency, and negation.
3. **Doctor-to-Patient Speech Playback:** Translates clinician questions and guidance back into Telugu and plays audio aloud so patients can listen directly.
4. **Doctor-Approved Summaries:** Organizes consultation exchanges into a six-section clinical communication summary that the clinician edits and explicitly approves before saving or exporting.
5. **Graceful Reliability:** Launches cleanly with zero API keys in clearly labelled **Demo Mode**, keeps all AI keys strictly server-side, and preserves unsent drafts locally when offline.

---

## Main Features

- **Welcome & Clinical Dashboard:** Launch Online or Face-to-Face consultations, switch processing modes (`Cloud Gemini`, `Demo Mode`, `Offline Local`), select language pairs, and search/filter recent locally stored consultations.
- **Consultation Setup & Language Selection:**
  - Select **Online Consultation** (dual-panel telehealth layout) or **Face-to-Face Consultation** (shared-device bedside turn-by-turn handoff).
  - Defaults to **Telugu** (patient) and **English** (doctor), with dropdown support for Telugu, English, Hindi, Tamil, Kannada, Malayalam, Marathi, and Bengali.
  - One-click **Swap Languages** with live native script previews and duplicate-language validation.
  - Non-identifying **Consultation Label** validation (blocks blank/invalid entries and flags likely personal identifiers such as phone numbers, emails, or 12-digit IDs).
  - Setup selections persist cleanly across navigation (including returning from Consent).
- **Bilingual Consent Screen:** Displays the chosen mode, label, and language pair alongside bilingual consent disclosures, optional voice read-aloud, and three mandatory acknowledgments before unlocking the Live Consultation Room. Microphone capture never starts automatically.
- **Live Bilingual Consultation Room:**
  - Large accessible microphone buttons with browser permission diagnostics, live RMS input level meter, and real-time background noise / low-volume warnings.
  - Editable original transcripts, back-translation verification checks, low-confidence and mixed-language indicators, and retry controls for failed requests.
  - Automatic clinical safety highlighting (`Medicine`, `Dosage`, `Allergy`, `Negation`, `Duration`, `Severity`, `Number`) with per-item verification toggles.
  - Doctor-to-patient audio playback via server-side Gemini TTS (WAV) or browser `speechSynthesis` fallback in Demo/Offline mode.
  - Quick clinical Telugu and English sample utterances (including `"నాకు మూడు రోజులుగా కడుపు నొప్పిగా ఉంది."` and mixed Telugu-English `"Dolo 650"` / `"Penicillin"` allergy examples) for instant evaluation without a microphone.
- **Conversation History Archive:** Chronological bilingual record with timestamps, consent audit metadata, search, audio replay, and JSON export.
- **Consultation Summary & Doctor Approval:** Structured six-section summary (*Patient-Reported Symptoms*, *Symptom Duration & Severity*, *Relevant Patient Responses*, *Doctor Observations*, *Doctor-Provided Advice*, *Unresolved Questions*) plus high-risk verification flags, inline editing, clinician approval lock, copyable handoff text, and JSON export.
- **Settings & Modular Provider Registry:** Configure default languages, playback rate, auto-play, noise sensitivity, inspect real server AI status and honest offline provider availability, or reset sample demo data.

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend:** Node.js 22, Express 4 (`server.ts` serving both API routes and Vite middleware in dev / built static `dist/` in production)
- **Server-Side AI Integration (Modular & Optional):** `@google/genai` SDK
  - Transcription: `gemini-3.5-transcribe`
  - Clinical Translation & Structured Summary: `gemini-4-hydrogen` (JSON schema output)
  - Speech Playback (TTS): `gemini-3.8-flash-lite-tts` (WAV audio)
- **Browser Audio & Persistence:** Web MediaRecorder API, Web Audio API (`AudioContext` + `AnalyserNode`), optional Web Speech API (`SpeechRecognition` & `speechSynthesis`), `localStorage` session/draft persistence, and Service Worker (`public/sw.js`) static asset caching
- **Containerization:** Multi-stage `Dockerfile` (`node:22-alpine`) + `docker-compose.yml`

---

## Architecture Overview

```text
├── server.ts                       # Express 4 server: /api/* routes + dev Vite middleware / prod dist/ SPA
├── server/
│   └── providers/
│       ├── types.ts                # Replaceable AI provider interfaces (STT, Translation, TTS, Summary)
│       ├── geminiProvider.ts       # Server-side @google/genai cloud implementation (never imported client-side)
│       └── registry.ts             # Active cloud provider + honest offline capability reporting
├── src/
│   ├── App.tsx                     # Root state, setup draft preservation, consent gate, offline detection
│   ├── components/
│   │   ├── SidebarLayout.tsx       # Responsive navigation shell, top bar, connectivity recovery banner
│   │   ├── DashboardScreen.tsx     # Launchers, quick language pair, Demo/Cloud/Offline switcher, recent list
│   │   ├── SetupScreen.tsx         # Mode selection, language dropdowns + swap, validated label, engine picker
│   │   ├── ConsentScreen.tsx       # Bilingual consent, voice read-aloud, mandatory checkboxes
│   │   ├── LiveConsultationRoom.tsx# Voice capture, noise meter, staging/edit/verify, audio playback, feed
│   │   ├── HistoryScreen.tsx       # Searchable archive, consent audit, JSON transcript export
│   │   ├── SummaryScreen.tsx       # 6-section editable summary, verification checklist, clinician sign-off
│   │   ├── SettingsScreen.tsx      # Language defaults, audio prefs, provider diagnostics, storage reset
│   │   ├── MedicalHighlightBar.tsx # Clinical entity safety verification callouts
│   │   └── BrandMark.tsx           # SwasthyaVoice SVG emblem
│   ├── services/
│   │   ├── aiService.ts            # Modular client orchestrator (Cloud Gemini / Demo Mode / Offline Local)
│   │   ├── audioService.ts         # Microphone permissions, live RMS noise diagnostics, WAV & browser TTS
│   │   └── storage.ts              # localStorage persistence for sessions, settings, setup & unsent drafts
│   ├── utils/
│   │   └── medicalSafety.ts        # Deterministic highlight extractor (medicines, dosages, allergies, negations)
│   ├── data/
│   │   ├── languages.ts            # Supported Indian language metadata & native previews
│   │   └── demoScenarios.ts        # Curated Telugu-English clinical demo conversations & bilingual consent
│   └── types/
│       └── consultation.ts         # Shared TypeScript domain types
├── public/sw.js                    # Read-only app-shell asset cache (never mocks or intercepts /api/*)
├── Dockerfile                      # Multi-stage production build & non-root Node 22 runtime
└── docker-compose.yml              # One-command container startup (docker compose up --build)
```

### Server API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Reports server reachability, whether `GEMINI_API_KEY` is configured, active model IDs, and honest local offline model status |
| `POST` | `/api/ai/transcribe` | Server-side audio transcription (`gemini-3.5-transcribe`) with input & MIME validation |
| `POST` | `/api/ai/translate` | Bidirectional medical translation with back-translation & clinical highlights (`gemini-4-hydrogen`) |
| `POST` | `/api/ai/tts` | Generates single-speaker WAV audio (`gemini-3.8-flash-lite-tts`) |
| `POST` | `/api/ai/summary` | Generates six-section structured summary (`gemini-4-hydrogen`) without diagnosis or prescriptions |

When `GEMINI_API_KEY` is not set, all `/api/ai/*` routes return HTTP `503` with `errorCode: "API_KEY_NOT_CONFIGURED"` and a clear user-facing message. The frontend automatically defaults to **Demo Mode** so the dashboard, setup, consent, live bilingual workflow, history, and summary screens remain fully usable.

---

## Local Installation Instructions

### Prerequisites
- **Node.js 22+** (LTS) and **npm**

### Steps
1. **Clone the repository:**
   ```bash
   git clone <your-repo-url>
   cd swasthyavoice
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **(Optional) Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and add your `GEMINI_API_KEY` if you want live cloud Gemini AI features. **This step is optional** — SwasthyaVoice launches and works immediately in Demo Mode without a `.env` file.
4. **Run in development mode (Express + Vite HMR middleware on port 3000):**
   ```bash
   npm run dev
   ```
5. **Or build and run in production mode:**
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```
6. Open **http://localhost:3000** in your browser.

---

## Docker Startup Instructions

SwasthyaVoice starts with a single command — **no `.env` file or API keys required**:

```bash
docker compose up --build
```

Then open **http://localhost:3000**.

### Running Docker with Live Gemini AI Enabled (Optional)
Pass `GEMINI_API_KEY` via your shell or a local `.env` file in the project root:

```bash
GEMINI_API_KEY=your_real_gemini_api_key docker compose up --build
```

Or create `.env` from `.env.example`:
```bash
cp .env.example .env
# Set GEMINI_API_KEY in .env
docker compose up --build
```

To stop and remove containers:
```bash
docker compose down
```

---

## Environment Variables and API Key Configuration

| Variable | Required? | Default | Description |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | No (optional) | *(empty)* | Enables server-side Gemini transcription, translation, TTS WAV playback, and summary generation. Never exposed to the browser. When unset, the app displays a clear configuration notice and runs in Demo Mode. |
| `PORT` | No | `3000` | HTTP port bound by the Express server (`0.0.0.0`). |
| `NODE_ENV` | No | `development` | Set to `production` to serve pre-built static files from `dist/`. Automatically set in `Dockerfile` and `docker-compose.yml`. |
| `APP_URL` | No | `http://localhost:3000` | Optional public base URL for reference deployments. |

---

## Current Limitations (Including Offline Functionality)

1. **On-Device Offline Speech & Translation Models Are Not Bundled:**
   - SwasthyaVoice includes an offline-ready modular provider architecture, a static-asset Service Worker (`public/sw.js`), connectivity detection, and local `localStorage` queueing of unsent drafts/messages.
   - However, **no local offline ASR (e.g., Whisper / IndicConformer) or local NMT (e.g., IndicTrans2) model weights are bundled in this prototype**.
   - When offline or when `Offline Local` mode is selected, the UI explicitly states that local speech/translation models are not installed, never disguises cloud API calls as offline processing, and lets users preserve manual transcripts in the local offline outbox until connectivity returns.
2. **Demo Mode Scope:**
   - Without `GEMINI_API_KEY`, Demo Mode provides curated Telugu ↔ English clinical phrases, deterministic medical highlight extraction, editable transcripts, browser speech synthesis playback, and structured summary extraction. Unconstrained free-text translation across all 8 Indian languages requires a configured server-side `GEMINI_API_KEY`.
3. **Browser Audio & Voice Dependencies:**
   - Live microphone capture requires HTTPS or `localhost` and user permission.
   - Fallback browser Telugu speech synthesis (`window.speechSynthesis`) depends on whether a `te-IN` voice pack is installed in the host OS/browser; server-side Gemini TTS provides consistent Telugu WAV playback when `GEMINI_API_KEY` is configured.
4. **Prototype Local Persistence (Not EHR / Production HIPAA Storage):**
   - Consultations, consent timestamps, and summaries are stored locally in browser `localStorage` for hackathon demonstration. Production clinical deployments require encrypted server-side storage, authenticated user roles, audit logging, and institutional compliance review.
5. **No Automated Diagnosis or Prescription Generation:**
   - By design, SwasthyaVoice does not diagnose conditions or generate prescriptions; all clinical decisions remain strictly with qualified healthcare professionals.
