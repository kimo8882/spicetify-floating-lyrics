# Floating Lyrics Lite (Spicetify — Windows)

A lightweight floating lyrics popup extension for Spotify Desktop with Spicetify installed and applied. Works independently from Spicetify Update.

## Installation

1. Extract the ZIP file.
2. Paste `%APPDATA%\spicetify\Extensions` into the File Explorer address bar and copy `floatingLyricsLite.js` into that folder (no need to open the `.js` file).
3. Open a standard PowerShell window and run the following commands one at a time (`apply` may restart Spotify):

```powershell
spicetify config extensions floatingLyricsLite.js
spicetify apply
```

## Usage

- **Open the popup:** Start playing a track in Spotify, then do any of the following:
  - Press `Alt + Shift + L`
  - Click the square-with-arrow icon near the microphone icon
  - Choose **Floating lyrics** from your profile menu
- **Position & volume:** Click the blue icon next to `A+` to move the popup to one of the four corners. Use the slider next to the speaker icon to adjust Spotify's volume.
- **Window compatibility:** Spotify must support Picture-in-Picture (PiP). If you are using Spotify's Mini Player, close it before opening the popup.
- **Lyrics fallback (Try LRCLIB):** Some tracks do not have synced lyrics on Spotify. **Try LRCLIB** is off by default; when turned on, the extension may send the track title, artist, album, and duration to `lrclib.net` to look up synced lyrics while the popup is open.

## Uninstall

1. Run these two commands in PowerShell:

```powershell
spicetify config extensions floatingLyricsLite.js-
spicetify apply
```

2. Delete `floatingLyricsLite.js` from `%APPDATA%\spicetify\Extensions`.
