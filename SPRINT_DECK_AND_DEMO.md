# E-Kagaz — Gemini 4 Sprint Deck (Slides 2–3) & 90-Second Demo Script

> Palette tokens matching Slide 1:
> - **Canvas**: `#F0F0E2` (Warm Ivory)
> - **Primary Ink / Headers**: `#243D34` (Deep Forest Green)
> - **Active Accent**: `#438C60` (Natural Leaf Green)
> - **Highlight Pill**: `#C7E39B` (Soft Lime)
> - **Warning / Review Badge**: `#C49A56` (Muted Ochre)

---

## Slide 2 — Architecture & Grounding Pipeline

**Headline:** Zero-retention, verifiable document understanding built for real Bharat networks.

### 3-Column Flow Diagram (`#FAF9F0` cards on `#F0F0E2` canvas, `#243D34` borders/headers)

1. **Client Edge (React 19 + Vite 8 + PWA)**
   - **Direct Camera Scanner & Upload**: Captures via `getUserMedia` or file picker; resizes photos client-side to `<= 1600px` JPEG (`10 MB` cap) for Slow 4G.
   - **Live Voice Audio**: Browser `AudioWorklet` streams `16 kHz` PCM mic audio over `WSS` and plays `24 kHz` PCM audio with instant barge-in queue flushing.
   - **Browser `localStorage`**: Saves masked recent scans (`ekagaz-recent-scans`), active review (`ekagaz-active-scan`), language, and theme preferences.

2. **Security & Deterministic Backend (FastAPI)**
   - **Session & Request Hardening**: Anonymous `HttpOnly`/`SameSite=Strict` session cookies, `X-CSRF-Token`, file-signature sniffing, encrypted/active-PDF rejection, and rate limiting.
   - **Deterministic Masking (`app/pii.py`)**: Luhn-checked payment cards, Verhoeff-checked/labeled Aadhaar, PAN, mobile numbers, and IFSC codes masked before storage or response.
   - **Deterministic Dates & Routes (`planner.py`, `verified_steps.py`)**: Server-side due-date math (`OVERDUE` / `URGENT` / `ACT_SOON`) and owner-verified HTTPS portals (`data/verified_steps.json`).

3. **AI & Evidence Grounding (`google-genai` + OCR)**
   - **Multimodal Extraction (`app/ai.py`)**: Structured JSON extraction across 13 Indian languages with OpenRouter / Gemini support and explicit Demo mode.
   - **Quote Verification (`evidence.py`)**: `pypdf` digital text + `pytesseract` (`hin+eng`) OCR fallback matched via `rapidfuzz`; low-text scans remain transparently marked `unverified`.
   - **Multilingual Live Voice (`app/live.py`)**: `models/gemini-3.8-live` WebSocket bridge speaking in 12 Indian BCP-47 locales (`hi-IN`, `mr-IN`, `ta-IN`, `bn-IN`, etc.).

---

## Slide 3 — Responsible AI, Real-World Impact & Roadmap

**Headline:** Designed for trust first — never hallucinates dates, portals, or legal certainty.

### Left Panel: Responsible AI Guardrails (`#ECF5DB` Soft Lime tint + `#438C60` border)
- **Explicit Consent & No Retention**: Files are processed in memory and never stored; server sessions expire in 30 min idle / 2 hr absolute.
- **Prompt Injection Defense**: Document text and chat inputs are treated as untrusted data; multilingual injection patterns (`BLOCKED_PATTERNS`) and off-topic queries are blocked.
- **Anti-Hallucination Grounding**: Unverified OCR/photos clearly tell users to confirm with the issuing office; static portals only appear when `verified: true` with an HTTPS URL and `last_verified` date (`2026-12-18`).
- **Human-in-the-Loop**: Drafts stay editable (`Copy` / `.txt` download) — E-Kagaz never submits forms or contacts offices on a user's behalf.

### Right Panel: Impact & Post-Sprint Roadmap (`#FBF1DF` Muted Ochre tint + `#C49A56` border)
- **Who It Helps**: Citizens, rural families, and senior residents receiving electricity bills, revenue/land mutation notices, and traffic/municipal notices in unfamiliar English or legal Hindi.
- **Next Milestones**:
  1. **Real-World Corpus QA**: Benchmark legacy non-Unicode (Kruti Dev) regional PDFs across state boards.
  2. **State-Level Verified Routes**: Expand `data/verified_steps.json` with verified state DISCOM and Bhulekh links.
  3. **Offline-First & Print/PDF Summary**: One-tap printable checklist and expanded WCAG/Lighthouse mobile device testing.

---

## 90-Second Demo Video Script

| Time | Screen / Action | Spoken Narration (English / Hinglish) |
| :--- | :--- | :--- |
| **0:00 – 0:15** | Show Home Screen (`127.0.0.1:8000`) in Warm Ivory `#F0F0E2` & Forest Green `#243D34`; point to Live Camera Scanner & Recent Scans. | *"Government bills and notices in India are often full of complex legal words. E-Kagaz helps residents scan a notice in seconds, understand it in their own language, and take the right next step safely."* |
| **0:15 – 0:30** | Click **Try Sample Land Notice** (`नमूना ज़मीन नोटिस देखें`). Point to the 6-stage stepper (`Understand → Verify → Plan → Prepare → Act → Track`), urgency banner, deadline card, and verified DILRMP link (`dilrmp.gov.in`). | *"Here we load a sample Land Mutation notice. Instantly, deterministic backend code calculates the days left, verifies the deadline quote, and surfaces the owner-verified `dilrmp.gov.in` official portal — never a guessed link."* |
| **0:30 – 0:50** | On the review page, click **More languages** in `.review-language-bar` and switch to **मराठी (Marathi)**. Show cards translating while numbers/dates stay invariant. | *"Residents aren't limited to English or Hindi. Switching to Marathi translates the explanation and action steps while preserving every factual date, amount, and reference number untouched."* |
| **0:50 – 1:10** | Click **Start Live Voice Brief** (Gemini `3.8-live`), let it speak the brief, then click **Speak (Mic On)** and ask: *"Iske liye kaunse kagaz chahiye?"* | *"With Gemini 3.8 Live integrated over a secure WebSocket bridge, E-Kagaz automatically briefs the user aloud and answers follow-up questions in real time across 12 Indian languages — with PII like Aadhaar masked."* |
| **1:10 – 1:25** | Open **More details → Prepare a reply draft**, edit one line, and click **Download draft** (`e-kagaz-reply.txt`). Toggle **Dark mode** briefly to show theme support. | *"Finally, users can generate an editable reply draft, download it as a `.txt` file, or share a short summary via WhatsApp — keeping the human fully in control."* |
| **1:25 – 1:30** | Show **Clear temporary session data** button & privacy note. | *"No accounts, no retained files, and verified guidance — that's E-Kagaz."* |
