# E-Kagaz Product

## Purpose

Help people in India understand bills, notices, and letters in familiar language and see one practical next step.

## First release

- Phone-first web app for PDF and document photos, with Hindi and English interface copy and 13 explanation languages.
- Simple result: urgency, document type and sender, short explanation, amount when present, deadline with source line, up to three next steps, and optional verified official route.
- Optional document questions, editable reply draft, browser voice playback, and short WhatsApp sharing.
- No account, saved history, reminders, portal submission, or retained original upload.

## Product constraints

- Free-only infrastructure is supported: no Redis, paid AI plan, hosted voice service, or OCR binary is required. Anonymous sessions use process memory with `SINGLE_INSTANCE=true`; deploy one instance and accept that restarts clear sessions.
- AI providers are optional. When used, the selected document is sent only after explicit consent, under the provider's current terms. Keep keys server-side.
- Text PDF evidence is checked. Low-text PDFs and photos remain unverified because OCR is not bundled; display the source line and ask users to confirm with the office.
- Dates and urgency are calculated in backend code. Past dates show an overdue state. Ambiguous dates remain uncalculated.
- Drafts and share summaries are user-reviewed. WhatsApp share excludes the source file and uses masked API data.
- Static official guidance is hidden unless a verified entry has an HTTPS source and last-checked date. The initial electricity placeholder is unverified and blank.
- UI text is available in Hindi and English. Other languages are supported for document explanations; full interface localization requires human-reviewed translations.

## Validation gates

Test extraction, deadlines, translation, injection handling, and unsafe abstention on a rights-cleared, multilingual set. Review image and legacy Hindi PDF behavior. Manually check 360x640 and 1280x800 screens, Slow 4G, keyboard and screen-reader use, contrast, zoom, and Lighthouse accessibility before public release.
