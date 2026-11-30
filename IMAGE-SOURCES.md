# Image Sources & Licensing

Every illustration on Nursing Uganda is either drawn in-house or reproduced from
an openly licensed collection. This file records where each collection comes
from, what its licence permits, and the obligations that come with it.

Read this before adding any image to the atlas, a course lesson, or a
downloadable note.

## Sources

### Wikiversity — WikiJournal of Medicine

- **Collection:** [Medical gallery of Blausen Medical 2014](https://en.wikiversity.org/wiki/WikiJournal_of_Medicine/Medical_gallery_of_Blausen_Medical_2014)
- **Site:** <https://en.wikiversity.org/>
- **Author:** Blausen Medical Communications, Inc. (Wikimedia user BruceBlaus)
- **Licence:** Creative Commons Attribution 3.0 (`CC BY 3.0`)
- **Files hosted on:** Wikimedia Commons
- **Imported by:** `scripts/fetch_wikiversity_plates.js`
- **Manifest:** `assets/data/wikiversity-plates.json`
- **Images:** `assets/images/wikiversity/`

Roughly 1,040 clinical illustrations, drawn from two Commons categories —
*Images from Blausen Medical Communications with labels in English* and
*… (Language-neutral)*.

**What CC BY 3.0 permits:** copying, redistribution, and adaptation, for any
purpose **including commercial use**. These plates may therefore appear in paid
course lessons and in downloadable notes, not only on free pages.

**What it requires, every time the image is shown:**

1. Credit the author.
2. Name the licence and link to it.
3. Link back to the original file.
4. State whether the image was changed.

Nothing else may be imposed on the recipient — in particular, no technical
measure that restricts what the licence grants.

### OpenStax — Anatomy and Physiology 2e

- **Source:** <https://openstax.org/details/books/anatomy-and-physiology-2e>
- **Citation:** Betts JG, Young KA, Wise JA, et al. *Anatomy and Physiology 2e.* Houston (TX): OpenStax; 2022.
- **Licence:** Creative Commons Attribution (`CC BY`)

Same four obligations as above.

### In-house plates

Generated or redrawn for Nursing Uganda and stored in
`assets/images/medical-illustrations/`, listed in `assets/data/medical-images.json`.
These carry no `license` field, which is how the UI tells them apart from
imported work.

## How attribution is enforced in code

`src/components/PlateAttribution.jsx` renders the credit line. It is driven
entirely by fields on the plate record:

| Field | Purpose |
| --- | --- |
| `author` | Who made it |
| `license` | Licence short name, e.g. `CC BY 3.0` |
| `licenseUrl` | Link to the licence deed |
| `source` / `sourceUrl` | Collection name and link to the original file |
| `collectionUrl` | Link to the Wikiversity gallery page |
| `modified` | What we changed, e.g. resizing and WebP conversion |

A plate with no `license` renders no credit box, so in-house work stays clean.
A plate **with** a licence always renders one — the component is a licence
obligation, not decoration.

**When reusing a plate anywhere new** — a lesson, a PDF export, a social card —
render `PlateAttribution` alongside it, or reproduce the same four elements by
hand. Dropping the credit breaks the licence.

### Watermarks

The atlas describes its plates as watermark-protected. A branding overlay is
acceptable on a CC BY image provided it does not obscure or replace the credit,
and provided the modification is declared. Never watermark over an attribution
that is baked into the source image.

## Re-running the import

```bash
node scripts/fetch_wikiversity_plates.js --dry-run --limit 20   # inspect first
node scripts/fetch_wikiversity_plates.js                        # full import
```

The script is resumable — it skips any image already converted — and it refuses
anything whose licence it cannot positively identify as free, rather than
guessing. Licence, author, and source URL are read from the Commons API per
file, never hard-coded, so a re-licensed file is picked up on the next run.
