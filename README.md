# Character Evolution | Motion Design

[Watch the case study](https://kratoszeuskyragnorek-eng.github.io/character-evolution/) · [Original project on Behance](https://www.behance.net/gallery/252449675/Character-Evolution-Motion-Design)

A static portfolio page by Lex Guardian. GitHub Pages serves the root of `main`. There is no build step or runtime dependency on Figma, Behance or Vimeo.

## Page structure

- `index.html` follows the published case. Each section has a permanent ID for deep linking.
- `case.css` defines the responsive layout. The character notebook and the palm silhouettes use a 1920-unit reference width. One unit equals `100cqw / 1920`.
- `case.js` handles video playback and the picture viewer. The six silent clips play while visible and respect reduced motion. The complete film starts with sound on request.
- In the galleries, the WebP thumbnails link to full-resolution PNG files. Keep the two formats together when replacing a frame.

## Adding motion

Use section-scoped selectors. For example, `#character [data-layer="character-3"]`, `#character [data-layer="arrow-3"]` and `#result [data-layer="views"] dd` address separate elements. Frame numbers are local to each `[data-gallery]`. Preserve the layout when motion is disabled and respect `prefers-reduced-motion`.

The film, illustrations and designs belong to their respective creators. Font licenses are included in `assets/type/`.
