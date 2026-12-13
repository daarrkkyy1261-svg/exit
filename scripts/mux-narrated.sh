#!/usr/bin/env bash
# Concat the narration segments, then mux them under the recorded picture.
#   scripts/mux-narrated.sh /downloads/narration /downloads/video-narrated/out.mp4
set -euo pipefail
SEGDIR="${1:-/downloads/narration}"
OUTMP4="${2:-/downloads/video-narrated/exit-demo-narrated.mp4}"
WORK=$(mktemp -d)

i=0
: > "$WORK/list.txt"
for f in "$SEGDIR"/seg*.wav; do
  [ -f "$f" ] || continue
  i=$((i+1))
  printf "file '%s'\n" "$f" >> "$WORK/list.txt"
done
[ "$i" -gt 0 ] || { echo "no seg*.wav in $SEGDIR" >&2; exit 1; }
echo "concatenating $i narration segments"

ffmpeg -y -f concat -safe 0 -i "$WORK/list.txt" -c:a pcm_s16le "$WORK/narration.wav" 2>&1 | tail -1
ffmpeg -y -i "$WORK/narration.wav" -af "apad=pad_dur=2" -c:a aac -b:a 160k "$WORK/narration.m4a" 2>&1 | tail -1

WEBM=$(ls -t /downloads/video-narrated/*.webm | head -1)
echo "picture: $WEBM"
ffmpeg -y -i "$WEBM" -i "$WORK/narration.m4a" \
  -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p -movflags +faststart \
  -c:a aac -b:a 160k -shortest "$OUTMP4" 2>&1 | tail -1
ffprobe -v error -show_entries format=duration -show_entries stream=codec_type,codec_name -of default=noprint_wrappers=1 "$OUTMP4"
echo "wrote $OUTMP4"
