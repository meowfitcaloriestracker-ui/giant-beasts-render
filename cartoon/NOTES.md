# Cartoon SCP episodes — quick map (read THIS, not main.js)

Newest job = full kit for the next episode: start with `bash cartoon/ep.sh new <slug> scp1048`.
Channel "เรื่องหลอนก่อนนอน / Bedtime Creeps". Delivered to PC: `Videos\เรื่องหลอนก่อนนอน\EPxx_<SCP>_<ชื่อไทย>\` (+ `ปก\`).
Episodes: EP01 173 · EP02 096 · EP03 682 · EP04 106 · EP05 049 · EP06 999 · EP07 939 · EP08 087 · EP09 035 · EP10 1471 · SP 682 vs 001 (คนดูขอ) · EP11 169 · EP12 3008 · EP13 610 · (EP14 1057 made in another chat, not in this repo) · EP15 2521 · EP16 1048.

## Fast pipeline (one call each, short output)
1. Write `voice-maker/scripts/th/<slug>_th.txt` + `scripts/en/<SLUG>_EN.txt` (12 lines `[01]`.., `|` pauses), add `"<slug>_th"` to config.json (copy `scp169_th` style) → `bash ep.sh voice <slug> <slug>_th <SLUG>_EN`. A SUSPECT line: `git rm` its file, push, dispatch `voice.yml` (push of output/ alone does not trigger).
2. `bash ep.sh new <slug> scp1048`, write `subs.json` (one chunk per `|`, `{yellow}` `[red]`, `/` break) → `bash ep.sh time ...`.
3. Add the world section to `web/main.js` (insert before `// ---------- beauty: ground scatter`, call its state fn at the top of `worldState`), rewrite `web/story.js` (copy structure below).
4. `bash ep.sh stills <slug> "<frames>"` → look at ONE sheet, fix all, at most one re-check.
5. Edit the cue block in `audio.py` (between `def ding` … `def scare_hit`), `bash ep.sh audio <slug>`, write `captions.txt`.
6. `bash ep.sh push <slug> "<title>"` then `bash ep.sh covers <slug> "f1,f2,f3"` (while it renders) then `bash ep.sh wait <slug>` (one call, ~25 min).
7. SendUserFile the two MP4s, then device_commit_files by fileUuid + covers/srt/txt in ONE call.

## main.js world sections (cumulative; each set far from the others)
| lines (approx) | piece | where | state fn / fields |
|---|---|---|---|
| 137-460 | 682 acid tank, corridor x=60, lab desk x=-30 (`drawMon`), arena x=-60, 096 rig `shyPose`, 173 statue, 682 croc GLB `animRig`, bedroom x=-140 (`bedLamp`), 999 play room x=-90 + blob | origin area | fields in worldAt: blob, shy, statue, croc, lamp, acid, bedLamp … |
| 460-528 | 682 vs 001 desert x=-500, Gate, Gate Guardian, drones, slash, ash | x=-500 | `siteState` (site, gg, swing, drones, slash, blast, ash) |
| 528-579 | sculpt kit: `loft`, `limbG`, `seg2`, `mkHand`, `skinT`, `faceShell`, `rough` | helpers | — |
| 579-706 | EP11 169 ocean x=2000, island armour `LV`, head `LH`, warship, birds, lab wall screen `drawWall` | x=2000 | sea, levi, head, ship, birds, wall |
| 706-856 | EP12 3008 store interior x=3000 (furniture grid, light strips `storeLamps`, pillars, EXIT door `entr`, speaker `spk`+rings, fort at local (40,-70) + journal), exterior x=3600 (`storeExt`), staff rig `mkStaff`/`staffPose` (9 instances, index 8 = jump scare), `flashL` spotlight | x=3000/3600 | `store: {door, lamp, staff[], red, ann, fort, flash}`, `ext` |

