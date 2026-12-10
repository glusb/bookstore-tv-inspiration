#!/usr/bin/env bash
# 把竖屏分镜帧批量合成 1080x1920 的抖音 / 小红书短视频（淡入淡出转场 + 背景音乐）。
# 同时适用 Linux（GitHub Actions）与 Windows Git Bash + 原生 ffmpeg。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/output"
STAMP="$(date +%Y%m%d)"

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
  echo "找不到 ffmpeg。请安装 ffmpeg，或：python -m pip install imageio-ffmpeg" >&2
  exit 1
fi

BGM=""
for c in "$ROOT/assets/bgm.wav" "$ROOT/assets/bgm.mp3"; do
  if [ -f "$c" ]; then BGM="$c"; break; fi
done

PRESET="${PRESET:-medium}"
W=1080
H=1920
COUNT=0

for ep_dir in "$OUT"/EP*/; do
  [ -d "$ep_dir/frames" ] || continue
  ep="$(basename "$ep_dir")"
  frames="$ep_dir/frames"
  tmp="$ep_dir/.parts"
  final="$ep_dir/future-bookstore-$ep.mp4"
  mkdir -p "$tmp"
  rm -f "$tmp"/*.mp4 "$tmp/list.txt"

  mapfile -t FILES < <(ls "$frames"/frame_*.png | sort)
  mapfile -t DURS < <(python -c '
import json,sys
d=json.load(open(sys.argv[1],encoding="utf-8"))
print("\n".join(str(x) for x in d))
' "$frames/durations.json" | tr -d '\r')
  DURS=("${DURS[@]%$'\r'}")

  if [ "${#FILES[@]}" -ne "${#DURS[@]}" ]; then
    echo "$ep: 帧数 (${#FILES[@]}) 与时长数 (${#DURS[@]}) 不一致，跳过" >&2
    continue
  fi

  echo "== $ep : ${#FILES[@]} 段 =="
  for i in "${!FILES[@]}"; do
    d="${DURS[$i]%$'\r'}"
    fade_out=$(python -c 'import sys; print(max(0, float(sys.argv[1]) - 0.55))' "$d")
    part="$tmp/part_$(printf '%03d' "$i").mp4"
    "$FF" -y -loglevel error \
      -loop 1 -framerate 30 -i "$(to_native "${FILES[$i]}")" \
      -t "$d" \
      -vf "scale=$W:$H,format=yuv420p,fade=t=in:st=0:d=0.55,fade=t=out:st=$fade_out:d=0.55" \
      -c:v libx264 -preset "$PRESET" -crf 20 -r 30 -pix_fmt yuv420p \
      "$(to_native "$part")"
    echo "file '$(to_native "$part")'" >> "$tmp/list.txt"
  done

  if [ -n "$BGM" ]; then
    "$FF" -y -loglevel error -f concat -safe 0 -i "$(to_native "$tmp/list.txt")" \
      -stream_loop -1 -i "$(to_native "$BGM")" \
      -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 128k -ar 44100 -shortest \
      -movflags +faststart "$(to_native "$final")"
  else
    "$FF" -y -loglevel error -f concat -safe 0 -i "$(to_native "$tmp/list.txt")" \
      -c:v copy -movflags +faststart "$(to_native "$final")"
  fi
  rm -f "$tmp"/*.mp4 "$tmp/list.txt"
  python -c "import os,sys; print('  %s  %.2f MB' % (os.path.basename(sys.argv[1]), os.path.getsize(sys.argv[1])/1048576))" "$(to_native "$final")"
  COUNT=$((COUNT + 1))
done

echo "完成，共生成 $COUNT 支竖屏短视频（$W x $H）"
