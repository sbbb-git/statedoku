"""Sound of one world: every effect and bed is synthesised here, no sample, no licence."""
import json, sys, wave
import numpy as np
R = 44100
V = json.load(open(sys.argv[1])); n = int(R * V['dur']); mix = np.zeros(n + R * 3)
G = np.random.default_rng(3)
T = lambda d: np.arange(int(R * d)) / R
def lp(x, k):  # soft low-pass, moving average
    return np.convolve(x, np.ones(k) / k, 'same')
def bell(f, d=1.2, k=4): t = T(d); return (np.sin(2*np.pi*f*t) + .35*np.sin(2*np.pi*f*2.01*t) + .15*np.sin(2*np.pi*f*3.9*t)) * np.exp(-t*k)
def fx(k, f):
    if k == 'clack': t = T(.035); return .5 * G.normal(size=len(t)) * np.exp(-t*190) + .25*np.sin(2*np.pi*(f or 900)*t)*np.exp(-t*120)
    if k == 'pop': t = T(.13); return .5 * np.sin(2*np.pi*np.cumsum((f or 520)*(1+.9*np.exp(-t*45)))/R) * np.exp(-t*28)
    if k == 'tap': t = T(.05); return .35 * lp(G.normal(size=len(t)), 6) * np.exp(-t*110) * 2
    if k == 'whoosh': t = T(.5); return 1.5 * lp(G.normal(size=len(t)), 14) * np.sin(np.pi*t/.5)**2
    if k == 'thud': t = T(.5); return .95 * np.sin(2*np.pi*np.cumsum(45+110*np.exp(-t*28))/R) * np.exp(-t*8) + .3*lp(G.normal(size=len(t)), 10)*np.exp(-t*35)
    if k == 'scratch': d = (f or 300)/1000; t = T(d); return .28 * (G.normal(size=len(t)) - lp(G.normal(size=len(t)), 5)) * (.4+.6*np.abs(np.sin(2*np.pi*7*t))) * np.minimum(1, np.minimum(t, d-t)*30)
    if k == 'press': t = T(.22); return 1.1 * lp(G.normal(size=len(t)), 9) * np.exp(-t*22)
    if k == 'bong': return .32 * bell(f or 660, 1.8, 2.6)
    return .3 * bell(f or 880, 1.0, 5)
def put(x, t, g=1.0):
    i = int(t*R)
    if 0 <= i < len(mix): x = x[:len(mix)-i]; mix[i:i+len(x)] += g*x
for e in V['events']: put(fx(e['k'], e.get('f')), e['t'], e.get('g', 1))
bed = V.get('bed')
if bed:
    beat = 60/bed['bpm']; hz = lambda m: 440*2**((m-69)/12); i = 0
    while i*beat*4 < V['dur']:
        ch = bed['chords'][i % len(bed['chords'])]
        for m in ch:
            t = T(beat*4.2); env = np.minimum(1, t*bed.get('attack', 3)) * np.exp(-t*bed.get('decay', .5)); put(.05*(np.sin(2*np.pi*hz(m)*t)+.3*np.sin(2*np.pi*hz(m)*2*t))*env, i*beat*4)
        put(.13*np.sin(2*np.pi*hz(ch[0]-12)*T(beat*3.5))*np.exp(-T(beat*3.5)*1.2), i*beat*4)
        for j, s in enumerate(bed.get('arp', [])):
            if s is not None: put(.055*bell(hz(ch[s % len(ch)] + 12*(1+s//len(ch))), .8, 6), i*beat*4 + j*beat*4/len(bed['arp']))
        for j in bed.get('hat', []): put(.09*fx('tap', 0), (i*4+j)*beat)
        for j in bed.get('kick', []): put(.3*fx('thud', 0), (i*4+j)*beat)
        i += 1
import os
vo = sys.argv[1].replace('/out/', '/').replace('.json', '.vo.json')
if os.path.exists(vo):  # speech over the bed: the bed ducks under each line
    base = os.path.dirname(vo); duck = np.ones(len(mix)); sp = np.zeros(len(mix))
    for l in json.load(open(vo))['lines']:
        x = np.fromfile(os.path.join(base, l['f']), '<f4'); i = int(l['t'] * R); x = x[:len(mix) - i]; sp[i:i + len(x)] += x * 1.25; duck[max(0, i - R // 10):i + len(x) + R // 10] = .42
    mix = mix * lp(duck, 4001) + sp
mix = mix[:n]; mix *= .85/max(.85, np.abs(mix).max()); f = int(R*.35); mix[-f:] *= np.linspace(1, 0, f)
with wave.open(sys.argv[2], 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((mix*32000).astype(np.int16).tobytes())
