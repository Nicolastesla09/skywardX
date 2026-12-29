"""Half-size copies of the Sun film's baked volumes and pictures, for weak phones (tier 0).
   Run after the other bake-sun-*.py scripts."""
import gzip, json, os
import numpy as np
from PIL import Image

HD = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "films", "data", "hd")

for name in ("sun-gran", "sun-giant", "sun-disc", "nebula-sun"):
    head = json.load(open(os.path.join(HD, name + ".vol.json")))
    size, c = head["size"], head["channels"]
    X, Y, Z = size
    a = np.frombuffer(gzip.open(os.path.join(HD, name + ".vol.bin")).read(), np.uint8).reshape(Z, Y, X, c).astype(np.float32)
    a = sum(a[i::2, j::2, k::2] for i in range(2) for j in range(2) for k in range(2)) / 8
    head["size"] = [X // 2, Y // 2, Z // 2]
    with gzip.GzipFile(os.path.join(HD, name + "-lo.vol.bin"), "wb", 9, mtime=0) as f:
        f.write(np.rint(a).astype(np.uint8).tobytes())
    json.dump(head, open(os.path.join(HD, name + "-lo.vol.json"), "w"))
    print(name, head["size"], os.path.getsize(os.path.join(HD, name + "-lo.vol.bin")))

for name in ("sun-spots", "sun-corona"):
    Image.open(os.path.join(HD, name + "_2k.webp")).resize((1024, 1024), Image.LANCZOS).save(os.path.join(HD, name + "-lo_2k.webp"), quality=86, method=6)
