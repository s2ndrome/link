"""내장 BGM 3곡 만들기 (직접 작곡, 저작권 걱정 없음):  python3 tools/bgm.py   (numpy, ffmpeg 필요)
끊김 없이 반복되게 앞뒤에 이어지는 부분을 붙여 둠: 파일의 PAD 초부터 곡 길이만큼이 한 바퀴 (js/app.js 의 TUNES 와 같아야 함)"""
import pathlib, re, subprocess
import numpy as np
SR, PAD = 44100, .5
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets/bgm'
N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
midi = lambda s: 12 * (int(s[-1]) + 1) + N[s[0]] + s.count('#') - s[1:].count('b')
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
CH = {'': (0, 4, 7), 'm': (0, 3, 7), 'M7': (0, 4, 7, 11), 'm7': (0, 3, 7, 10), '7': (0, 4, 7, 10), '6': (0, 4, 7, 9)}
def chord(c):
    r, k = re.match(r'([A-G][#b]?)(.*)', c).groups(); root = midi(r + '3')
    return root, [root + i for i in CH[k]]
rng = np.random.default_rng(7)
t_ = lambda d: np.arange(int(d * SR)) / SR
def fade(x, a=.002, r=.02):
    n, m = int(a * SR), min(int(r * SR), len(x)); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
# ---- 악기 ----
def bell(m, d, v):      # 장난감 실로폰
    t, f = t_(max(d, .15) + .7), hz(m); return fade(v * (np.sin(2*np.pi*f*t) * np.exp(-t*5) + .35*np.sin(2*np.pi*f*3.93*t) * np.exp(-t*16) + .12*np.sin(2*np.pi*f*9.2*t) * np.exp(-t*40)))
def box(m, d, v):       # 오르골
    t, f = t_(1.7), hz(m); return fade(v * (np.sin(2*np.pi*f*t) * np.exp(-t*2.8) + .3*np.sin(2*np.pi*f*2.003*t) * np.exp(-t*4.5) + .18*np.sin(2*np.pi*f*5.4*t) * np.exp(-t*18)))
def chip(m, d, v):      # 게임기 소리 (배음을 줄인 25% 펄스)
    t, f = t_(d * .92 + .05), hz(m); ph = 2*np.pi*f*t + .05*np.sin(2*np.pi*5.8*t) * np.clip((t - .12)*6, 0, 1); x = np.zeros_like(t)
    for k in range(1, 12):
        if f*k < 9000: x += np.sin(np.pi*k*.25) / k * np.cos(k*ph)
    return fade(v * x * (.55 + .45*np.exp(-t*7)), .004, .05)
def flute(m, d, v):
    t, f = t_(d * .95 + .08), hz(m); ph = 2*np.pi*f*t + .09*np.sin(2*np.pi*5.2*t) * np.clip((t - .15)*5, 0, 1)
    return fade(v * (np.sin(ph) + .22*np.sin(2*ph) + .07*np.sin(3*ph)), .025, .08)
def bass(m, d, v):      # 통통 베이스
    t, f = t_(min(d, .5) + .12), hz(m); return fade(v * (np.sin(2*np.pi*f*t) + .4*np.sin(4*np.pi*f*t)*np.exp(-t*9) + .16*np.sin(6*np.pi*f*t)*np.exp(-t*14)) * np.exp(-t*4.2), .004, .06)
def pluck(m, d, v):     # 우쿨렐레 비슷한 반주
    t, f = t_(.42), hz(m); return fade(v * sum(np.sin(2*np.pi*f*k*t) / k**1.5 * np.exp(-t*(7 + 3*k)) for k in range(1, 7)))
def noise(d, k, v, lo=0):
    t = t_(d); x = rng.standard_normal(len(t)); X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1/SR); X[q < lo] = 0; X[q > 11000] = 0; return fade(v * np.fft.irfft(X, len(x)) * np.exp(-t*k), .001)
kick = lambda v: fade(v * np.sin(2*np.pi*(48*t_(.2) + 55*(1 - np.exp(-t_(.2)*38))/38*1.6)) * np.exp(-t_(.2)*17), .001)
wood = lambda m, v: fade(v * np.sin(2*np.pi*hz(m)*t_(.09)) * np.exp(-t_(.09)*55), .001)
def pop(v):             # 뾱!
    t = t_(.11); f = 420 + 900*(t/.11)**1.6; return fade(v * np.sin(2*np.pi*np.cumsum(f)/SR) * np.sin(np.pi*t/.11), .002)
def clap(v):
    x = noise(.16, 26, v, 900); return x
