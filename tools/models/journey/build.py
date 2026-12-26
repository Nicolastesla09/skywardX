#!/usr/bin/env python
"""python tools/models/journey/build.py [name ...]   (needs Blender as a module: bpy, numpy)
Writes assets/journey/models/<name>.skm (gzipped GLB, stable bytes) and rig.json."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import bpy
from lib import write_skm
import animals

OUT = os.path.normpath(os.path.join(HERE, '../../../assets/journey/models'))


def registry():
    reg = {}
    for n in animals.ANIMALS:
        reg[n] = lambda low, n=n: animals.build_animal(n, low)
    lows = {n: True for n in reg}
    try:
        import scenery
        for n, (fn, has_low) in scenery.SCENERY.items():
            reg[n] = fn
            lows[n] = has_low
    except ImportError:
        pass
    try:
        import ship
        reg['ship'] = ship.build_ship
        lows['ship'] = False
    except ImportError:
        pass
    return reg, lows


def main(names):
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    reg, lows = registry()
    rig_path = os.path.join(OUT, 'rig.json')
    rig = json.load(open(rig_path)) if os.path.exists(rig_path) else {}
    for name in names or list(reg):
        for low in ([False, True] if lows[name] else [False]):
            P, N, C, U, T, info = reg[name](low)
            fname = name + ('_low' if low else '') + '.skm'
            path = os.path.join(OUT, fname)
            write_skm(path, P, N, C, U, T)
            print('%-24s %6d tris %6d verts %7.1f KB' % (fname, len(T), len(P), os.path.getsize(path) / 1024), flush=True)
            if not low:
                info["triangles"] = len(T)
                rig[name] = {**info, "lowTriangles": rig.get(name, {}).get("lowTriangles")} if lows[name] else info
            else:
                rig[name]["lowTriangles"] = len(T)
    with open(rig_path, 'w') as f:
        json.dump(dict(sorted(rig.items())), f, indent=1)
        f.write('\n')
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT) if f.endswith('.skm'))
    print('total %.0f KB' % (total / 1024))


if __name__ == '__main__':
    main(sys.argv[1:])
