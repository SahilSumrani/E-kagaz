# E-Kagaz design system

## Surface and direction

- Surface: document understanding and follow-up workspace for Indian residents.
- The current direction follows the user's dark dashboard reference: near-black canvas, compact dark panels, cool readable text, and the supplied rural family illustration as the lead image.
- The upload surface uses the requested `border-beam` React package, with a colorful traveling edge at 70% strength.
- React and Vite build the frontend into `static/`; FastAPI continues to handle uploads, analysis, drafts, and follow-up questions.

## Visual rules

- Use black (`#030405`) for the application background. Dark navy-charcoal panels separate working areas without turning every item into a card.
- White-gray text carries reading order. Cyan and teal identify interface actions and the document mark; amber and muted red only signal urgency.
- The supplied illustration sits behind the Hindi/English introduction. Crop it responsively to keep the family and document visible while keeping the text readable.
- Place one colorful border beam around the upload workspace. Avoid other glows or pulsing effects; respect reduced-motion preferences.
- Use Lucide icons only where they clarify file, privacy, date, or action controls. Buttons name their action and do not use decorative arrows.
- Skeletons mirror the document summary and next-step sections, use no fake percentage, and show a readable analysis status.
- At small widths, put the upload first and the results directly below it. Allow long Hindi text to wrap without horizontal scrolling.

## Explicit exclusions

Do not add eyebrow labels, decorative word separators, headline italics, sparkle marks, numbered sections, fake metrics, repeated icon-card grids, colored left borders, scroll fades, or extra animation beyond the requested border beam and the loading skeleton.

## Interaction and trust

- Upload accepts PDF, JPG, PNG, and WEBP up to 10 MB, with browse, drag/drop, preview, removal, and clear error states.
- The client calls `/api/analyze`, `/api/draft`, and `/api/chat`. Documents and answers are not cached by the service worker.
- Keep the AI provider logging warning beside the upload. Do not encourage confidential identity, bank, or payment files.
- Drafts remain editable; the user copies or downloads them. The app never submits them.
- Follow-up questions stay attached to the current document and retain the existing backend scope checks and per-case cap.
- Preserve keyboard access, visible focus, semantic labels, live status announcements, and reduced-motion preferences.

## Component references

- [Border Beam](https://www.npmjs.com/package/border-beam): requested colorful edge animation around the upload surface.
- [Dice UI file upload](https://diceui.com/docs/components/base/file-upload): drag/drop, preview, removal, and validation interaction patterns.
- [Kokonut UI AI components](https://kokonutui.com/docs/ai): contextual question-and-answer area patterns.
- [Base UI](https://base-ui.com/) and [coss UI](https://coss.com/ui/docs): accessible control patterns.
- [Lucide](https://lucide.dev/): consistent icons through `lucide-react`.
- [Impeccable](https://github.com/pbakaus/impeccable): responsive and accessibility review and this design record.

The current app uses React with local CSS rather than importing Tailwind-only components. The references inform the behavior and layout; the border-beam package is installed directly as requested.
