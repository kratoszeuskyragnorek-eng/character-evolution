# Character Evolution | Motion Design

[Watch the case study](https://kratoszeuskyragnorek-eng.github.io/character-evolution/) · [Original project on Behance](https://www.behance.net/gallery/252449675/Character-Evolution-Motion-Design)

A static portfolio page by Lex Guardian. GitHub Pages serves the root of `main`. There is no build step or runtime dependency on Figma, Behance or Vimeo.

## Page structure

- The Florida cover layers [vector lettering](assets/florida/title.svg) between the skyline and the palm fronds. [The title sequence](assets/florida/lettering.js) uses local frame numbers at 24 fps. Each `data-frames` pair sets the start and end of one handwritten stroke. After the last stroke, the masks come off and the page displays the original paths. Run `node scripts/sync-studies.mjs` after editing the SVG.
- [The pen](assets/florida/pen.js) follows the strokes of Somewhere in and 2016. Each `data-pull` entry sets a turn's position, displacement and optional radius in SVG units. The same turn bends the ink, the moving mask and the glint. The outline returns to its original shape after each pass.
- After the reveal, the letters in Florida jump in pairs at 12 fps, following the rhythm of Overview. The R and I uncover the date as they rise. A ripple passes through the numerals and the highlight follows the handwriting. This sequence repeats every 6.5 seconds while the cover is visible.
- [The landscape](assets/florida/breeze.js) pauses offscreen. The sun flare follows pointer movement and the year reflects the light. The static cover uses the same SVG with a small mask for the foreground leaves.
- [Wind and flight](assets/florida/weather.js) animates the [cloud outlines and two rows of trees](assets/florida/contours.js) at up to 30 fps. The plane starts at the nine-second pose from PostCompose. Its backlit trail follows the original arc and drifts in the breeze as the jet recedes towards the horizon.
- `index.html` follows the published case. Each section has a permanent ID for deep linking.
- `case.css` defines the responsive layout. The character notebook uses a 1920-unit reference width. One unit equals `100cqw / 1920`.
- [Chapter lighting](light.css) takes the notebook from morning palm shadows through daylight and sunset to night. The ruling and ink stay dark over the reflected light. The prints, tape and captions dim together. [Reflections](light.js) sample the tablet stills, phone clip and top illustration at 64 pixels wide. Reduced motion and data saving keep the light steady.
- `case.js` handles video playback and the picture viewer. The full film starts muted when half the player is visible. Its native controls handle sound, seeking and pause. Scrolling away pauses the film. Returning resumes only silent playback that the page paused. All automatic playback respects reduced motion and data saving preferences.
- In the galleries, the WebP thumbnails link to full-resolution PNG files. Keep the two formats together when replacing a frame.
- In `#photo-studies`, each portrait stays separate from its paper. The matching `stock-01.webp` and `tear-01.webp` files in `assets/studies/collage` supply the folded paper with its shadow and the mask for the ink. The paper extends 30 drawing units past the portrait box on each side. The same layout applies to prints 02–05.
- In `#storyboard`, hover, keyboard focus or a first tap unfolds one pencil sketch over the selected print. The loose sheet and caption share a tilt in `.print-face`, while the remaining colour keys fade to greyscale. Click, press Enter or tap again to enlarge the colour key. The paper animation uses the blank right sheet from `assets/studies/unfold.webp`.
- In `#process`, hover a comparison, focus a print or tap once to reveal the illustration and shading. The side prints return beneath the composite when the pointer leaves the row or you tap outside. The dashed outlines in `assets/process/outline.svg` stay on the page while the prints tilt in small steps. Reduced motion removes the tilt and slide. Without JavaScript, the three prints stay visible. Keep links in production order for keyboard and gallery navigation.
- In `#behind`, the tablet contains the nine layer-control stills. A landscape phone centred beneath the tablet plays the city and smoke breakdowns in sequence, then repeats. Both clips share a pause button and keep their original aspect ratios. Without JavaScript, each has native playback controls.
- In `#illustrations`, the top print loops its scene using a single muted player with the film's original source. Each `.deck-card` specifies its cut in seconds with `data-in` and `data-out`. The `data-cover` print starts on top. Use the exposed photos, arrows, arrow keys or a horizontal swipe to turn the stack. The centre opens the full-size PNG. Without JavaScript, the ten prints appear as individual links.
- In `#result`, [one vector cut](assets/result/palm-cut.svg) joins the palms and bushes. The paper face and exposed edge share that outline. Only the cut edge casts a shadow on the notebook. The digits shuffle once when each statistic comes into view. Each `dd` contains its final value, also shown with scripting or motion disabled.
- The Overview heading uses [white marker strokes](assets/studies/overview.svg). The lettering draws once, then `overviewPass` in `assets/studies/motion.js` moves the letters in pairs over 18 frames. The paragraph stays in normal flow.

## Notebook line work

[The editable SVG](assets/studies/linework.svg) contains the portrait, front view, profile, colour model and palette on one transparent drawing surface. The original PNGs remain as references. The page embeds the SVG directly so the drawing stays visible without JavaScript and every stroke is available in the DOM.

The notebook artwork lives in `assets/studies/`. Edit `title.svg` for the marker lettering, `linework.svg` for the model sheet, `eras.svg` for the five colour studies and `margins.svg` for the annotations. Run `node scripts/sync-studies.mjs` to refresh the inline copies in `index.html`. Run with `--check` to verify they match.

- Use `#study-lines [data-layer="front"] [data-part="eyes"]` for the front view's eyes. The other layers are `head-study`, `profile`, `model` and `palette`.
- Each `[data-stroke]` is one continuous path with a stable ID and `pathLength="1"`. Select a pass with `ink`, `construction`, `hatch`, `swatch` or `accent`. To animate a new hatch, group the strokes under `[data-slot="hatch"] > [data-part]`.
- Keep colour in `[data-fill]`. The adjacent `[data-slot="marker"]` groups in the model clip pigment streaks to each fill below the outlines. Each `[data-swipe]` starts with one marker path and ends with the dry fibres. Loose gestures in `#sheet-accents` can extend beyond the cropped drawings.

## Notebook motion

[Open the animated drawing](https://kratoszeuskyragnorek-eng.github.io/character-evolution/#study-lines). The playback code lives in `assets/studies/motion.js`. Timings are in frames at 12 frames per second. The one-time drawing and colour pass runs on entry. The 96-frame sequence alternates pencil drawings and adds short bursts of hatching, marker swipes and silhouettes. Edit the timing list in `makeScene` alongside the corresponding `accent-*` groups in the SVG.

The [title and notebook](https://kratoszeuskyragnorek-eng.github.io/character-evolution/#character) draw once per page load. Returning to a section keeps it complete and resumes the small pencil variations. Opening the gallery or hiding the tab suspends playback. Reduced motion and data saving keep the finished drawing still.

The three numbers in `data-pen` control the start frame, the spread of stroke starts and the duration of a stroke. Each absolute SVG `M` starts a new stroke. The notes use handwritten centre lines from `handwriting.js` with SVG text as a fallback. The notebook and sheet images supply the paper texture. Their ruling lives in the matching inline SVG overlays in `index.html`.

## Adding motion

Use section-scoped selectors. For example, `#character [data-layer="character-3"]`, `#character [data-layer="arrow-3"]` and `#result [data-layer="views"] dd` address separate elements. Frame numbers are local to each `[data-gallery]`. Preserve the layout when motion is disabled and respect `prefers-reduced-motion`.

The film, illustrations and designs belong to their respective creators. Font licenses are included in `assets/type/`.
