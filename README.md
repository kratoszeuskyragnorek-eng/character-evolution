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
- Each `[data-stroke]` is one continuous path with a stable ID and `pathLength="1"`. Use `ink`, `construction` or `swatch` to select a pass. A stroke can be revealed by taking its dash offset from 1 to 0 with a dash length of 1.
- Keep colour in `[data-fill]`. The adjacent `[data-slot="marker"]` groups in the model use the fill shapes as clipping paths, below the outlines. Add shading to `[data-slot="hatch"][data-region]` and loose gestures to `#sheet-accents` above the cropped drawings.

## Adding motion

Use section-scoped selectors. For example, `#character [data-layer="character-3"]`, `#character [data-layer="arrow-3"]` and `#result [data-layer="views"] dd` address separate elements. Frame numbers are local to each `[data-gallery]`. Preserve the layout when motion is disabled and respect `prefers-reduced-motion`.

The film, illustrations and designs belong to their respective creators. Font licenses are included in `assets/type/`.
