# Anatomy → Blender: primary optical cartridge

Scope: Figure, one assembly, not a finished robotic bust. Installed skill:
`~/.codex/skills/anatomy/SKILL.md`. Closest references: turning-dial and
raptor-engine; workflow and verification references read before geometry.

## Concept (before geometry)
An inset, serviceable fixed-aperture camera cartridge. A service retaining ring
holds the front glass; nested light traps lead to a fixed aperture and rear lens.
No claim of an engineered optical prescription or functioning iris. Dimensions
are artistic design dimensions in metres, inherited from the V2 port (r=59mm).
The former seven flat iris sectors had no actuation/support and read as a bolt.
Replace them rather than add nonfunctional mechanism.

## Parts inventory / hosts
1. Barrel: seated in the existing armour opening; radius59.8mm.
2. Front flange: on barrel, retaining the cartridge.
3. Seal: between flange and barrel shoulder.
4. Retainer: inside barrel bore; captures front glass perimeter.
5. Front glass: rests at retainer's rear plane.
6. Fixed aperture plate: inside barrel, not a simulated iris.
7. Rear lens: behind aperture on internal lens seat.
8. Rear lens seat: inside barrel.
9. Rear end cap: closes barrel behind rear lens.
10–15. Six progressively smaller light-trap rings: inside barrel bore.
16–19. Four flange screw heads: contact flange front surface.
20–23. Four hex sockets: recessed into those heads, boolean geometry.
24–27. Four screw shanks: join heads through flange into barrel wall.
28–51. Twenty-four grip lands: on retainer outer edge for service tool contact.
Socket cavities are features, not separately counted solids. Expected47solids.

## Adaptation and verification
- Blender meshes/materials, not SVG or generated-image output.
- Shared local optical axis drives every position; solid rings have real holes.
- Inventory metadata on new objects documents host/purpose.
- Inspect assembled full head and close-up at four times linear framing.
- Check finite mesh vertices and record object count.
- Anatomy SVG recorder/depth/line audits do NOT apply to this `.blend`.
- No complete collision, optical, structural or motion certification.
- Existing V1/V2, cloth and website hero remain unchanged.

## First review correction
Close-up exposed a planar flange/curved armour gap. Added a48thsolid:
compliant port boot, its rear edge solved onto the skull surface and its front
edge seated under the flange. Removed cutter bevel that rounded hex sockets.
Glass base value raised for interior visibility. These are visual corrections,
not proof of complete mechanical fit. No texture/cloth finish in this scope.
