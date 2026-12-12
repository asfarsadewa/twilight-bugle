"""Generate the source sheets for Show XVII with the project's Sunburst CLI.

Run the key-art prompt first. The sheets reuse that image as the look and cast reference.
Pass sheet names to regenerate missing individual sheets after review.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys

from PIL import Image

ART = Path(__file__).resolve().parent
CLI = Path.home() / '.codex/skills/.system/imagegen/scripts/image_gen.py'
MODEL = 'gpt-image-2.6-sunburst'
KEY = ART / 'key-art.png'
LOOK = (
    'Image 1 is the style and identity reference. Use dry tempera, black ink and fine engraved lines on straw-colored '
    'card like the Spanish farm marionettes in Image 1. Match the dry earth, rubbed ochre, faded indigo, brick red '
    'and oxidized olive. Flat painted patterns and beautiful readable faces. Even neutral light, sharp cut paper edges '
    'and real transparent alpha for cutouts. No cast shadows, stands, wires, strings, labels, writing, ruler, checkerboard, '
    'frames or scenic elements outside the requested pieces.'
)
TOMAS = ('Tomás from Image 1, a lean Spanish farmer in his late forties, close-cut charcoal grey hair, small moustache, '
         'ivory collarless linen work shirt, dark waistcoat, russet neckerchief, patched charcoal trousers, dark ankle boots')
INES = ('Inés from Image 1, adult Spanish farm worker, oval face, black braid tied at her nape and faded brick red kerchief, '
        'ivory work blouse with stitched cuffs, plain faded indigo skirt, indigo stockings, worn brown lace-up boots')
MORA = ('Mora from Image 1, an old dappled bay mare, black mane, dark tail and lower legs, off-white narrow blaze. '
        'Preserve the brown painted hide and her patient tired eyes')
CORE = ('Exactly two completely separate card pieces at the same scale, viewed three quarters from the front facing toward the RIGHT. '
        'Head at left with face and a short bare neck down to the base of the throat, no clothing on that neck. At right a headless '
        'armless torso, neck opening at the collar line, from shoulders to upper thighs. The body stops at the crotch or hem. '
        'Shoulder pins and neck edge readable. Leave a wide clear vertical gap. Fill the sheet; nothing touches the edges.')
ARMS = ('Exactly four detached arm segments, laid vertically with a wide empty cross-shaped gutter between the four quadrants, '
        'at the same scale. Top left upper LEFT arm, top right upper RIGHT arm, both shoulder to elbow, in linen work sleeves. '
        'Bottom left LEFT forearm, bottom right RIGHT forearm, both rounded split-pin elbow cap to natural slightly curled bare hand. '
        'Viewed three quarters from the front. Palm tips point down and both thumbs face inward when assembled. One hand and '
        'five fingers per forearm, no duplicate fingers or open splayed palms. The upper sleeves end at the elbow, with visible pin '
        'centers. Lower arms include a slightly rolled cuff.')
LEGS = ('Exactly four detached leg segments at the same scale in a two by two arrangement with a generous blank cross-shaped gutter. '
        'Top left left thigh and top right right thigh from rounded hip joint to round knee pin. Bottom left left shin and bottom right '
        'right shin from rounded knee joint to the bottom of their boot soles. Both boots point a little to the right. '
        'Straight resting limbs. Keep the body and any other objects completely out of the image.')
HORSE_LEGS = ('A side-profile four-piece mechanical marionette worksheet, the horse facing LEFT. Exactly four isolated '
              'parts in a two by two arrangement with large clear central gutters. Top row the two upper legs of the matching pair, '
              'from the flesh-colored pivot to the joint where they meet the lower legs. Bottom row the two separate dark lower '
              'legs from matching round joint caps down to each hoof. Each hoof has a flat sole, pointing LEFT. The four pieces '
              'are all the same scale. Left column nearer leg, right column darker far leg. No legs touch. ')
SHEET = 'Separate the requested pieces into the given quadrants with clear transparent gutters. Center each card in its quadrant. '
SINGLE = 'One isolated hand-painted cardboard cutout, straight camera, transparent outside the painted silhouette. '

JOBS = {
    'tomas-core': ('1024x1024', TOMAS + '. ' + CORE),
    'tomas-arms': ('1024x1024', TOMAS + '. ' + ARMS),
    'tomas-legs': ('1024x1024', TOMAS + '. ' + LEGS),
    'ines-core': ('1024x1024', INES + '. ' + CORE + ' The skirt on the torso ends just above the knee so the jointed knees show below the hem.'),
    'ines-torso': ('1024x1024', SINGLE + INES + '. One headless and armless body card. The cutout begins at the neck opening of the blouse. '
                   'The blouse ends in the skirt waistband. The only other garment below that is the complete indigo skirt; finish the cutout at '
                   'its hem. No head, no neck, NO LEGS, no boots, no arms, no hands, no dangling material below the skirt. Give the shoulders small brass pins. '
                   'Her torso stands three quarters towards the right, matching the reference. Show a small cloth repair at the near waist.'),
    'ines-arms': ('1024x1024', INES + '. ' + ARMS),
    'ines-legs': ('1024x1024', INES + '. ' + LEGS + ' The thighs wear dull indigo fabric and the shins dark stockings under the boots.'),
    'ines-child': ('1024x1024', SINGLE + 'One detached head of Inés as a child of nine, recognizable as the same person at a younger age. '
                  'Faded reddish kerchief covers her hair; small round serious face with lively brown eyes facing right. Short bare neck without any collar.'),
    'mora-core': ('1536x1024', MORA + '. Exactly two separate cutouts, no full horse silhouette. The card on the LEFT is her head with ears and the long '
                  'anatomically correct neck and mane, facing left and held diagonally up in neutral stance, ending at the base of the neck with one brass pivot. '
                  'The card on the RIGHT is just her horizontal barrel, withers, rump and hanging black tail, no head, no neck, no legs. '
                  'She faces LEFT. Show the front and rear pivot sites at the LEFT shoulder and RIGHT hip on the barrel. '
                  'Simple dull leather torso strap, thin halter on her face. Keep the head and body so far apart that there is a broad clear gap. '
                  'Size the head with neck and barrel in the real proportions of the same mare.'),
    'mora-front': ('1024x1024', MORA + '. ' + HORSE_LEGS + 'FRONT pair: straight horse forelegs, from the dappled rounded shoulders through the slender carpal joints. The hip-colored parts have brass pins.'),
    'mora-hind': ('1024x1024', MORA + '. ' + HORSE_LEGS + 'HIND pair: upper parts include the dappled muscular thigh and gaskin down to the backward angular hock. Lower parts are the dark short cannon and fetlock to the hind hoof.'),
    'buyer': ('1024x1024', 'Three cutout cards of an older rural horse buyer in a dusty brown cap and brown linen coat, facing LEFT. '
              'Large complete figure on the RIGHT including head and legs and one arm near the chest. His forward arm is detached. '
              'On the LEFT vertically, separate slender upper sleeve and separate lower sleeve with closed hand that can take a rope. '
              'Stern ordinary working face, practical boots, no weapon or butcher tools.'),
    'barn': ('1536x1024', SHEET + 'Four cutouts from the stall in the reference. TOP LEFT: weathered patch of pale adobe wall with timber door jambs '
             'and a big open doorway cut away to transparent. TOP RIGHT: wide low sloped terracotta tile barn roof, no wall attached. '
             'BOTTOM LEFT: a plain reddish horizontal load-bearing beam, long thin wood only. '
             'BOTTOM RIGHT: a low worn plank gate with a cross brace and a little iron latch at its right end, separate from its post.'),
    'ground': ('1536x1024', SINGLE + 'A long stage ground row: two wide low raised dry earthen plough furrows in profile, with cracked red-ochre soil '
               'and a few blond roots and pebbles. Like painted terrain in Image 1. Solid flat lower edge; ragged upper edge. No fields or sky above it. '
               'Bare dry soil fills the ground row without foliage. Compose to crop to a broad low strip about six times wider than high.'),
    'olive': ('1024x1536', SINGLE + 'One whole irregular old olive tree, roots at the straight floor line, crooked worn trunk, crisp small grey-green leaves '
              'and branching crown, restrained and wind-bent. No ground or additional scenery. Use the tree in Image 1 as reference.'),
    'hills-dusk': ('1536x1024', SINGLE + 'A very low, very wide cardboard horizon strip of distant bare Spanish hills. Use nearly monochromatic dark '
                   'smoky grey-violet, a little desaturated olive, and thin dark engraved lines on rough paper. Simple long ridges and a few faint terraces. '
                   'Low contrast, dark overall value and quiet broad masses, so warmly lit ochre foreground performers will be legible in front of it. '
                   'No foreground vegetation, bright sand, white stones or orange areas. The top edge is a soft distant ridgeline, the bottom edge straight. '
                   'No sky behind it, buildings or characters.'),
    'tools': ('1536x1024', SHEET + 'TOP LEFT a simple old wooden single-furrow plough in side profile with tall rear handles at LEFT, '
              'iron share at left bottom and a long wooden drawbeam toward RIGHT. TOP RIGHT a bucket with upright handle, chipped painted wood and iron band. '
              'BOTTOM LEFT a small folded scrap of ivory shirt linen with one faded stitch. BOTTOM RIGHT a dark leather padded horse collar in profile '
              'with a small single brass bell on a short strap at its lower edge. No horse, no extra tack.'),
    'goods': ('1536x1024', SHEET + 'TOP LEFT a modest small farm kitchen table with both trestle legs, side view. TOP RIGHT a plain wooden farm chair, '
              'same finish. BOTTOM LEFT a tied partly filled oatmeal-colored sack of grain, short and slumped. BOTTOM RIGHT a little handful of dry pale wheat '
              'ears with no grain, short bound stems. No people, no floor shadow.'),
    'rent': ('1024x1024', 'Three well-separated cardboard cutouts shown at their own clear scales. Top left a large tarnished old iron door key on a circular '
             'wire ring, angled down right. Top right a small closed ochre leather coin pouch tied with cord. Bottom center a small plain rural hammer '
             'with scratched steel head. No labels, shadows or other pieces. True transparent alpha.'),
    'wagon': ('1536x1024', SHEET + 'TOP LEFT a wide tall livestock cart body in side profile, wooden slatted sides and drawn board bed, no wheels, no ramp. '
              'TOP RIGHT one old wooden spoke cart wheel, perfectly side-on and round, dark iron rim and central axle pin. '
              'BOTTOM LEFT a low, light open farm handcart body with two projecting handles trending to the right, no wheels. '
              'BOTTOM RIGHT a single long wide plank with transverse cleats, rectangular shape, viewed almost from the side as a lowered livestock ramp. No separate objects.'),
    'market': ('1536x1024', SINGLE + 'A wide, low livestock market rail with a row of stout split timber posts, two horizontal rails, and the open spaces cut to alpha. '
               'Viewed straight from in front. Empty behind it. Wide strip, four times as wide as tall. A loop of rope hangs from a post at the far right.'),
    'poster': ('1024x1536', 'Portrait poster painting. Same Tomás and Inés and their mare Mora, separated by a descending wooden ramp in the dim livestock yard. '
               'Tomás in russet scarf left, hand giving the thin rope to a figure at the edge. Inés in faded red kerchief and indigo right, her hand reaching '
               'toward Mora. The ear of the bay mare turns back toward Inés. Flaked ochre planks, warm lantern light and shadows. '
               'Keep the top 18% and bottom 16% dark plain brown paper for printed titles. Full opaque portrait. No title, numbers, lettering, frame or watermarks.'),
}


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def generate(name):
    size, subject = JOBS[name]
    background = 'opaque' if name == 'poster' else 'transparent'
    prompt = ART / 'prompts' / f'{name}.prompt'
    raw = ART / 'src' / f'{name}.png'
    log = ART / '_work' / f'{name}.log'
    if not raw.exists():
        prompt.write_text(LOOK + '\n\n' + subject + '\n', encoding='utf-8')
        with log.open('w', encoding='utf-8') as out:
            subprocess.run([sys.executable, str(CLI), 'edit', '--model', MODEL, '--image', str(KEY),
                            '--prompt-file', str(prompt), '--size', size, '--quality', 'high', '--background', background,
                            '--output-format', 'png', '--no-augment', '--out', str(raw)], stdout=out, stderr=out, check=True)
    receipt(name, size, background, 'edit', raw, log, prompt)
    print(name, 'ready', flush=True)


def receipt(name, size, background, mode, raw, log, prompt):
    with Image.open(raw) as im:
        im.load()
        if background == 'transparent' and im.convert('RGBA').getchannel('A').getextrema()[0] != 0:
            raise ValueError(f'{name} has no transparent pixels')
        data = {'model': MODEL, 'mode': mode, 'size': size, 'image_size': list(im.size), 'quality': 'high',
                'background': background, 'prompt': f'prompts/{name}.prompt', 'prompt_sha256': sha(prompt),
                'raw_sha256': sha(raw), 'generation_seconds': float(re.search(r'completed in ([0-9.]+)s', log.read_text())[1])}
    if mode == 'edit':
        data['reference'] = KEY.name
        data['reference_sha256'] = sha(KEY)
    (ART / 'receipts' / f'{name}.json').write_text(json.dumps(data, indent=2) + '\n', encoding='utf-8')


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('names', nargs='*', default=list(JOBS))
    ap.add_argument('--jobs', type=int, default=6)
    args = ap.parse_args()
    for directory in ['src', '_work', 'prompts', 'receipts']:
        (ART / directory).mkdir(exist_ok=True)
    if not KEY.exists():
        shutil.copy2(ART / 'src/key-art.png', KEY)
    receipt('key-art', '1536x1024', 'opaque', 'generate', KEY, ART / '_work/key-art.log', ART / 'prompts/key-art.prompt')
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        jobs = {name: pool.submit(generate, name) for name in args.names}
        failed = []
        for name, job in jobs.items():
            try:
                job.result()
            except (subprocess.CalledProcessError, ValueError, OSError) as exc:
                print(name, exc, flush=True)
                failed.append(name)
    if failed:
        raise SystemExit('Review generation logs for ' + ', '.join(failed))


if __name__ == '__main__':
    main()
