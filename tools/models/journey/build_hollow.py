#!/usr/bin/env python
"""python tools/models/journey/build_hollow.py [name ...]   (chapter 2, SKY-180; needs bpy and numpy)
Writes new .skm files to assets/journey/models and adds their entries to rig.json. Chapter 1's files are not touched."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import bpy
from lib import write_skm
from hollow_cards import compact

OUT = os.path.normpath(os.path.join(HERE, '../../../assets/journey/models'))


REDONE = {'tree_fern', 'podocarp', 'beech', 'glow1', 'glow2', 'capplant', 'crystal1', 'crystal2', 'mossboulder', 'glider'}


def registry():
    reg = {}
    for mod, table in (('hollow_rocks', 'ROCKS'), ('hollow_plants', 'PLANTS'), ('hollow_cards', 'TREES'), ('hollow_glow', 'GLOW'), ('hollow_beasts', 'BEASTS')):
        try:
            reg.update(getattr(__import__(mod), table))
        except ModuleNotFoundError as e:
            if e.name != mod:
                raise
    return reg


def main(names):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    reg = registry()
    rig_path = os.path.join(OUT, 'rig.json')
    for name in names or list(reg):
        fn, has_low = reg[name]
        entry = None
        for low in ([False, True] if has_low else [False]):
            P, N, C, U, T, info, *uv1 = fn(low)
            fname = name + ('_low' if low else '') + '.skm'
            path = os.path.join(OUT, fname)
            write_skm(path, P, N, C, U, T)
            if name in REDONE:
                compact(path, uv1[0] if uv1 else None)
            print('%-24s %6d tris %6d verts %7.1f KB' % (fname, len(T), len(P), os.path.getsize(path) / 1024), flush=True)
            if low:
                entry["lowTriangles"] = len(T)
            else:
                entry = dict(info, triangles=len(T))
        rig = json.load(open(rig_path))             # read late: keep whatever else is there
        rig[name] = entry
        with open(rig_path, 'w') as f:
            json.dump(dict(sorted(rig.items())), f, indent=1)
            f.write('\n')
    mine = sum(os.path.getsize(os.path.join(OUT, n + s + '.skm')) for n, (_, low) in reg.items() for s in (('', '_low') if low else ('',))
               if os.path.exists(os.path.join(OUT, n + s + '.skm')))
    print('chapter 2 total %.0f KB' % (mine / 1024))


if __name__ == '__main__':
    main(sys.argv[1:])
