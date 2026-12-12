# Leve-me a Casa

Show XVIII · Take Me Home · Antar Aku Pulang

[Story](story/bible.md) · [Portuguese lyrics with English and Indonesian translations](song/lyrics.md) · [Audition log](song/auditions.json)

The producer chose **Lyria 3.5 take 3, O cachecol**, as the working master for *Leve-me a Casa*. The [theatre recording](song/master.mp3) is a byte-for-byte copy of the audition MP3. The [source record](song/master-source.json) identifies both the untouched 48 kHz stereo WAV and the MP3. The earlier Suno drafts are inactive.

## Performance

The [art notes](art/bible.md) cover the paper patterns, painted sky and portrait. The [cast and scenery](pieces.ts) and [cue sheet](choreography.ts) use the locked recording. Sheet corners, the cap, the key and the scarf follow physical pins on the performers. The first and last walks continue across the same street. Rosa has still not recognised Manuel when the curtain closes.

Run from `theatre/` with the house dependencies, Chrome and FFmpeg installed.

```powershell
bun run typecheck
node tools/check-leve-me-a-casa.mjs
node tools/render.mjs --p leve-me-a-casa --video
```

The local film runs 3:11.7 at 1080p and 30 frames per second, including seven seconds before the song and eight for the closing curtain. The webpage offers English alongside the Portuguese and Indonesian surtitles. The film uses the default two languages.

## Music and timing

The [timing sheet](song/master.json) runs for 2:56.715. It contains 28 Portuguese lines with Indonesian and English translations, 131 detected beats and 30 fps vocal envelopes. Speaker labels follow the written roles. The producer has the final musical earcheck.

| Song time | Stage cue |
| --- | --- |
| 0:36.80 | Rosa asks for the long way home. |
| 0:59.44–1:21.78 | Sheets cross the stage and the couple age fifty years. The transcript stretched *chegar* into this interval. Its timing now follows the vocal release. |
| 1:42.56 | Rosa addresses Manuel as *senhor*. |
| 2:10.62–2:20.00 | The street makes one circuit after his first reply. |
| 2:30.46 | Rosa fetches the scarf. |
| 2:50.80 | Manuel answers again. He offers his arm and the street starts moving once more. |

To rebuild locally with the original take, audition MP3, request receipt and cached Scribe transcript in `song/takes/t3/`, run these commands from the production folder. The stems are used only for analysis.

```powershell
python -m demucs --two-stems=vocals -n htdemucs -o song/takes/t3/stems song/takes/t3/original.wav
python song/time_t3.py
```

## Auditions

The three Lyria 3.5 takes use the same 28 lines. The local recordings live under the ignored directory `song/takes/`. The numbers in the table mark the two refrains in the comparison MP3.

| Take | Musical direction requested | Amor | Senhor |
| --- | --- | --- | --- |
| [1](song/prompts/t1.txt) | Chamber fado with the sketch's pitches, rhythm and changes | 0:00 | 0:10 |
| [2](song/prompts/t2.txt) | Orchestral fado with a moving bass beneath the refrain | 0:20 | 0:35 |
| [3](song/prompts/t3.txt) | Sparse late-night fado in slow 6/8 | 0:50 | 1:04 |

Only text went to Lyria. The directions describe the intended performances. The producer checks the music, pronunciation and assignment of the two voices.

All three returned lyric sheets match the written words after normalising punctuation and case. The independent Scribe transcripts pick up *amor* and *senhor* but give *Leva-me* in both choruses. Check the formal *Leve-me* by ear. In take 1 the transcript misses *Pois não* in the first answer. Take 2 has uncertain words around *procura* and *tirei*. Take 3 has *Espera* and *senhora* in the scarf verse. These may be transcription errors.

The original instrumental is reproducible with `python song/sketch.py` in this directory using NumPy, SciPy and SoundFile. The clean version omits footsteps. Add `--stage` for the version heard in the pitch. The first statement starts at 1.8 seconds, the second at 14.4, Manuel answers at 21.6 and the walk brings back the phrase at 27.
