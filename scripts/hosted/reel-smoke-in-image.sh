#!/usr/bin/env bash
# Build reels with every transition style inside the hosted capture image, using this
# checkout's backend code and the image's own ffmpeg (owner report 2026-12-16: the Mac's
# ffmpeg accepted what the hosted one refused). Run before releasing any change to reel
# assembly, transitions, cards or the crest overlay.
#   scripts/hosted/reel-smoke-in-image.sh [image]   (default: the newest fm-app-capture image)
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
image="${1:-$(docker images fm-app-capture --format '{{.Repository}}:{{.Tag}}' | head -1)}"
[ -n "$image" ] || { echo "no fm-app-capture image found" >&2; exit 2; }
echo "image: $image ($(docker run --rm --entrypoint ffmpeg "$image" -version | head -1))"
docker run --rm --cpus 2 --network none --memory 2560m -e PYTHONPATH=/srv \
  -v "$root/backend/app:/srv/app:ro" \
  -v "$root/scripts/hosted/reel_smoke.py:/smoke/reel_smoke.py:ro" \
  -w /srv --entrypoint python "$image" /smoke/reel_smoke.py
