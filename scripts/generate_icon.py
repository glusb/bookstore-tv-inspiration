#!/usr/bin/env python3
"""生成一个不依赖第三方库的应用图标 PNG。

运行一次后，DevEco Studio 才能解析 app.json5 中的 $media:app_icon。
"""

from pathlib import Path
import struct
import zlib

SIZE = 512
OUTPUT = Path(__file__).resolve().parents[1] / "AppScope" / "resources" / "base" / "media" / "app_icon.png"


def clamp(value, low=0, high=255):
    return max(low, min(high, int(value)))


def mix(color_a, color_b, ratio):
    return tuple(round(a * (1 - ratio) + b * ratio) for a, b in zip(color_a, color_b))


def rounded_rect(x, y, left, top, right, bottom, radius):
    if x < left or x > right or y < top or y > bottom:
        return False
    center_x = min(max(x, left + radius), right - radius)
    center_y = min(max(y, top + radius), bottom - radius)
    return (x - center_x) ** 2 + (y - center_y) ** 2 <= radius ** 2


def png_chunk(tag, data):
    return (
        struct.pack(">I", len(data))
        + tag
        + data
        + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    )


def build_png(path):
    rows = []
    for y in range(SIZE):
        row = bytearray()
        for x in range(SIZE):
            ratio = (x + y) / (2 * SIZE)
            color = mix((17, 24, 39), (59, 34, 51), ratio)

            glow_distance = ((x - 256) ** 2 + (y - 214) ** 2) ** 0.5
            glow = max(0.0, 1 - glow_distance / 260) ** 2
            color = mix(color, (247, 201, 135), glow * 0.55)

            if rounded_rect(x, y, 112, 164, 400, 356, 28):
                page_ratio = abs(x - 256) / 144
                page_color = mix((252, 244, 226), (232, 216, 185), page_ratio)
                color = page_color
                if abs(x - 256) <= 3:
                    color = (196, 172, 132)
                elif y in range(190, 332) and (x - 150) % 34 < 2:
                    color = mix(color, (190, 168, 132), 0.45)

            if rounded_rect(x, y, 112, 164, 400, 356, 28) is False:
                border_distance = min(
                    abs(x - 112), abs(x - 400), abs(y - 164), abs(y - 356)
                )
                if border_distance <= 4 and 108 <= x <= 404 and 160 <= y <= 360:
                    color = (247, 201, 135)

            row.extend((clamp(color[0]), clamp(color[1]), clamp(color[2]), 255))
        rows.append(bytes(row))

    raw = b"".join(b"\x00" + row for row in rows)
    ihdr = struct.pack(">IIBBBBB", SIZE, SIZE, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", ihdr)
        + png_chunk(b"IDAT", zlib.compress(raw, 9))
        + png_chunk(b"IEND", b"")
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)
    print(f"已生成应用图标：{path}")


if __name__ == "__main__":
    build_png(OUTPUT)
