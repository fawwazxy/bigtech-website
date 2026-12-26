# Big Tech Sdn Bhd website (draft)

Redesign in progress. The home page and the public schedule are ready for review; the other pages are short placeholders.

- `site/` is the finished website. Open `site/index.html` in a browser.
- `src/` holds the pages, styles, scripts, photos and data.
- `design/design-plan.html` is the one-page design plan.
- `src/data/schedule.csv` holds the public classes, one per row. To load a new Excel calendar, run `python tools/import-calendar.py "calendar.xlsx"`. It lists any dates that need checking.

Build with Node.js, no other installs needed:

    node build.mjs

Items in square brackets, such as `[CONFIRM]`, are still to be supplied or confirmed.
The quotation form is not connected yet and does not send anything.

Photos, logo and company content belong to Big Tech Sdn Bhd.
