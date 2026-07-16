# Scripture Mixer

This is a standalone proof of concept for playing scripture narration and background music at the same time.

## What it demonstrates

- Select an existing scripture-reading playlist.
- Add scripture audio from your device and label it with a reference.
- Add background music from your device.
- Build and save a custom playlist from included or added readings.
- Choose included or added background music per playlist.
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

## User-added audio

Use the **Add files** section to add local audio files. Scripture audio needs a typed reference, such as `John 14:27`; background music can use the typed song name or the file name.

Added files are stored in the browser on that device using IndexedDB. They are not uploaded anywhere. If the browser site data is cleared, those added files and custom playlists can be removed by the browser.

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
