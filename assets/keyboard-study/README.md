# ENN keyboard look-development

Two independent Blender studies; neither replaces the website hero.

- `keyboard-macro.blend` / `.png`: original dry graphite study.
- `keyboard-cinematic.blend` / `.png`: cold grazing light, close framing on E,
  shallow depth of field and transparent water beads on evaluated keycap surfaces.

Reference supplied by Enzo: https://ar.pinterest.com/pin/1086774953851513223/
The composition and materials are interpreted, not copied assets from the pin.

Reproduce from repository root:

```sh
blender -b --factory-startup --python scripts/render-keyboard-study.py
blender -b --factory-startup --python scripts/render-keyboard-cinematic.py
```

Both scripts use a separate Blender process, reset only that process's scene,
render using Cycles CPU, and save editable scenes. They do not touch live Blender.
Font source: Liberation Sans (system font).

These are offline stills, not WebGPU performance demonstrations. Suspended
particles and camera animation are not implemented. Visual approval and web
rendering-budget tests should precede integration.

## Interactive QWERTY variant

`/lab/keyboard` now loads `public/models/keyboard-qwerty.glb` as an interactive
scene. `lib/keyboard-layout.json` is the canonical 61-key ANSI 60% layout:
real staggered rows, one E, one N, 6.25u spacebar. `Escribir ENN` presses E/N/N.

Rebuild the web asset and editable full keyboard:

```sh
blender -b --factory-startup --python scripts/export-keyboard-web.py
```

The viewport uses Three WebGPURenderer (WebGL2 fallback) and vgpu composeMatrix
for key motion; it is not a native-vgpu renderer. Click/tap keys or focus the
canvas to use physical keys. Tab remains available to leave the canvas.

This first interactive iteration does not include DOF, volumetric effects or
physical water refraction. Water highlights are an inexpensive approximation.
It renders on demand, pauses when hidden, respects reduced motion and caps the
framebuffer at 1M pixels with DPR1. The original Cycles still is a look-development
reference, not a promise of identical realtime shading.
