#!/usr/bin/env bash
# 把 make_frames.py 產生的分鏡幀合成 MP4（含淡入淡出轉場與背景音樂）。
# 同時適用 Linux（GitHub Actions）與 Windows Git Bash + 原生 ffmpeg。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FRAMES="$ROOT/output/frames"
OUT="$ROOT/output"
TMP="$OUT/.parts"
STAMP="$(date +%Y%m%d)"
FINAL="$OUT/reading-short-$STAMP.mp4"

# Git Bash 的 /c/... 路徑 Windows 原生 ffmpeg 讀不到，統一轉成 C:/... 形式。
to_native() {
  if command -v cygpath >/dev/null 2>&1; then
    cygpath -w "$1" | tr '\\' '/'
  else
    printf '%s' "$1"
  fi
}

if [ -n "${FFMPEG_BIN:-}" ]; then
  FF="$FFMPEG_BIN"
elif command -v ffmpeg >/dev/null 2>&1; then
  FF="$(command -v ffmpeg)"
elif python -c "import imageio_ffmpeg" >/dev/null 2>&1; then
  RAW_FF="$(python -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())')"
  if command -v cygpath >/dev/null 2>&1; then FF="$(cygpath -u "$RAW_FF")"; else FF="$RAW_FF"; fi
else
  echo "找不到 ffmpeg。請安裝 ffmpeg，或：python -m pip install imageio-ffmpeg" >&2
  exit 1
fi

if [ ! -f "$FRAMES/durations.json" ]; then
  echo "缺少 $FRAMES/durations.json，請先執行 make_frames.py" >&2
  exit 1
fi

mkdir -p "$TMP" "$OUT"
rm -f "$TMP"/*.mp4 "$TMP/list.txt"

PRESET="${PRESET:-medium}"

mapfile -t FRAME_FILES < <(ls "$FRAMES"/frame_*.png | sort)
mapfile -t DURATIONS < <(python -c '
import json,sys
d=json.load(open(sys.argv[1],encoding="utf-8"))
print("\n".join(str(x) for x in d))
' "$FRAMES/durations.json" | tr -d '\r')
DURATIONS=("${DURATIONS[@]%$'\r'}")

if [ "${#FRAME_FILES[@]}" -ne "${#DURATIONS[@]}" ]; then
  echo "幀數 (${#FRAME_FILES[@]}) 與時長數 (${#DURATIONS[@]}) 不一致" >&2
  exit 1
fi

echo "ffmpeg: $FF"
echo "分鏡: ${#FRAME_FILES[@]} 段"

for i in "${!FRAME_FILES[@]}"; do
  d="${DURATIONS[$i]%$'\r'}"
  fade_out=$(python -c 'import sys; print(max(0, float(sys.argv[1]) - 0.7))' "$d")
  part="$TMP/part_$(printf '%03d' "$i").mp4"
  "$FF" -y -loglevel error \
    -loop 1 -framerate 30 -i "$(to_native "${FRAME_FILES[$i]}")" \
    -t "$d" \
    -vf "scale=1920:1080,format=yuv420p,fade=t=in:st=0:d=0.7,fade=t=out:st=$fade_out:d=0.7" \
    -c:v libx264 -preset "$PRESET" -crf 20 -r 30 -pix_fmt yuv420p \
    "$(to_native "$part")"
  echo "file '$(to_native "$part")'" >> "$TMP/list.txt"
done

BGM=""
for c in "$ROOT/assets/bgm.wav" "$ROOT/assets/bgm.mp3"; do
  if [ -f "$c" ]; then BGM="$c"; break; fi
done

if [ -n "$BGM" ]; then
  echo "背景音樂: $BGM"
  "$FF" -y -loglevel error -f concat -safe 0 -i "$(to_native "$TMP/list.txt")" \
    -stream_loop -1 -i "$(to_native "$BGM")" \
    -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 128k -shortest \
    -movflags +faststart "$(to_native "$FINAL")"
else
  echo "未找到背景音樂，輸出無聲版本"
  "$FF" -y -loglevel error -f concat -safe 0 -i "$(to_native "$TMP/list.txt")" \
    -c:v copy -movflags +faststart "$(to_native "$FINAL")"
fi

rm -rf "$TMP"
echo "完成: $FINAL"
python -c "import os,sys; print('大小: %.2f MB' % (os.path.getsize(sys.argv[1])/1048576))" "$(to_native "$FINAL")"
