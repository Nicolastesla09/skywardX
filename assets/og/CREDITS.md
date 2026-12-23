# Link preview picture (`skywardx-og.jpg`, 1200x630)

A screenshot of the app's own dome rendering with the app icon and name, made by `tools/render-og-image.cjs`
(clock set to 2026-01-18 13:00 UTC over Ho Chi Minh City, looking east at Orion; new moon, so no Moon, Mars or
Mercury surface picture is in the frame).

| What is in the picture | Source | Licence |
|---|---|---|
| Stars (`assets/stars/sky-a.bin`, `sky-b.bin`) | d3-celestial (BSD 3-Clause) with proper motions from the HYG Database v4.1 (David Nash / astronexus) | CC BY-SA 4.0 |
| Planet dots, if any are in frame | Drawn by the app; Jupiter's surface is Celestia content by Askaniy Anpilogov, NASA/JPL-Caltech/SwRI/MSSS and others | CC BY 3.0 |
| Icon, lettering | This project; fonts Cinzel and Be Vietnam Pro (SIL Open Font License) | |

Full texts: `assets/SKY_DATA_CREDITS.md`, `assets/planets/CREDITS.md`.

## Build-time hook for the absolute address

Link previews need an absolute URL. `index.html` ships `content="/assets/og/skywardx-og.jpg"` on `og:image` and
`twitter:image`. A build that knows the public origin should replace every occurrence of
`content="/assets/og/` with `content="<origin>/assets/og/` in `dist/index.html`.
