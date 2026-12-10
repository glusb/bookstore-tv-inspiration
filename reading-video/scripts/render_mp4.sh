#!/usr/bin/env bash
# 合成「未来书屋」竖屏读书短视频：旁白配音 + 真人出镜（整屏钩子/落版 + 圆角小窗）+ 背景音乐。
# 适用 Linux（GitHub Actions）与 Windows Git Bash + 原生 ffmpeg。
#
#   bash reading-video/scripts/render_mp4.sh              # 全部期
#   EPS="EP01" bash reading-video/scripts/render_mp4.sh   # 只出某一期
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/output"
W=1080
H=1920
PRESET="${PRESET:-medium}"
VOICE_GAIN="${VOICE_GAIN:-5dB}"
EPS="${EPS:-}"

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

# 读取 books.json 里的出镜与配乐参数
read -r PRESENTER PIP_W PIP_H PIP_X PIP_Y BGM_GAIN FULL_KINDS < <(python -c '
import json, sys
d = json.load(open(sys.argv[1], encoding="utf-8"))
p = d.get("presenter", {})
pip = p.get("pip", {})
print(p.get("file", "assets/presenter.mp4"),
      pip.get("w", 300), pip.get("h", 375), pip.get("x", 726), pip.get("y", 1150),
      d.get("voice", {}).get("bgmGain", 0.12),
      ",".join(p.get("fullSegments", ["hook", "cta"])))
' "$ROOT/data/books.json")
FULL_KINDS="${FULL_KINDS//$'\r'/}"   # Windows 下 python 输出可能带 CR
case "$PRESENTER" in
  /*) : ;;
  *) PRESENTER="$ROOT/$PRESENTER" ;;
esac
if [ ! -f "$PRESENTER" ]; then
  echo "缺少真人出镜素材：$PRESENTER（把竖屏口播片放进去即可）" >&2
  exit 1
fi

COUNT=0
if [ -n "$EPS" ]; then
  LIST="$EPS"
else
  LIST="$(cd "$OUT" && ls -d EP* 2>/dev/null || true)"
fi

for ep in $LIST; do
  ep_dir="$OUT/$ep"
  frames="$ep_dir/frames"
  [ -d "$frames" ] || continue
  voice="$ep_dir/voice"
  tmp="$ep_dir/.parts"
  final="$ep_dir/future-bookstore-$ep.mp4"
  mkdir -p "$tmp"

  mapfile -t DURS < <(python -c '
import json,sys
print("\n".join(str(x).strip() for x in json.load(open(sys.argv[1],encoding="utf-8"))))
' "$frames/durations.json" | tr -d '\r')
  DURS=("${DURS[@]%$'\r'}")

  KINDS=()
  AUDIOS=()
  if [ -f "$voice/narration.json" ]; then
    mapfile -t KINDS < <(python -c '
import json,sys
s=json.load(open(sys.argv[1],encoding="utf-8"))["segments"]
print("\n".join(x["kind"] for x in s))
' "$voice/narration.json" | tr -d '\r')
    mapfile -t AUDIOS < <(python -c '
import json,sys
s=json.load(open(sys.argv[1],encoding="utf-8"))["segments"]
print("\n".join(x["audio"] for x in s))
' "$voice/narration.json" | tr -d '\r')
  fi

  N=${#DURS[@]}
  if [ "${#KINDS[@]}" -ne "$N" ]; then
    KINDS=(); AUDIOS=()
  fi

  TOTAL=$(python -c 'import sys;print(round(sum(float(x) for x in sys.argv[1:]),3))' "${DURS[@]}")
  echo "== $ep : $N 段 / ${TOTAL}s / 旁白 ${#AUDIOS[@]} 段 =="
  : > "$tmp/list.txt"

  for ((i = 0; i < N; i++)); do
    d="${DURS[$i]%$'\r'}"
    kind="${KINDS[$i]:-card}"
    fade_out=$(python -c 'import sys;print(round(max(0,float(sys.argv[1])-0.45),3))' "$d")
    part="$tmp/part_$(printf '%03d' "$i").mp4"
    audio=""
    if [ "${#AUDIOS[@]}" -gt 0 ]; then
      audio="$voice/${AUDIOS[$i]%$'\r'}"
      [ -f "$audio" ] || audio=""
    fi

    is_full=0
    case ",$FULL_KINDS," in *",$kind,"*) is_full=1 ;; esac

    VENC=(-c:v libx264 -preset "$PRESET" -crf 20 -r 30 -pix_fmt yuv420p)
    AENC=(-c:a aac -b:a 160k -ar 44100 -ac 2)
    if [ "$is_full" = "1" ]; then
      # —— 真人出镜整屏：人像素材 + 透明文字层 ——
      if [ "$kind" = "hook" ]; then off=0.0; ov="$frames/overlay_hook.png"
      else off=3.4; ov="$frames/overlay_end.png"; fi
      IN=(-stream_loop -1 -ss "$off" -t "$d" -i "$(to_native "$PRESENTER")"
          -loop 1 -framerate 30 -i "$(to_native "$ov")")
      FC="[0:v]scale=$W:$H:force_original_aspect_ratio=increase,crop=$W:$H,scale=$W:$H,fps=30,setsar=1[bg];[bg][1:v]overlay=0:0,format=yuv420p,fade=t=in:st=0:d=0.35,fade=t=out:st=$fade_out:d=0.45[v]"
      AIDX=2
    else
      # —— 文字卡片 + 真人圆角小窗 ——
      poff=$(python -c 'import sys;print(round((int(sys.argv[1])*0.9)%4.4,2))' "$i")
      IN=(-loop 1 -framerate 30 -i "$(to_native "$frames/frame_$(printf '%03d' "$i").png")"
          -stream_loop -1 -ss "$poff" -t "$d" -i "$(to_native "$PRESENTER")"
          -loop 1 -i "$(to_native "$frames/pip_mask.png")")
      FC="[0:v]scale=$W:$H,setsar=1,fps=30[card];[1:v]scale=$PIP_W:$PIP_H:force_original_aspect_ratio=increase,crop=$PIP_W:$PIP_H,scale=$PIP_W:$PIP_H,fps=30,setsar=1[pp];[2:v]format=gray[mk];[pp][mk]alphamerge[pipa];[card][pipa]overlay=$PIP_X:$PIP_Y:shortest=0,format=yuv420p,fade=t=in:st=0:d=0.4,fade=t=out:st=$fade_out:d=0.45[v]"
      AIDX=3
    fi

    if [ -n "$audio" ]; then
      "$FF" -y -loglevel error "${IN[@]}" -i "$(to_native "$audio")" \
        -filter_complex "$FC;[${AIDX}:a]apad=whole_dur=$d,atrim=0:$d,asetpts=N/SR/TB[a]" \
        -map "[v]" -map "[a]" -t "$d" "${VENC[@]}" "${AENC[@]}" "$(to_native "$part")"
    else
      "$FF" -y -loglevel error "${IN[@]}" \
        -filter_complex "$FC" -map "[v]" -t "$d" "${VENC[@]}" "$(to_native "$part")"
    fi
    printf "file '%s'\n" "$(to_native "$part")" >> "$tmp/list.txt"
  done

  # 拼接 + 压入背景音乐（旁白保持原音量，BGM 走低音量并末尾淡出）
  if [ -n "$BGM" ] && [ -f "$voice/narration.json" ]; then
    bg_out=$(python -c 'import sys;print(round(max(0,float(sys.argv[1])-1.6),3))' "$TOTAL")
    "$FF" -y -loglevel error -f concat -safe 0 -i "$(to_native "$tmp/list.txt")" \
      -stream_loop -1 -i "$(to_native "$BGM")" \
      -filter_complex "[1:a]volume=$BGM_GAIN,afade=t=in:st=0:d=0.8,afade=t=out:st=$bg_out:d=1.6[bg];[0:a][bg]amix=inputs=2:duration=first:normalize=0,volume=${VOICE_GAIN},alimiter=limit=0.89[a]" \
      -map 0:v -map "[a]" -c:v libx264 -preset "$PRESET" -crf 20 -pix_fmt yuv420p -r 30 \
      -c:a aac -b:a 160k -ar 44100 -ac 2 -t "$TOTAL" -movflags +faststart "$(to_native "$final")"
  else
    "$FF" -y -loglevel error -f concat -safe 0 -i "$(to_native "$tmp/list.txt")" \
      -c:v libx264 -preset "$PRESET" -crf 20 -pix_fmt yuv420p -r 30 \
      -c:a aac -b:a 160k -ar 44100 -ac 2 -movflags +faststart "$(to_native "$final")"
  fi

  # 分段文件按固定序号覆盖写，不清理旧文件（避免批量删除触发安全拦截）
  python -c "import os,sys; print('  %s  %.2f MB' % (os.path.basename(sys.argv[1]), os.path.getsize(sys.argv[1])/1048576))" "$(to_native "$final")"
  COUNT=$((COUNT + 1))
done

echo "完成，共生成 $COUNT 支带配音与真人出镜的竖屏短片（$W x $H）"
