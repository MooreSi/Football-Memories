# 2040: first pictures of a new kit labelled by a model on the Mac

**Status:** Not built. The free reader failed; the one candidate left is a download of about 3 GB, for the owner to allow
**Sensitive:** no

Owner, 28 December 2026: "build 1-6". This is 5. The shirt reader starts a kit it has never seen from its own readings (spec 1880). The idea: a
general model reads the first shirts, once a person over several pictures, and the reader learns from those.

## What was tried

macOS's own text reader (Vision, accurate, no download) on 1,528 of the by-eye pictures, 7 kits, enlarged five times, then again cropped to the back:

| | Whole picture | Cropped to the back |
|---|---|---|
| Read right | 7 | 7 |
| Read wrong | 1 | 2 |
| Nothing read | 1,520 | 1,519 |
| People named (65 in the two exam parts, up to 16 pictures each) | 0 | 0 |

It reads a printed control number, small and blurred too, so the tool works; it does not take a number on a shirt for text. PARSeq as it comes had failed too
(spec 1750).

## What is left

`mlx-community/Qwen3.5-4B-MLX-4bit` (Hugging Face, Apache-2.0, about 3.06 GB) with `mlx-vlm` (MIT) in a trial folder on the MacBook. Nobody has published its
accuracy on small shirts. **Test:** the same 65 people, up to 8 pictures each. **Go** only if at least 95 in 100 of the people it names are right and it
names a third of them; then a whole kit kept out of the reader's teaching, with and without its labels.
