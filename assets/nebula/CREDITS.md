# 3-Layer Photo-Faithful 3D Nebulae (`assets/nebula/soul/`, `SKY-263`)

These 6 nebulae replace the removed procedural `SVL1` `.vol` volumes with a **3-layer photo-faithful engine** (`assets/nebula/soul.js`):
1. **Gas relief mesh(es)** — perspective-compensated from Earth's vantage (`+Z`) so the integrated silhouette & colours match the real telescope photograph, fading smoothly at grazing angles into Layer 2.
2. **Fine micro-particles** — `160k–200k` (desktop) / `50k–62k` (mobile) pixel-colored motes sampled deterministically via CDF luminance + Sobel edge magnitude (concept inspired by `vawe.dev/blog/image-points`). Clamped tiny (`1.0–2.6 px`) so close-ups shimmer like stardust rather than puffy blobs.
3. **Real extracted starfield (`NST1`)** — up to `3,200` stars extracted directly from the real photograph with de-backgrounded RGB colours, spread across 3D parallax depths and attenuated behind dark molecular pillars/dust lanes.

> **Provenance note:** **"Màu và vân khí từ ảnh thật, chiều sâu minh hoạ"** / **"Colours & filaments from real photo, illustrative depth."** Line-of-sight 3D depth is modeled from the published research below (not measured parallax); non-Gaia star depths are illustrative.

## M16 Volumetric Fly-Through (`assets/nebula/m16/`, `SKY-269`)
- **3D Pillar Geometry:** NASA/STScI AstroViz Project & NASA's Universe of Learning (2024), *Pillars of Creation 3D Printable Model* (`pillar_1A.stl`, `pillar_1B.stl`, `pillar_2.stl`, `pillar_3.stl`, `positions.stl`, **737,170 tris total**; modeled by Leah Hustak & Ralf Crawford, STScI) — public domain / NASA open asset.
- **2018 Comparison Reference Only:** Chandra X-ray Center tactile model (`Pillars_model.stl`, 1,088 tris) — **not** used in runtime geometry.
- **2024 Multiwavelength Fly-Through Reference Video:** NASA/STScI *The Pillars of Creation: A 3D Multiwavelength Exploration* (`STScI-01J0PGM14K5HB10QB880X1XVR7.mp4`, 1920×1080, 148.7 s).
- **Still Reference Imagery:** ESA/Webb NIRCam `weic2216a` (CC BY 4.0) and ESA/Hubble visible `heic1501a` (CC BY 4.0).
- **Honest Disclosure:** *"Hình khối theo số liệu NASA, mặt sau là minh hoạ. Độ sáng đã tăng: ngoài đời khí loãng tới mức mắt thường gần như không thấy."*

## Real High-Resolution Source Imagery (All CC BY 4.0)

| Nebula | Source Image | Credit & Licence | 3D Depth Model Reference |
|---|---|---|---|
| **M16** (Pillars of Creation) | [esawebb.org/images/weic2216b/](https://esawebb.org/images/weic2216b/) | NASA, ESA, CSA, STScI; J. DePasquale, A. Koekemoer, A. Pagan · **CC BY 4.0** | McLeod et al. (2015), *MNRAS* 450, 1057 (ESO `eso1518`) — left pillar behind NGC 6611, middle/right in front |
| **M42** (Orion Nebula) | [eso.org/public/images/eso1723a/](https://www.eso.org/public/images/eso1723a/) | ESO / G. Beccari · **CC BY 4.0** | Wen & O'Dell (1995), *ApJ* 438, 784 — concave blister cavity + foreground Bright Bar ridge |
| **M1** (Crab Nebula) | [esawebb.org/images/weic2326a/](https://esawebb.org/images/weic2326a/) | NASA, ESA, CSA, STScI · **CC BY 4.0** | Martin, Milisavljevic & Drissen (2021), *MNRAS* 502, 1864 — expanding two-shell filamentary envelope |
| **NGC 7293** (Helix Nebula) | [eso.org/public/images/eso0907a/](https://www.eso.org/public/images/eso0907a/) | ESO · **CC BY 4.0** | O'Dell, McCullough & Meixner (2004), *AJ* 128, 2339 — inclined hollow double torus/shell |
| **NGC 3372** (Carina Nebula) | [eso.org/public/images/eso1250a/](https://www.eso.org/public/images/eso1250a/) | ESO / VPHAS+ Consortium / CASU · **CC BY 4.0** | Smith et al. (2000–2010), HST Carina surveys — bipolar cavity + towering foreground dust walls |
| **M20** (Trifid Nebula) | [eso.org/public/images/eso0930a/](https://www.eso.org/public/images/eso0930a/) | ESO · **CC BY 4.0** | Rho et al. (2006) / ESO `eso0930a` — emission cavity + 3 foreground dark molecular dust lanes + displaced northern blue reflection cloud |

## Technical References & Licence Audit
- `vawe.dev/blog/image-points` — concept reference for CDF luminance + Sobel edge importance sampling (re-implemented from scratch in `assets/nebula/soul.js`).
- `profitelai/space-circle` — **MIT** (concept reference for smooth fly-through of Webb imagery).
- `km6am/starfield3d` — **no explicit open-source licence**; **no code copied**.
- `AstroTaj91/nebula-relief` & `orion-nebula-3d` — **not publicly indexed / no verified licence**; **no code copied**.
