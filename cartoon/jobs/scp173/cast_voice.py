# -*- coding: utf-8 -*-
"""cast_voice.py — multi-voice dialogue: every character gets its own voice, matched to age, gender and personality.
Runs on the user's PC (Python 3, ffmpeg on PATH; Thai/any = Gemini TTS with key.txt or gemini_key.txt; English = Edge TTS, pip install edge-tts).

Script (scripts/<name>.txt), one line per [NN] block; a "speaker:" prefix picks the voice, no prefix = narrator:
    [01]
    ไฟดับทั้งตึก | ตอนสามทุ่ม
    [02]
    แม่: ลูก | ไปหยิบไฟฉายในลิ้นชักหน่อย
    [03]
    น้องมิว: หนูกลัวความมืดค่ะแม่
    [04]
    ตา: ไม่ต้องกลัวนะหลาน | สมัยตาเด็ก ๆ ไม่มีไฟฟ้าใช้ทุกวันเลย
Cast (cast.json next to the script, or scripts/<name>.cast.json):  {"lang": "th", "cast": {"แม่": "mom", "น้องมิว": "girl", "ตา": "grandpa",
    "ลุงช่าง": {"preset": "man", "style": "grumpy repairman, short answers"}}}
    A value is a preset name, or an object: preset + any of voice / style / pitch (semitones) / tempo / fx / engine / edge_voice / rate.
Output: output/<name>/01.wav … (48 kHz mono, same format for every engine so lines.py can join them) + output/<name>/speakers.json.
Usage:  python cast_voice.py                 (all scripts/*.txt that have a cast)
        python cast_voice.py --demo th|en    (one sample line per preset -> output/_voices_<lang>/  to audition voices)
"""
import os, re, sys, json, glob, time, base64, wave, shutil, subprocess, urllib.request, urllib.error, asyncio
HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = ["gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts", "gemini-2.5-pro-preview-tts"]
# ---------------- voice presets (Gemini prebuilt voice + acting note; Edge voice for English) ----------------
# pitch = semitones after TTS (keeps speed), tempo = speed factor, fx = 'old' (slight tremble) | 'small' (thin, child-size) | ''
PRESETS = {
  "narrator": dict(voice="Puck", edge="en-US-AndrewMultilingualNeural", rate="+10%", style="an excited storyteller friend: lively, fast and fluent, playful emphasis on surprising facts and numbers"),
  "man":      dict(voice="Charon", edge="en-US-GuyNeural", style="a calm Thai man around 40, steady and down-to-earth"),
  "woman":    dict(voice="Kore", edge="en-US-JennyNeural", style="a confident Thai woman around 35, clear and practical"),
  "mom":      dict(voice="Sulafat", edge="en-US-JennyNeural", style="a warm, caring Thai mother around 40, gentle but a little worried"),
  "dad":      dict(voice="Iapetus", edge="en-US-GuyNeural", pitch=-1, style="a kind Thai father around 45, calm and reassuring, slightly deep"),
  "girl":     dict(voice="Leda", edge="en-US-AnaNeural", pitch=3, fx="small", style="a cheerful 7-year-old Thai girl: high, bright, a bit fast, childlike words, giggly"),
  "boy":      dict(voice="Laomedeia", edge="en-US-AnaNeural", edge_pitch="-6Hz", pitch=2, fx="small", style="a playful 8-year-old Thai boy: energetic, curious, a little cheeky, childlike"),
  "teen_boy": dict(voice="Fenrir", edge="en-US-BrianNeural", rate="+12%", pitch=-2, style="a 17-year-old Thai boy: casual, fast, a bit slangy and cocky, laughs easily"),
  "teen_girl":dict(voice="Zephyr", edge="en-US-AvaNeural", rate="+8%", style="a 16-year-old Thai girl: bright, chatty, expressive, slightly dramatic"),
  "grandpa":  dict(voice="Algenib", edge="en-GB-RyanNeural", edge_pitch="-12Hz", rate="-15%", tempo=1.0, pitch=-2, fx="old", style="a 75-year-old Thai grandfather: slow, gravelly, a bit breathy, wise and kind, pauses between phrases"),
  "grandma":  dict(voice="Gacrux", edge="en-US-JennyNeural", edge_pitch="-14Hz", rate="-18%", tempo=0.94, fx="old", style="a 75-year-old Thai grandmother: slow, soft, warm, slightly shaky voice, affectionate"),
  "villain":  dict(voice="Algieba", edge="en-US-ChristopherNeural", pitch=-2, style="a sly villain: low, smooth, slow, quietly menacing"),
  "soldier":  dict(voice="Alnilam", edge="en-US-GuyNeural", rate="+5%", style="a strict soldier: firm, loud, short commands"),
  "robot":    dict(voice="Schedar", edge="en-US-GuyNeural", fx="robot", style="a robot: flat, even, precise, no emotion"),
}
DEMO = {"th": "สวัสดีครับ วันนี้ไฟดับทั้งตึกเลย เราจะทำยังไงกันดี", "en": "Hi! The power just went out in the whole building. What do we do now?"}
DEMO_TH = {"girl": "หนูกลัวความมืดค่ะ แม่จ๋าเปิดไฟฉายให้หนูหน่อย", "boy": "เจ๋งไปเลย! ไฟดับแบบนี้ เล่นซ่อนหาได้ทั้งตึก", "teen_boy": "ไม่มีเน็ตก็จบแล้วพี่ แบตเหลือสิบเปอร์เซ็นต์เอง",
           "teen_girl": "ตายแล้ว! ไลฟ์ที่รอมาทั้งอาทิตย์ ดูไม่ได้แล้วเหรอ", "grandpa": "ไม่ต้องตกใจนะหลาน สมัยตาเด็ก ๆ ไม่มีไฟฟ้าใช้กันทุกวันหรอก",
           "grandma": "มาจุดเทียนกันลูก ยายเก็บไว้ในลิ้นชักตั้งเยอะ", "mom": "ลูก ไปหยิบไฟฉายในลิ้นชักหน่อยนะ แม่จะไปดูน้ำ", "dad": "ทุกคนใจเย็น ๆ เดี๋ยวพ่อลงไปถามนิติบุคคลเอง",
           "man": "ผมว่าไฟน่าจะดับทั้งเขตเลยนะ", "woman": "ฉันจดเบอร์ฉุกเฉินไว้แล้ว เดี๋ยวโทรถามให้", "villain": "ฮึ ฮึ ในความมืด ไม่มีใครเห็นฉันหรอก", "soldier": "ทุกคนอยู่ในบ้าน ห้ามออกมาหลังสองทุ่ม", "robot": "ระบบ ไฟฟ้า ขัดข้อง กำลัง ค้นหา ทาง แก้ไข"}