class Mix:
    def __init__(s, sec): s.n = round(sec*SR); s.b = np.zeros((2, s.n)); s.w = np.zeros((2, s.n))
    def add(s, x, at, pan=0, wet=.2):
        i = (int(round(at*SR)) + np.arange(len(x))) % s.n; l, r = np.cos((pan+1)*np.pi/4), np.sin((pan+1)*np.pi/4)
        for c, g in ((0, l), (1, r)): np.add.at(s.b[c], i, x*g); np.add.at(s.w[c], i, x*g*wet)
    def out(s):         # 울림도 끝에서 처음으로 이어지게
        t = t_(1.1)
        for c in (0, 1):
            ir = np.zeros(s.n); ir[:len(t)] = rng.standard_normal(len(t)) * np.exp(-t*6.5) * np.clip(t*60, 0, 1); R = np.fft.rfft(ir); q = np.fft.rfftfreq(s.n, 1/SR); R *= np.exp(-(q/5200)**2) * (q > 180); R /= np.sqrt((ir**2).sum())
            s.b[c] += .55*np.fft.irfft(np.fft.rfft(s.w[c]) * R, s.n)
        x = s.b - s.b.mean(1, keepdims=True); x /= np.sqrt((x**2).mean()) / .13; return np.tanh(x*1.05) / 1.05
def melody(txt, bar):
    out, p = [], 0
    for b in txt.split('|'):
        u = 0
        for w in b.split():
            n, d = w.split(':'); d = float(d); n != 'r' and out.append((p + u, midi(n), d)); u += d
        assert abs(u - bar) < 1e-6, (b, u); p += bar
    return out, p
