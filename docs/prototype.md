# ENN hero prototype

## Direction
Enzo Nicolas Navarro, Technical Artist at basement.studio. English/Spanish. Dark and minimal, original Cut wordmark. No contribution percentages or invented metrics. Project publication permissions remain pending; no studio assets included.

Palette: carbon #090909, panel #101010, chalk #efefec, muted #91918d, rule #292927, silver #c2c4c4. Locally hosted Geist, restrained navigation and large left-aligned type. One focus: the knife and its material response. No neon, decorative cards or particle background.

Desktop: identity upper left, knife across upper right, headline lower left, controls along bottom. Mobile stacks identity, object, headline, controls. Content never waits for 3D.

Motion: wind-up swing → accelerating slash along the E diagonal (logo shudder, chip falls with gravity) → follow-through → springy settle with slight overshoot → pointer response. ~2.9 s total. No full turn or continuous floating. Reduced motion skips intro and pointer movement. Replay and wireframe controls. WebGPURenderer falls back to WebGL2 when WebGPU is unavailable; static poster only if neither backend starts.

## Implementation
Next.js App Router, vgpu 0.6.0 scene transforms and WGSL-to-TSL bridge, Three.js WebGPURenderer for glTF/PBR. vgpu is not a drop-in glTF renderer: Three handles assets/materials while vgpu supplies the reveal shader and model transforms. No WebGL fallback for the WGSL shader; use poster instead.

Local dependencies bootstrapped from an existing installation because network access is restricted. Package versions pinned. No deployment performed. robots noindex during prototype.

## Validation outcome
- Production build passed after an intermittent sandbox stdout-capture failure from TypeScript --showConfig.
- Direct TypeScript check passed; 3 tests passed (motion, reduced motion, GLB assets).
- Web GLB: 3.43 MB; master 27.47 MB untouched.
- Poster visually inspected. PNG selected because Blender's WebP export introduced visible block artifacts along transparent edges.
- Browser launch and localhost HTTP checks blocked by sandbox socket permissions. Interactive WebGPU rendering and responsive page composition require user-side review.

## Subtle identity intro
User approved a subtle animation. Original Cut paths are now inline SVG, settling by roughly 2 px over 850–960 ms with short stagger, no bounce, looping, flash, or loading overlay. The logo stays readable (minimum opacity .55). Language changes do not replay it; Replay does. Knife reveal begins after logo settling or asset readiness, whichever is later. Knife intro reduced to 1.8 s, ~6° primary rotation, reduced translation and one-third shader intensity. Reduced motion keeps the logo static and bypasses the knife reveal. Visual/browser approval remains pending.

## Feedback correction: logo looked like an error
User rejected the subtle per-piece settling because it read as a glitch rather than intentional animation. Removed all letter offsets/stagger. The complete, aligned Cut logo now fades in over 700 ms. Removed the artificial 950 ms knife delay on initial load and replay. Reduced-motion keeps the mark immediately visible. This supersedes the previous settling direction; visual approval pending.

## Requested E cut + GPU memory mitigation
User requested that the knife cut the angled piece from the E, and supplied a PMREM deprecation warning plus Vulkan VK_ERROR_OUT_OF_DEVICE_MEMORY. Replaced generic sweep with a 3.2 s physical choreography: large Cut logo appears in the stage with the E notch temporarily filled; actual blade-tip vertex approaches and traverses SVG (126,81) to (88,119); the exact triangular chip detaches only after the cut; knife clears the logo and settles while the logo fades. No particles or looping. Header logo stays stable. Reduced motion goes straight to the knife study.

Memory mitigation (not a confirmed driver fix): active 1K GLB, no MSAA, DPR <=2 / <=2.6 megapixels (raised from 1/1MP for HiDPI sharpness), PMREM 64px via fromScene after renderer.init, release capture scratch resources, keep original shared materials, serialize GPU initialization/async teardown across HMR/StrictMode, stop and show poster on GPU errors. Production WebGPU verification and user's visual approval remain outstanding.

Nine tests cover finite/settled/reduced motion, exact logo paths and chip geometry, contact timing, actual GLB tip contact, timeline continuity, projected mesh framing at mobile/desktop aspect ratios, resolution budget, and 1K texture dimensions. Blender keyframes are only a staging check, not validation of the browser's GPU rendering or materials.

## Repeated Vulkan allocation failure: second mitigation
User reported VK_ERROR_OUT_OF_DEVICE_MEMORY again after the first reduction; do not mark the GPU issue resolved. Removed all runtime PMREM and RoomEnvironment capture, including their render targets and prefilter passes. Shared MeshStandardNodeMaterial now uses a small analytic TSL studio-light expression (broad reflection lobes), not an environment texture. Original maps remain shared. SVG uses path.toShapes(), which the installed deprecated helper directly delegates to. Explicit device destruction covers partial initialization; a failure latch survives Fast Refresh to prevent repeated allocation attempts until a full tab reload. Typecheck and 10 tests pass; native GPU behavior still requires user verification. nvidia-smi cannot access a driver from this sandbox; this does not establish the user's actual adapter or driver state.

## Identity-first hero (2026-12-13)
User approved prioritizing ENN and professional identity over the knife. First pass deliberately uses a static Blender render of the original Cut paths, extruded with small bevels and dark metal lighting. No automatic WebGPU context in the hero: assess the composition before adding interactivity. Hero presents name, Technical Artist, real-time 3D positioning, current basement.studio role, and a direct projects link in EN/ES. Keep the existing black/white site shell, newly added Kinetic Rush and Destino Frutal media, credits and contact content unchanged.

Knife is preserved below selected work as an optional experiment, dynamically mounted only after Explore in 3D. Closing it or scrolling it out of view unmounts the scene and triggers disposal. This avoids loading its model or allocating a renderer on entry to the portfolio. Does not claim to fix the previous Vulkan driver/runtime issue.

Visual tokens: existing black #000 and chalk #f2f2ee shell; graphite material #0e0f11 approximate base, muted copy #bebfbb, subtle footer rule #343434. Use existing Geist, calmer mixed-case name in the hero, original project typography elsewhere. Desktop: name left / 3D mark right; mobile: mark then name and CTA. No new generic badges or loading overlays.

Identity render reviewed directly: corrected camera roll so ENN remains readable, with the original Cut geometry intact. WebP assets are approximately 35 KB (1600 px) and 24 KB (800 px); editable Blender scene retained. Typecheck and 12 tests pass, including opt-in scene structure and responsive identity assets. Browser layout/interaction still needs visual review; render inspection is not a browser screenshot.

## Native vgpu identity hero supersedes static pass
User found the static identity too simple/unimpressive and requested vgpu for the single piece. Hero now uses vgpu init/surface/geometry/draw/frame directly, without Three.js. Blender curve geometry exported as a single interleaved stream: 604 triangles / 43,488 bytes. Custom prepared WGSL v2 provides analytic metal reflections and direct light, with Chrome/Graphite material controls. One depth24plus pass, no MSAA, no maps, no PMREM. Cursor drives bounded orientation and lighting; 1.6 s reveal then on-demand rendering. Native lifecycle shares the existing GPU queue and releases the device out of view. Reduced motion disables reveal/pointer movement. Static render survives only as a fallback, with an explicit unavailable status.

14 tests and direct TypeScript checks pass, including geometry normals/size and vgpu mock compilation/bind/draw for both finishes. Mock checks are not GPU or visual validation. Browser-side render and memory stability remain unverified in this restricted environment. Existing selected work and optional knife remain unchanged.
