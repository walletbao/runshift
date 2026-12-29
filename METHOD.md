# From a line of spectators to a time trial

A booth has one pair of controls and many people waiting. A scoreboard tells them a time, not where it came from. RUNSHIFT lets a leader leave behind a rival. If the next driver loses a jump, they can see **when** the other car took off and what that was worth.

## A familiar action with physical consequences

A single move changes collision rules. A red wall matters inside the blue window. A bridge over open water only exists there, too. The first two hazards teach opposite uses of the same motion without a separate tutorial. A fall costs time and triggers a rescue bridge rather than forcing a restart.

The second layer is timing. Slide the window away partway up a ramp. How much ramp the car traveled affects both its launch and the geometry copied to the clipboard, within playable limits. Even a missed boost can leave a usable ramp. The dotted preview and the pasted ramp use the same ballistic solution. The clipboard turns green when the descending path intersects a gold platform. A closer landing to the center extends the boost. Timing a cut and a paste tests anticipation and quick changes of direction; no claim of improved competitive performance is implied.

## One source of time

- The driver advances the race in 1/120-second steps. It interpolates the finish crossing within the last step, then uses the same hundredth for display, ranking and ties. Rendering frequency is separate. To avoid a large jump after a long stall, a single animation callback accepts at most 250 ms of elapsed time. This is a local game clock, not timing hardware.
- At 10 Hz the driver samples distance and height. It adds the exact finish sample and interpolates the leader's path for the next race. The ghost cannot collide with or speed up the live driver. Until someone beats 37.00s, a fixed pace car is used instead.
- The spectator view receives progress, rival progress and action counters over BroadcastChannel. It can request the current snapshot if it opens late. Stale live data expires. The driver commits a bounded local snapshot of results and at most one ghost; no account, analytics service or network scoring API is involved.

## How to check it

1. Start a local copy following the [README](README.md). Open the board before the race, then return focus to the driver. Leave the tag blank to demonstrate generated aliases.
2. Complete a run. Compare the two screens: the result should reference the rival just faced, even if this run has replaced the leader.
3. Let the ten-second countdown expire. The alias field clears; only the daily competition persists. A new race uses the current fastest eligible ghost. Try leaving the driver window during a race: the clock pauses and a 30-second unattended pause resets the station.
4. Run `node --test`. Twelve checks cover ranking and storage, simulator behavior and the local server. The frame-rate regression feeds the same four predefined input patterns at 20, 30, 60 and 144 updates per second and compares results, replay samples and live output. It includes both a timeout and a finish. One isolated non-interference test uses a synthetic fast ghost, never a public score.

## Recorded handoff test

One fresh Chrome profile, one driver window (1280 × 800) and one spectator window (1600 × 900). Six consecutive races, no reloads or storage edits. The test driver used visible cue colors, timed inputs and normal browser key, pointer and click events. It did not read obstacle coordinates, the physics state or the scoring store to steer. Tags below are test aliases, not people. "Input" describes steering and pasting, not typing the tag.

| Run | Tag | Input | Opponent | Time | Green / gold pads | Next rival |
| ---: | --- | --- | --- | ---: | --- | --- |
| 1 | ACE | Keys | Pace 07 | 32.49 s | 1 / 2 | ACE |
| 2 | JET | Keys | ACE | 34.95 s | 0 / 2 | ACE |
| 3 | NIX | Mouse | ACE | 31.69 s | 2 / 2 | NIX |
| 4 | BEX | Keys | NIX | 33.79 s | 2 / 1 | NIX |
| 5 | RIO | Keys | NIX | 33.27 s | 2 / 2 | NIX |
| 6 | LUX | Mouse | NIX | 33.06 s | 2 / 2 | NIX |

All six runs returned to the grid without manual reset. The seventh grid showed a fresh R07 placeholder and NIX at 31.69s. The board kept the five fastest runs in order: NIX, ACE, LUX, RIO, BEX. The edited demo shows the first race, the automatic reset, the same ramp from two different races, the second window and later highlights. The side-by-side comparison is an edit, not split-screen multiplayer. The soundtrack uses the game's own effects, including effects from other runs over some cuts.

The [IDE workflow](JETBRAINS.md) explains what the Node tests would not have caught. Automated runs validate the game loop, not human enjoyment, ease of discovery or the capacity of a real booth.
