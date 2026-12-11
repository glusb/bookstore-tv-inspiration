#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""书店电视背景音乐生成器。

产出的 6 段 WAV 均为 44100 Hz / 16 bit / 立体声 / 34 秒的无损 PCM，
是原创合成的中式禅意氛围音，不是任何商业曲目的录音。
每段的调式、根音、节奏、纹理与声场宽度都不同，避免听感雷同。

用法：
    python scripts/generate_music.py
    python scripts/generate_music.py --out D:/some/dir
"""

import argparse
import hashlib
import math
import os
import random
import wave
from array import array

SR = 44100
DUR = 34.0
N = int(SR * DUR)
FADE = int(SR * 1.5)
PEAK = 0.85

# 正弦查表 + 整数相位累加，避免逐帧调用 math.sin。
TABLE_BITS = 18
TSIZE = 1 << TABLE_BITS
TMASK = TSIZE - 1
SIN = array('f', (math.sin(2.0 * math.pi * i / TSIZE) for i in range(TSIZE)))


def inc(freq):
    """频率转整数相位增量。"""
    return int(round(freq * TSIZE / SR))


# 五声音阶（相对根音的频率比），各曲取不同调式。
SCALES = {
    'gong': (1.0, 9 / 8, 5 / 4, 3 / 2, 5 / 3),
    'shang': (1.0, 9 / 8, 4 / 3, 3 / 2, 16 / 9),
    'jue': (1.0, 6 / 5, 4 / 3, 3 / 2, 9 / 5),
    'zhi': (1.0, 9 / 8, 4 / 3, 3 / 2, 5 / 3),
    'yu': (1.0, 6 / 5, 4 / 3, 3 / 2, 9 / 5),
}

# 每段曲子的独立参数：根音、调式、拨弦间隔、衰减、泛音亮度、
# 噪声类型与强度、雨滴密度、鼓点强度、立体声宽度。
TRACKS = (
    dict(file='tea-zen.wav', label='茶禅', root=73.42, scale='gong',
         beat=4.2, decay=2.9, bright=0.28, noise=0.006, texture='air',
         rain=0.0, drum=0.0, width=0.28, seed=1011),
    dict(file='cloud-water.wav', label='云水禅心', root=87.31, scale='yu',
         beat=3.2, decay=3.2, bright=0.55, noise=0.032, texture='water',
         rain=0.0, drum=0.0, width=0.48, seed=2027),
    dict(file='rain-hills.wav', label='半山听雨', root=110.00, scale='jue',
         beat=2.6, decay=1.7, bright=0.42, noise=0.038, texture='rain',
         rain=0.65, drum=0.0, width=0.62, seed=3041),
    dict(file='mountain-rain.wav', label='新山新雨', root=98.00, scale='zhi',
         beat=2.0, decay=1.4, bright=0.50, noise=0.052, texture='rain',
         rain=1.00, drum=0.55, width=0.72, seed=4057),
    dict(file='clear-tea.wav', label='一杯清茶', root=65.41, scale='shang',
         beat=5.4, decay=3.6, bright=0.18, noise=0.003, texture='air',
         rain=0.0, drum=0.0, width=0.20, seed=5069),
    dict(file='soft-breeze.wav', label='清风徐来', root=82.41, scale='gong',
         beat=3.8, decay=3.1, bright=0.62, noise=0.048, texture='wind',
         rain=0.0, drum=0.0, width=0.85, seed=6089),
    dict(file='one-flower.wav', label='一花一世界', root=77.78, scale='zhi',
         beat=4.6, decay=3.4, bright=0.70, noise=0.009, texture='air',
         rain=0.0, drum=0.0, width=0.58, seed=7103),
)


def pan_gains(pan, width):
    """等功率声像；width 控制左右展开程度。"""
    p = max(-1.0, min(1.0, pan * width))
    theta = (p + 1.0) * math.pi / 4.0
    return math.cos(theta), math.sin(theta)


def build_notes(spec, rng):
    """预生成拨弦/长音事件，避免逐帧做随机决策。"""
    ratios = SCALES[spec['scale']]
    notes = []
    t = 1.0
    while t < DUR - 1.2:
        ratio = rng.choice(ratios)
        octave = rng.choice((2, 3, 3, 4))
        freq = spec['root'] * ratio * octave
        start = int(t * SR)
        dur = int(spec['decay'] * SR * rng.uniform(0.7, 1.15))
        amp = rng.uniform(0.10, 0.22)
        pan = rng.uniform(-0.85, 0.85)
        lg, rg = pan_gains(pan, spec['width'])
        notes.append((start, dur, inc(freq), amp, lg, rg, spec['bright']))
        t += spec['beat'] * rng.uniform(0.78, 1.28)
    notes.sort(key=lambda x: x[0])
    return notes


def build_rain(spec, rng):
    """把雨滴包络烘进逐帧数组，主循环里只做 O(1) 乘法。"""
    left = array('f', (0.0 for _ in range(N)))
    right = array('f', (0.0 for _ in range(N)))
    if spec['rain'] <= 0:
        return left, right
    t = 0.4
    density = spec['rain']
    while t < DUR - 0.2:
        start = int(t * SR)
        dur = int(SR * rng.uniform(0.045, 0.13))
        amp = rng.uniform(0.35, 1.0) * density
        pan = rng.uniform(-0.95, 0.95)
        lg, rg = pan_gains(pan, spec['width'])
        for j in range(dur):
            i = start + j
            if i >= N:
                break
            u = j / dur
            env = amp * (1.0 - u) ** 4
            left[i] += env * lg
            right[i] += env * rg
        t += rng.uniform(0.05, 0.20) / density
    return left, right


def build_drum(spec):
    """低频脉动包络，仅节奏较强的曲子使用。"""
    env = array('f', (0.0 for _ in range(N)))
    if spec['drum'] <= 0:
        return env
    period = 2.0
    t = 0.0
    while t < DUR - 0.2:
        start = int(t * SR)
        dur = int(SR * 0.55)
        for j in range(dur):
            i = start + j
            if i >= N:
                break
            u = j / dur
            env[i] += spec['drum'] * math.exp(-6.0 * u) * (1.0 - u)
        t += period
    return env


def render(spec):
    rng = random.Random(spec['seed'])
    notes = build_notes(spec, rng)
    rain_l, rain_r = build_rain(spec, rng)
    drum_env = build_drum(spec)

    left = array('f', (0.0 for _ in range(N)))
    right = array('f', (0.0 for _ in range(N)))

    # 低频持续音：两个略微失谐的分量，左右相位再错开一点形成宽度。
    root = spec['root'] * 0.5
    inc_l = inc(root)
    inc_r = inc(root * 1.004)
    phase_l = 0
    phase_r = TSIZE // 7
    lfo_inc = inc(0.07)
    lfo_phase = 0
    vib_inc = inc(4.6)

    # 噪声纹理的一阶低通状态，左右独立。
    lp_l = lp_r = 0.0
    alpha = {'air': 0.008, 'water': 0.035, 'rain': 0.22, 'wind': 0.012}[spec['texture']]
    wind_l = inc(0.09)
    wind_phase = 0
    wind_gain = 1.0 if spec['texture'] != 'wind' else 0.0

    note_pos = 0
    active = []

    for i in range(N):
        while note_pos < len(notes) and notes[note_pos][0] <= i:
            active.append([notes[note_pos], 0])
            note_pos += 1

        phase_l = (phase_l + inc_l) & TMASK
        phase_r = (phase_r + inc_r) & TMASK
        lfo_phase = (lfo_phase + lfo_inc) & TMASK
        lfo = SIN[lfo_phase]
        vib_phase = (lfo_phase * 3) & TMASK

        # 纹理噪声：白噪声减去低通分量得到偏高频的气声/雨声。
        white_l = rng.uniform(-1.0, 1.0)
        white_r = rng.uniform(-1.0, 1.0)
        lp_l += (white_l - lp_l) * alpha
        lp_r += (white_r - lp_r) * alpha
        hiss_l = white_l - lp_l
        hiss_r = white_r - lp_r

        if spec['texture'] == 'wind':
            wind_phase = (wind_phase + wind_l) & TMASK
            wind_gain = 0.35 + 0.65 * (0.5 + 0.5 * SIN[wind_phase])

        drone_amp = 0.20 * (0.72 + 0.28 * lfo)
        l = drone_amp * SIN[phase_l]
        r = drone_amp * SIN[phase_r]

        # 拨弦/长音：基频 + 两个锁相泛音，指数感的多项式包络。
        still = []
        for item, age in active:
            _, dur, ph_inc, amp, lg, rg, bright = item
            u = age / dur
            if u >= 1.0:
                continue
            ph = (ph_inc * age) & TMASK
            attack = min(1.0, u * 45.0)
            env = attack * (1.0 - u) ** 2
            wobble = int(1200 * SIN[vib_phase]) if bright > 0.55 else 0
            tone = (SIN[ph]
                    + bright * 0.45 * SIN[(ph * 2 + wobble) & TMASK]
                    + bright * 0.18 * SIN[(ph * 3) & TMASK])
            v = amp * env * tone
            l += v * lg
            r += v * rg
            still.append([item, age + 1])
        active = still

        tex = spec['noise'] * wind_gain
        l += tex * hiss_l + rain_l[i] * hiss_l * 0.30
        r += tex * hiss_r + rain_r[i] * hiss_r * 0.30

        if spec['drum'] > 0 and drum_env[i] > 0.0001:
            dph = (inc(52.0) * i) & TMASK
            pulse = drum_env[i] * SIN[dph] * 0.16
            l += pulse
            r += pulse * 0.92

        left[i] = l
        right[i] = r

    # 前馈式短延迟，给声音一点空间感（不使用反馈，避免增益累积）。
    d1 = int(0.173 * SR)
    d2 = int(0.241 * SR)
    for ch in (left, right):
        dry = ch[:]
        for i in range(N):
            wet = 0.0
            if i >= d1:
                wet += 0.18 * dry[i - d1]
            if i >= d2:
                wet += 0.11 * dry[i - d2]
            ch[i] = ch[i] * 0.90 + wet

    # 峰值归一化 + 首尾淡入淡出，保证循环接缝不爆音。
    peak = 0.0
    for i in range(N):
        a = abs(left[i])
        b = abs(right[i])
        if a > peak:
            peak = a
        if b > peak:
            peak = b
    scale = PEAK / peak if peak > 1e-9 else 1.0
    for i in range(N):
        if i < FADE:
            f = 0.5 - 0.5 * math.cos(math.pi * i / FADE)
        elif i > N - FADE:
            f = 0.5 - 0.5 * math.cos(math.pi * (N - 1 - i) / FADE)
        else:
            f = 1.0
        left[i] *= scale * f
        right[i] *= scale * f

    return left, right


def write_wav(path, left, right):
    frames = array('h', (0 for _ in range(2 * N)))
    for i in range(N):
        frames[2 * i] = int(left[i] * 32767)
        frames[2 * i + 1] = int(right[i] * 32767)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(frames.tobytes())
    return frames.tobytes()


def main():
    parser = argparse.ArgumentParser()
    default_out = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        'entry', 'src', 'main', 'resources', 'rawfile', 'inspiration', 'audio')
    parser.add_argument('--out', default=default_out, help='输出目录')
    args = parser.parse_args()
    os.makedirs(args.out, exist_ok=True)

    print('规格: 44100 Hz / 16 bit / 立体声 / %.0f 秒 / 无损 PCM' % DUR)
    for spec in TRACKS:
        left, right = render(spec)
        path = os.path.join(args.out, spec['file'])
        data = write_wav(path, left, right)
        digest = hashlib.sha256(data).hexdigest()[:12]
        print('%-22s %-6s %8d B  sha=%s' % (spec['file'], spec['label'], len(data) + 44, digest))
    print('输出目录: ' + args.out)


if __name__ == '__main__':
    main()
