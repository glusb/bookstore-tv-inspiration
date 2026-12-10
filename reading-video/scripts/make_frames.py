#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""為「未來書店 · 讀書短片」產生 1920x1080 靜態分鏡幀。

內容來源：reading-video/data/books.json
輸出：reading-video/output/frames/frame_000.png ...
"""
import json
import math
import os
import sys
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont, ImageFilter
except ImportError:
    sys.exit("需要 Pillow：python -m pip install Pillow")

ROOT = Path(__file__).resolve().parents[1]
DATA_FILE = ROOT / "data" / "books.json"
OUT_DIR = ROOT / "output" / "frames"

FONT_CANDIDATES = [
    "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/noto/NotoSerifCJK-Regular.ttc",
    "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
    "C:/Windows/Fonts/simsun.ttc",
    "C:/Windows/Fonts/msyh.ttc",
    "C:/Windows/Fonts/msyhbd.ttc",
    "C:/Windows/Fonts/simhei.ttf",
    "/System/Library/Fonts/PingFang.ttc",
]


def pick_font():
    for p in FONT_CANDIDATES:
        if os.path.exists(p):
            return p
    sys.exit("找不到中文字體，請在 FONT_CANDIDATES 中加入本機字體路徑")


def hexrgb(s):
    s = s.lstrip("#")
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def rgba(s):
    s = s.strip()
    if s.startswith("rgba"):
        inner = s[s.find("(") + 1:s.find(")")]
        parts = [x.strip() for x in inner.split(",")]
        return (int(parts[0]), int(parts[1]), int(parts[2]), float(parts[3]))
    return (*hexrgb(s), 1.0)


def make_background(theme, w=1920, h=1080):
    """低解析度逐像素生成漸層與光暈，再放大，兼顧速度與平滑度。"""
    sw, sh = 240, 135
    a, b = hexrgb(theme["bgA"]), hexrgb(theme["bgB"])
    glow = rgba(theme["glow"])
    small = Image.new("RGB", (sw, sh))
    px = small.load()
    for y in range(sh):
        v = y / max(1, sh - 1)
        for x in range(sw):
            u = x / max(1, sw - 1)
            t = min(1.0, 0.35 * u + 0.65 * v)
            base = [a[i] + (b[i] - a[i]) * t for i in range(3)]
            dx, dy = (u - 0.72) / 0.62, (v - 0.18) / 0.52
            g = math.exp(-(dx * dx + dy * dy) * 2.1) * glow[3]
            base = [base[i] + (glow[i] - base[i]) * g * 0.85 for i in range(3)]
            vig = 1.0 - 0.42 * max(0.0, (abs(u - 0.5) - 0.22)) ** 1.2
            base = [c * vig for c in base]
            px[x, y] = tuple(max(0, min(255, int(c))) for c in base)
    img = small.resize((w, h), Image.Resampling.LANCZOS if hasattr(Image, "Resampling") else Image.LANCZOS)
    return img.convert("RGBA")


def font(path, size):
    return ImageFont.truetype(path, size, index=0)


def text_w(draw, s, fnt, spacing):
    if not s:
        return 0
    widths = [draw.textlength(ch, font=fnt) for ch in s]
    return sum(widths) + spacing * (len(s) - 1)


def draw_spaced(draw, xy, s, fnt, fill, spacing=0):
    x, y = xy
    for ch in s:
        draw.text((x, y), ch, font=fnt, fill=fill)
        x += draw.textlength(ch, font=fnt) + spacing
    return x


def draw_spaced_centered(draw, cx, y, s, fnt, fill, spacing=0):
    w = text_w(draw, s, fnt, spacing)
    draw_spaced(draw, (cx - w / 2, y), s, fnt, fill, spacing)


def wrap(draw, s, fnt, spacing, max_w):
    lines, cur = [], ""
    for ch in s:
        trial = cur + ch
        if text_w(draw, trial, fnt, spacing) > max_w and cur:
            lines.append(cur)
            cur = ch
        else:
            cur = trial
    if cur:
        lines.append(cur)
    return lines


def new_frame(theme):
    img = make_background(theme)
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    return img, layer


def add_common(layer, data, theme, fpath, page=None):
    d = ImageDraw.Draw(layer)
    ink = (246, 241, 230, 255)
    muted = (246, 241, 230, 150)
    accent = (*hexrgb(theme["accent"]), 255)
    f_small = font(fpath, 26)
    d.text((172, 92), data["brand"]["name"], font=f_small, fill=ink)
    ep = data["brand"].get("episode", "")
    w = text_w(d, ep, f_small, 8)
    d.text((1920 - 172 - w, 92), ep, font=f_small, fill=muted)
    d.line([(172, 1000), (172 + 132, 1000)], fill=accent, width=2)
    if page:
        f_pg = font(fpath, 22)
        pw = text_w(d, page, f_pg, 6)
        d.text((1920 - 172 - pw, 986), page, font=f_pg, fill=muted)


def render_intro(data, theme, fpath):
    img, layer = new_frame(theme)
    d = ImageDraw.Draw(layer)
    ink = (246, 241, 230, 255)
    accent = (*hexrgb(theme["accent"]), 255)
    f_big = font(fpath, 150)
    f_sub = font(fpath, 34)
    f_mark = font(fpath, 26)
    name = data["brand"]["name"]
    draw_spaced_centered(d, 960, 400, name, f_big, ink, 28)
    from datetime import date
    t = date.today().strftime("%Y.%m.%d")
    draw_spaced_centered(d, 960, 610, "讀 書 短 片   ·   " + t, f_sub, (246, 241, 230, 170), 14)
    mark = data["brand"].get("episode", "")
    draw_spaced_centered(d, 960, 720, mark, f_mark, accent, 10)
    return Image.alpha_composite(img, layer).convert("RGB")


def render_card(data, theme, card, fpath, i, total):
    img, layer = new_frame(theme)
    d = ImageDraw.Draw(layer)
    ink = (246, 241, 230, 255)
    muted = (246, 241, 230, 155)
    accent = (*hexrgb(theme["accent"]), 255)
    f_sec = font(fpath, 30)
    f_quote = font(fpath, 78)
    f_meta = font(fpath, 24)

    draw_spaced(d, (172, 330), card.get("section", ""), f_sec, accent, 16)

    lines = wrap(d, card["text"], f_quote, 6, 1576)
    lh = 132
    block_h = len(lines) * lh
    y0 = 500 - block_h / 2 + 60
    for k, line in enumerate(lines):
        draw_spaced(d, (172, y0 + k * lh), line, f_quote, ink, 6)

    meta_y = y0 + block_h + 76
    if card.get("book") or card.get("author"):
        b = "《" + card.get("book", "") + "》"
        if card.get("author"):
            b += "   " + card["author"]
        d.text((172, meta_y), b, font=f_meta, fill=ink)
        meta_y += 46
    d.text((172, meta_y), card.get("source", ""), font=f_meta, fill=muted)

    add_common(layer, data, theme, fpath, "%02d / %02d" % (i + 1, total))
    return Image.alpha_composite(img, layer).convert("RGB")


def render_outro(data, theme, fpath):
    img, layer = new_frame(theme)
    d = ImageDraw.Draw(layer)
    ink = (246, 241, 230, 255)
    accent = (*hexrgb(theme["accent"]), 255)
    f_q = font(fpath, 64)
    f_b = font(fpath, 44)
    lines = wrap(d, data["brand"]["tagline"], f_q, 10, 1576)
    y = 420
    for line in lines:
        draw_spaced(d, (172, y), line, f_q, ink, 10)
        y += 108
    draw_spaced_centered(d, 960, 700, data["brand"]["name"], f_b, accent, 22)
    add_common(layer, data, theme, fpath)
    return Image.alpha_composite(img, layer).convert("RGB")


def main():
    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    fpath = pick_font()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("frame_*.png"):
        old.unlink()
    themes = data["themes"]
    default_theme = themes.get(data.get("video", {}).get("theme", "forest"), themes["forest"])

    files = []
    files.append(render_intro(data, default_theme, fpath))
    total = len(data["cards"])
    for i, card in enumerate(data["cards"]):
        files.append(render_card(data, themes.get(card.get("theme"), default_theme), card, fpath, i, total))
    files.append(render_outro(data, default_theme, fpath))

    for i, im in enumerate(files):
        im.save(OUT_DIR / ("frame_%03d.png" % i), "PNG", optimize=True)

    # 供 shell 腳本讀取的分鏡時長清單（秒）
    v = data.get("video", {})
    durations = [v.get("introSeconds", 3.5)] + [v.get("cardSeconds", 6)] * total + [v.get("outroSeconds", 4)]
    (OUT_DIR / "durations.json").write_text(json.dumps(durations, ensure_ascii=False), encoding="utf-8")
    print("frames:", len(files), "font:", fpath)
    print("durations:", durations, "total:", sum(durations), "s")


if __name__ == "__main__":
    main()
