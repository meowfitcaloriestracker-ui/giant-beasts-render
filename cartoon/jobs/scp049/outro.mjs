// outro.mjs <th|en> [voice.wav] [seconds]  -> outro_<lang>.mp4 (1080x1920, 30 fps, AAC) : mascot end card + "subscribe"
// The voice (e.g. the user's "ขอบคุณที่รับชม…" line) drives the mascot's mouth; a tada jingle + confetti pops play under it.
// Set the channel name with NAME="ประวัติศาสตร์ฮาๆ" (default) and colours with BG1/BG2.
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const [lang = 'th', voice = '', secArg] = process.argv.slice(2);
const dur = voice ? parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', voice]).toString()) + 0.6 : parseFloat(secArg || '3.2');
const N = Math.round(dur * 30); let amp = new Array(N).fill(0);
if (voice) { const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', voice, '-ac', '1', '-ar', '3000', '-f', 's16le', '-']); const s = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
  for (let f = 0; f < N; f++) { let e = 0; const a = Math.round((f / 30 - 0.15) * 3000); for (let i = a; i < a + 100; i++) if (i >= 0 && i < s.length) e += (s[i] / 32768) ** 2; amp[f] = Math.sqrt(e / 100); }
  const mx = Math.max(...amp) || 1; amp = amp.map((v) => Math.min(1, v / mx * 1.3)); }
const root = path.resolve('.'); const types = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(0);
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('console', (m) => { if (m.text().startsWith('ERR')) console.log(m.text()); });
await pg.goto(`http://localhost:${srv.address().port}/web/outro.html`); await pg.waitForFunction(() => window.ready);
await pg.evaluate((c) => { window.CFG = c; }, { lang, frames: N, amp, name: process.env.NAME || '', bg1: process.env.BG1, bg2: process.env.BG2, dark: !!process.env.DARK });
const dir = `outro_${lang}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
for (let f = 0; f < N; f++) { await pg.evaluate((f) => window.renderFrame(f), f); const d = await pg.evaluate(() => document.getElementById('c').toDataURL('image/jpeg', 0.93)); fs.writeFileSync(`${dir}/f${String(f).padStart(4, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')); }
await b.close(); srv.close();
// audio: jingle (sfxlib) + voice
const py = (() => { try { execFileSync('python3', ['-c', '1']); return 'python3'; } catch { return 'python'; } })();
execFileSync(py, ['-c', `import sfxlib as S, numpy as np\nb=np.zeros(int(${dur}*S.SR),np.float32)\nS.place(b,S.whoosh(0.5),0.0,0.5)\n${process.env.DARK ? 'S.place(b,S.sting(),0.6,0.35)\nS.place(b,S.creak(0.8),1.1,0.3)\nS.place(b,S.ding(),1.05,0.15)' : 'S.place(b,S.pop(),0.6,0.6)\nS.place(b,S.tada(),0.62,0.55)\nS.place(b,S.ding(),1.05,0.35)'}\nS.write('outro_jingle.wav',b)`]);
const args = ['-v', 'error', '-y', '-framerate', '30', '-i', `${dir}/f%04d.jpg`, '-i', 'outro_jingle.wav'];
if (voice) args.push('-i', voice);
args.push('-filter_complex', voice ? '[2:a]adelay=150|150,volume=1.0[v];[1:a]volume=0.5[j];[v][j]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5[a]' : '[1:a]volume=0.8,loudnorm=I=-14:TP=-1.5[a]',
  '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-t', String(dur), `outro_${lang}.mp4`);
execFileSync('ffmpeg', args); console.log(`outro_${lang}.mp4 ${dur.toFixed(2)} s`);
