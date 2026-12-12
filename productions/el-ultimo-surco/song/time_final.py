"""Align the selected Suno take to the Spanish handoff and write timed surtitles.

The master and the vocal stem are prepared separately. Only the stem goes to Scribe for word times.
"""
from pathlib import Path
from difflib import SequenceMatcher
import importlib.util
import json
import subprocess
import sys

SONG = Path(__file__).resolve().parent
TAKE = SONG / 'takes/suno-final'
ROOT = SONG.parents[2]

# In the order of the sung blocks in suno-lyrics.txt. Repeat both translations at each return.
REFRAIN = [
    ('Pelan-pelan, Mora, pelan-pelan.', 'Easy, Mora, easy.'),
    ('Sampai pohon zaitun, lalu pulang.', 'As far as the olive tree, then home.'),
    ('Pelan-pelan, Mora, pelan-pelan,', 'Easy, Mora, easy,'),
    ('aku berjalan di belakangmu.', 'I’m walking behind you.'),
]
BLOCKS = [
    ('beam', 'tomas', [
        ('Tarik, Mora, sejengkal lagi.', 'Pull, Mora, one handspan more.'),
        ('Baloknya sudah di tempat.', 'The beam is in place.'),
        ('Di mana kita pasang paku', 'Where shall we put the nail'),
        ('untuk menggantung embernya, Inés?', 'to hang her bucket, Inés?'),
    ]),
    ('pad', 'ines', [
        ('Di sini, Ayah. Aku berjinjit.', 'Here, Father, on tiptoe.'),
        ('Kalau dengan ember… lebih rendah.', 'With the bucket… a little lower.'),
        ('Ah, Mora, lihat bekas garis', 'Oh, Mora, look at the mark'),
        ('yang ditinggalkan tali itu.', 'the strap has left on you.'),
        ('Kulipat sepotong kain dari lenganku', 'I fold a piece of my sleeve'),
        ('di antara kulitmu dan tali itu.', 'between the leather and your skin.'),
    ]),
    ('home', 'ines', REFRAIN),
    ('older', 'ines', [
        ('Aku tak perlu berjinjit lagi', 'I don’t have to stand on tiptoe now'),
        ('untuk menurunkan embermu.', 'to take your bucket down.'),
        ('Dulu kau datang saat mendengarnya.', 'You used to come when you heard it.'),
        ('Hari ini kubawakan kepadamu.', 'Today I’ll bring it to you.'),
        ('Alur terakhir, Mora,', 'The last furrow, Mora,'),
        ('terbuka baru separuh.', 'we only got it half open.'),
    ]),
    ('rent', 'tomas', [
        ('Kubuka satu bulir gandum di tanganku.', 'I split an ear of wheat in my hand.'),
        ('Tak satu pun biji jatuh.', 'Not a single grain fell.'),
        ('Kujual meja dan kursi.', 'I sold the table and chairs.'),
        ('Hasilnya cukup untuk separuh.', 'That will pay half.'),
        ('Besok kubayar sewanya', 'Tomorrow I hand over the rent'),
        ('atau kuserahkan kuncinya, Inés.', 'or I hand over the key, Inés.'),
    ]),
    ('before_sale', 'both', REFRAIN),
    ('untie', 'ines', [
        ('Ayah, aku kenal gerobak itu.', 'Father, I know that wagon.'),
        ('Gerobak itu menuju rumah jagal.', 'That one goes to the slaughterhouse.'),
        ('Mora, simpulnya sudah kulepas.', 'Mora, I’ve undone the knot.'),
        ('Berbaliklah. Ikut aku.', 'Turn around. Come with me.'),
    ]),
    ('ramal', 'tomas', [
        ('Kuserahkan tali tuntun itu kepadanya.', 'I put the lead in the man’s hand.'),
        ('Mora menguji papan dengan kukunya', 'Mora tests the plank with a hoof'),
        ('dan memalingkan sebelah telinga ke arahku.', 'and turns one ear back towards me.'),
        ('Dan aku, supaya ia mau naik…', 'And I, to coax her up…'),
    ]),
    ('farewell', 'tomas', REFRAIN[:1]),
    ('return', 'tomas', [
        ('Sewanya sudah dibayar.', 'The rent is paid.'),
        ('Kita berdua menarik gerobak.', 'The two of us pull the cart.'),
        ('Bukakan pintu pagar, Inés.', 'Open the gate, Inés.'),
        ('Bantu aku menurunkan karungnya.', 'Help me with the sack.'),
    ]),
    ('bucket', 'ines', [
        ('Kuturunkan ember dari paku.', 'I take the bucket off its nail.'),
        ('Kugantung kembali, tetap kosong.', 'I hang it back up empty.'),
        ('Karung itu turunkan sendiri.', 'Unload the sack yourself.'),
    ]),
    ('harness', 'ines', [
        ('Saat fajar kau keluarkan bajak.', 'At dawn you bring out the plough.'),
        ('Kau lilitkan talinya di bahumu.', 'You slip her strap over your shoulder.'),
        ('Tunggu sebentar, Ayah.', 'Wait a moment, Father.'),
        ('Aku tahu di mana rasanya akan sakit.', 'I know where it will hurt.'),
        ('Kulipat lagi potongan kain lenganku', 'I fold that same piece of my sleeve'),
        ('di antara kulitmu dan tali itu.', 'between the leather and your skin.'),
    ]),
    ('last_furrow', 'ines', [(a.replace('Mora', 'Ayah'), b.replace('Mora', 'Father')) for a, b in REFRAIN]),
]
GAPS = {'beam': 'overture', 'older': 'years', 'untie': 'market', 'return': 'departure', 'harness': 'night'}