def log(m):
    print(m, flush=True)
    with open(os.path.join(HERE, "cast_log.txt"), "a", encoding="utf-8") as f: f.write(m + "\n")
def key():
    for p in ("key.txt", "gemini_key.txt", os.path.join("..", "TH_voice", "key.txt"), os.path.join("..", "TH_voice", "gemini_key.txt")):
        q = os.path.join(HERE, p)
        if os.path.exists(q) and open(q, encoding="utf-8").read().strip(): return open(q, encoding="utf-8").read().strip()
    return os.environ.get("GEMINI_API_KEY")
def ffmpeg():
    for c in (shutil.which("ffmpeg"), os.path.join(HERE, "..", "yt", "ffmpeg", "bin", "ffmpeg.exe")):
        if c and os.path.exists(c): return c
    sys.exit("ffmpeg not found (put it on PATH or in Downloads\\yt\\ffmpeg\\bin)")
def gemini(text, voice, style, lang):
    K = key()
    if not K: sys.exit("no Gemini key (key.txt)")
    note = f"Read the following {'Thai' if lang == 'th' else 'English'} line aloud as {style}. Act it naturally like a real person in a conversation, not like an announcer. Start speaking immediately."
    body = json.dumps({"contents": [{"parts": [{"text": note + "\n\n" + text}]}], "generationConfig": {"responseModalities": ["AUDIO"],
        "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}).encode()
    for a in range(6):
        for m in MODELS:
            try:
                r = urllib.request.urlopen(urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent", body,
                                           {"Content-Type": "application/json", "x-goog-api-key": K}), timeout=120)
                for p in json.loads(r.read())["candidates"][0]["content"]["parts"]:
                    if "inlineData" in p: return base64.b64decode(p["inlineData"]["data"]), 24000
            except urllib.error.HTTPError as e:
                msg = e.read().decode("utf-8", "ignore")[:200]; log(f"  {m} HTTP {e.code} {msg}")
                if e.code in (400, 401, 403) and re.search("API key|API_KEY|PERMISSION", msg): sys.exit("KEY ERROR")
            except Exception as e: log(f"  {m} {type(e).__name__} {e}")
        time.sleep(15 + 10 * a)
    return None, None
def edge(text, voice, rate, pitch, out_mp3):
    import edge_tts
    for a in range(5):
        try:
            asyncio.run(edge_tts.Communicate(text, voice, rate=rate or "+0%", pitch=pitch or "+0Hz").save(out_mp3))
            if os.path.getsize(out_mp3) > 1000: return True
        except Exception as e: log(f"  edge retry {a + 1}: {e}"); time.sleep(3 + 3 * a)
    return False
def finish(src, dst, c):
    """pitch / tempo / character fx, then 48 kHz mono wav (same format for every engine)."""
    p = float(c.get("pitch", 0)); t = float(c.get("tempo", 1)); fx = c.get("fx", ""); af = ["aresample=48000"]
    if p:
        k = 2 ** (p / 12); af += [f"asetrate=48000*{k:.4f}", "aresample=48000", f"atempo={1 / k:.4f}"]
    if t != 1: af.append(f"atempo={t:.3f}")
    if fx == "old": af += ["vibrato=f=5.5:d=0.12", "lowpass=f=6500"]
    if fx == "small": af += ["highpass=f=160", "equalizer=f=3000:t=q:w=1:g=3"]
    if fx == "robot": af += ["flanger=delay=3:depth=2:regen=40", "aecho=0.8:0.7:9:0.5"]
    af += ["aresample=48000", "silenceremove=start_periods=1:start_threshold=-45dB", "areverse", "silenceremove=start_periods=1:start_threshold=-45dB", "areverse", "apad=pad_dur=0.05"]
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", src, "-af", ",".join(af), "-ar", "48000", "-ac", "1", dst], check=True)
def resolve(name, cast):
    v = cast.get(name, "narrator")
    if isinstance(v, str): v = {"preset": v}
    c = dict(PRESETS.get(v.get("preset", "narrator"), PRESETS["narrator"])); c.update({k: x for k, x in v.items() if k != "preset"}); return c
def say(text, c, lang, out_wav):
    tmp = out_wav + (".tmp.mp3" if (c.get("engine") or ("edge" if lang == "en" else "gemini")) == "edge" else ".tmp.wav")
    engine = c.get("engine") or ("edge" if lang == "en" else "gemini")
    if engine == "edge":
        if not edge(text, c.get("edge_voice", c.get("edge")), c.get("rate"), c.get("edge_pitch"), tmp): return False
    else:
        pcm, sr = gemini(text, c["voice"], c["style"], lang)
        if not pcm: return False
        with wave.open(tmp, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm)
    finish(tmp, out_wav, c); os.remove(tmp); return True
def parse(path):
    L = [l.rstrip() for l in open(path, encoding="utf-8-sig")]; out = []
    for i, l in enumerate(L):
        if re.match(r"^\[\d+\]$", l.strip()):
            j = i + 1
            while j < len(L) and not L[j].strip(): j += 1
            if j < len(L): out.append(L[j].strip())
    return out
def split(line):
    m = re.match(r"^([^:：|]{1,24})\s*[:：]\s*(.+)$", line)
    return (m.group(1).strip(), m.group(2)) if m else ("narrator", line)
clean = lambda t: ", ".join(p.strip() for p in re.sub(r"\[[^\]]*\]", "", t).split("|") if p.strip())
def run_script(path):
    name = os.path.splitext(os.path.basename(path))[0]
    cj = next((p for p in (path[:-4] + ".cast.json", os.path.join(os.path.dirname(path), "cast.json")) if os.path.exists(p)), None)
    if not cj: return
    C = json.load(open(cj, encoding="utf-8")); lang = C.get("lang", "th"); cast = C.get("cast", {})
    od = os.path.join(HERE, "output", name); os.makedirs(od, exist_ok=True); spk = {}
    for k, line in enumerate(parse(path), 1):
        who, text = split(line); spk[f"{k:02d}"] = who; o = os.path.join(od, f"{k:02d}.wav")
        if os.path.exists(o) and os.path.getsize(o) > 2000 and k not in REDO: continue
        c = resolve(who, cast); log(f"[{name} {k:02d}] {who}: {clean(text)[:50]}")
        log("  ok" if say(clean(text), c, lang, o) else "  FAILED"); time.sleep(1)
    json.dump(spk, open(os.path.join(od, "speakers.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
def demo(lang):
    od = os.path.join(HERE, "output", f"_voices_{lang}"); os.makedirs(od, exist_ok=True)
    for n, c in PRESETS.items():
        o = os.path.join(od, f"{n}.wav")
        if os.path.exists(o): continue
        t = DEMO_TH.get(n, DEMO["th"]) if lang == "th" else DEMO["en"]
        log(f"[demo {lang}] {n}"); say(t, c, lang, o)
    gap = os.path.join(od, "_gap.wav"); subprocess.run([ffmpeg(), "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", "0.7", gap])
    lst = os.path.join(od, "_list.txt")
    with open(lst, "w", encoding="utf-8") as f:
        for n in PRESETS:
            if os.path.exists(os.path.join(od, f"{n}.wav")): f.write(f"file '{n}.wav'\nfile '_gap.wav'\n")
    subprocess.run([ffmpeg(), "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c:a", "pcm_s16le", os.path.join(od, f"ALL_{lang}.wav")])
REDO = set()
if __name__ == "__main__":
    if "--redo" in sys.argv: REDO = {int(x) for x in sys.argv[sys.argv.index("--redo") + 1].split(",")}   # e.g. --redo 4,6 regenerates those lines
    if "--demo" in sys.argv: demo(sys.argv[sys.argv.index("--demo") + 1])
    else:
        for f in sorted(glob.glob(os.path.join(HERE, "scripts", "*.txt"))): run_script(f)
    log("DONE")
