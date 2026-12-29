# RUNSHIFT — Works on My Machine!

A time trial for an event booth. The car drives itself. **You move the window that decides which roads exist.** Beat the current rival and the next driver races your ghost. The first rival sets a 37.00-second pace.

## Run locally

Use Node.js 20+ and a current desktop browser with Canvas 2D, Web Audio and BroadcastChannel. No install, build, login, API key, CDN or internet connection is needed.

```sh
node server.cjs
```

1. Open [the driver station](http://127.0.0.1:47921/). Optional: enter a three-character tag, not a real name. A short tag is padded; a blank one is generated.
2. Click **Live board** before driving. Move [that window](http://127.0.0.1:47921/?board=1) to the second display. Use the **same browser profile and origin**. Do not run multiple separate driver stations against this scoreboard.
3. Start with a left drag or press the left arrow. Use R to return to a clean grid. Ctrl+C stops the loopback server.

On a static host, serve this directory as-is; no server API is required. Append `?board=1` to the deployed URL. Do not use a file URL for booth timing.

## One lap

| What you see | What to do |
| --- | --- |
| A red wall inside the blue window | Slide left until the nose is outside the window. |
| A gap in the real road | Slide right so the blue bridge stays under you until you cross. |
| A ramp with a gold stripe | Ride it in the blue window. Pull left on the stripe. Your cut launches the car and copies the ramp. |
| Clipboard turns green | Press Space or tap the clipboard. Your copied ramp is now physical. Land on gold, then cover the wall to smash through it. |

Mouse movement, touch drag or left/right arrows (also A/D) move the window. The car accelerates automatically. P or Escape pauses/resumes; F toggles fullscreen where available. The keyboard shortcuts do not steal input while you type a tag. Enter starts from that field.

## Running the booth

- One track keeps the times comparable. The baseline rival is car 07. Once someone finishes faster than 37.00s, the fastest such drive becomes the next rival. A tie at the displayed hundredth keeps the earlier run. Purple is a replay, not a collision object.
- The simulation ends at the finish or at 48 race seconds. Active finishers rank by time; a timeout has a result but no rank. Starting and leaving the controls untouched does not earn a place.
- After ten seconds on the result screen the station clears the tag and resets. Staff can skip the wait. A page losing focus pauses; an abandoned pause returns to the grid after thirty seconds.
- The board tracks the current chase, last result and today's five fastest finishes. Only the best eligible replay, five rows, last result and counter are kept locally. The local calendar date changes the active board. With storage disabled the driver falls back to memory. Without BroadcastChannel, live splits are not available. No name or replay goes to a backend.
- The score table is for a supervised local event, not an authenticated online competition. Reloading during a race abandons it. This is a two-window design for one computer, not remote multiplayer.

## Development

`node --test` runs the built-in Node tests. `npm start` and `npm test` are aliases. No npm install is necessary. The shared IntelliJ IDEA project includes Start and Test configurations; select a local Node interpreter if the IDE asks.

- [Implementation and verification](METHOD.md)
- [JetBrains workflow](JETBRAINS.md)

The two local sprite/background PNGs are original AI-assisted project artwork. Vehicle motion, scenery layers, interface, particles, track and clipboard are composed at runtime. The sound effects are generated in the browser. There is no third-party game footage or music.

## License

Copyright (c) 2026 walletbao. The software and its documentation are [MIT licensed](LICENSE). Game artwork, branding and recorded media have [separate permissions](ASSETS.md) for use with the complete game.
