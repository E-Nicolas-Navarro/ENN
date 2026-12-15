# Sentinel V2 — grey volume study

Preserves V1. No final textures, cloth, simulation or hero integration.

- Parametric skull cross-sections interpolated with cubic Hermite curves.
- Curved solidified cranial plates, physically cut seams, recessed optical ports.
- Optical axes follow local surface normals; housings are hollow.
- Optical covers are hidden in this grey inspection pass to expose the aperture.
- Swept jaw plates, hinge bearings and compact raked neck actuators.
- Three static inspection views: front, three-quarter and profile.

Rebuild with:

```sh
blender -b --factory-startup --python scripts/build-sentinel-v2.py
```

Open `sentinel-v2-grey.blend` to inspect/edit. The web gallery is
`/lab/sentinel/v2`; it is explicitly static, not an interactive 3D viewer.
Geometry and silhouette remain subject to artist approval. No claim of
photorealism or production topology is made for this grey study.
