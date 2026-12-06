# 문서 링크 공유 소개 영상 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (recommended) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** HyperFrames로 S-ERP 문서 링크 공유와 미리보기를 소개하는 30초 편집 가능 영상을 만든다.

**Architecture:** `tools/erp-manual-video/document-link-sharing/`를 독립 HyperFrames 프로젝트로 구성한다. 루트 composition이 씬별 composition을 조합하고 실제 S-ERP UI 동작은 mock API 기반 브라우저 캡처로 보여준다. 캡처된 UI에는 결정론적 모션 그래픽만 더하고, 오디오는 사용 권리가 확인된 기존 소스가 있을 때만 적용한다.

**Tech Stack:** HyperFrames CLI, HTML, CSS, JavaScript, GSAP, FFmpeg/ffprobe, Python 표준 라이브러리.

---

### Task 1: HyperFrames 프로젝트 초기화

**Files:**
- Create: `tools/erp-manual-video/document-link-sharing/` (HyperFrames blank project)
- Create: `tools/erp-manual-video/document-link-sharing/README.md`

- [ ] **Step 1: Check the local HyperFrames CLI and required runtime**

Run: `node --version; npx --yes hyperframes --version; npx --yes hyperframes init --help`
Expected: HyperFrames CLI version and init help print successfully. HyperFrames documentation specifies Node.js 22.19 or newer; if the CLI refuses the current Node 22.17.1, switch to a Node 22.19+ executable for these commands before continuing.

- [ ] **Step 2: Initialize a blank HyperFrames project**

Run: `npx --yes hyperframes init tools/erp-manual-video/document-link-sharing --example blank`
Expected: The target directory contains a valid blank HyperFrames HTML project and required project metadata.

- [ ] **Step 3: Record repeatable local commands**

Create `tools/erp-manual-video/document-link-sharing/README.md` with the exact local workflow:

````markdown
# S-ERP document link sharing video

Requirements: Node.js 22.19+ and FFmpeg.

```powershell
Set-Location .\tools\erp-manual-video\document-link-sharing
npx hyperframes preview
npx hyperframes lint
npx hyperframes check
npx hyperframes render --output renders/document-link-sharing.mp4
```

The composition uses synthetic business data. It does not connect to S-ERP or a database.
````

Expected: A contributor can open, check, and render the project from its directory without accessing production services.

### Task 2: Define the product story and synthetic UI content

**Files:**
- Create: `tools/erp-manual-video/document-link-sharing/src/scene-data.js`
- Create: `docs/spec/20261205/20261205_004_문서링크공유영상_상세사양서.md`

- [ ] **Step 1: Record the exact scene beats and synthetic examples**

Create `scene-data.js` as a frozen array used by the composition:

```js
export const scenes = Object.freeze([
  { id: 'hook', start: 0, duration: 3, title: '문서 링크 하나로, 어디서나 공유' },
  { id: 'sales', start: 3, duration: 5, title: '영업 문서도 링크로 간편하게' },
  { id: 'groupware', start: 8, duration: 5, title: '그룹웨어 문서도 바로 공유' },
  { id: 'previews', start: 13, duration: 10, title: '피드·공지·댓글에서도' },
  { id: 'open', start: 23, duration: 4, title: '제목과 내용을 확인하고 바로 열기' },
  { id: 'end', start: 27, duration: 3, title: '문서가 오가는 모든 곳에, S-ERP' },
]);

export const demoData = Object.freeze({
  customer: '한빛정밀 (데모)',
  salesDocument: '12월 부품 공급 견적서',
  documentNumber: 'QT-2026-1205-018',
  item: '정밀 가공 부품 A-120',
  quantity: '120 EA',
  amount: '₩4,800,000',
  groupwareDocument: '12월 영업 운영 회의자료',
  shortLink: 'https://s-erp.example.com/s/aB7kP2',
});
```

Expected: Scene times total exactly 30 seconds; all business identifiers and records are synthetic and use the reserved `example.com` domain.

- [ ] **Step 2: Write the detailed scene and accuracy specification**

The spec must define 1920×1080 output, frame rate, exact Korean supers, synthetic field values, UI action sequence, allowed preview surfaces, sound, transitions, privacy limits, and render acceptance criteria. Link it to the direction and this plan.

Expected: The implementation can be checked against observable scene timing, wording, data, and behavior rather than a general style description.

### Task 3: Capture the real UI and build editable compositions

**Files:**
- Modify: `tools/erp-manual-video/document-link-sharing/index.html`
- Modify: `tools/erp-manual-video/document-link-sharing/src/scene-data.js`
- Create: `tools/erp-manual-video/document-link-sharing/scripts/capture-ui.mjs`
- Create: `tools/erp-manual-video/document-link-sharing/assets/captures/`
- Create: `tools/erp-manual-video/document-link-sharing/compositions/*.html`

- [ ] **Step 1: Create the composition root and six timed scenes**

