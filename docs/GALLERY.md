# Club gallery

The gallery uses `content/gallery.json`. Native media stays on the YRD site.
Selected public social posts load only when a visitor chooses the preview button.
There is no automatic Instagram import or private TeamApp/Facebook group feed.

## Current content

- Three photographs already published on the YRD website: `photo-about.jpg`,
  `photo-hero-2.jpg` and `photo-hero-4.jpg`. Their descriptions were checked against
  the actual images. No dates or specific race venues are inferred.
- Two additional club photos supplied by Ullas in December 2026: an overhead
  view of the crew and a river view under the bridges. The overhead photo also
  appears in the home page preview. Display crops and gentle colour adjustments
  use CSS; the full images remain available in the viewer and original links.
- One public reel by `@yarrariverdragons`, dated **19 April 2023**:
  https://www.instagram.com/reel/CrNx2a7ubNH/. Author and publication date were
  checked on 14 December 2026. It is labelled as an archive clip, not a recent post.

No video was copied from Instagram. The optional preview uses Instagram's official
embed script. A direct link remains available when the preview cannot load.

## Add a club photo

1. Put a club-approved image in `src/assets/gallery/`.
2. Add an `items` entry with `id`, `type: "image"`, `src`, `width`, `height`, `title`,
   descriptive `alt`, and a short `caption`.
3. Build the site and check the photo in the gallery viewer.

Use the real dimensions. Each file path must start with `/assets/`.
Only publish material the club has permission to share publicly.

## Add an original video

Add a local MP4 or WebM file and a poster image, then use an entry such as:

```json
{
  "id": "club-training-video",
  "type": "video",
  "src": "/assets/gallery/club-training.mp4",
  "poster": "/assets/gallery/club-training-poster.jpg",
  "captions": "/assets/gallery/club-training.en.vtt",
  "width": 1280,
  "height": 720,
  "title": "Training with the crew",
  "alt": "A description of what this video shows",
  "caption": "A short description of the training session."
}
```

These filenames illustrate the format; they are not existing assets. Supply captions
for spoken audio. Keep the export small enough for a static website. Videos have
standard controls and never autoplay. They pause when the viewer closes or moves
to another item.

## Add a public social clip

Add a `social` entry with an id, provider, public permalink, title, description,
publication date, verification date, and author. Supported providers:

- Instagram posts or reels: `https://www.instagram.com/reel/SHORTCODE/`
- YRD Facebook Page videos: `https://www.facebook.com/YarraRiverDragons/videos/ID/`

Check the actual author, date and content before adding a link. Search snippets can
include dates or captions from related posts. Private group links are not embeds.
To avoid obsolete training details, do not feature old recruitment posts as current
guidance. Selected old clips remain labelled as archive material.

The build rejects unsupported media paths or social URL formats. Social scripts are
not loaded on page visit. Visitors can still view the native photos with social
scripts blocked. Images also have an ordinary link fallback without JavaScript.

## Files and checks

- `src/_includes/gallery-preview.njk`: optional home preview; include
  `/css/gallery.css` on the home page. It needs no JavaScript.
- `src/assets/gallery.js`: native dialog, keyboard/touch controls, video cleanup,
  and opt-in social previews.
- `tests/gallery.spec.js`: viewing, keyboard/focus behaviour, script loading on
  demand, blocked embeds and the no-JavaScript fallback.

The previous `DESIGN.md` default kept the Instagram-only gallery. The user's explicit
request for a native viewer and approval to implement it supersedes that default.
