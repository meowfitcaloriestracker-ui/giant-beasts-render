#!/usr/bin/env bash
# One-command steps for a cartoon SCP / horror episode (token saver: each step prints only a short summary).
# Repos must be cloned at /home/claude/giant-beasts-render and /home/claude/voice-maker. Work dir: /home/claude/ep/<slug>
#   bash ep.sh voice  <slug> <th_script_name> <EN_SCRIPT_NAME>   push scripts already written in voice-maker/scripts, wait, print line lengths + suspect lines
#   bash ep.sh new    <slug> <base_job>                           copy base job (e.g. scp3008) to the work dir, link playwright, strip old audio/covers
#   bash ep.sh time   <slug> <th_script_name> <EN_SCRIPT_NAME>   copy voices -> lines.py, align.py, make_tm.py (needs subs.json)
#   bash ep.sh stills <slug> "f1,f2,..."                         540p stills + one contact sheet -> stills/sheet.jpg
#   bash ep.sh audio  <slug>                                      audio.py + mix.py (th, en), captions.py
#   bash ep.sh push   <slug> "<title>"                            job.json + copy into cartoon/jobs/<slug> + git push (starts the render)
#   bash ep.sh covers <slug> "f1,f2,f3"                          full-res cover frames -> stills/cov (+ copies tools/cover_th.py)
#   bash ep.sh wait   <slug>                                      poll the render quietly (rerun failed jobs once), download mp4 + qa to /home/claude/ep/rel/<slug>
set -e
REPO=/home/claude/giant-beasts-render; VM=/home/claude/voice-maker; EP=/home/claude/ep
GR=repos/meowfitcaloriestracker-ui/giant-beasts-render; GV=repos/meowfitcaloriestracker-ui/voice-maker
cmd=$1; slug=$2; W=$EP/$slug
case $cmd in
voice)
  cd $VM; git add -A; git commit -qm "voice $slug" || true; git -c push.negotiate=true push -q origin HEAD 2>/dev/null || true; sleep 15
  while [ "$(gh api $GV/actions/runs?per_page=1 --jq '.workflow_runs[0].status')" != completed ]; do sleep 30; done
  git pull -q
  for d in output/th/$3 output/en/$4; do for f in $d/*; do D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $f); S=$(stat -c%s $f)
    python3 -c "import sys;d=float('$D');s=int('$S');print('$f',round(d,2),'SUSPECT' if s<3000 or d>11 else '')"; done; done ;;
new)
  mkdir -p $EP; rm -rf $W; cp -r $REPO/cartoon/jobs/$3 $W; cd $W; rm -f mix_raw_*.wav cover_*.jpg; rm -rf out stills; mkdir -p out node_modules
  ln -sfn /opt/npm-tools/node_modules/playwright node_modules/playwright; ln -sfn /opt/npm-tools/node_modules/playwright-core node_modules/playwright-core
  python3 -c "import pythainlp" 2>/dev/null || pip install -q --break-system-packages pythainlp >/dev/null 2>&1; echo "ready $W" ;;
time)
  cd $W; rm -rf vo_th vo_en; mkdir vo_th vo_en; cp $VM/output/th/$3/* vo_th/; cp $VM/output/en/$4/* vo_en/
  python3 lines.py 2>&1 | grep -E "^(th|en) |WARN|fewer" ; python3 align.py 2>&1 | tail -2; python3 make_tm.py th ;;
stills)
  cd $W; rm -rf stills/s; RES=540 node render.mjs stills/s "$3" 2>&1 | grep -E "ERR|done"; python3 sheet.py stills/s stills/sheet.jpg 8 ;;
audio)
  cd $W; for L in th en; do MASTER=th python3 audio.py $L >/dev/null; MASTER=th python3 mix.py voice_$L.wav music.wav sfx.wav | grep -E "music|sfx"; mv mix_raw.wav mix_raw_$L.wav; done
  MASTER=th python3 captions.py ${slug^^} | tail -2 ;;
push)
  cd $W; U=${slug^^}; printf '{"title": "%s", "res": 1080, "langs": [{"lang": "th", "file": "%s_TH"}, {"lang": "en", "file": "%s_EN"}], "master": "th"}\n' "$3" $U $U > job.json
  D=$REPO/cartoon/jobs/$slug; rm -rf $D; mkdir -p $D
  tar --exclude=./node_modules --exclude=./stills --exclude=./frames --exclude=./vo_th --exclude=./vo_en --exclude='./voice_*.wav' --exclude=./music.wav --exclude=./sfx.wav --exclude='./_gap_*' --exclude=./cov -cf - . | tar -xf - -C $D
  cd $REPO; git add cartoon/jobs/$slug; git commit -qm "job $slug"; git -c push.negotiate=true push -q origin HEAD 2>/dev/null || true; echo pushed ;;
wait)
  sleep 20; id=$(gh api $GR/actions/runs?per_page=1 --jq '.workflow_runs[0].id'); tries=0
  while :; do st=$(gh api $GR/actions/runs/$id --jq '.status+" "+(.conclusion//"")')
    case "$st" in "completed success") break ;; "completed "*) [ $tries -ge 1 ] && { echo "FAILED $st"; exit 1; }; tries=1; gh api -X POST $GR/actions/runs/$id/rerun-failed-jobs >/dev/null; sleep 60 ;; *) sleep 120 ;; esac; done
  O=$EP/rel/$slug; mkdir -p $O; cd $O; tag=$(gh api "$GR/releases?per_page=5" --jq "[.[]|select(.tag_name|startswith(\"cartoon-$slug-\"))][0].tag_name")
  gh api $GR/releases/tags/$tag --jq '.assets[]|"\(.id) \(.name)"' | grep -E "mp4|qa_|jpg" | while read aid n; do gh api -H "Accept: application/octet-stream" $GR/releases/assets/$aid > $n; done
  for f in *.mp4; do echo "$f $(ffprobe -v error -show_entries format=duration -of csv=p=0 $f) s"; done ;;
covers)
  cd $W; rm -rf stills/cov; node render.mjs stills/cov "$3" 2>&1 | grep -E "ERR|done"; cp $REPO/cartoon/tools/cover_th.py . ; echo "frames in stills/cov; write cov/spec.json then: python3 cover_th.py cov/spec.json" ;;
*) sed -n 2,12p "$0" ;;
esac
