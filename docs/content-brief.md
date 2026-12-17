# Portfolio content brief

Owner: Enzo Nicolas Navarro / ENN. Goal: present his 3D / Technical Artist work to Vercel. Next.js, vgpu, Vercel deployment target. Bilingual English/Spanish. Dark minimal visual direction. Cut logo recommended and accepted for the first prototype. Knife hero is an experiment, not yet visually approved.

## Profile (owner supplied)
- Lead with solving problems for interactive 3D experiences and creating practical tools, not software proficiency. Show how Nico decides what needs to run in real time and what can be prepared ahead of time. Example: Sentinel tracks the cursor live, while its faceplate shadows are precomputed.
- Technical Artist at basement.studio for five years.
- Previously seven years as mechanical designer at CNEA; earlier architectural rendering.
- AAA-quality assets and optimization for real-time web experiences.
- Main tool Blender. Familiar with Substance Designer/Painter, RizomUV, Marvelous and Unreal.
- Uses AI to create Blender tools and web performance test pages; do not imply hand-written programming expertise.
- ArtStation: https://www.artstation.com/nicolas_navarro
- LinkedIn: https://www.linkedin.com/in/enzo-nicol%C3%A1s-navarro/

## Work
Site copy for every project lives in `components/portfolio/works.ts`. Tags render as "kind / year"; years for basement HQ, Until and Daylight are still to be confirmed.

- basement.studio — [New Digital HQ, part 1](https://basement.studio/post/new-digital-hq-pt-1) is the team's account of the PS2-inspired, low-poly recreation of the Mar del Plata office. Keep this case about the site's 3D environment only. Nico's contribution: production and optimization of 3D assets, custom UVs, texel-density review, grouped materials, atlases, lightmap baking, KTX2 and Draco. Omit faces, characters and web implementation. Do not use a contribution percentage or attribute the full project to one person. Earlier website (separate project): created the simpler 3D hero.
- USAvionix — [2026 site by basement.studio](https://basement.studio/showcase/usavionix). Nico optimized the drone model, built loopable 3D terrain and created some of the VFX. Do not credit him with modeling the aircraft or creating all effects. [Awwwards](https://www.awwwards.com/sites/usavionix) and [the studio](https://basement.studio/services) confirm Site of the Day and Developer Award on September 9, 2026. Both recognize the project.
- Until — [basement.studio’s project article](https://basement.studio/post/until-giving-cryopreservation-its-true-identity). Nico created the homepage hero’s point cloud by distributing points over a mesh, concentrating them in detailed areas and sampling each point’s color. He confirmed all 256 × 256 pixels were used: 65,536 particles, each mapped to one pixel in each of three textures. One stored color and two stored the XYZ coordinates for greater precision. No specific file size or authorship of the exporter or web implementation was supplied.
- Daylight DC-1 — [basement.studio’s launch case study](https://basement.studio/post/elevating-daylights-gtm-strategy) describes the team's morning-to-night concept. Nico confirmed 3D asset preparation and hero rendering. Scrolling moves through a sequence of stills in either direction while an independent video plays on the tablet. Do not attribute the marketing strategy, custom visualizer or sales results to Nico.
- Vercel Ship 2025 — opening short by basement.studio. Nico worked on 3D environments, organized the EXR render passes by channel for post-production, and created the final sequence's liquid shader in Blender. [Behind the Ship](https://basement.studio/post/behind-the-ship) documents the team's process. These credits concern the film, not the event website, character animation or color grade.
- Next.js Conf — [basement.studio’s case study](https://basement.studio/showcase/nextjs-conf-raising-the-bar-again). Nico was responsible for the 3D work on the homepage heroes for the 2023 and 2024 editions. He created the 3D assets and contributed to the visuals with the team. Do not imply sole visual direction or development of the full sites.

## Constraints / outstanding
Studio/client permission to publish media and technical breakdowns must be discussed. No optimization comparison media available yet. No measured performance numbers supplied. Awards belong to the team/project, not automatically to the individual. Do not imply Vercel employment.

## Assets
Studio cases use local WebP stills in `public/work/`. Each expanded figure credits the source, and the footer links to the live site or the project article. Confirm reuse with the studio/client before publishing. Original sources:

- [basement-home.webp](https://basement.studio/) — 1280 × 720 screenshot of the live homepage with its navigation and WebGL office, not a standalone render.
- [usavionix.webp](https://www.usavionix.com/) — 1600 × 900 capture of the live site, with the drone banking above the terrain. Nico requested this frame with credit and a link to USAvionix.
- [vercel-ship-office.webp](https://image.mux.com/A9JFf5RKUYIhm2APXV5XKmcKtr7o02FsynDnxy9SHwww/thumbnail.webp?width=1600&time=57.75) — 00:57.75 of the opening short embedded in Behind the Ship, as the liquid shader spreads across the office.
- [until.webp](https://cdn.sanity.io/images/9syto90m/production/c542117424594133d80945c31058afb191e2f19a-5760x3240.png?w=1600&fm=webp&q=89) — point-cloud picnic scene from the article cover.
- [daylight-dc-1.webp](https://cdn.sanity.io/images/9syto90m/production/92582fc2dfdd6373c2b30ed8741ae43b65c3fd91-1199x683.webp?w=1199&fm=webp&q=89) — warm-lit desk from the launch article cover.
- [nextjs-conf-2024.webp](https://cdn.sanity.io/images/9syto90m/production/7f5d91ef6d2a5f6dff53660e2a7355921e12460f-3840x2160.jpg?w=1600&fm=webp&q=89) — the 2024 site, not a composite of both credited editions.

Original knife: /home/nico/nas/W/Laboratorio/00_Modelado/Estudios_Blender/Knife/Knife_Low.blend. Export includes SM_Blade, SM_Handle, SM_Screw only. Original files untouched.
Logos in /home/nico/Downloads: Refined 01.svg, Refined 02 · Open.svg, Refined 03 · Cut.svg.

## Kinetic Rush breakdown
Source: ~/nas/W/Laboratorio/02_Animacion/Kinetic_Rush_Starter_Files. `public/work/kinetic-passes.mp4` is a 2560 × 1080 2×2 grid of the same 120 frames: final (KineticRush.mp4), light (OF/V03), clay (White.mp4) and wireframe (OF/V02). Every pass starts at scene frame 20, so they are frame-aligned. `light_pass.mp4` is an earlier lighting test and is not used. Process stills come from Bsmnt-MKT-KineticRush-Nico.mp4 (6.5, 9.5, 12.5, 20.5 and 26.5 s). Pending confirmation from Nico: authorship of the box robot's rig/animation and the scientists' cloth.

## B-View
https://b-view.vercel.app/ — Nico's daily 3D model inspector (inspect, optimize, studio, compare; GLB/glTF/FBX/OBJ with Draco, Meshopt, KTX2; material creation in progress). Built with AI assistance. Current still is the home screen; replace it with a capture of a loaded model.
