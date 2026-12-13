#!/usr/bin/env bash
# assemble.sh <lang> "<file title>"   (in the project folder, after frames/ are rendered on the MASTER voice)
# picks master frames for <lang> via remap.py, adds overlays.json cards, upscales to 1080x1920 (WIDE=1: 1920x1080), burns subs_<lang>.ass,
# mixes (mix.py: music & SFX at 50 % of voice), one loudness gain to -14 LUFS + -1 dBFS limiter, H.264 CRF 18, QA sheet.
set -e; L="$1"; T="$2"
PY=python3; $PY -c 1 2>/dev/null || PY=python
[ -f mix_raw_$L.wav ] || $PY mix.py voice_$L.wav music_$L.wav sfx_$L.wav --out mix_raw_$L.wav
$PY - "$L" <<'PYEOF'
import sys, json, os, shutil, remap
L = sys.argv[1]; tm = json.load(open('timings.json')); M = remap.master(tm); N = tm[L]['frames']; last = tm[M]['frames'] - 1; f = remap.l2m(tm, M, L)
d = f'frames_{L}'; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
for j in range(N):
    m = min(last, max(0, round(f(j / 30) * 30))); src = os.path.abspath(f'frames/f{m:04d}.jpg'); dst = f'{d}/f{j:04d}.jpg'
    try: os.symlink(src, dst)
    except OSError: shutil.copyfile(src, dst)      # Windows without symlink rights
print('mapped', N, 'frames for', L, '(master', M + ')')
PYEOF
if [ -f overlays.json ]; then $PY overlays.py "$L"; fi   # day badge, phone, calendar, notice board
SZ=1080:1920; [ -n "$WIDE" ] && SZ=1920:1080
I=$(ffmpeg -nostats -i mix_raw_$L.wav -af ebur128 -f null - 2>&1 | awk '/I:/{v=$2} END{print v}')
G=$($PY -c "print(round(-14-(${I:--23}),2))"); echo "mix ${I} LUFS -> gain ${G} dB"
ffmpeg -v error -y -i mix_raw_$L.wav -af "volume=${G}dB,alimiter=limit=0.891:level=false" -ar 48000 -ac 2 mix_$L.wav
mkdir -p out; F="out/$T.mp4"
ffmpeg -v error -y -framerate 30 -i frames_$L/f%04d.jpg -i mix_$L.wav -map 0:v:0 -map 1:a:0 \
  -vf "scale=$SZ:flags=lanczos,subtitles=subs_$L.ass:fontsdir=fonts" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart "$F"
O="outro_$L.mp4"
if [ -n "$WIDE" ] && [ -f "$O" ]; then   # vertical mascot card -> 16:9: sharp card centred on a blurred copy of itself
  ffmpeg -v error -y -i "$O" -filter_complex "[0:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,boxblur=30:3,eq=brightness=-0.08[bg];[0:v]scale=-2:1080[fg];[bg][fg]overlay=(W-w)/2:0,setsar=1[v]" -map "[v]" -map 0:a -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac "outro_${L}_wide.mp4"; O="outro_${L}_wide.mp4"; fi
if [ -f "$O" ]; then   # append the mascot end card
  ffmpeg -v error -y -i "$F" -i "$O" -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "${F%.mp4}_tmp.mp4" && mv "${F%.mp4}_tmp.mp4" "$F"; echo "outro appended"; fi
echo "--- QA $F"; ffprobe -v error -show_entries format=duration -of csv=p=0 "$F"
ffmpeg -i "$F" -vf "freezedetect=n=0.0005:d=0.4,blackdetect=d=0.05" -an -f null - 2>&1 | grep -E "freeze_start|freeze_dur|black_start" || echo "no freezes / black"
ffmpeg -i "$F" -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1
ffmpeg -v error -y -i "$F" -vf "fps=1,scale=180:-1,tile=10x8" -frames:v 1 "out/qa_$L.jpg"
