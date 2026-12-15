# ENN — Enzo Nicolas Navarro

Bilingual portfolio prototype with Sentinel 04 as its interactive hero, an alternate ENN mark, selected projects and an optional 3D experiment.

## Run

```sh
npm ci
npm run dev
# http://localhost:3000
```

```sh
npm run typecheck
npm test
npm run build
npm start
```

Next.js 16 App Router; ready for a standard Vercel Next.js deployment (not deployed). No environment variables required. Search indexing disabled while the portfolio is a prototype.

## Sentinel 04

The home page opens on the V5 field portrait. Move the pointer or use the arrow keys to turn the head: the neck pistons telescope independently and the camera follows on a short orbit. Click, tap or press Enter to focus. Pause, wind, optional NeDO and wireframe controls sit below the portrait. The [contact sheet](/lab/sentinel/v4) keeps its original URL.

The default Three.js/WebGL2 rig does not require WebGPU. Reduced motion starts paused; a still is available without WebGL2. NeDO loads separately and needs WebGPU. See [V5 controls, checks and export](assets/sentinel-study/v5/README.md) and the [earlier V4 study and cloth credits](assets/sentinel-study/v4/README.md).

## ENN identity (alternate hero)

Selecting ENN renders the original Cut logo directly through **vgpu/WebGPU**, not Three.js: one joined geometry, 604 triangles, ~43 KB vertex stream, one pass, one draw, no texture maps or PMREM. Custom WGSL provides analytic studio-metal reflections, a brief light reveal, pointer-responsive orientation/light, and Chrome/Graphite controls. The previous Blender render is retained only as a loading/unsupported-device fallback.

- `lib/enn-scene.ts`: bounded vgpu surface, lifecycle, camera and interaction.
- `lib/enn-shader.ts`: custom WGSL, prepared as ShaderSource v2 through @vgpu/wgsl.
- `components/ENNHero.tsx`: visibility-driven mounting, bilingual material switches and explicit fallback status.
- Source: `assets/enn-hero.blend`; export with `blender -b --factory-startup --python scripts/export-enn-geometry.py`.
- Fallback render: `scripts/render-enn-hero.py`, then `node scripts/optimize-enn-hero.mjs`.
- Hero releases its device out of view; it shares the GPU lifecycle queue with the optional knife experiment to avoid simultaneous contexts. Rendering stops at rest and in background tabs. Reduced motion skips the intro and cursor response.
- `components/KnifeExperiment.tsx`: separate section after selected work, loads the knife only on Explore in 3D. Closing or scrolling away unmounts/disposes it.

This does not claim that the earlier Vulkan driver/runtime error is solved. The shader bindings and pipeline are tested through vgpu's mock backend; native browser rendering and visual approval remain to be checked on the actual device.

## 3D experiment

- `public/models/knife.glb`: original full-resolution export, left unchanged.
- `public/models/knife-web.glb`: preserved 2K variant, approximately 3.43 MB.
- `public/models/knife-low.glb`: active 1K variant, approximately 1.4 MB. PNG normals, JPEG base color and packed metallic/roughness. No Draco/KTX2 yet. Generate with `node scripts/optimize-knife.mjs --low`.
- `public/models/knife-poster.png`: transparent render from the web asset, visible while loading and on devices where neither WebGPU nor WebGL2 can start.
- `npm run assets:optimize` rebuilds the web GLB from the master.
- `blender -b --factory-startup --python scripts/render-knife-poster.py` rebuilds the poster.
- `scripts/export-knife.py` exports the three named knife meshes from the source `.blend`, excluding table/lights/cameras.

Three.js `WebGPURenderer` loads glTF and renders PBR materials. **vgpu** provides the CPU scene transforms for the cutting choreography. The earlier decorative WGSL sweep was removed in favor of the actual knife/letter interaction. This is an explicit integration, not a claim that vgpu loads glTF itself. The knife tip follows the E’s exact diagonal, the triangular chip drops, then the knife settles into its study pose. Reduced-motion skips the intro and pointer response. Animation stops at rest, out of view and in background tabs. Wireframe and replay are available once the model loads.

## Content and permissions

Draft copy reflects Enzo's descriptions, with studio/team credit and no contribution percentages. No third-party project media included; publication permissions and detailed credits remain pending. EN/ES choice is local to the browser. LinkedIn and ArtStation are real supplied profile links.

## Validation and limits

A production build completed successfully; repeat builds intermittently fail in this sandbox while capturing TypeScript --showConfig output. Direct TypeScript checks and unit/asset tests pass. Tests cover finite transforms, settled/reduced motion and GLB structure/materials. Geometry tests sample the real GLB during the full timeline, checking tip contact and camera framing. The isolated browser could not start (`setsockopt: Operation not permitted`), so browser-side GPU compilation, screenshots, pointer/touch behavior and visual approval remain **unverified**. No FPS claims or mobile performance claims. Review on an actual WebGPU browser before publishing.


## GPU memory mitigation
A Vulkan out-of-device-memory error was reported. Active textures are now 1K (a theoretical 4× reduction in texture texels versus 2K), MSAA is disabled, framebuffer resolution was capped at 1 megapixel / DPR 1 (later raised to DPR 2 / 2.6 megapixels because the 3D looked blurry on a 1.6x HiDPI display), and runtime PMREM/environment capture has now been removed entirely after the first mitigation did not stop the reported error. Studio reflections use an analytic TSL expression without environment textures or prefilter passes. A global lifecycle queue serializes WebGPU creation/async disposal across Strict Mode and Fast Refresh. Device loss and uncaptured errors stop rendering and reveal the poster; a failure latch prevents Fast Refresh from automatically trying another allocation. Close/reopen the tab to test a new version. GPU memory/runtime improvement is not measured or confirmed on the user's device.
