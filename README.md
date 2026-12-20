# Character Evolution | Motion Design

[Watch the case study](https://kratoszeuskyragnorek-eng.github.io/character-evolution/) · [Original project on Behance](https://www.behance.net/gallery/252449675/Character-Evolution-Motion-Design)

A static portfolio page by Lex Guardian. GitHub Pages serves the root of `main`. There is no build step or runtime dependency on Figma, Behance or Vimeo.

## Page structure

- `index.html` follows the published case. Each section has a permanent ID for deep linking.
- `case.css` defines the responsive layout. The character notebook and the palm silhouettes use a 1920-unit reference width. One unit equals `100cqw / 1920`.
- `case.js` handles video playback and the picture viewer. The full film starts muted when half the player is visible. Its native controls handle sound, seeking and pause. Scrolling away pauses the film. Returning resumes only silent playback that the page paused. All automatic playback respects reduced motion and data saving preferences.
- In the galleries, the WebP thumbnails link to full-resolution PNG files. Keep the two formats together when replacing a frame.

## Notebook line work

[The editable SVG](assets/studies/linework.svg) contains the portrait, front view, profile, colour model and palette on one transparent drawing surface. The original PNGs remain as references. The page embeds the SVG directly so the drawing stays visible without JavaScript and every stroke is available in the DOM.

Edit `assets/studies/linework.svg` and run `node scripts/sync-studies.mjs` to refresh the copy in `index.html`. Run with `--check` to verify the two copies match.

- Use `#study-lines [data-layer="front"] [data-part="eyes"]` for the front view's eyes. The other layers are `head-study`, `profile`, `model` and `palette`.
- Each `[data-stroke]` is one continuous path with a stable ID and `pathLength="1"`. Select a pass with `ink`, `construction`, `hatch`, `swatch` or `accent`. To animate a new hatch, group the strokes under `[data-slot="hatch"] > [data-part]`.
- Keep colour in `[data-fill]`. The adjacent `[data-slot="marker"]` groups in the model clip pigment streaks to each fill below the outlines. Each `[data-swipe]` starts with one marker path and ends with the dry fibres. Loose gestures in `#sheet-accents` can extend beyond the cropped drawings.

## Notebook motion

[Open the animated drawing](https://kratoszeuskyragnorek-eng.github.io/character-evolution/#study-lines). The playback code lives in `assets/studies/motion.js`. Timings are in frames at 12 frames per second. The one-time drawing and colour pass runs on entry. The 96-frame sequence alternates pencil drawings and adds short bursts of hatching, marker swipes and silhouettes. Edit the timing list in `makeScene` alongside the corresponding `accent-*` groups in the SVG.

Leaving the drawing resets it for the next visit. Opening the gallery or hiding the tab suspends playback. Reduced motion and data saving keep the finished drawing still. The paper grain in `fibres.svg` is a static overlay.

## Adding motion

Use section-scoped selectors. For example, `#character [data-layer="character-3"]`, `#character [data-layer="arrow-3"]` and `#result [data-layer="views"] dd` address separate elements. Frame numbers are local to each `[data-gallery]`. Preserve the layout when motion is disabled and respect `prefers-reduced-motion`.

The film, illustrations and designs belong to their respective creators. Font licenses are included in `assets/type/`.
