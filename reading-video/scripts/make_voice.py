#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""為「未来书屋」逐段生成中文旁白，并把每段时长写进 narration.json。

用法：
    python reading-video/scripts/make_voice.py            # 全部期
    python reading-video/scripts/make_voice.py EP01       # 指定期

输出：reading-video/output/<期号>/voice/seg_000.mp3 ...
      reading-video/output/<期号>/voice/narration.json
"""
import asyncio
import json
import re
import subprocess
import sys
from pathlib import Path

try:
    import edge_tts
except ImportError:
    sys.exit("需要 edge-tts：python -m pip install edge-tts")

ROOT = Path(__file__).resolve().parents[1]
DATA_FILE = ROOT / "data" / "books.json"
OUT = ROOT / "output"

# 每段旁白之后的留白（秒），让画面有呼吸
PAD = {"hook": 0.55, "book": 0.60, "line": 0.75, "quote": 0.80, "cta": 1.10}
# 每段最短时长（秒），避免语音太快时画面一闪而过
MIN = {"hook": 3.2, "book": 2.8, "line": 4.0, "quote": 3.6, "cta": 4.0}


def ffmpeg_bin():
    import os
    if os.environ.get("FFMPEG_BIN"):
        return os.environ["FFMPEG_BIN"]
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        return "ffmpeg"


def probe_seconds(path, ff):
    out = subprocess.run([ff, "-hide_banner", "-i", str(path)],
                         capture_output=True, text=True, encoding="utf-8", errors="ignore")
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", out.stderr)
    if not m:
        raise RuntimeError("无法读取音频时长: %s" % path)
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def seg_text(ep, kind, default):
    """允许用 <kind>Speak 覆盖朗读文本，画面仍用原文字（例如把 TA 读成“他”）。"""
    return ep.get(kind + "Speak") or default


def segments_of(ep):
    """返回 [(kind, text)]，顺序必须与 make_frames.py 生成分镜的顺序一致。"""
    segs = [("hook", seg_text(ep, "hook", ep["hook"])),
            ("book", ep.get("bookSpeak") or ("今天说一本书，《%s》。" % ep["book"]))]
    lines = ep.get("linesSpeak") or ep["lines"]
    for ln in lines:
        segs.append(("line", ln))
    segs.append(("quote", seg_text(ep, "quote", ep["quote"])))
    segs.append(("cta", seg_text(ep, "cta", ep["cta"])))
    return segs


async def synth(text, cfg, dest):
    kwargs = {}
    if cfg.get("rate"):
        kwargs["rate"] = cfg["rate"]
    if cfg.get("pitch"):
        kwargs["pitch"] = cfg["pitch"]
    if cfg.get("volume"):
        kwargs["volume"] = cfg["volume"]
    c = edge_tts.Communicate(text, cfg.get("name", "zh-CN-XiaoxiaoNeural"), **kwargs)
    await c.save(str(dest))


def main():
    only = {a.upper() for a in sys.argv[1:]}
    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    cfg = data.get("voice", {})
    ff = ffmpeg_bin()

    for ep in data["episodes"]:
        if only and ep["id"].upper() not in only:
            continue
        vdir = OUT / ep["id"] / "voice"
        vdir.mkdir(parents=True, exist_ok=True)
        for old in vdir.glob("seg_*.mp3"):
            old.unlink()

        rows = []
        total = 0.0
        for i, (kind, text) in enumerate(segments_of(ep)):
            dest = vdir / ("seg_%03d.mp3" % i)
            asyncio.run(synth(text, cfg, dest))
            raw = probe_seconds(dest, ff)
            sec = round(max(MIN.get(kind, 3.0), raw + PAD.get(kind, 0.6)), 2)
            rows.append({"i": i, "kind": kind, "text": text,
                         "audio": dest.name, "raw": round(raw, 2), "seconds": sec})
            total += sec
            print("  %s [%02d %-5s] %5.2fs  %s" % (ep["id"], i, kind, sec, text))

        (vdir / "narration.json").write_text(
            json.dumps({"voice": cfg.get("name"), "total": round(total, 2), "segments": rows},
                       ensure_ascii=False, indent=2), encoding="utf-8")
        print("%s 旁白完成：%d 段，合计 %.2f 秒" % (ep["id"], len(rows), total))


if __name__ == "__main__":
    main()
