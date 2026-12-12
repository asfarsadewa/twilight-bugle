# El último surco

**Show XVII · The Last Furrow · Alur Bajak Terakhir · 最后一道犁沟**

Tomás and his daughter Inés build their farm with Mora, the mare who pulls their plough. A failed crop leaves them half the rent short. They sell Mora to the only buyer who will pay enough. At dawn Tomás puts on her harness and Inés folds the cloth from her sleeve beneath it.

The show follows the [standing production brief](../../docs/production-brief.md). Their loss is permanent. The last furrow costs the two people all the effort they have left. The small act of care is the same one Inés learned as a girl.

The 5:22 master is an unchanged copy of the producer’s `El último surco.mp3` from Suno, recording `24904694-283d-4504-b1a6-3fce661f7ec7`. The SHA-256 and embedded words are in [`song/master-source.json`](song/master-source.json). All 56 sung lines match the handoff. The stage follows their Scribe word times and uses the vocal stem for motion amplitude. Singer names follow the written roles. The producer gives the musical earcheck.

Spanish and Bahasa Indonesia lead the surtitles. English is available on the programme. The [scene score](choreography.ts) gives the mare four articulated legs and the family planted steps, managed hand poses, and props that travel with their hands. The barn goes up on strings, the furrows rise through traps, the gate swings away from Inés’s hand, and the wagon rolls away with Mora aboard. Inés brings the empty bucket back to the exact peg she measured as a child.

The 23 selected source images use `gpt-image-2.6-sunburst`. The [prompt set](art/prompts) and [receipts](art/receipts) identify the key art and the sheets used to make the cardboard pieces. [`art/prepare.py`](art/prepare.py) trims the sheets and traces their outlines. [`pieces.ts`](pieces.ts) records the measured pins and contact points. The cards, palette and costume details are original to the production.

From `theatre/`, run `bun run dev` and open [Show XVII](http://127.0.0.1:5199/?p=el-ultimo-surco). These commands check the show and render the review film.

```powershell
node tools/check-el-ultimo-surco.mjs
node tools/render.mjs --p el-ultimo-surco --video
```

The local film is `render/el-ultimo-surco.mp4`. It runs 5:38 at 1920×1080 and 30 fps. Its seven seconds of preroll and nine seconds of postroll frame the full recording. The film decoded in full and all eight audio clock checks measured zero offset from the Suno master after the preroll. We reviewed the encoded rope handoff, the ramp, the padding and the final furrow. The verification receipt is in `render/delivery.json`. The [scene notes](story/bible.md) give the blocking at the recorded landmarks.

The channel copy is `D:\el-ultimo-surco-ashthepeasant.mp4`. The floating `@ashthepeasant` watermark uses 28-pixel Georgia Italic at 35% opacity and drifts above the surtitles. The 1080p export passes full decoding and contains the same audio packets as the review master. The export receipt and the three frames checked for watermark movement are in `render/youtube/`.
