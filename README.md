# Floating Lyrics Lite

Keep synced lyrics on top of other windows while you work. This Spicetify extension for Spotify Desktop on Windows lets you seek through a song, control playback, and adjust the volume directly from the popup.

![Floating Lyrics Lite showing synced lyrics, a seek bar at 2:06 of 2:45, and playback and volume controls](docs/floating-lyrics.png)

## Installation

Start with Spotify Desktop and [Spicetify](https://spicetify.app/docs/getting-started) installed and applied. Floating Lyrics Lite works independently of Spicetify Update.

1. [Download Floating-Lyrics-Lite.zip](https://github.com/kimo8882/spicetify-floating-lyrics/releases/latest/download/Floating-Lyrics-Lite.zip) and extract it.
2. Paste `%APPDATA%\spicetify\Extensions` into the File Explorer address bar. Copy `floatingLyricsLite.js` from the extracted folder into that directory.
3. Run these commands in a regular PowerShell window. The second command may restart Spotify.

```powershell
spicetify config extensions floatingLyricsLite.js
spicetify apply
```

If you're updating an existing installation, replace `floatingLyricsLite.js` in the same folder and run `spicetify apply`.

## Usage

Play a track in Spotify and press **Alt + Shift + L** with Spotify focused. You can also click the square with an arrow beside the microphone or choose **Floating lyrics** from your profile menu.

| Control | What it does |
| --- | --- |
| Seek bar | Click to jump to a time. Drag to preview the timestamp and synced lyrics, then release to seek. |
| **←** and **→** | With the seek bar focused, move back or forward 5 seconds. Hold **Shift** for 1-second steps. |
| Song title or synced lyrics | Drag to move the popup. Use the green icon beside **A+** to snap it to a screen corner. |
| **A−** and **A+** | Change the lyric text size. |
| Speaker and volume slider | Click the speaker to mute or unmute Spotify. Drag the slider to adjust its volume. |

The popup uses Picture-in-Picture. If Spotify's Mini Player is open, close it before opening Floating Lyrics.

### Optional lyrics lookup

**Try LRCLIB** is off by default. If you enable it and Spotify has no synced lyrics for a song, the popup sends the track title and artist to `lrclib.net` to look for a match. It includes the album and track duration when available.

## Uninstall

1. Run these two commands in PowerShell.

```powershell
spicetify config extensions floatingLyricsLite.js-
spicetify apply
```

2. Delete `floatingLyricsLite.js` from `%APPDATA%\spicetify\Extensions`.
