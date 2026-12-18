# E-Kagaz — Current App Brief

## 1. Overview
E-Kagaz is a mobile-first web application built with **React 19 + Vite 8** (compiled to `static/`) and a **FastAPI** backend (`app/main.py`). It helps users in India understand notices, bills, and letters in plain language, inspect evidence behind key dates/amounts, and prepare editable reply drafts. It does not submit forms or contact government offices.

## 2. Tech Stack
- **Frontend**: React `19.3.1`, Vite `8.4.4`, `lucide-react`, `border-beam` (compiled into `static/`).
- **Backend**: FastAPI, Uvicorn, Pydantic v2, `pypdf`, `Pillow`, `rapidfuzz`, `google-genai`, `python-dotenv`.
- **Deployment Model**: Single-instance friendly (`SINGLE_INSTANCE=true`, in-memory state via `app/state.py`) with optional TLS Redis (`rediss://`) support.

## 3. Implemented Features

### Frontend (`frontend/src/main.jsx`)
- **UI & Languages**:
  - Interface toggle between **Hindi** and **English** (persisted in `localStorage`).
  - Document explanation language selector supporting **13 languages**: Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu, Urdu, and Hinglish.
  - Dark dashboard styling (`DESIGN.md`) with `rural-family.webp` hero visual and mobile-first upload/results flow.
- **Document Upload & Compression**:
  - Accepts **PDF, JPG, PNG, and WEBP** up to **10 MB** via file picker or mobile camera (`capture="environment"`).
  - Client-side image compression resizes photos to a max **1600px** long edge (JPEG, quality `0.8`) before upload; PDFs upload unchanged.
  - Explicit AI data-processing consent checkbox required before analysis.
- **Document Review Workspace**:
  - Displays urgency badge (`OVERDUE`, `URGENT`, `ACT_SOON`, `IGNORE`, `UNKNOWN`), document type, sender, plain-language summary (`simple_summary`, capped at 40 words), amount, deadline + days left/overdue calculation, source evidence quotes with verification status, and up to 3 next steps.
  - **Voice Playback**: Browser `speechSynthesis` reads document type, amount, deadline, and next steps without external audio APIs.
  - **Reply Drafts**: Generates editable reply drafts (`/api/draft`) with copy and `.txt` download actions.
  - **Follow-up Q&A**: Document-scoped chat drawer (`/api/chat`) with suggested starter questions and a **12-question per-case cap**.
  - **Language Switching**: Re-translates existing case analysis via `/api/translate`.
  - **Family Sharing**: WhatsApp-compatible short summary share URL (`frontend/src/share.js`) containing no original file.
  - **Session Controls**: Manual "Clear temporary session data" action (`DELETE /api/session`).

### Backend (`app/main.py`, `app/ai.py`, `app/services/`)
- **API Endpoints**:
  - `POST /api/session`, `DELETE /api/session` — Anonymous session & CSRF token lifecycle.
  - `POST /api/analyze` — File validation, AI analysis, date planning, evidence verification, and PII masking.
  - `POST /api/draft` — Editable reply draft generation.
  - `POST /api/translate` — Case translation preserving structural invariants (`preserve_translation_invariants`).
  - `POST /api/chat` — Document-scoped Q&A with prompt-injection & off-topic filtering (`BLOCKED_PATTERNS`, `validate_document_question`).
  - `GET /api/privacy`, `GET /healthz`, `GET /readyz`, plus static PWA routes (`/`, `/manifest.webmanifest`, `/sw.js`).
- **AI Providers & Demo Mode (`app/ai.py`)**:
  - Supports **OpenRouter** (`OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, optional `OPENROUTER_REQUIRE_ZDR=true`, and monthly/per-request USD budget caps for paid models) and **Google Gemini** (`GEMINI_API_KEY`, default `gemini-2.5-flash`).
  - Falls back to an explicit **Demo Preview** when no AI API key is configured.
- **Evidence & Date Verification**:
  - `app/services/evidence.py`: Extracts text pages from PDFs (`pypdf`) and fuzzy-matches quoted evidence (`rapidfuzz`, configurable `EVIDENCE_MATCH_THRESHOLD=90`). Photos and low-text PDFs remain marked `unverified` (no OCR bundled).
  - `app/services/planner.py`: Deterministic backend date parsing (`due_date_iso`), overdue/days-left computation, and old-notice warnings.
  - `app/services/verified_steps.py`: Loads `data/verified_steps.json` and only surfaces official routes marked `verified: true` with HTTPS URLs and verification dates.

## 4. Security & Privacy Controls
- **PII Scrubbing (`app/pii.py`)**: Deterministic masking of Luhn-valid payment cards, Verhoeff-valid or labeled Aadhaar numbers, PAN patterns, labeled phone numbers, and IFSC codes before API output/storage.
- **Upload Validation (`app/main.py`)**: File signature sniffing, 10 MB size cap, 20-page PDF limit, 25M-pixel image cap, and rejection of encrypted or active-content PDFs.
- **Session & Request Hardening**: `HttpOnly`/`SameSite` session cookies, `X-CSRF-Token` validation, 30-minute idle / 2-hour absolute session expiry, rate limiting, security headers middleware, and `TRUSTED_PROXY_IPS` handling for `X-Forwarded-For`.

## 5. Current Gaps & Pending Checks
- **Static Official Guidance (`data/verified_steps.json`)**: `electricity_bill` entry is intentionally blank and `verified: false` until confirmed from an official source.
- **OCR**: Not bundled; scanned PDFs and photos rely on AI vision and show an unverified-evidence prompt.
- **Pre-launch Verification (`README.md`, `PRODUCT.md`)**: Multilingual extraction/translation testing, legacy Hindi PDF review, 360x640 / 1280x800 Slow 4G checks, screen-reader/keyboard/contrast checks, and Lighthouse accessibility audit remain listed before public release.

## 6. Repository Status
- Git branch `main` is synced with `https://github.com/SahilSumrani/E-kagaz.git` at commit `309f9e3`.