| ~857-1000 | EP13 610 taiga village x=4000 (izba ring `HOUSES`, well, flesh carpet `PATCH` grows with `grow`, orb on supports with faces `orb`, fence+SCP-610 signs `fenceG` z=34, close-up arm prop `armP` at local (-30,62) with rash→scars→lumps), Baikal shore x=4600 (`lake`), flames `FLM`, flamethrower jets `JETS`, spores `SPORE`, infected rig `mkInf`/`infPose` | x=4000 / 4600 | `v610State`: S.v610 = {grow, inf[], orb, fence, fire[[x,y,z,s]], jets[[x0..z1]], spores[x,y,z], arm 0..1.6, scratch}, S.lake |
| ~1017-1124 | EP15 2521 archive room x=5000 (desk+paper `qpaper` text/pictogram `drawQPaper`, desk lamp `qlight`, ceiling lamp `qceil`, whiteboard of pictograms `qboard`, shelves, filing cabinets, left wall x=-5 to walk through), laser gantry `qlas` + carved glowing name decal `qname` (`drawQName(k, torn)`) usable over the 682 arena x=-60, entity rig `mkQ`/`qPose` | x=5000 / arena | `qState`: S.q2521 = {room, e[], paper 't'/'p', write 0..1, writing, paperGone, lamp, ceil, laser[x,y,z,k], name[x,y,z,k,torn]} |
| ~1123-1185 | EP16 1048 teddy bears `mkBear(kind)` (0 plush+bow, 1 made of human ears `earGeo`, 2 rusted scrap with red glowing eyes), 5 rigs (slot 3 = jump scare at s 6), bed corner `BED` (room local 3.6,0,1.6), fallen squad gear `GEAR`, scream rings `BRINGS`; reuses the x=5000 room (set S.q2521 with noBoard:true to hide the 2521 whiteboard) | x=5000 | `bearState`: S.b1048 = {room, bed, gear, bears[], rings:[x,y,z,size,lookX,lookY,lookZ]} |
Helpers: `add(geo, mat, x,y,z, parent, {cast})`, `tbox(w,h,d,t)`, `rbox(w,h,d,r)`, `toon({color|map})`, `ctex(cv(w,h,fn), rx, ry)`, `glowHalo(parent,x,y,z,color,size,k,push)`, `FONT(px)`, `RNG(seed)`, `stripes`, `concrete(seed, base)`.

## story.js pattern (see jobs/scp3008/web/story.js, ~120 lines)
IDS = one shot per voice line; `c(l,k)` chunk start frame, `ls(l)` line start; LIGHTS presets (store/dark/fort/ext/dusk/lab/night); `JS()` = 3 jump scares [hook end, climax chunk, TOTAL-16]; `worldAt` returns the field set above (keep every old field, set unused ones off); `camKeys` per shot `K(f,pos,look,fov,roll)`; `actorsAt` cards via `romanFront` (expr: neutral nervous shock pained dazed; R/L arms: hang temple point; weapon:'flashlight', flash:true).

## Lessons
- Jump-scare head: distance ≥ 1.0 m, face plane in front of the head mesh (z +0.168), mouth opens with `mouth` 0..1; dim the spotlight during the scare.
- Close-ups of a light source: small halo (size ~1) or it washes the frame.
- A camera aimed at a walker must follow it (or start it inside the frame).
- Gemini TH: check lines >11 s or with an extra long pause → regenerate that one line.
- A render slice can fail on upload (BlobNotFound): `ep.sh wait` reruns failed jobs once.
- Narrow 9:16 FOV: a camera key that pans between two subjects shows NOTHING mid-move — hold each framing with a pair of keys (a, b-7) then whip-pan in ~8 frames (EP13 mutate fix).
- Lying body: rotate the root about x at the feet and straighten the spine (`* (1 - lie)`), else it looks like it sits up. Rise fast (~14 frames), not slowly.
- Hand/arm close-up props: camera ≥ 1.8 m with fov ~34, or the limb fills the frame as a flat texture.

