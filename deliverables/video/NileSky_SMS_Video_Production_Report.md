# NileSky SMS — Video Production Report

## Deliverables

- `deliverables/video/NileSky_SMS_LinkedIn_Demo.mp4`
- `deliverables/video/NileSky_SMS_LinkedIn_Cover.png`
- `deliverables/video/NileSky_SMS_Video_Storyboard.md`
- `deliverables/video/NileSky_SMS_Video_Narration.md`

## Production method and tools

- Captured the running NileSky SMS web application in a dedicated Microsoft Edge tab using Playwright and the browser’s native `getDisplayMedia` / `MediaRecorder` capture path.
- Verified the application health endpoint and the read-only demo records before capture. The browser session used an existing fictional demo account.
- Added a separately rendered navy aviation title card and closing card. The application interface itself was captured from the live application; the title and closing cards are graphics, not application screens.
- Re-encoded the assembled title, application recording and end card using Edge’s native H.264 MP4 MediaRecorder path and a 1920×1080 canvas.
- Tools: Microsoft Edge 158.0.4370.61, Playwright 1.65.2, Node.js 24.19.0. No application dependencies or source files were changed for production.

## Video specifications

- Container: MP4
- Video codec: H.264 / AVC (`avc1`)
- Resolution: 1920×1080 (16:9)
- Duration: 76.23 seconds, measured by Edge’s decoded media duration
- Capture target: 30 frames per second; the application tab capture track reported 30 fps. Canvas finalization used a 30 fps capture stream. Browser playback decoded through to the end; frame callback count was 1,950 over 76.23 seconds (about 25.6 decoded display frames per second in this playback run), so the encoded cadence may be variable under this browser capture workflow.
- Audio: none. The video uses English on-screen captions; no narration or music is embedded.
- Final MP4 size: 21,112,300 bytes.

## What was captured

The final edit includes an aviation-inspired title card, then the genuine application overview, report RPT-2026-0006, hazard HAZ-2026-0004 and its 5×5 matrix, action ACT-2026-0005 and its recorded evidence reference, independent verification, separate residual risk history, acceptance and Closed status. A closing card identifies the technology stack and academic limitations.

The live records were inspected before recording and viewed read-only. No report was resubmitted, no workflow transition was executed, and no risk/action/closure record was changed. The dashboard and record data remain fictional demonstration data, as stated in the application’s visible DEMO DATA banner.

## Verification and quality review

- Confirmed the MP4 exists and is 21,112,300 bytes.
- Opened and decoded the MP4 with Microsoft Edge. Playback reached `ended=true` at 76.2259 seconds without a media decode error.
- Playback reported 1920×1080 video and 1,950 rendered video-frame callbacks. See the cadence note above; this is a browser playback observation, not a claim of a constant 30 fps stream.
- Extracted and visually inspected representative frames at the beginning, title-to-app transition, dashboard, risk matrix/history, late outcome and closing card. Text was readable at full 1080p, the closing card and disclaimer were present, and no development tools or credentials were visible.
- Extracted frames are retained under `deliverables/video/production/qa-frame-*.png` for review.

## Limitations and deviations

- The requested video is 76 seconds. On-screen captions are used instead of narration or music.
- The browser reported 30 fps for the original screen capture track and the final canvas stream was configured for 30 fps, but observed Edge playback decoded approximately 25.6 frames per second on average in the verification run. This browser-only recording path does not guarantee a constant 30 fps presentation cadence.
- The video demonstrates the current, already-closed fictional scenario. It does not replay or trigger workflow steps. The action’s evidence reference is demo text, not a claim of real-world evidence.
- The project remains an academic prototype. It is not ICAO/ECAA certified, is not an approved operational SMS, and is not production-ready. No regulatory compliance or safety guarantee is claimed.
- Full playback was decoded in Edge to completion. Visual inspection was performed on representative extracted frames rather than a human watching every second of the clip.
