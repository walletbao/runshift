# What IntelliJ IDEA changed in RUNSHIFT

The on-screen Run window is an original game mechanic. **The actual development tool was IntelliJ IDEA 2026.3.2 (IU-263.9005.84)**, run through its command-line project inspector by a coding agent. Neither the game UI nor the presence of an IDE project folder is counted as tool use.

## Why run an IDE inspection?

The driver page, spectator page and local server share one small directory but run in different environments. An invalid CSS declaration can still look fine on the development machine, and the simulation tests never parse a browser stylesheet. Two inspections of isolated source snapshots used the same [inspection profile](inspection-profile.xml). Both analyzed 18 files: seven browser scripts, the server and three test scripts, two stylesheets, the HTML, the SVG, the package manifest and two run configurations.

| Inspection findings | Before | After |
| --- | ---: | ---: |
| Errors | 6 | 0 |
| Warnings | 47 | 44 |
| Weak warnings | 1 | 1 |
| **Total** | **54** | **45** |

The [inspection ledger](inspections.csv) is a grouped export of both XML reports. It includes each inspected file, severity, inspection ID, finding count and the SHA-256 of the inspected bytes. The 18 "After" file hashes were checked against the release source. Local paths, IDE caches and account data are excluded. Line-ending conversion on checkout can change the byte hashes.

- **Driver controls.** The IDE flagged `font:600 14px/1.2 inherit`. That shorthand was invalid and overlapped other declarations. Separate family, weight, size and line height now make inheritance explicit.
- **Results and live board.** Five errors concerned unresolved CSS custom properties. Defining defaults on the result and moving rails made the starting colors and positions explicit, before any JavaScript updates. These were static resolution errors, not five observed crashes.
- **Local server.** Both not-found branches now end the response and return without a value. Inconsistent-return warnings fell from three to one. The server tests check methods, host and route handling.

The remaining 45 findings are not hidden: 28 unresolved JavaScript references (Node globals and a legacy audio fallback), 10 potentially unused CSS selectors, five unused JS globals, one return-flow warning on the race factory and one HTTP advisory for the loopback server. Some symbols are used across scripts or created at runtime. A clean error count is not a claim that the program is bug-free.

## Repeat the workflow

Open the repository root in IntelliJ IDEA. The checked-in `.idea` project, `.run` configurations and Node scripts are portable; no user workspace or local SDK path is needed. Select an installed Node 20+ interpreter for the npm run configurations. Use an unpacked copy and an empty output directory outside that copy for the command-line inspection, with the IDE closed:

```powershell
# Set $idea to the path to idea64.exe and $report to an empty output directory.
$source = (Get-Location).Path
$profile = Join-Path $source 'inspection-profile.xml'
& $idea inspect $source $profile $report -d $source -v2
node --test
```

The inspection profile SHA-256 was `798cd265e5ed32ca594800d5586b4af7534d78edf1e54b8745f8a88dc5cf7d0c`. IDE version, plugins and configured libraries can change the diagnostic count. The browser game needs neither an IDE nor an account.

## Division of work

The entrant set the booth brief, requested alternatives, criticized replay value and sponsor-tool usage, and narrowed the prototypes. Codex agents proposed mechanics, implemented the game, ran IDEA inspections, revised the code and ran automated checks. The car and coast use AI-assisted artwork. No claim of human playtesting, manual IDE authoring, Junie or JetBrains Air use is made. See [how the competition and tests work](METHOD.md).
