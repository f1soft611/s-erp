# S-ERP Manual Video Toolkit

> **Current pilot:** Playwright, givemotion and FFmpeg only. A private draft is in `private-take\pilot-focused.mp4`; it includes test database values and needs a complete privacy and visual review before distribution. See `docs\result\20261205\manual-video-pilot\result.md` and the scenario in `docs\spec\20261205\20261205_001_작업표준서_메뉴얼영상_시나리오.md`. The previous pilot below is historical and was not used.

### Rebuild this draft

The private recording `private-take\capture.webm` is not committed. Keep it private: it contains values displayed by the test database. With the recording present, run:

```powershell
Push-Location tools\erp-manual-video
ffmpeg -y -i private-take\capture.webm -vf "crop=1536:864:384:0,scale=1920:1080" -c:v libvpx-vp9 -crf 22 -b:v 0 -an private-take\focused.webm
ffmpeg -y -loop 1 -framerate 30 -t 1.4 -i scenarios\pilot-media\menu-collapsed.png -loop 1 -framerate 30 -t 1.6 -i scenarios\pilot-media\menu-expanded.png -loop 1 -framerate 30 -t 1.5 -i scenarios\pilot-media\menu-selected.png -filter_complex "[0:v]scale=1052:-2,pad=1920:1080:434:300:color=0xf5f6fb,setsar=1[v0];[1:v]scale=1052:-2,pad=1920:1080:434:300:color=0xf5f6fb,setsar=1[v1];[2:v]scale=1052:-2,pad=1920:1080:434:300:color=0xf5f6fb,setsar=1[v2];[v0][v1][v2]concat=n=3:v=1:a=0,format=yuv420p[out]" -map "[out]" -c:v libvpx-vp9 -b:v 0 -crf 22 private-take\menu.webm
ffmpeg -y -loop 1 -framerate 30 -t 3 -i scenarios\pilot-media\validation.png -vf "crop=1536:864:384:0,scale=1920:1080,format=yuv420p" -c:v libvpx-vp9 -b:v 0 -crf 22 private-take\validation.webm
Copy-Item scenarios\work-standard-pilot.json private-take\pilot-focused.json
npm run compose -- private-take\pilot-focused.json private-take\pilot-focused.html
npx --no-install givemotion check private-take\pilot-focused.html
npx --no-install givemotion render private-take\pilot-focused.html -o private-take\pilot-focused.mp4
Pop-Location
```

`scenarios\work-standard-pilot.json` records source-time cuts and transformed click positions for this take only. The first two shots combine verified UI stills; the following four use cropped continuous footage, and the last uses the original to retain the success notification. Arrow and highlight coordinates use the same transformed viewport. Do not reuse these coordinates with a different take. `scripts\pilot-capture.playwright.js` was run via Playwright MCP using an already signed-in browser; it creates a real test record and must not be rerun against the same item. It is a single-use pilot script, not a general-purpose capture command.

## New local composition template

### Capture prerequisites

The recorder requires Windows, the local isolated test-DB MCP server, a separately running loopback-only ERP backend connected to the isolated test DB, synthetic test data and a local frontend configured to call that backend directly. It checks backend sockets against the MCP's live database-session metadata and refuses to start when database identity or role permissions cannot be verified. No alternate DB server or remote backend is allowed. A network check cannot prove the frontend is the intended ERP application or that its visible data is synthetic; verify both independently before capture.

Create a recording plan with `frontend`, `backend`, `path`, and a CSS `readySelector`. `steps` is an ordered array of unique lowercase `id`s and `action`s: `click` with `selector`, `fill` with `selector` and synthetic `value`, or `wait` with `milliseconds` (0–10000). Use selectors and values observed in the actual isolated UI; do not put credentials in the plan.

```powershell
Push-Location tools\erp-manual-video
npm ci
npm run record -- <recording-plan.json> <new-private-output-directory>
Pop-Location
```

Sign in to the first browser context and press Enter in the terminal only after the target page is ready. Authentication state is copied in memory to a fresh recording context, not written to a file. The recorder blocks external requests and password-field fills. It does not guarantee that the recorded application will not display credentials or other sensitive content. It outputs an unreviewed `capture.webm` and `events.json`; keep both private. Failed captures can leave raw video in the output directory and must also remain private. Event times and coordinates require alignment with the actual recording frames. Review the complete recording for sensitive content and verify each timestamp and location before using it. The recorder's full capture path has not yet been verified against an isolated ERP environment.

### Compose and render

The reusable HTML generator accepts a JSON manifest with a 16:9 Playwright recording, source-time cut ranges, captions, and recorded click positions. Each path is relative to the generated HTML, and must point to a local file alongside it or in a subdirectory. Do not copy credentials, real business data or unverified coordinates into the manifest.

```json
{
  "title": "작업표준서 등록",
  "viewport": { "width": 1920, "height": 1080 },
  "shots": [{
    "source": "media/capture.webm",
    "sourceStart": 0,
    "sourceEnd": 5,
    "speed": 1,
    "title": "기본정보 입력",
    "caption": "관리번호를 입력합니다.",
    "clicks": [{ "time": 1, "x": 600, "y": 400 }],
    "highlights": [{ "start": 1, "end": 3, "x": 500, "y": 370, "width": 200, "height": 60 }]
  }]
}
```

These are illustrative format values, not verified pilot timings or coordinates. Record the values from the actual Playwright session and replace them before rendering. Highlight boxes and click coordinates are relative to the recording viewport; times refer to the untrimmed source video. The generator rejects out-of-range events and non-16:9 viewports. It creates a 1920×1080 composition with a browser frame, caption card, soft zoom, and timed pulse/highlight.

```powershell
Push-Location tools\erp-manual-video
npm ci
npm run compose -- <manifest.json> <composition.html>
npx givemotion check <composition.html>
npx givemotion render <composition.html> -o <video.mp4>
Pop-Location
```

Review the actual full output for privacy and match every caption and highlight against the recording. Neither the generator nor recorder proves that a save succeeded; check the actual response and visible result in the verified isolated environment.

## Historical material

The earlier `scenarios\work-standard-registration.json` belongs to a different workflow and is not an input to this pilot. Never publish an unreviewed recording or contact sheet.
