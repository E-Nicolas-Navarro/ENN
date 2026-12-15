# ENN Sentinel — construction and cloth research study

Original procedural mechanical bust inspired by the user's visual reference, not
an asset extracted from it. This is a first geometry/material study, **not a final
hyperrealistic model**. The armour is still too planar and garment draping needs
further work before matching the reference's quality.

## Files

- `sentinel-lookdev.blend`: editable bust, packed font, categorized collections,
  hollow lens barrels, layered optics, hoses, hardware and garment.
- `sentinel-lookdev.png`: second look-development render (1000×1200).
- `hood-cage.json`: 41×29 = 1189 vertices; 27 pinned anchors. Z-up, meters.
- `cloth-probe-report.json`: numeric Node CPU probe, **not a browser FPS benchmark**.
- `cloth-probe-snapshots.json`: three diagnostic states, not a pre-baked web animation.

## Reproduction

```sh
blender -b --factory-startup --python scripts/build-sentinel-study.py
node --experimental-strip-types scripts/check-sentinel-cloth.ts
```

The Blender script operates in its own process. It does not erase live Blender.
The hood has a Cloth modifier, pin group and collision objects. The render is at
frame 1; no Blender simulation has been baked or visually validated over time.
The regular grid is subdivided after physics for the visual mesh. Trim, stitches,
fibres and the shoulder mantle are currently static and must be bound before a
complete animated garment is valid.

## Interactive solver probe

`/lab/sentinel` clearly separates the Blender still from an interactive WebGL
wireframe of the cage. Solver is a CPU position-based constraint prototype:
structural, shear and bending links, gravity/wind, fixed anchors and an analytical
ellipsoid collision. Pause/reset/wind/orbit controls are provided.

There is no self-collision, friction, thickness-aware collision or full-bust
collision. Current worst edge strain is substantial (~22% in the 3s Node probe),
so stiffness/constraint solving still needs tuning. It must not be described as a
production cloth solution or a confirmed WebGPU implementation. Physics may run
slower than wall time on slower devices. Reduced motion starts it paused.

The keyboard and main hero are unchanged by this experiment.
