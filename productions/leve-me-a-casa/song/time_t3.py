"""Prepare the Lisbon working master from the existing, local Lyria audition."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import wave

SONG = Path(__file__).resolve().parent
ROOT = SONG.parents[2]
TAKE = SONG / 'takes' / 't3'

# Scribe treated the instrumental after "chegar" as part of the word.
# Keep the held syllables through their releases on the isolated vocal.
# Keys are zero-based indices in the 28-line sheet.
RELEASES = {
    6: 43.04, 7: 48.60, 9: 59.44, 12: 95.22, 14: 107.56, 15: 112.30,
    17: 125.44, 18: 130.62, 22: 156.54, 25: 165.32, 26: 169.56, 27: 173.76,
}


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def main():
    sys.path.insert(0, str(ROOT / 'tools'))
    from listen import tokens

    log = read(SONG / 'auditions.json')
    picked = next(t for t in log['takes'] if t['take'] == log['selected_take'])
    request = read(TAKE / 'request.json')
    raw, mp3 = TAKE / 'original.wav', TAKE / 'take.mp3'
    destination = SONG / 'master.mp3'
    if picked['take'] != TAKE.name or digest(raw) != picked['sha256'] or request['sha256'] != picked['sha256']:
        raise ValueError('The source must be the selected Lyria take 3 WAV.')
    if destination.exists() and digest(destination) != digest(mp3):
        raise ValueError('A different master is already present.')

    lines = read(SONG / 'lines.json')
    words = [w for w in read(TAKE / 'scribe.json')['words'] if w['type'] == 'word']
    # Each Portuguese hyphenated word occupies one Scribe span in this take.
    # Keep its onset even if the transcript says Leva-me for written Leve-me.
    if len(lines) != 28 or sum(len(line['pt'].split()) for line in lines) != len(words):
        raise ValueError('The selected word timing no longer fits the lyric sheet.')
    timed = []
    i = 0
    for n, line in enumerate(lines):
        expected = line['pt'].split()
        spans = words[i:i + len(expected)]
        i += len(expected)
        hits = sum(tokens(a, 'pt') == tokens(b['text'], 'pt') for a, b in zip(expected, spans))
        if hits < len(expected) - 1:
            raise ValueError(f'Check the alignment of line {n + 1}.')
        timed.append(dict(n=n, text=line['pt'], who=line['who'], who_sure=False, start=spans[0]['start'],
                          end=RELEASES.get(n, spans[-1]['end']), match=round(hits / len(expected), 3)))
    write(TAKE / 'lines.json', lines)
    write(TAKE / 'check.json', {'lines': timed, 'musical_earcheck': 'producer'})
    subprocess.run([sys.executable, '-X', 'utf8', str(ROOT / 'tools' / 'master.py'),
                    str(SONG), TAKE.name, '--bpm', '48'], check=True)
    master = read(SONG / 'master.json')
    if digest(destination) != digest(mp3) or master['take'] != TAKE.name:
        raise ValueError('Incorrect working master.')
    with wave.open(str(raw), 'rb') as wav:
        write(SONG / 'master-source.json', {
            'title': read(SONG / 'lyrics.json')['title']['pt'],
            'take': TAKE.name, 'take_title': picked['title'], 'model': request['model'],
            'source_name': picked['original'], 'sha256': picked['sha256'],
            'duration': round(wav.getnframes() / wav.getframerate(), 6),
            'sample_rate': wav.getframerate(), 'channels': wav.getnchannels(),
            'master_copy_of': picked['audio'], 'master_sha256': digest(destination),
            'timing': 'Cached Scribe word boundaries with vocal release corrections',
            'roles': 'Written parts for Rosa and Manuel',
        })


if __name__ == '__main__':
    main()
