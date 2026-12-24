# How the spacecraft models and the Pluto/Charon maps were made

Not part of the app build. Run by hand in a temporary folder with
`npm i @gltf-transform/cli sharp`, on files downloaded from the sources below.

Models: https://github.com/nasa/NASA-3D-Resources, folder `3D Models/` ("free and without copyright").

| File in assets/craft | NASA model | Commands |
|---|---|---|
| iss.skm | International Space Station (ISS) (D) (IGOAL), 95.9 MB | `1-iss.mjs in out 0.0028 0.0008` |
| hst.skm | Hubble Space Telescope (A) | `1-textured.mjs in out 9e9 1024`, then `2-materials.mjs` |
| chandra.skm, parker.skm, tess.skm (B), voyager.skm (B) | same names | the same two steps |
| jwst.skm | James Webb Space Telescope (B) | `1-untextured.mjs in out 0.0008 512 35`, then `2-materials.mjs` |
| fermi.skm | Fermi Gamma-ray Large Area Space Telescope | `1-untextured.mjs in out 0.0004 512 35`, then `2-materials.mjs` |

Every model is then gzipped (`gzip -9n`) and named `*.skm` (Android packaging tools unpack and rename `.gz` files): the app unpacks it itself.

Shapes are NASA's, only simplified. Metalness, roughness and some colours were set by SkywardX after photographs of
the real spacecraft, because the originals carry no such values.

Maps: `pluto-maps.cjs <mapsDir> <outDir>`; `pluto_color.jpg` is NASA's Pluto Global Color Map, `charon.tif` the USGS
Charon New Horizons Global Mosaic 300 m (July 2017). The Pluto map is then rolled by half its width so that
longitude 0 is in the middle, like the other maps, and Charon is resized to 1024x512. The colours of Pluto are muted
from the enhanced-colour original; the reddish pole of Charon is tinted after the true-colour picture. South of about
30-38 degrees nothing was ever photographed (polar night during the 2015 flyby): that part is a plain, featureless tone.
