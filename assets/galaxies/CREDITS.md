# Galaxy Sprite & Reference Credits (SKY-275)

Official NASA / ESA / ESO releases used as references and source imagery for `assets/galaxies/` (all verified CC BY 4.0 or public domain):

| File | Source release | Credit | Licence |
|---|---|---|---|
| `m31-real.webp`, `m31-disk-ref.webp` (`docs/reference/galaxy/ref3-m31-noao.jpg`) | [ESA/Hubble heic0512d](https://esahubble.org/images/heic0512d/) | ESA/Hubble & Robert Gendler | CC BY 4.0 |
| `m33-real.webp` | Derived from `assets/dso/M33-l.webp` | ESO / VST / existing app DSO credit | CC BY 4.0 |
| `lmc-real.webp` (`docs/reference/galaxy/ref-lmc-heic0411d.jpg`) | [ESA/Hubble heic0411d](https://esahubble.org/images/heic0411d/) | ESA/Hubble | CC BY 4.0 |
| `smc-real.webp` (`docs/reference/galaxy/ref-smc-heic0603d.jpg`) | [ESA/Hubble heic0603d](https://esahubble.org/images/heic0603d/) | ESA/Hubble | CC BY 4.0 |
| `docs/reference/galaxy/ref1-mw-eso0932a.jpg` | [ESO eso0932a](https://www.eso.org/public/images/eso0932a/) | ESO / S. Brunier | CC BY 4.0 |
| `docs/reference/galaxy/ref2-ngc4565-hubble.jpg` | [ESA/Hubble potw1228a](https://esahubble.org/images/potw1228a/) | ESA/Hubble & NASA | CC BY 4.0 |
| `docs/reference/galaxy/ref4-m31-phat-zoom.jpg` | [ESA/Hubble heic1502a](https://esahubble.org/images/heic1502a/) | NASA, ESA, J. Dalcanton, B. F. Williams, L. C. Johnson (PHAT team) & R. Gendler | CC BY 4.0 |

Modifications for `assets/galaxies/*.webp`: cropped/aligned, gentle foreground-star damping, background sky subtraction, soft elliptical edge feathering, and WebP compression for fast offline WebGL rendering.

Honesty note: galaxy display sizes in the Local Group overview are enlarged for visibility and smoothly shrink to true physical scale when zooming in; positions follow real galactic coordinates (`OpenNGC` / `LVDB v1.1.3`). Individual synthetic stars added during galaxy fly-ins are illustrative simulations and never carry real star names.
