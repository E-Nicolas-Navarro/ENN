# ENN — Enzo Nicolas Navarro

Portfolio with an interactive Sentinel 04 portrait, selected projects and an exploded 3D drawing in About.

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

Next.js 16 App Router. No environment variables are required to build.

## Public pages and search

- `https://www.enicolasnavarro.com/` is the canonical host. The homepage and the nine `/work/[slug]` pages are static. Regular clicks keep the inline viewer; copying a link, opening a new tab or loading it without scripts shows the standalone project. Keep the slugs in `components/portfolio/works.ts` stable.
- `lib/portfolio-seo.ts` supplies page metadata and linked data. `/share/portfolio.jpg` and `/share/[slug].jpg` are generated from the approved stills at build time. Only add published work and assets to the catalogue. Files under `public/` are served even if nothing links to them.
- Production allows indexing. Vercel preview builds and all `/lab` pages request `noindex`; that is not access control. Check `/robots.txt`, `/sitemap.xml`, a project URL and its share image after deployment.
- [Verify the domain in Search Console](https://support.google.com/webmasters/answer/9008080) via DNS, then submit `https://www.enicolasnavarro.com/sitemap.xml`. For URL-prefix verification instead, set the optional build variable `GOOGLE_SITE_VERIFICATION` to the meta tag’s **content value** and redeploy. Use URL Inspection to check the live homepage and request indexing. [Google’s crawling guidance](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl).

## Sentinel 04

The name, role and work link render without waiting for WebGL. The intro plays automatically on desktop and mobile. Reduced motion, a browser-reported data saver or missing WebGL 2 shows a still instead. Data saver also keeps the About drawing static. Both V6 models use Meshopt and quantized geometry with procedural shading, not Draco or image textures. Fonts and V6 GLBs have a one-day browser cache lifetime.

The homepage opens inside the primary lens of the V6 field portrait. Move the pointer or use the arrow keys to turn the head. Hover over the copy to see the guides. Click, tap or press Enter to pulse the green lights and briefly trace the contours without changing the camera. Keyboard activation starts at the lens.

The field export fits the curved far shoulder in [pauldron.py](scripts/sentinel_v6/pauldron.py) in place of the original flat plate. Run `scripts/export-sentinel-v6.py` with `--wardrobe` on the V6 field file, then pack the extracted directory with `scripts/pack-sentinel-v6.mjs`. The head, V5 garment source and cloth pattern are unchanged. The 1600 × 1600 still is the live portrait at 6.7 s with the 4:5 camera on the right.

The [hero comparison](/lab/sentinel/hero) switches between Amber (A) and Lens (B). R replays the current take and M toggles the camera match. The homepage uses Lens without the comparison controls.

In [About](/#about), drag or use the arrow keys to rotate the assembly. Use the slider to separate parts and switch between Drawing and Render. The [standalone viewer](/lab/sentinel/despiece) uses the same assembly map and head mesh. The map is tied to the GLB source hash; see `scripts/map-sentinel-assembly.mjs` for regeneration.

On touch screens, scroll vertically over the portrait or the drawing, then slide sideways to turn it without lifting your finger. Tap the ruler to set the separation, or grab near the green mark to adjust it without snapping to the center of your finger.

The Three.js field uses WebGL2. With reduced motion the cover stays still and the assembly opens separated. Both have still previews without WebGL2. The [contact sheet](/lab/sentinel/v4) retains the earlier inspection controls. See [V5 controls, checks and export](assets/sentinel-study/v5/README.md) and [V4 study and cloth credits](assets/sentinel-study/v4/README.md).

## 3D experiments

Cut study (`KnifeExperiment`) and Baked light (`LightmapExperiment`) are temporarily off the homepage. Both components and their assets are kept for reuse.

- `components/KnifeExperiment.tsx`: loads the knife only on Explore in 3D. Closing or scrolling away unmounts/disposes it.
- `assets/models/knife.glb`: original full-resolution export, left unchanged.
- `public/models/knife-web.glb`: preserved 2K variant, approximately 3.43 MB.
- `public/models/knife-low.glb`: active 1K variant, approximately 2.7 MB. Its three maps are KTX2 UASTC with mip chains (converted in B-View, optimize tab: ktx2, UASTC, mipmaps), so they stay compressed in GPU memory. `node scripts/optimize-knife.mjs --low` rebuilds the PNG/JPEG intermediate; run it through B-View again afterwards. The transcoder lives in `public/basis/`.
- `public/models/knife-poster.png`: transparent render from the web asset, visible while loading and on devices where neither WebGPU nor WebGL2 can start.
- `npm run assets:optimize` rebuilds the web GLB from the master.
- `blender -b --factory-startup --python scripts/render-knife-poster.py` rebuilds the poster.
- `scripts/export-knife.py` exports the three named knife meshes from the source `.blend`, excluding table/lights/cameras.

Three.js `WebGPURenderer` loads glTF and renders PBR materials. **vgpu** provides the CPU scene transforms for the cutting choreography. The earlier decorative WGSL sweep was removed in favor of the actual knife/letter interaction. This is an explicit integration, not a claim that vgpu loads glTF itself. The knife tip follows the E’s exact diagonal, the triangular chip drops, then the knife settles into its study pose. Reduced-motion skips the intro and pointer response. Animation stops at rest, out of view and in background tabs. Wireframe and replay are available once the model loads.

## Content and permissions

[Selected work](/#work) uses the same numbered index for all nine projects. Each row opens on the result, with credits and a link to the project. Thumbnails are still images. Hover and keyboard focus highlight the row without requesting a video.

**Kinetic Rush** links each detail to a frame in the final shot. **Passes** keeps the same playback position. **Destino Frutal** includes a clay/render comparison, a turntable and the short film. Players mount only when their view is selected. YouTube loads only on play.

Studio work uses the existing credited stills. Keep new recordings, export tests and client working files out of the public build unless approved for release. See the [content brief](docs/content-brief.md) for sources and attribution.

## Validation and limits

A production build completed successfully; repeat builds intermittently fail in this sandbox while capturing TypeScript --showConfig output. Direct TypeScript checks and unit/asset tests pass. Tests cover finite transforms, settled/reduced motion and GLB structure/materials. Geometry tests sample the real GLB during the full timeline, checking tip contact and camera framing. The isolated browser could not start (`setsockopt: Operation not permitted`), so browser-side GPU compilation, screenshots, pointer/touch behavior and visual approval remain **unverified**. No FPS claims or mobile performance claims. Review on an actual WebGPU browser before publishing.


## GPU memory mitigation
A Vulkan out-of-device-memory error was reported. Active textures are now 1K (a theoretical 4× reduction in texture texels versus 2K), MSAA is disabled, framebuffer resolution was capped at 1 megapixel / DPR 1 (later raised to DPR 2 / 2.6 megapixels because the 3D looked blurry on a 1.6x HiDPI display), and runtime PMREM/environment capture has now been removed entirely after the first mitigation did not stop the reported error. Studio reflections use an analytic TSL expression without environment textures or prefilter passes. A global lifecycle queue serializes WebGPU creation/async disposal across Strict Mode and Fast Refresh. Device loss and uncaptured errors stop rendering and reveal the poster; a failure latch prevents Fast Refresh from automatically trying another allocation. Close/reopen the tab to test a new version. GPU memory/runtime improvement is not measured or confirmed on the user's device.
