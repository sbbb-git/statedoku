#!/usr/bin/env node
// node render.cjs name [--sheet]   one world, name.html: frames piped to ffmpeg (or a 12-frame contact sheet)
const { chromium } = require('playwright'), { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const [name, flag] = process.argv.slice(2), FPS = 30, D = __dirname, OUT = path.join(D, 'out');
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let html = fs.readFileSync(path.join(D, name + '.html'), 'utf8');
  if (html.includes('{{MAP}}')) html = html.replace('{{MAP}}', () => fs.readFileSync(process.env.MAP_SVG, 'utf8'));
  html = html.replace('{{VO}}', () => 'window.VO=' + (fs.existsSync(path.join(D, name + '.vo.json')) ? fs.readFileSync(path.join(D, name + '.vo.json'), 'utf8') : 'null'));
  if (process.env.FETE) html += '<script src="fete.js"></script>';
  const tmp = path.join(D, `.tmp-${name}.html`); fs.writeFileSync(tmp, html);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('console', m => console.log(name, m.text())); p.on('pageerror', e => { console.error(name, e.message); process.exitCode = 1; });
  await p.goto('file://' + tmp); await p.evaluate(async () => { await Promise.all([...document.fonts].map(f => f.load())); if (window.init) window.init(); });
  const V = await p.evaluate(() => window.V); fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify(V));
  const shot = async t => { await p.evaluate(t => window.frame(t), t); return p.screenshot({ type: 'jpeg', quality: 92 }); };
  if (flag === '--sheet') {
    const dir = path.join(OUT, name + '-s'); fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < 12; i++) fs.writeFileSync(path.join(dir, String(i).padStart(2, '0') + '.jpg'), await shot(i === 0 ? 0.3 : V.dur * i / 11.3));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, '%02d.jpg'), '-vf', 'scale=300:-1,tile=6x2', path.join(OUT, name + '-sheet.jpg')]);
  } else {
    execFileSync('python3', [path.join(D, 'sound.py'), path.join(OUT, name + '.json'), path.join(OUT, name + '.wav')], { stdio: 'inherit' });
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', path.join(OUT, name + '.wav'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', path.join(OUT, name + '.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < Math.round(V.dur * FPS); i++) if (!ff.stdin.write(await shot(i / FPS))) await new Promise(r => ff.stdin.once('drain', r));
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
    console.log(name, V.dur.toFixed(1) + ' s', (fs.statSync(path.join(OUT, name + '.mp4')).size / 1e6).toFixed(1) + ' MB');
  }
  await b.close(); fs.unlinkSync(tmp);
})();
