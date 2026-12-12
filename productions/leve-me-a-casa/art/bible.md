# Lisbon in two lights

Rosa and Manuel live in a Portuguese toy theatre printed in gouache and ink. The colours are paprika, navy, apricot and the blue of glazed tiles. Keep the paper grain, the strings and the little brass joints visible, even in close views. The young and old pairs use the same paper patterns. Silver hair, the cut of the shawl and the shorter stride carry the years.

## What the audience follows

The blue door has a fanlight and the number 18. The street rolls past on the first walk. On the second, a full circuit brings the same doorway back to the same position. On the third, the street starts to move the other way.

The linen has a double red hem and a row of blue flowers. Its upper corners belong to different hands. The wind can take the free edge. Five sheets with that same hem pass in front of the performers during the instrumental.

Rosa's pocket sits over her near hand. Manuel's cap comes off in his hand when he bows. The brass key turns at the door and a mustard wool scarf with two stripes hangs just inside. Rosa gives it to the very person she wants to find. Keep the scarf visible as the curtain closes.

## Source and rebuild

The two [sky paintings](prompts/day.prompt) and the [poster](prompts/poster.prompt) use `gpt-image-2.6-sunburst`. [Generation records](receipts/) include checksums for the prompts and selected files. Retain the three original WebPs in `cut/`.

[paint.py](paint.py) draws the articulated actors and street from the approved moving study. The painted faces share a silhouette and pivot across eye and mouth changes. Each traced card needs a connected outline. The engine folds only the linen between the pegs. A paper pattern unit is 1/215 of a stage metre.

On Windows with the drawing fonts named in the script, install skia-python, Pillow, NumPy and opencv-python. Run `python art/paint.py` in the production directory to rebuild the traced art and index. The script imports the repository's cutout tools. [pieces.ts](../pieces.ts) assigns pins, depth and strings. [choreography.ts](../choreography.ts) gives each hand, foot and piece of scenery its cues.
