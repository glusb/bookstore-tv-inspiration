#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""為「未来书屋」抖音 / 小红书读书短视频產生 1080x1920 竖屏分镜帧与双平台封面。

內容來源：reading-video/data/books.json
輸出：reading-video/output/<期号>/frames/frame_000.png ...
      reading-video/output/<期号>/cover-douyin.png (1080x1920)
      reading-video/output/<期号>/cover-xiaohongshu.png (1080x1440)
"""
import itertools
import json
import math
import os
import sys
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    sys.exit("需要 Pillow：python -m pip install Pillow")

ROOT = Path(__file__).resolve().parents[1]
DATA_FILE = ROOT / "data" / "books.json"
OUT = ROOT / "output"

FONT_CANDIDATES = [
    "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/noto/NotoSerifCJK-Regular.ttc",
    "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
    "C:/Windows/Fonts/simsun.ttc",
    "C:/Windows/Fonts/msyh.ttc",
    "C:/Windows/Fonts/simhei.ttf",
    "/System/Library/Fonts/PingFang.ttc",
]
BOLD_CANDIDATES = [
    "C:/Windows/Fonts/msyhbd.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "C:/Windows/Fonts/simhei.ttf",
]


def pick_font(bold=False):
    pool = BOLD_CANDIDATES if bold else FONT_CANDIDATES
    for p in pool:
        if os.path.exists(p):
            return p
    return pick_font(False) if bold else sys.exit("找不到中文字体，请检查系统字体")


def hexrgb(s):
    s = s.lstrip("#")
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def rgba(s):
    inner = s[s.find("(") + 1:s.find(")")]
    p = [x.strip() for x in inner.split(",")]
    return (int(p[0]), int(p[1]), int(p[2]), float(p[3]))


def make_background(theme, w, h):
    sw, sh = 135, 240
    a, b = hexrgb(theme["bgA"]), hexrgb(theme["bgB"])
    glow = rgba(theme["glow"])
    small = Image.new("RGB", (sw, sh))
    px = small.load()
    for y in range(sh):
        v = y / max(1, sh - 1)
        for x in range(sw):
            u = x / max(1, sw - 1)
            t = min(1.0, 0.25 * u + 0.75 * v)
            base = [a[i] + (b[i] - a[i]) * t for i in range(3)]
            dx, dy = (u - 0.68) / 0.72, (v - 0.30) / 0.62
            g = math.exp(-(dx * dx + dy * dy) * 2.0) * glow[3]
            base = [base[i] + (glow[i] - base[i]) * g * 0.9 for i in range(3)]
            vig = 1.0 - 0.38 * max(0.0, (abs(u - 0.5) - 0.20)) ** 1.2
            px[x, y] = tuple(max(0, min(255, int(c * vig))) for c in base)
    resample = Image.Resampling.LANCZOS if hasattr(Image, "Resampling") else Image.LANCZOS
    return small.resize((w, h), resample).convert("RGBA")


def font(path, size):
    return ImageFont.truetype(path, size, index=0)


def text_w(d, s, f, sp):
    return sum(d.textlength(c, font=f) for c in s) + sp * max(0, len(s) - 1) if s else 0


def draw_spaced(d, xy, s, f, fill, sp=0, stroke=0, stroke_fill=None):
    x, y = xy
    for c in s:
        d.text((x, y), c, font=f, fill=fill,
               stroke_width=stroke, stroke_fill=stroke_fill or (0, 0, 0, 0))
        x += d.textlength(c, font=f) + sp
    return x


def draw_centered(d, cx, y, s, f, fill, sp=0, stroke=0, stroke_fill=None):
    draw_spaced(d, (cx - text_w(d, s, f, sp) / 2, y), s, f, fill, sp, stroke, stroke_fill)


PUNCT = "，。！？；：、）》」』”…"


def wrap(d, s, f, sp, max_w):
    """均衡折行：优先在标点处收行，避免把词拆开；标点切不开时再按字符均分。"""
    n = max(1, math.ceil(text_w(d, s, f, sp) / max_w))
    if n <= 1 or len(s) <= n:
        return [s]

    if n >= 2:
        cands = [i + 1 for i, c in enumerate(s[:-1]) if c in PUNCT]
        if len(cands) >= n - 1:
            best = None
            for combo in itertools.combinations(cands, n - 1):
                parts, prev = [], 0
                for c in combo:
                    parts.append(s[prev:c])
                    prev = c
                parts.append(s[prev:])
                widths = [text_w(d, p, f, sp) for p in parts]
                if min(widths) <= 0 or max(widths) > max_w * 1.02:
                    continue
                score = max(widths) + 0.35 * (max(widths) - min(widths))
                if best is None or score < best[0]:
                    best = (score, parts)
            if best:
                return best[1]

    per = math.ceil(len(s) / n)
    lines, i = [], 0
    while i < len(s) and len(lines) < n - 1:
        end = min(len(s), i + per)
        while end < len(s) and s[end] in PUNCT:
            end += 1
        while end > i + 1 and text_w(d, s[i:end], f, sp) > max_w:
            end -= 1
        lines.append(s[i:end])
        i = end
    lines.append(s[i:])
    return [l for l in lines if l]


INK = (246, 241, 230, 255)
MUTED = (246, 241, 230, 150)
FAINT = (246, 241, 230, 95)


def frame_base(data, ep, theme, fpath, fbold, page=""):
    img = make_background(theme, 1080, 1920)
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    accent = (*hexrgb(theme["accent"]), 255)
    acc_soft = (*hexrgb(theme["accent"]), 170)

    f_sm = font(fpath, 30)
    d.text((80, 205), data["account"]["name"], font=font(fbold, 34), fill=INK)
    if page:
        pw = text_w(d, page, f_sm, 6)
        d.text((1000 - pw, 208), page, font=f_sm, fill=MUTED)
    d.line([(80, 272), (1000, 272)], fill=FAINT, width=1)

    d.line([(80, 1600), (212, 1600)], fill=acc_soft, width=3)
    f_note = font(fpath, 26)
    d.text((80, 1650), "《" + ep["book"] + "》  " + ep["bookNote"], font=f_note, fill=MUTED)
    d.text((80, 1700), data["account"]["note"], font=font(fpath, 22), fill=FAINT)
    return img, layer, d, accent


def f_hook(data, ep, theme, fpath, fbold, page):
    img, layer, d, accent = frame_base(data, ep, theme, fpath, fbold, page)
    f_big = font(fbold, 84)
    lines = wrap(d, ep["hook"], f_big, 6, 900)
    lh = 140
    y = 820 - len(lines) * lh / 2
    for ln in lines:
        draw_centered(d, 540, y, ln, f_big, INK, 6)
        y += lh
    d.line([(470, y + 60), (610, y + 60)], fill=accent, width=3)
    f_tip = font(fpath, 28)
    draw_centered(d, 540, y + 100, "先别划走，这句话想说给你听", f_tip, MUTED, 8)
    return Image.alpha_composite(img, layer).convert("RGB")


def f_book(data, ep, theme, fpath, fbold, page):
    img, layer, d, accent = frame_base(data, ep, theme, fpath, fbold, page)
    f_lab = font(fpath, 32)
    draw_centered(d, 540, 720, ep["bookNote"], f_lab, accent, 12)
    f_big = font(fbold, 96)
    draw_centered(d, 540, 820, "《" + ep["book"] + "》", f_big, INK, 10)
    d.line([(390, 1000), (690, 1000)], fill=accent, width=2)
    f_sub = font(fpath, 34)
    draw_centered(d, 540, 1060, "读到这一页，我停了很久", f_sub, MUTED, 8)
    return Image.alpha_composite(img, layer).convert("RGB")


def f_line(data, ep, theme, fpath, fbold, page, idx, total, text):
    img, layer, d, accent = frame_base(data, ep, theme, fpath, fbold, page)
    f_idx = font(fpath, 30)
    draw_spaced(d, (80, 640), "%02d / %02d" % (idx + 1, total), f_idx, accent, 8)
    f_big = font(fpath, 64)
    lines = wrap(d, text, f_big, 4, 900)
    lh = 108
    y = 950 - len(lines) * lh / 2
    for ln in lines:
        draw_spaced(d, (90, y), ln, f_big, INK, 4)
        y += lh
    return Image.alpha_composite(img, layer).convert("RGB")


def f_quote(data, ep, theme, fpath, fbold, page):
    img, layer, d, accent = frame_base(data, ep, theme, fpath, fbold, page)
    f_mark = font(fbold, 150)
    d.text((80, 660), "“", font=f_mark, fill=(*hexrgb(theme["accent"]), 110))
    f_big = font(fbold, 72)
    lines = wrap(d, ep["quote"], f_big, 6, 880)
    lh = 116
    y = 900 - len(lines) * lh / 2
    for ln in lines:
        draw_centered(d, 540, y, ln, f_big, accent, 6)
        y += lh
    d.line([(450, y + 70), (630, y + 70)], fill=(*hexrgb(theme["accent"]), 170), width=2)
    return Image.alpha_composite(img, layer).convert("RGB")


def f_end(data, ep, theme, fpath, fbold, page):
    img, layer, d, accent = frame_base(data, ep, theme, fpath, fbold, page)
    f_name = font(fbold, 82)
    draw_centered(d, 540, 760, data["account"]["name"], f_name, INK, 20)
    f_slogan = font(fpath, 38)
    draw_centered(d, 540, 900, data["account"]["slogan"], f_slogan, accent, 10)
    d.line([(420, 1010), (660, 1010)], fill=(*hexrgb(theme["accent"]), 170), width=2)
    f_cta = font(fpath, 36)
    lines = wrap(d, ep["cta"], f_cta, 4, 880)
    y = 1100
    for ln in lines:
        draw_centered(d, 540, y, ln, f_cta, INK, 4)
        y += 62
    return Image.alpha_composite(img, layer).convert("RGB")


def scrim(im, d, y0, y1, strength=215, power=1.25):
    """在透明层上画自下而上的黑色渐变，保证压在人像上的文字可读。"""
    for i in range(y1 - y0):
        a = int(strength * ((i + 1) / (y1 - y0)) ** power)
        d.rectangle([0, y0 + i, 1080, y0 + i + 1], fill=(7, 9, 8, a))


def overlay_presenter(data, ep, theme, fpath, fbold, kind):
    """真人出镜整屏段的透明文字层：钩子 / 落版。"""
    im = Image.new("RGBA", (1080, 1920), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    accent = (*hexrgb(theme["accent"]), 255)

    d.text((1000 - text_w(d, data["account"]["name"], font(fbold, 32), 6), 196),
           data["account"]["name"], font=font(fbold, 32), fill=(246, 241, 230, 190))

    if kind == "hook":
        scrim(im, d, 980, 1920, 250, 0.75)
        f_big = font(fbold, 82)
        lines = wrap(d, ep["hook"], f_big, 6, 900)
        lh = 120
        y = 1360 - len(lines) * lh / 2
        for ln in lines:
            draw_centered(d, 540, y, ln, f_big, INK, 6, 3, (0, 0, 0, 130))
            y += lh
        d.line([(470, y + 40), (610, y + 40)], fill=accent, width=3)
        draw_centered(d, 540, y + 78, "先别划走，这句话想说给你听",
                      font(fpath, 28), INK, 8, 2, (0, 0, 0, 120))
    else:
        scrim(im, d, 900, 1920, 255, 0.65)
        draw_centered(d, 540, 1140, data["account"]["name"], font(fbold, 76), INK, 18, 3, (0, 0, 0, 120))
        draw_centered(d, 540, 1262, data["account"]["slogan"], font(fpath, 36), INK, 10, 2, (0, 0, 0, 140))
        d.line([(440, 1342), (640, 1342)], fill=(*hexrgb(theme["accent"]), 200), width=2)
        f_cta = font(fpath, 34)
        lines = wrap(d, ep["cta"], f_cta, 4, 860)
        y = 1382
        for ln in lines:
            draw_centered(d, 540, y, ln, f_cta, INK, 4, 2, (0, 0, 0, 140))
            y += 58
    return im


def pip_mask(w, h, r):
    """小窗圆角遮罩（白填充 = 不透明），供 ffmpeg alphamerge 使用。"""
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=255)
    return m


def make_cover(data, ep, theme, fpath, fbold, w, h, kind):
    img = make_background(theme, w, h)
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    accent = (*hexrgb(theme["accent"]), 255)
    cx = w / 2
    f_acc = font(fbold, 30)
    draw_centered(d, cx, h * 0.13, data["account"]["name"], f_acc, INK, 12)

    f_hook = font(fbold, 78 if kind == "douyin" else 72)
    maxw = w - 160
    lines = wrap(d, ep["hook"], f_hook, 4, maxw)
    lh = 118
    y = h * 0.40 - len(lines) * lh / 2
    for ln in lines:
        draw_centered(d, cx, y, ln, f_hook, INK, 4)
        y += lh

    d.line([(cx - 90, y + 46), (cx + 90, y + 46)], fill=accent, width=3)
    f_book = font(fpath, 34)
    draw_centered(d, cx, y + 86, "《" + ep["book"] + "》", f_book, accent, 6)
    f_note = font(fpath, 24)
    draw_centered(d, cx, h * 0.86, data["account"]["slogan"], f_note, MUTED, 8)
    return Image.alpha_composite(img, layer).convert("RGB")


def main():
    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    fpath, fbold = pick_font(False), pick_font(True)
    v = data["video"]
    themes = data["themes"]
    total_eps = len(data["episodes"])

    for ep in data["episodes"]:
        ep_dir = OUT / ep["id"]
        frames_dir = ep_dir / "frames"
        frames_dir.mkdir(parents=True, exist_ok=True)
        for old in frames_dir.glob("frame_*.png"):
            old.unlink()
        theme = themes.get(ep.get("theme"), themes["paper"])
        page = ep["id"] + " · 读后随笔"

        frames = [(f_hook(data, ep, theme, fpath, fbold, page), v["hookSeconds"])]
        frames.append((f_book(data, ep, theme, fpath, fbold, page), v["bookSeconds"]))
        for i, line in enumerate(ep["lines"]):
            frames.append((f_line(data, ep, theme, fpath, fbold, page, i, len(ep["lines"]), line), v["lineSeconds"]))
        frames.append((f_quote(data, ep, theme, fpath, fbold, page), v["quoteSeconds"]))
        frames.append((f_end(data, ep, theme, fpath, fbold, page), v["endSeconds"]))

        # 有旁白时，镜头时长跟随配音（保证画面与声音同步）
        durs = [d for _, d in frames]
        narr_file = ep_dir / "voice" / "narration.json"
        if narr_file.exists():
            segs = json.loads(narr_file.read_text(encoding="utf-8"))["segments"]
            if len(segs) == len(durs):
                durs = [s["seconds"] for s in segs]
            else:
                print("  ! %s 旁白 %d 段与分镜 %d 段不一致，沿用默认时长" % (ep["id"], len(segs), len(durs)))

        for i, (im, _) in enumerate(frames):
            im.save(frames_dir / ("frame_%03d.png" % i), "PNG", optimize=True)
        (frames_dir / "durations.json").write_text(
            json.dumps(durs, ensure_ascii=False), encoding="utf-8")

        # 真人出镜用：整屏文字层 + 圆角小窗遮罩
        overlay_presenter(data, ep, theme, fpath, fbold, "hook").save(
            frames_dir / "overlay_hook.png", "PNG", optimize=True)
        overlay_presenter(data, ep, theme, fpath, fbold, "end").save(
            frames_dir / "overlay_end.png", "PNG", optimize=True)
        pip = data["presenter"]["pip"]
        pip_mask(pip["w"], pip["h"], pip["radius"]).save(frames_dir / "pip_mask.png", "PNG")

        cd = data["cover"]["douyin"]
        cx = data["cover"]["xiaohongshu"]
        make_cover(data, ep, theme, fpath, fbold, cd["width"], cd["height"], "douyin").save(
            ep_dir / "cover-douyin.png", "PNG", optimize=True)
        make_cover(data, ep, theme, fpath, fbold, cx["width"], cx["height"], "xhs").save(
            ep_dir / "cover-xiaohongshu.png", "PNG", optimize=True)

        print("%s 《%s》: %d 帧, %.1f 秒, 封面 2 张" % (ep["id"], ep["book"], len(frames), sum(durs)))
    print("字体:", fpath, "| 共", total_eps, "期")


if __name__ == "__main__":
    main()