def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


def main():
    spec = importlib.util.spec_from_file_location('theatre_lyrics', ROOT / 'tools/listen.py')
    listen = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(listen)
    script = (SONG / 'suno-lyrics.txt').read_text(encoding='utf-8')
    sung = iter(line.strip() for line in script.splitlines() if line.strip() and not line.startswith('['))
    rows, sections = [], []
    for section, who, translations in BLOCKS:
        if section in GAPS:
            sections.append({'id': GAPS[section], 'note': 'instrumental'})
        lines = [{'section': section, 'who': who, 'es': es, 'sung': es, 'id': ind, 'en': en}
                 for es, (ind, en) in zip((next(sung) for _ in translations), translations)]
        sections.append({'id': section, 'lines': lines})
        rows.extend(lines)
    if next(sung, None) is not None:
        raise ValueError('A sung line is missing from the translation sheet')
    sections.append({'id': 'outro', 'note': 'instrumental'})

    cache = TAKE / 'scribe.json'
    if not cache.exists():
        vocal = TAKE / 'vocals.mp3'
        if not vocal.exists():
            subprocess.run(['ffmpeg', '-v', 'error', '-n', '-i', str(TAKE/'stems/htdemucs/original/vocals.wav'),
                            '-ac', '1', '-ar', '24000', '-b:a', '96k', str(vocal)], check=True)
        dump(cache, listen.scribe(str(vocal), 'es'))
    transcript = json.loads(cache.read_text(encoding='utf-8'))
    recognised = [(tok, w['start'], w['end']) for w in transcript['words'] if w.get('type') == 'word'
                  for tok in listen.tokens(w['text'], 'es')]
    tokens, owners = [], []
    for n, line in enumerate(rows):
        for token in listen.tokens(line['es'], 'es'):
            tokens.append(token)
            owners.append(n)
    hits = [[] for _ in rows]
    for a, b, length in SequenceMatcher(None, tokens, [w[0] for w in recognised], autojunk=False).get_matching_blocks():
        for i in range(length):
            hits[owners[a + i]].append(recognised[b + i])
    timed = []
    for i, (line, matches) in enumerate(zip(rows, hits)):
        ratio = len(matches) / len(listen.tokens(line['es'], 'es'))
        if ratio < .95:
            raise ValueError(f"Review sung line {i + 1}: {line['es']} ({ratio:.2f} matched)")
        timed.append({'n': i, 'who': line['who'], 'text': line['es'], 'start': round(matches[0][1], 3),
                      'end': round(matches[-1][2], 3), 'match': ratio})
    duration = json.loads((SONG/'master-source.json').read_text(encoding='utf-8'))['duration']
    dump(SONG/'lyrics.json', {'sung': 'es', 'sections': sections, 'voices': {
        'tomas': {'name': 'Tomás', 'heard': 'male'}, 'ines': {'name': 'Inés', 'heard': 'female'},
        'both': {'name': 'Inés y Tomás', 'heard': 'both'}}})
    dump(SONG/'lines.json', rows)
    dump(TAKE/'lines.json', rows)
    dump(TAKE/'request.json', {'duration_seconds': duration, 'source': 'producer-supplied Suno take'})
    dump(TAKE/'check.json', {'lines': timed, 'musical_earcheck': 'producer'})
    subprocess.run([sys.executable, '-X', 'utf8', str(ROOT/'tools/master.py'), str(SONG), TAKE.name, '--bpm', '68'], check=True)


if __name__ == '__main__':
    main()
