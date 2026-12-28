"""python3 tts.py name : voices of name.lines.json (edge-tts), then name.vo.json with times and a loudness envelope for the lips."""
import asyncio, json, os, subprocess, sys
import numpy as np, edge_tts
n = sys.argv[1]; S = json.load(open(n + '.lines.json')); D = f'out/{n}-vo'; os.makedirs(D, exist_ok=True); R = 44100
async def one(i, l):
    v = S['cast'][l['who']]; f = f'{D}/{i:02d}'; key = json.dumps([v, l.get('say', l['text'])])
    if not (os.path.exists(f + '.key') and open(f + '.key').read() == key):
        for k in range(5):
            try: await edge_tts.Communicate(l.get('say', l['text']), v['voice'], rate=v.get('rate', '+0%'), pitch=v.get('pitch', '+0Hz'), proxy=os.environ.get('HTTPS_PROXY')).save(f + '.mp3'); break
            except Exception as e:
                if k == 4: raise
                await asyncio.sleep(2 + k)
        open(f + '.key', 'w').write(key)
    af = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-15'
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f + '.mp3', '-af', af, '-ar', str(R), '-ac', '1', '-f', 's16le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.int16) / 32768; x.astype('<f4').tofile(f + '.f32'); return x
async def main():
    t, out = S.get('start', .2), []
    for i, l in enumerate(S['lines']):
        x = await one(i, l); t += l.get('gap', .22); h = R // 30; e = np.array([np.sqrt((x[j:j + h] ** 2).mean()) for j in range(0, len(x), h)]); e = np.clip(e / (np.percentile(e, 92) + 1e-6), 0, 1)
        out.append({'who': l['who'], 'text': l['text'], 't': round(t, 3), 'd': round(len(x) / R, 3), 'env': [round(float(v), 2) for v in e], 'f': f'{D}/{i:02d}.f32'}); t += len(x) / R
    json.dump({'lines': out, 'end': t}, open(n + '.vo.json', 'w')); print(n, round(t, 1), 's', [o['t'] for o in out])
asyncio.run(main())
