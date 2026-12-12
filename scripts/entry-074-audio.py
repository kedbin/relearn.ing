"""Rebuild the listening plates from the public preset take (NumPy + ffmpeg)."""
import json
from pathlib import Path
import struct
import subprocess
import wave
import zlib

import numpy as np

root = Path(__file__).resolve().parents[1]
assets = root / 'public/representations'
rate = 22050
pcm = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(assets / 'preset-plain.mp3'),
                               '-t', '1.72', '-ar', str(rate), '-ac', '1', '-f', 's16le', '-'])
samples = np.frombuffer(pcm, dtype='<i2').astype(float)
frequencies = np.fft.rfftfreq(len(samples), 1 / rate)


def mask(name, alpha):
    # White + alpha PNG is used solely as a CSS mask. Ink is supplied by the theme.
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    height, width = alpha.shape
    header = struct.pack('>IIBBBBB', width, height, 8, 4, 0, 0, 0)
    pixels = np.full((height, width, 2), 255, dtype=np.uint8)
    pixels[:, :, 1] = alpha
    rows = b''.join(b'\0' + row.tobytes() for row in pixels)
    (assets / name).write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
                                chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b''))


plates = []
for cutoff in [None, 2400, 600]:
    name = str(cutoff or 'full')
    spectrum = np.fft.rfft(samples)
    if cutoff:
        spectrum[frequencies > cutoff] = 0
    data = np.fft.irfft(spectrum, len(samples)).round()
    assert abs(data).max() < 32768
    with wave.open(str(assets / (name + '.wav')), 'wb') as target:
        target.setparams((1, 2, rate, 0, 'NONE', ''))
        target.writeframes(data.astype('<i2').tobytes())
    # One centred Hann window per column. Same dB and amplitude scales for all three.
    bins = np.lib.stride_tricks.sliding_window_view(np.pad(data, 256), 512)
    windows = bins[np.linspace(0, len(data)-1, 720).round().astype(int)]
    mags = abs(np.fft.rfft(windows * np.hanning(512)))[:, :187].T[::-1]
    if not cutoff:
        peak, amplitude = mags.max(), abs(data).max()
    db = 20 * np.log10(np.maximum(mags / peak, 1e-6))
    mask(name + '.png', (np.clip(1 + db / 68, 0, 1) * 255).round())
    wave_mask = np.zeros((120, 720))
    for i, section in enumerate(np.array_split(data, 720)):
        top, bottom = np.rint(59 - np.array([section.max(), section.min()]) / amplitude * 56).astype(int)
        wave_mask[max(0, top):bottom+1, i] = 255
    mask(name + '-wave.png', wave_mask)
    plates.append(dict(name=name, energy=round(100 * (data @ data) / (samples @ samples), 1)))
print(json.dumps(plates))
# Voice-switcher outlines: 110 successive peak amplitudes, normalized per clip.
traces = {}
for name in ['full', 'jane-plane', 'oliver-keys', 'oliver-plane']:
    with wave.open(str(assets / (name + '.wav')), 'rb') as clip:
        assert clip.getnchannels() == 1 and clip.getsampwidth() == 2
        data = np.frombuffer(clip.readframes(clip.getnframes()), '<i2').astype(float)
        peaks = [int(round(30 * abs(chunk).max() / abs(data).max()))
                 for chunk in np.array_split(data, 110)]
        traces[name] = dict(seconds=round(len(data) / clip.getframerate(), 2), peaks=peaks)
(root / 'src/components/representations/peaks.json').write_text(json.dumps(traces) + '\n')
