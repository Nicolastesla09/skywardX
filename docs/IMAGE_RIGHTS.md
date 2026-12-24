# SKY-148 — Surface maps

On 2026-12-24 SkywardX replaced the six HD CelestiaContent files whose redistribution terms could not be verified. The bundled [attribution table](../assets/planets/CREDITS.md) links each file to its author, original and CC BY 4.0 licence. The pre-existing lower-resolution globe textures are outside this review.

## Source checks

The colour files are original Solar System Scope JPEGs. The relief data are the degree-719 spherical harmonic models on Zenodo. The hashes below identify the downloaded files before any processing.

| Download | SHA-256 |
|---|---|
| 2k_moon.jpg | 2764ba6535ea0481a062846ee033cc7a909dae05b31a8fd13f3e98f3a7fd92bd |
| 2k_mars.jpg | 2d187f3e77a98eaa8cea5f4cc722f633c122ef170b9e94ace6b5fb6cbc3f8e01 |
| 2k_mercury.jpg | 5a5c80607f643496bac9a631e71957def35ed788895f18b678ac849c2b38e48a |
| [Moon_LOLA_shape_719.bshc.gz](https://zenodo.org/records/10820774/files/Moon_LOLA_shape_719.bshc.gz) | 20cafa143fda3e5ba5af6868c9e95054fabf68d0050c4be64a83d44df1333b4c |
| [Mars_MOLA_shape_719.bshc.gz](https://zenodo.org/records/10820719/files/Mars_MOLA_shape_719.bshc.gz) | d24497a57476bb24c9905886637a9ab53518c4b970c5325858007d72d3e2e79e |
| [Mercury_shape_719.sh.gz](https://zenodo.org/records/10809345/files/Mercury_shape_719.sh.gz) | c481d89d3205dcda837868b25411f286d7f935a1a1f119a84558d88cb8b8da6b |

All three elevation archives contain little-endian BSHC coefficients. We synthesized degrees 2 through 511 on a 1024×512 equirectangular grid centred at longitude zero, with 4π normalization and no Condon–Shortley phase. East and north slopes use central differences divided by distance on the reference sphere. Longitude wraps at the seam. The tangent-space unit normals are encoded as linear RGB PNGs. The existing shader multiplies the horizontal components by 2.4 for visual contrast.
