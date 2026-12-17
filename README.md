# E-Kagaz

A mobile-first React and FastAPI app that explains a document, identifies dates and amounts, and helps people prepare their next step. It does not submit forms or contact government offices.

## Run locally

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pip install -r requirements-dev.txt
npm --prefix frontend ci
npm --prefix frontend run build
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

For demos, run Uvicorn **without `--reload`**. Anonymous sessions and rate limits use process memory in single-instance mode and disappear on restart. Frontend development can use `npm --prefix frontend run dev`; build before a demo.

Copy `.env.example` to a private `.env` for local configuration. Do not commit secrets or put provider keys in Vite variables. E-Kagaz has a visible demo mode without AI credentials. For document analysis, configure a server-side AI provider and review its data terms before enabling it. No paid service, Redis, OCR binary, or voice service is required. OpenRouter free models may be configured, but provider availability and handling terms can change; user consent remains required.

## User and privacy behavior

- Users choose Hindi, English, or another supported explanation language. The interface is currently translated into Hindi and English only.
- Before upload analysis, users must consent to send the selected document to the configured AI provider. Uploads are processed in memory and are not kept as files. Extracted case data is anonymous, bound to its session, and expires after 30 minutes idle or two hours absolute by default.
- React compresses photos to a maximum 1600-pixel long edge before sending. PDFs remain unchanged. The server checks file signatures, size, image dimensions, PDF encryption, active content, page count, and page dimensions.
- Aadhaar, PAN, payment card and other recognized identifiers are masked before API output and temporary case storage. Avoid highly sensitive identity, bank, and payment records.
- Text PDF evidence is matched page by page before masking. Scanned/low-text PDFs and all photos are marked unverified because this free lightweight build does not bundle OCR. Incomplete extraction does not remove checklist suggestions. Confirm unclear source lines with the issuing office.
- Instructions inside documents are untrusted. Chat has per-session and per-case limits, blocks common prompt injection patterns, and asks the model to stay on the uploaded document. Do not treat AI output as legal or financial advice.
- Browser `speechSynthesis` reads only the document type, amount, deadline, and next steps. It requires an installed phone voice and never sends audio to a service. WhatsApp sharing encodes a short summary only; the original file is not attached.
- CSRF tokens, HttpOnly/SameSite session cookies, upload consent, session ownership checks, trusted-proxy IP rules, request limits, and privacy-safe logs remain enabled.

## Low-cost single-instance deployment

Set `E_KAGAZ_ENV=production`, `SINGLE_INSTANCE=true`, and `ALLOWED_HOSTS` in the hosting environment. Configure Cloud Run maximum instances to **1**. Sessions and rate limits are in memory and are lost when the container restarts; this is intentional for the low-cost no-account version. Do not run multiple workers or multiple instances in this mode. If deploying multiple instances later, add a shared store as a separate reviewed change.

Use HTTPS. Configure AI provider keys only in server-side Secret Manager. For a free OpenRouter model, set `OPENROUTER_MODEL` to an evaluated model ending in `:free`, and set `AI_DATA_PROCESSING_APPROVED=true` only after reviewing the provider's current terms. Paid models require both `AI_MONTHLY_BUDGET_USD` and `AI_MAX_REQUEST_COST_USD`; requests are stopped at the cap. Free model names are not blocked. Without an AI key, analysis remains an explicit demo preview.

Only trust `X-Forwarded-For` from addresses/CIDRs listed in `TRUSTED_PROXY_IPS`. The app checks the immediate peer before using forwarded addresses. Keep logs free of document text, prompts, names, identifiers, and provider keys.

## Static official guidance

`data/verified_steps.json` is an owner-maintained data file. Only entries with `verified: true`, a last-checked date, and an HTTPS source link appear to users. The electricity-bill entry is intentionally blank and unverified. Do not add a phone number, procedure, or URL until confirmed from an official source.

## Tests and known gaps

Run `python -m pytest -q` from the project root and `npm --prefix frontend test` plus `npm --prefix frontend run build` from the frontend project. Before a public launch, validate a rights-cleared multilingual document set, verify regional PDF extraction with real government notices, manually test at 360x640 and 1280x800 under Slow 4G, check screen readers/zoom/keyboard/contrast, and run Lighthouse accessibility. Tamil and other long-script overflow and on-device voice availability need real-device review.
