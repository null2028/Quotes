#!/usr/bin/env python3
"""Extract the real paper mask and build the non-final warped-paper canvas."""
from pathlib import Path
import subprocess
import sys

ROOT = Path('/Volumes/Data/Quotes/docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-2')
SRC = Path('/Volumes/Data/Quotes/public/nen-giay/nen-rieng/b-manh.png')
FFMPEG = 'ffmpeg'
W, H = 2160, 3840
TW, TH = 1920, 2640
TX, TY = 120, 600
THRESHOLD = 94


def run(args, quiet=False):
    if quiet:
        subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    else:
        subprocess.run(args, check=True)


def raw_gray_small():
    p = subprocess.run([
        FFMPEG, '-v', 'error', '-i', str(SRC), '-vf', 'scale=216:384,format=gray',
        '-frames:v', '1', '-f', 'rawvideo', 'pipe:1'
    ], check=True, stdout=subprocess.PIPE)
    return p.stdout


def bounds_from_threshold(data):
    # Estimate the sheet bounds from thresholded row/column coverage at 1/10 scale;
    # pad by 12 source pixels so the physical deckled edge and nearby shadow survive.
    rows = []
    for y in range(384):
        row = data[y * 216:(y + 1) * 216]
        rows.append(sum(v >= THRESHOLD for v in row))
    active_y = [y for y, count in enumerate(rows) if count >= 120]
    if not active_y:
        raise RuntimeError('Could not find paper rows in threshold scan')
    y0, y1 = min(active_y), max(active_y)
    cols = []
    band = data[y0 * 216:(y1 + 1) * 216]
    band_h = y1 - y0 + 1
    for x in range(216):
        cols.append(sum(band[i * 216 + x] >= THRESHOLD for i in range(band_h)))
    active_x = [x for x, count in enumerate(cols) if count >= int(band_h * 0.60)]
    if not active_x:
        raise RuntimeError('Could not find paper columns in threshold scan')
    x0, x1 = min(active_x), max(active_x)
    # 216x384 scan is exactly 10x smaller than the source.
    left = max(0, x0 * 10 - 12)
    top = max(0, y0 * 10 - 12)
    right = min(W, (x1 + 1) * 10 + 12)
    bottom = min(H, (y1 + 1) * 10 + 12)
    return left, top, right - left, bottom - top


def main():
    if not SRC.exists():
        raise FileNotFoundError(SRC)
    x, y, cw, ch = bounds_from_threshold(raw_gray_small())
    print(f'paper crop estimate: x={x}, y={y}, w={cw}, h={ch}; threshold={THRESHOLD}/255')

    # Step 1: threshold the source luminance, then fill each paper scanline from
    # its leftmost to rightmost paper pixel. This retains real dark leaf shadows
    # on the sheet instead of punching holes through them. Tiny 3x3 closing
    # removes isolated edge gaps; row envelope retains the deckled outer contour.
    raw = subprocess.run([
        FFMPEG, '-v', 'error', '-i', str(SRC), '-vf', 'format=rgb24',
        '-frames:v', '1', '-f', 'rawvideo', 'pipe:1'
    ], check=True, stdout=subprocess.PIPE).stdout
    if len(raw) != W * H * 3:
        raise RuntimeError(f'Unexpected RGB byte count: {len(raw)}')
    mask = bytearray(W * H)
    for row_y in range(y, y + ch):
        row_start = row_y * W * 3
        lo = x + 2
        hi = x + cw - 2
        first = -1
        last = -1
        hits = 0
        for px in range(lo, hi):
            k = row_start + px * 3
            r, g, b = raw[k], raw[k + 1], raw[k + 2]
            luma = (77 * r + 150 * g + 29 * b) >> 8
            # Warm cream paper pixels; excludes green leaves and neutral white
            # blossom. Dark warm shadow pixels remain included by scanline fill.
            if luma >= 72 and r - g >= 2 and g - b >= 5:
                if first < 0:
                    first = px
                last = px
                hits += 1
        # A real paper row spans most of the measured sheet width. Requiring
        # broad coverage rejects isolated wood highlights and the flowers.
        if hits >= 1200 and first >= 0:
            a = max(x, first - 2)
            b = min(x + cw, last + 3)
            mask[row_start + a:row_start + b] = bytes([255]) * (b - a)
    pgm = ROOT / 'buoc-1-mask.pgm'
    pgm.write_bytes(f'P5\n{W} {H}\n255\n'.encode('ascii') + mask)
    # Encode as PNG, then apply a light 3x3 morphological close.
    run([FFMPEG, '-y', '-v', 'error', '-i', str(pgm), '-vf',
         'dilation=coordinates=255,erosion=coordinates=255,format=gray',
         '-frames:v', '1', str(ROOT / 'buoc-1-mat-na.png')], quiet=True)
    pgm.unlink()
    (ROOT / 'mat-na-giay.png').write_bytes((ROOT / 'buoc-1-mat-na.png').read_bytes())

    # Step 2: transform only the captured source region to the requested paper
    # footprint. Composite it over a temporary average wood color, not a final background.
    crop = f'crop={cw}:{ch}:{x}:{y}'
    src_filter = f'{crop},scale={TW}:{TH}:flags=lanczos,format=rgb24'
    mask_filter = f'{crop},scale={TW}:{TH}:flags=lanczos,format=gray'
    graph = (
        f'[0:v]{src_filter}[paper];'
        f'[1:v]{mask_filter}[alpha];'
        f'[paper][alpha]alphamerge[cut];'
        f'color=c=0x59432e:s={W}x{H}:r=1[bg];'
        f'[bg][cut]overlay=x={TX}:y={TY}:format=auto,format=rgb24[out]'
    )
    run([FFMPEG, '-y', '-v', 'error', '-i', str(SRC), '-i', str(ROOT / 'buoc-1-mat-na.png'),
         '-filter_complex', graph, '-map', '[out]', '-frames:v', '1',
         str(ROOT / 'buoc-2-canvas-tam.png')], quiet=True)

    # Keep the source preview as a named, clearly non-deliverable check artifact.
    preview = ROOT / 'source-preview.png'
    if preview.exists():
        preview.rename(ROOT / 'buoc-0-nguon-tham-chieu.png')

    p = ROOT / 'buoc-2-canvas-tam.png'
    run(['sips', '--embedProfile', '/System/Library/ColorSync/Profiles/sRGB Profile.icc', str(p)], quiet=True)
    print('step 1 and step 2 complete; no final cover backgrounds created')

if __name__ == '__main__':
    main()
