# Scripture Mixer

This is a standalone proof of concept for playing scripture narration and background music at the same time.

## What it demonstrates

- Select an existing scripture-reading playlist.
- Build and save a custom playlist from included readings.
- Choose background music per playlist.
- Play scripture narration and background music simultaneously.
- Keep the background music running while scripture advances to the next item.
- Control scripture and music volume separately.
- Save each playlist's music choice and volume mix in browser storage.
- Fade out the background music when the playlist ends.

## Files to look at

- `index.html` contains the app structure and audio elements.
- `app.js` contains the playlist model, dual-audio controller, saved settings, and fade logic.
- `styles.css` contains the responsive interface.
- `media/scripture` contains generated sample narration audio.
- `media/music` contains generated sample instrumental loops.

## Porting notes

In a real app, the important change is usually not a rewrite. Add a second audio object for background music, keep the existing scripture player as the primary audio object, and store a small settings object on each playlist:

```json
{
  "musicId": "gentle-morning",
  "narrationVolume": 1,
  "musicVolume": 0.22
}
```

For iPhone Safari, start both audio elements from the same user tap. Avoid relying on autoplay, background tabs, or outside streaming services for the first version.
