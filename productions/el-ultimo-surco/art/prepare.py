"""Cut the selected Sunburst sheets, using the measured regions in source-sheet units."""
from pathlib import Path
import hashlib
import json
import sys

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parent
sys.path.insert(0, str(ART.parents[2] / 'tools'))
from cutout import save, trace

FULL = (0, 0, 1, 1)
LEFT = (0, 0, .465, 1)
RIGHT = (.47, 0, 1, 1)


def quadrants(split_x=.5, split_y=.47):
    return [(0, 0, split_x, split_y), (split_x, 0, 1, split_y),
            (0, split_y, split_x, 1), (split_x, split_y, 1, 1)]


def main():
    cut = ART / 'cut'
    cut.mkdir(exist_ok=True)
    regions = {}
    for actor in ['tomas', 'ines']:
        regions[f'{actor}-core'] = {f'{actor}-head': LEFT}
        if actor == 'tomas':
            regions[f'{actor}-core'][f'{actor}-body'] = RIGHT
        regions[f'{actor}-arms'] = dict(zip((f'{actor}-{part}' for part in ['armA', 'armB', 'foreA', 'foreB']), quadrants()))
        regions[f'{actor}-legs'] = dict(zip((f'{actor}-{part}' for part in ['thighA', 'thighB', 'shinA', 'shinB']), quadrants()))
    regions['ines-torso'] = {'ines-body': FULL}
    regions['mora-core'] = {'mora-head': (0, 0, .39, 1), 'mora-body': (.39, 0, 1, 1)}
    regions['mora-front'] = dict(zip(['mora-armA', 'mora-armB', 'mora-foreA', 'mora-foreB'], quadrants(.5, .48)))
    regions['mora-hind'] = dict(zip(['mora-thighA', 'mora-thighB', 'mora-shinA', 'mora-shinB'], quadrants(.5, .51)))
    regions['buyer'] = {'buyer-body': (.38, 0, 1, 1), 'buyer-armB': (0, 0, .38, .49), 'buyer-foreB': (0, .49, .38, 1)}
    regions['barn'] = {'wall': (0, .155, .48, .65), 'roof': (.48, 0, 1, .59), 'beam': (0, .66, .52, 1), 'gate': (.52, .59, 1, 1)}
    regions['tools'] = dict(zip(['plough', 'bucket', 'padding', 'collar'], quadrants(.55, .48)))
    regions['goods'] = dict(zip(['table', 'chair', 'sack', 'wheat'], quadrants(.53, .51)))
    regions['wagon'] = dict(zip(['wagon-bed', 'wheel', 'handcart-bed', 'ramp'], quadrants(.51, .54)))
    regions['rent'] = {'key': (0, 0, .625, .655), 'purse': (.625, 0, 1, .51), 'hammer': (0, .646, 1, 1)}
    for name in ['ines-child', 'olive', 'hills-dusk', 'ground', 'market', 'poster']:
        regions[name] = {name: FULL}

    meta = {}
    for sheet, items in regions.items():
        source = ART / 'src' / f'{sheet}.png'
        with Image.open(source) as im:
            rgba = np.array(im.convert('RGBA'))
        height, width = rgba.shape[:2]
        for name, bounds in items.items():
            x0, y0, x1, y1 = [round(v * side) for v, side in zip(bounds, [width, height, width, height])]
            ys, xs = np.where(rgba[y0:y1, x0:x1, 3] > 32)
            if xs.size == 0:
                raise ValueError(f'No artwork inside {sheet}/{name}')
            left, top = max(x0, x0 + int(xs.min()) - 4), max(y0, y0 + int(ys.min()) - 4)
            right, bottom = min(x1, x0 + int(xs.max()) + 5), min(y1, y0 + int(ys.max()) + 5)
            cropped = rgba[top:bottom, left:right]
            file = cut / f'{name}.webp'
            w, h = save(cropped, str(file), 1200)
            shapes = trace(cropped[..., 3]) if name != 'poster' else []
            if not shapes and name != 'poster':
                raise ValueError(f'No cut outline for {name}')
            meta[name] = {'file': file.name, 'normal': f'{name}-n.webp', 'w': w, 'h': h, 'aspect': w / h,
                          'box': [left/width, top/height, right/width, bottom/height], 'sheet': sheet, 'shapes': shapes}
        path = ART / 'receipts' / f'{sheet}.json'
        receipt = json.loads(path.read_text(encoding='utf-8'))
        assert hashlib.sha256(source.read_bytes()).hexdigest() == receipt['raw_sha256'], sheet
        receipt['cut_files'] = {meta[name]['file']: hashlib.sha256((cut / meta[name]['file']).read_bytes()).hexdigest() for name in items}
        path.write_text(json.dumps(receipt, indent=2) + '\n', encoding='utf-8')
    (cut / 'index.json').write_text(json.dumps(meta, separators=(',', ':')) + '\n', encoding='utf-8')
    print('Cut', len(meta), 'painted pieces from', len(regions), 'selected sheets')


if __name__ == '__main__':
    main()
