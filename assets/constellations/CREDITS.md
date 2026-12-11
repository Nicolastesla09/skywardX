# Constellation art credits

## Images (`*.webp`)

Constellation illustrations by **Johan Meuris (Jomejome)**, created for
[Stellarium](https://github.com/Stellarium/stellarium) (`skycultures/modern/illustrations`),
released under the **Free Art License 1.3** (https://artlibre.org/licence/lal/en/).
Source: https://github.com/Stellarium/stellarium/tree/master/skycultures/modern/illustrations
(see also http://www.johanmeuris.eu/ and Stellarium `CREDITS.md`).
Downloaded from raw.githubusercontent.com on 2026-12-10 (commit SHA not recorded).
Extended from 24 to 85 illustrated constellations on 2026-12-11 (`tools/build_sky_assets.py --all`; Pup, Ser and Vel have no Stellarium illustration).

**Modified**: the original grayscale PNGs were re-encoded as grayscale WebP (quality 75);
colour tint and transparency are generated at runtime in the browser.
These modified copies remain under the Free Art License 1.3. The licence does not extend
to the surrounding application code.

## Anchor data (`art-index.js`)

Image anchor points adapted from Stellarium `skycultures/modern/index.json`,
licensed **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/).

## Star positions

Star coordinates (`art-index.js`, `../stars/hip7.bin`) derive from d3-celestial `stars.8.json`.
d3-celestial, Copyright (c) 2015, Olaf Frohn. BSD 3-Clause License:
redistribution and use in source and binary forms, with or without modification, are permitted
provided that the copyright notice, this list of conditions and the disclaimer of the original
licence (https://github.com/ofrohn/d3-celestial/blob/master/LICENSE) are retained.
The software is provided "as is", without warranty of any kind.
