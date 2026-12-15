# Cartoon SCP episodes — quick map (read THIS, not main.js)

Newest job = full kit for the next episode: start with `bash cartoon/ep.sh new <slug> scp3008`.
Channel "เรื่องหลอนก่อนนอน / Bedtime Creeps". Delivered to PC: `Videos\เรื่องหลอนก่อนนอน\EPxx_<SCP>_<ชื่อไทย>\` (+ `ปก\`).
Episodes: EP01 173 · EP02 096 · EP03 682 · EP04 106 · EP05 049 · EP06 999 · EP07 939 · EP08 087 · EP09 035 · EP10 1471 · SP 682 vs 001 (คนดูขอ) · EP11 169 · EP12 3008.

## Fast pipeline (one call each, short output)
1. Write `voice-maker/scripts/th/<slug>_th.txt` + `scripts/en/<SLUG>_EN.txt` (12 lines `[01]`.., `|` pauses), add `"<slug>_th"` to config.json (copy `scp169_th` style) → `bash ep.sh voice <slug> <slug>_th <SLUG>_EN`. A SUSPECT line: `git rm` its file, push, dispatch `voice.yml` (push of output/ alone does not trigger).
2. `bash ep.sh new <slug> scp3008`, write `subs.json` (one chunk per `|`, `{yellow}` `[red]`, `/` break) → `bash ep.sh time ...`.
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

Helpers: `add(geo, mat, x,y,z, parent, {cast})`, `tbox(w,h,d,t)`, `rbox(w,h,d,r)`, `toon({color|map})`, `ctex(cv(w,h,fn), rx, ry)`, `glowHalo(parent,x,y,z,color,size,k,push)`, `FONT(px)`, `RNG(seed)`, `stripes`, `concrete(seed, base)`.

## story.js pattern (see jobs/scp3008/web/story.js, ~120 lines)
IDS = one shot per voice line; `c(l,k)` chunk start frame, `ls(l)` line start; LIGHTS presets (store/dark/fort/ext/dusk/lab/night); `JS()` = 3 jump scares [hook end, climax chunk, TOTAL-16]; `worldAt` returns the field set above (keep every old field, set unused ones off); `camKeys` per shot `K(f,pos,look,fov,roll)`; `actorsAt` cards via `romanFront` (expr: neutral nervous shock pained dazed; R/L arms: hang temple point; weapon:'flashlight', flash:true).

## Lessons
- Jump-scare head: distance ≥ 1.0 m, face plane in front of the head mesh (z +0.168), mouth opens with `mouth` 0..1; dim the spotlight during the scare.
- Close-ups of a light source: small halo (size ~1) or it washes the frame.
- A camera aimed at a walker must follow it (or start it inside the frame).
- Gemini TH: check lines >11 s or with an extra long pause → regenerate that one line.
- A render slice can fail on upload (BlobNotFound): `ep.sh wait` reruns failed jobs once.
