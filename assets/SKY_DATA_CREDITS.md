# Sky data credits

## Constellation figures (`assets/constellations-88.js`)

Stick-figure polylines, label positions, ranks and the English meanings of the
88 IAU constellations come from **d3-celestial**
(<https://github.com/ofrohn/d3-celestial>), licensed under the BSD 3-Clause
License.

    Copyright (c) 2015, Olaf Frohn
    All rights reserved.

    Redistribution and use in source and binary forms, with or without
    modification, are permitted provided that the following conditions are met:

    1. Redistributions of source code must retain the above copyright notice,
       this list of conditions and the following disclaimer.
    2. Redistributions in binary form must reproduce the above copyright
       notice, this list of conditions and the following disclaimer in the
       documentation and/or other materials provided with the distribution.
    3. Neither the name of the copyright holder nor the names of its
       contributors may be used to endorse or promote products derived from
       this software without specific prior written permission.

    THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
    AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
    IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
    ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE
    LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
    CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
    SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
    INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
    CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
    ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
    POSSIBILITY OF SUCH DAMAGE.

Regenerate with `python3 -I tools/build_constellations.py <fresh empty dir>`.

## Vietnamese constellation names

Chosen by the project (Sino-Vietnamese astronomical names).

## Constellation illustrations (`assets/constellations/`)

See `assets/constellations/CREDITS.md` (Johan Meuris for Stellarium, Free Art License 1.3).

## Real stars (`assets/stars/`)

- `hip7.bin` (15,544 Hipparcos stars to magnitude 7, used by the cockpit and orbit starfield): positions,
  magnitudes and B-V from **d3-celestial** `stars.8.json`, (c) 2015 Olaf Frohn, BSD 3-Clause (the notice above
  applies). Built by `tools/build_sky_assets.py`.
- `sky-a.bin` (8,874 stars, magnitude 6.5 and brighter) and `sky-b.bin` (32,537 stars, 6.5 to 8.0), the star
  field of the globe and dome views (format "SKS2", see `assets/sky-catalog.js`): positions, magnitudes and B-V
  from **d3-celestial** `stars.8.json` (BSD 3-Clause, as above); proper motions (mu_alpha cos delta and
  mu_delta, mas/yr) from the **HYG Database v4.1**, (c) David Nash / astronexus
  (<https://github.com/astronexus/HYG-Database>), licensed **CC BY-SA 4.0**
  (<https://creativecommons.org/licenses/by-sa/4.0/>). Because they incorporate HYG data, `sky-a.bin` and
  `sky-b.bin` are distributed under **CC BY-SA 4.0** as separate data files; the application code stays
  Apache-2.0. Rebuild with `python3 -I tools/build_sky_catalog.py --stars <fresh empty dir>`, which prints the
  sha256 of every input (stars.8.json e3ec6cde..., hygdata_v41.csv d9f69fd8...).