## Character library — REUSE these, never rebuild (all live in the newest job's web/main.js)
Copy the newest job (`ep.sh new <slug> <newest>`) and every character below is already there; just drive its pose fn from story.js. Index slots: put a new episode's actors in the slots shown; slot 8 of a rig = the jump-scare actor.
| character | builder / pose fn | pose fields | made in |
|---|---|---|---|
| 2D people (cards) | `T.romanFront(p, CAST[key], o)` via `R()` in story.js | expr (neutral stern grin laugh whistle nervous shock relief dazed pained smile…), L/R arm (hang point up wave hip temple reach lift cheek cross…), weapon (rifle pistol shotgun flashlight torch chainsaw extinguisher… `flash:true`), walk, run, blink, real 0..1 | kit |
| Outfits used | `DC(tunic, skin, hair, style, {pants, shoes})` | me = blue shirt `#4a6a9a`; soldiers = olive `#3e4a34` (EP13) | EP12/13 |
| SCP-173 statue | `statue` | S.statue = [x,y,z,ry] | EP01 |
| SCP-096 shy guy | `shyPose` | S.shy = {x,z,…} | EP02 |
| SCP-682 croc (GLB) | `croc` + `animRig` | S.croc = {x,y,z,ry,s,walk,roar,bite,look,swim} | EP03 |
| SCP-999 blob | `blobPose` | S.blob = {x,y,z,hop}, S.eat | EP06 |
| Gate Guardian (001) | `GG`, wings, sword | S.site, S.gg, S.swing, S.slash, S.blast | SP |
| SCP-169 leviathan | `LV`, `LH` head | S.levi, S.head, S.sea | EP11 |
| SCP-3008-2 faceless staff (9 rigs) | `mkStaff` / `staffPose` | {x,y,z,ry,walk,run,reach,look,tilt,mouth,s} via S.store.staff[] | EP12 |
| SCP-610 infected (9 rigs) | `mkInf` / `infPose` | {x,y,z,ry,walk,run,reach,lie,twitch,look,tilt,mouth,s, xa extra arms, sw swollen head, br back branches, mound root 0..1} via S.v610.inf[] | EP13 |
| Fire / flamethrower / spores | `FLM`, `JETS`, `SPORE`, `fireL` | S.v610.fire/jets/spores (needs S.v610) | EP13 |
| Close-up arm with rash→scars | `armP`, `drawRash(k)` | S.v610.arm 0..1.6, scratch | EP13 |
| SCP-2521 tall black tentacle entity (3 rigs; slot 2 = jump scare) | `mkQ` / `qPose` | {x,y,z,ry,walk,reach,grab 0..1 (tentacles curl),look,tilt,s (0.88 ≈ 2.5 m),op 0..1 fade in/out, wrap:[x,y,z,height,k,radius] coils around a paper/person} via S.q2521.e[] | EP15 |
| 682 croc on the arena (reuse) | S.croc = {x:-60, z:-2, ry:0, roar, bite, look} + laser/name decal at y≈1.5 z=-2.4 | | EP03/EP15 |
| D-class card | `DC('#d8762a', …)` orange jumpsuit | expr laugh/grin while talking, shock | EP15 |
| SCP-1048 teddy bears (plush / ear bear / scrap-metal bear) | `mkBear` / `bearPose` | {x,y,z,ry,s (1 = 33 cm),walk,wave 0..1,hug 0..1,look,tilt,nod,mouth 0..1 (ear/scrap bears show teeth)} via S.b1048.bears[] | EP16 |
| Scientist / Dr. Carver cards | `DC('#ecece6', …)` white coat (Carver grey hair `#8a8a86`) | expr dazed/shock/nervous, R temple, L cheek | EP16 |
Sets: lab/corridor/bedroom/play room (EP01-06), desert gate x=-500, ocean x=2000, endless store x=3000 + car park x=3600, taiga village x=4000 + Baikal shore x=4600, archive room x=5000 (EP15; bed corner + teddy bears EP16).
After every episode: add the new characters/sets here (one row each) + the main.js row above, so the next chat reuses them without reading code.
- Cover text: the cover font has no ● glyph (renders as boxes) — write the SCP number or words on covers instead.
- Appear/vanish of an entity: `op` opacity ramp over 3 frames + a 0.5 flash; leave 10 frames to fade out.
- Small props (a 33 cm bear) on a shelf get hidden inside the box rows — put them on the desk top (y 0.81) or the cabinet top (y 1.41) instead.
