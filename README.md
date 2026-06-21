# flipclock

A beautiful, minimal aesthetic flip clock for your browser with a daily to-do list, timeline planner, and 17 color themes.

![Themes](https://img.shields.io/badge/themes-17-blueviolet) ![Vanilla JS](https://img.shields.io/badge/built%20with-vanilla%20JS-yellow) ![No deps](https://img.shields.io/badge/dependencies-none-brightgreen)

---

## Features

- **Flip clock** - smooth CSS flip animation, 12h/24h toggle
- **17 color themes** - Lavender, Blush, Aqua, Ink, Lime, Peach, Violet, Cream, Butter, Mint, Rose, Sky, Mango, Berry, Graphite, Ocean, Sunset
- **Daily to-do list** - add, complete, and carry over tasks across days
- **Calendar view** - browse and manage tasks by date
- **Timeline planner** - block out your day with labeled focus sessions
- **Fullscreen mode** - press F or double-click to toggle
- **Wake Lock** - keeps your screen on while the clock is open
- **Local storage** - all data saved in your browser, no backend needed
- **Zero dependencies** - pure HTML, CSS, and vanilla JS

---

## Getting Started

Open `index.html` in any modern browser. No build step, no install.

```bash
git clone https://github.com/Prashamm/flip-clock.git
cd flip-clock
# then open index.html in your browser
```

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| F | Toggle fullscreen |
| Esc | Close panel / exit fullscreen |
| Arrow Left / Right (in todo panel) | Navigate between days |

---

## Optional Features

### Live Audio (YouTube stream)

The live button is already in `index.html` inside `.live-controls` but is **disabled by default** (no video ID set).

To enable it:
1. Open `script.js` and add your YouTube video or stream ID near the top:
   ```js
   const LIVE_VIDEO_ID = "YOUR_YOUTUBE_VIDEO_ID";
   ```
   The ID is the part after `?v=` in the YouTube URL.
   Example: `https://www.youtube.com/watch?v=dQw4w9WgXcQ` -> ID is `dQw4w9WgXcQ`
2. Restore the live audio functions (`ensureYouTubePlayer`, `startLiveAudio`, `toggleLiveAudio`, `updateLiveUi`, `pauseLiveAudio`) and the `liveToggle` event listener.

### Music Player

The music controls are in `index.html` inside `.music-controls` but are **disabled by default**.

To enable:
1. Create a `/music` folder and drop in your `.mp3` / `.m4a` files.
2. Set up a small server that returns a JSON array of filenames at `GET /api/music`.
3. In `script.js`, restore `MUSIC_LIST_URL`, `TRACKS`, and all music functions (`setTrack`, `loadMusicLibrary`, `playMusic`, `updateMusicUi`, `toggleMusic`, `nextMusic`, `previousMusic`).

---

## File Structure

```
flipclock/
├── index.html    # App shell and markup
├── script.js     # All app logic (clock, todos, timeline, themes)
├── style.css     # Styles and all theme variables
└── README.md
```

---

## Browser Support

All modern browsers (Chrome, Firefox, Safari, Edge). Wake Lock requires Chrome/Edge on supported platforms.

---

## License

MIT
