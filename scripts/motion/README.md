# How the motion graphics are made

Every clip of `/motion` is code. `list.mjs` holds the names, words and order.

| | |
|---|---|
| Concepts and openers | `concepts.mjs`, `openers.mjs` and `clips.mjs`, drawn with the kit of the graphics (`docs/drawing-style.md`) |
| Objects | `objects/*.py`, 3D models built and filmed with Blender as a Python package. `studio.py` holds the materials, light and camera |

1. `node scripts/motion/film.mjs <folder>` films the concepts and openers. It needs ffmpeg.
2. For each object, in `scripts/motion/objects` with `pip install bpy pillow opencv-python-headless`: `python make.py <object> film`, then `python compose.py <object> <folder>`. One frame takes about half a minute on four cores, so an object takes about an hour. A stopped film goes on where it stopped. The motor has its own script: `python motor.py range 106 0 106`. The solar panel needs `SPP=24`.
3. `node scripts/motion/store.mjs <folder> <store>` checks the clips, gives them their public names and writes `data/motion.json`. Uploading is a separate step, after the owner's yes (`docs/picture-store.md`).

Rules for a new clip:

- 1920 x 1080 at 30 frames a second, on the light and on the dark background of the color scheme Studio, under 8 MB.
- A concept or object repeats without a jump. An opener starts empty and ends exactly on one of our backgrounds (`ends`).
- No part touches the edge of the picture at any moment, except in an opener.
- `python make.py <object> rig <file.glb>` saves the model with one bone per part and its movement as an animation, for live 3D.

The land on the globe is `land-110m.json`, from Natural Earth (public domain).
