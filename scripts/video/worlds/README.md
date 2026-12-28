# Worlds: one file, one video, one look

The older videos share a template (navy, white map, yellow line), so they all
look alike. Here each `<name>.html` is a whole video with its own set, type,
pace and sound. `lib.js` holds maths and fonts only: never add a layout to it.

    node scripts/video/worlds/render.cjs s-board --sheet   # 12-frame sheet
    node scripts/video/worlds/render.cjs s-board           # out/s-board.mp4

A page sets `window.V = { dur, events, bed }` and `window.frame(t)`, both
deterministic. `sound.py` synthesises everything. Nothing important above
y = 200, below y = 1460, or right of x = 900 in the lower half. Fonts: OFL,
from Fontsource. Facts are asserted in the page where they can be.