Keep `index.html` as the root composition and put each timed scene in `compositions/`, following the loaded HyperFrames authoring skill for the exact template, scene-host, and timeline contract. Timed elements use stable IDs, `.clip`, `data-start`, and `data-duration`; each composition registers one deterministic, seekable root timeline.

Expected: `npx hyperframes lint` recognizes the composition, each clip is in the expected time window, and the total duration is 30 seconds.

- [ ] **Step 2: Build the sales and groupware document screens**

Create reusable UI elements in `index.html`/`styles.css`: compact S-ERP navigation rail, page header/breadcrumb, document table/detail panel, action toolbar, link-copy toast, groupware document editor, and preview card. Use the sales and groupware sample values from `demoData`; use no real service URL, customer, account, or record.

Expected: Sales scene shows opening a representative sales document and copying its short share link; groupware scene shows sharing a document link. Text and controls resemble the existing interface without suggesting unverified permissions or features.

- [ ] **Step 3: Animate the link preview locations and target navigation**

In the preview scene, use fast but readable cuts between the groupware approval-document feed, general feed, notice feed, and sales-screen common preview integration. Animate the same sample short link appearing in each supported location, a card showing its label/title/subtitle/description, and a click that transitions to the document detail. The card must not reveal details before the preview appears.

Expected: The viewer sees a real preview state and a clear destination action, not merely a floating URL or static subtitle.

- [ ] **Step 4: Add restrained motion and typography**

Use the finite GSAP timeline for scene entrance/exit, a slow camera push across the document UI, short focus zooms for the share action/preview card, a pointer travel under 0.6 seconds, and a click ripple. Use the project’s existing brand palette and readable Korean system fonts; keep secondary UI text visible without competing with the scene caption.

Expected: Motion is frame-seekable and deterministic; there are no infinite loops, wall-clock timers, random values, or long idle sections.

- [ ] **Step 5: Run HyperFrames structural checks**

Run from the composition directory: `npx hyperframes lint; npx hyperframes check`
Expected: Both commands exit successfully with no blocking layout, runtime, timing, contrast, or missing-asset errors.

### Task 4: Add approved audio if available and render the MP4

**Files:**
- Create: `tools/erp-manual-video/document-link-sharing/assets/audio/` (only when cleared audio files are available)
- Modify: `tools/erp-manual-video/document-link-sharing/index.html`

- [ ] **Step 1: Generate short original audio assets**

Use only user-provided or locally available audio with confirmed usage rights. Do not synthesize or download audio. If no approved files are available, render silently and record that limitation in the result document.

Expected: No unlicensed or invented music/effects are included.

- [ ] **Step 2: Place audio on HyperFrames tracks**

If cleared audio is available, place it on HyperFrames tracks and synchronize effects only with visible actions. Otherwise omit audio tracks.

Expected: Available audio is synchronized to visible actions and the composition passes `npm run check`.

- [ ] **Step 3: Render the final MP4 locally**

Run: `npx hyperframes render --output renders/document-link-sharing.mp4`
Expected: A nonempty MP4 is written within the project; no web service or production system is contacted.

- [ ] **Step 4: Verify the encoded file**

Run: `ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,sample_rate,channels -of default=noprint_wrappers=1 renders/document-link-sharing.mp4`
Expected: MP4 duration is 30 seconds within one frame and video is 1920×1080; an audio stream is expected only if cleared audio is available.

### Task 5: Inspect scenes and document delivery

**Files:**
- Create: `docs/result/20261205/document-link-sharing-video/20261205_004_문서링크공유영상_결과.md`
- Create: `docs/result/20261205/document-link-sharing-video/screenshots/` (English-only directory name)
- Create: `tools/erp-manual-video/document-link-sharing/renders/document-link-sharing.mp4`

- [ ] **Step 1: Extract review frames from the rendered MP4**

Run FFmpeg to extract frames at 2, 6, 10, 18, 24, and 28.5 seconds into `docs/result/20261205/document-link-sharing-video/screenshots/scene-02.png`, `scene-06.png`, `scene-10.png`, `scene-18.png`, `scene-24.png`, and `scene-28-5.png`.

Expected: The image dimensions are 1920×1080 and each image shows the intended scene rather than a blank transition.

- [ ] **Step 2: Inspect the complete video**

Watch the rendered file from start to finish. Verify that every caption is readable, the preview matches the synthetic fixtures, the pointer/click aligns with its target, and the ending completes cleanly. If audio is present, check for clipping or abrupt cuts.

Expected: All six scene beats tell the documented story with no empty, frozen, or incorrect UI state.

- [ ] **Step 3: Write the result document**

Record source and output paths, duration/dimensions/audio, preview surfaces shown, the synthetic-data privacy note, screenshots, exact verification commands/results, and any unverified limitations. Include a short suggested commit title and body, but do not create a commit.

Expected: The result document lets a reviewer find the editable project, MP4, and evidence without implying production-data verification.