def song(name, bpm, bar, chords, mel, lead, soft, swing, drums, waltz=False):
    u = 60/bpm/2; ev, tot = melody(mel, bar); assert len(chords) == tot/bar, (len(chords), tot/bar); m = Mix(tot*u)
    T = lambda p: (p + (swing if p % 2 == 1 else 0))*u
    for p, n, d in ev:
        sec = p // (bar*8) % 2
        m.add(lead(n, d*u, .34), T(p), -.08, .3); m.add(soft(n + 12 if n < 79 else n, d*u, .11), T(p), .3, .5)
        if d >= 2: m.add(soft(n - 12, d*u, .05), T(p), -.4, .4)
    for b, c in enumerate(chords):
        p0 = b*bar; parts = c.split('/') if '/' in c else [c, c] if not waltz else [c]
        if waltz:
            r, ns = chord(c); m.add(bass(r - 12 if r > 50 else r, u*2, .42), T(p0), 0, .05)
            for k in (2, 4):
                for j, n in enumerate(ns): m.add(pluck(n + 12, u, .075), T(p0 + k) + j*.006, -.3 + j*.25, .3)
        else:
            for h, c2 in enumerate(parts):
                r, ns = chord(c2); low = r - 12 if r > 50 else r; q = p0 + h*bar/2
                m.add(bass(low if h == 0 or len(set(parts)) > 1 else low + 7 - (12 if low + 7 > 52 else 0), u*1.6, .42), T(q), 0, .05)
                if swing == 0: m.add(bass(low + 12, u*.7, .2), T(q + 3), 0, .05)
                for k in (1, 3) if swing == 0 else (2,):
                    for j, n in enumerate(ns): m.add(pluck(n + 12, u, .07), T(q + k) + j*.007, -.35 + j*.25, .3)
            r, ns = chord(parts[0]); arp = [ns[i % len(ns)] + 24 + 12*(i // len(ns)) for i in (0, 1, 2, 3, 2, 1, 2, 3)]
            if b // 8 % 2: [m.add(box(n, u, .035), T(p0 + i), .5 if i % 2 else -.5, .6) for i, n in enumerate(arp)]
        drums(m, T, p0, b, len(chords))
    x = m.out(); n, e = x.shape[1], int(PAD*SR); x = np.concatenate([x[:, -e:], x, x[:, :e]], 1)
    raw = (np.clip(x.T, -1, 1)*32767).astype('<i2').tobytes(); OUT.mkdir(exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '112k', '-map_metadata', '-1', str(OUT / f'{name}.mp3')], input=raw, check=True)
    print(name, 'len', round(n/SR, 5), 'peak', round(abs(x).max(), 3), 'rms', round(float(np.sqrt((x**2).mean())), 3), (OUT / f'{name}.mp3').stat().st_size//1024, 'KB'); return x, u
def hop(m, T, p, b, n):
    for k in (0, 4): m.add(kick(.5), T(p + k), 0, .02)
    for k in (2, 6): m.add(clap(.1), T(p + k), .1, .25)
    for k in range(8): m.add(noise(.05, 70, .05 if k % 2 else .028, 5000), T(p + k), .35, .05)
    if b % 4 == 3: [m.add(wood(q, .16), T(p + k), -.4, .3) for k, q in ((5, 84), (6, 88), (7, 91))]
    if b % 8 == 7: m.add(pop(.22), T(p + 6), .2, .3)
def bossa(m, T, p, b, n):
    for k in (0, 3, 4, 7): m.add(kick(.38 if k % 4 == 0 else .2), T(p + k), 0, .02)
    for k in ((0, 3, 6) if b % 2 == 0 else (2, 4)): m.add(wood(86, .13), T(p + k), -.35, .3)
    for k in range(8): m.add(noise(.06, 55, .04 if k % 2 == 0 else .024, 4500), T(p + k), .35, .05)
    if b % 8 == 7: m.add(pop(.2), T(p + 7), .2, .3)
def tick(m, T, p, b, n):
    for k in (2, 4): m.add(noise(.05, 75, .035, 5000), T(p + k), .3, .1)
    if b % 8 == 7: [m.add(box(q, .1, .05), T(p + 2 + i*.5), -.4 + i*.12, .6) for i, q in enumerate((86, 90, 93, 98, 102))]
A = 'G5:1 E5:1 G5:1 E5:1 C6:2 G5:2|A5:1 E5:1 A5:1 E5:1 C6:2 A5:2|F5:1 A5:1 C6:1 A5:1 D6:2 C6:2|B5:1 D6:1 B5:1 G5:1 D5:2 r:2|G5:1 E5:1 G5:1 E5:1 C6:2 E6:2|D6:1 C6:1 A5:1 G5:1 A5:2 E5:2|F5:1 A5:1 C6:1 A5:1 B5:1 D6:1 B5:1 G5:1|C6:2 G5:1 E5:1 C6:2 r:2'
B = 'A5:3 C6:1 A5:2 F5:2|B5:3 D6:1 B5:2 G5:2|G5:1 B5:1 E6:2 D6:1 B5:1 G5:2|C6:1 B5:1 A5:2 E5:2 r:2|A5:1 r:1 A5:1 C6:1 F6:2 C6:2|B5:1 r:1 B5:1 D6:1 G6:2 D6:2|E6:1 D6:1 C6:1 G5:1 E5:1 G5:1 C6:1 E6:1|D6:2 B5:2 G5:1 A5:1 B5:1 r:1'
ca, cb = 'C Am F G C Am F/G C'.split(), 'F G Em Am F G C G'.split()
F = 'A5:2 C6:1 A5:1 r:1 G5:1 F5:2|A5:1 F5:1 r:1 D5:1 F5:2 A5:2|Bb5:2 D6:1 Bb5:1 r:1 A5:1 G5:2|E5:1 G5:1 Bb5:1 G5:1 C6:2 r:2|A5:2 C6:1 A5:1 r:1 G5:1 F5:2|A5:1 C6:1 r:1 D6:1 C6:2 A5:2|Bb5:1 A5:1 G5:1 Bb5:1 D6:2 Bb5:2|C6:2 Bb5:1 G5:1 E5:2 r:2|D6:3 F6:1 D6:2 Bb5:2|C6:3 E6:1 C6:2 A5:2|Bb5:1 D6:1 G5:1 Bb5:1 A5:2 G5:2|G5:1 C6:1 E6:1 C6:1 Bb5:2 G5:2|D6:1 r:1 D6:1 F6:1 D6:2 Bb5:2|C6:1 r:1 C6:1 E6:1 C6:2 A5:2|Bb5:1 A5:1 G5:1 D5:1 E5:1 G5:1 Bb5:1 C6:1|A5:1 C6:1 F6:2 r:4'
W1 = 'D5:2 G5:2 B5:2|B5:4 G5:2|E5:2 G5:2 C6:2|A5:4 r:2|D5:2 G5:2 B5:2|E6:2 D6:2 B5:2|C6:2 B5:2 A5:2|D6:4 r:2'
W2 = 'D6:2 B5:2 G5:2|E5:2 G5:2 B5:2|C6:1 B5:1 A5:2 G5:2|F#5:2 A5:2 D6:2|E6:2 C6:2 G5:2|F#6:2 D6:2 A5:2|G6:2 D6:2 B5:2|G5:4 r:2'
W3 = 'E6:4 D6:1 C6:1|D6:4 B5:2|C6:2 E6:2 C6:2|B5:4 G5:2|E6:1 D6:1 C6:2 E6:2|D6:1 C6:1 B5:2 D6:2|C6:2 A5:2 E5:2|F#5:1 G5:1 A5:2 D6:2'
if __name__ == '__main__':
    song('hop', 150, 8, ca + cb + ca, '|'.join((A, B, A)), chip, bell, 0, hop)
    song('dress', 124, 8, 'FM7 Dm7 Gm7 C7 FM7 Dm7 Gm7 C7 BbM7 Am7 Gm7 C7 BbM7 Am7 Gm7/C7 F6'.split(), F, flute, bell, .16, bossa)
    song('candy', 172, 6, 'G Em C D G Em Am D G Em C D C D G G C G Am Em C G Am D G Em C D C D G G'.split(), '|'.join((W1, W2, W3, W2)), box, chip, 0, tick, True)
