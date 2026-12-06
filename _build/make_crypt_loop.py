"""The Ossuary's ambiance, baked once: ossuary/crypt-loop.mp3 (run after changing ossuary/crypt.mp3).

From crypt.mp3 (the track from 1.848 s), takes 2 s to 56 s, fades its first and last 2 s in and out (equal power) and
lowers it to 15% of its own level. ossuary.js plays two copies of it, each starting 52 s after the other: the fade-out
of one and the fade-in of the next overlap into a seamless crossfade, with no computing in the page and no volume
needed (phones ignore an audio element's volume).
"""
import os, subprocess, sys
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FF = sys.argv[1] if len(sys.argv) > 1 else 'ffmpeg'
SR, FROM, A, B, XF, VOL = 48000, 1.848, 2.0, 56.0, 2.0, 0.15
raw = subprocess.run([FF, '-v', 'quiet', '-i', os.path.join(ROOT, 'ossuary', 'crypt.mp3'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                     capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32).reshape(-1, 2)
s0, L, X = round((A - FROM) * SR), round((B - A) * SR), round(XF * SR)
seg = x[s0:s0 + L].astype(np.float64).copy()
t = np.arange(X) / X
seg[:X] *= np.sin(t * np.pi / 2)[:, None]
seg[-X:] *= np.cos(t * np.pi / 2)[:, None]
seg *= VOL
# check the seam: the tail of one copy plus the head of the next must equal the track itself, faded
over = seg[-X:] + seg[:X]
print('length %.2f s, period %.2f s, peak %.3f, seam peak %.3f' % (L / SR, (L - X) / SR, np.abs(seg).max(), np.abs(over).max()))
out = os.path.join(ROOT, 'ossuary', 'crypt-loop.mp3')
subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '192k', out],
               input=seg.astype(np.float32).tobytes(), check=True)
print('wrote', out, os.path.getsize(out) // 1024, 'KB')
