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
- **Files hosted on:** Wikimedia Commons
- **Imported by:** `scripts/fetch_wikiversity_plates.js`
- **Manifest:** `assets/data/wikiversity-plates.json`
- **Images:** `assets/images/wikiversity/`

1,012 clinical illustrations, drawn from two Commons categories —
*Images from Blausen Medical Communications with labels in English* and
*… (Language-neutral)*.

#### The licence is mixed — check per plate, never assume

| Licence | Plates |
| --- | --- |
| CC BY-SA 4.0 | 634 |
| CC BY 3.0 | 358 |
| CC BY-SA 3.0 | 15 |
| CC0 | 2 |
| CC BY-SA 2.0 | 1 |
| CC BY 4.0 | 1 |
| Public domain | 1 |

**About two thirds are share-alike (`BY-SA`), not plain `BY`.** The importer
reads the licence from the Commons API for each file and stores it on the plate
record, so the authoritative answer for any given image is its own `license`
field — not this table, and not the collection as a whole.

**All of them permit commercial use**, so any of these can appear in paid course
lessons and downloadable notes.

**What every one requires, each time the image is shown:**

1. Credit the author.
2. Name the licence and link to it.
3. Link back to the original file.
4. State whether the image was changed.

Nothing else may be imposed on the recipient — in particular, no technical
measure that restricts what the licence grants.

**What share-alike adds, for the `BY-SA` majority:** if you create an *adaptation*
of the plate, that adaptation must be released under the same licence.

- Putting an unmodified plate into a lesson, PDF, or notes page is a
  *collection*, not an adaptation. Your course does **not** become BY-SA.
- Resizing and converting to WebP — what the importer does — is format-shifting
  and is not generally treated as an adaptation.
- **Redrawing, re-labelling, cropping, or compositing a BY-SA plate into a new
  figure does create an adaptation.** That new figure must itself carry the same
  BY-SA licence, and you cannot relicense it as proprietary. Check the plate's
  `license` field before feeding it into `plate_factory.js`: the 358 `CC BY 3.0`
  and the `CC0` / public-domain files carry no such condition, the `BY-SA` ones
  do.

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

## Current usage status

The imported Wikiversity plates are browsable in the atlas at `/medical-images`
(with a dedicated **Wikiversity Imported** filter tab) and are now embedded
inline inside lesson, eBook, and NCLEX-RN study sections via `{ type: "figure" }`
blocks curated by `scripts/notes_image_curator.js`:

- **Courses (`assets/data/courses/`):** `1,068` Wikiversity figures across `59` courses (`521` lesson instances / `231` unique lessons).
- **eBooks (`assets/data/books/`):** `375` Wikiversity figures across `49` textbooks.
- **NCLEX-RN Notes (`assets/data/nclex-rn-course.json`):** `6` Wikiversity figures.
- **Exam plate matcher (`questionPlateMatcher.js`):** wired via side index (`assets/data/wikiversity-question-index.json`, `941` plates) across NCLEX & Topic Quizzes (`72` additional matched rationales, `0` fabricated `clinicalPearl` text).
- **Foreign-language audit:** `999` verified English/neutral plates active after excluding `21` non-English plates in `assets/data/wikiversity-excluded.txt`.

`PlateAttribution` is wired into the atlas inspector, `QuestionRationalePlate`,
and `LessonSections` (`src/components/TopicVisuals.jsx`), so the credit renders
automatically wherever an imported plate appears (`0` unattributed plates,
verified by `node scripts/notes_image_curator.js --audit`).

## Re-running the import

```bash
node scripts/fetch_wikiversity_plates.js --dry-run --limit 20   # inspect first
node scripts/fetch_wikiversity_plates.js                        # full import
```

The script is resumable — it skips any image already converted — and it refuses
anything whose licence it cannot positively identify as free, rather than
guessing. Licence, author, and source URL are read from the Commons API per
file, never hard-coded, so a re-licensed file is picked up on the next run.
