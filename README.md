![MediScan AI — Chest X-ray review](assets/cover.svg)

**React · TypeScript · FastAPI · PyTorch · Docker**

MediScan AI is a chest X-ray review prototype. Inspect a model's findings, compare them with notes and record a review while preserving the original prediction.

**[Full video · 2:58 · Chapters](https://starirene9.github.io/MediScan-AI/)** &nbsp; · &nbsp; **[Try the guest demo](https://mediscan-ai-production-d681.up.railway.app/demo)** &nbsp; · &nbsp; [Screen guide](#workspace-tour) &nbsp; · &nbsp; [Model evaluation](#evaluation)

No sign-in is needed for the video or guest demo. The preview shows one frame per chapter. The full tour scrolls through each screen in order. Select the preview to watch with English captions, or choose a timestamp below to replay a chapter.

[![Animated preview of the dashboard, worklist, upload, review tabs, assistant and quality monitoring](docs/media/review-workflow.gif)](https://starirene9.github.io/MediScan-AI/)

## Workspace tour

| Time | Screen | What to look for |
|---|---|---|
| [00:00](https://starirene9.github.io/MediScan-AI/#t=0) | [Dashboard](docs/screenshots/queue.png) | Switch between pending and recently reviewed studies. |
| [00:08](https://starirene9.github.io/MediScan-AI/#t=8.267) | [Studies Worklist](docs/screenshots/worklist.png) | Find a case using the search field. |
| [00:17](https://starirene9.github.io/MediScan-AI/#t=17.867) | [X-ray Upload](docs/screenshots/upload.png) | Preview an image and run inference before saving. |
| [00:36](https://starirene9.github.io/MediScan-AI/#t=36.933) | Analysis results | Compare the image and overlay before saving the study. |
| [00:57](https://starirene9.github.io/MediScan-AI/#t=57.867) | [Findings](docs/screenshots/study-tabs.png) | Explore individual scores and the Grad-CAM overlay. |
| [01:21](https://starirene9.github.io/MediScan-AI/#t=81.067) | [Review](docs/screenshots/review.png) | Accept the label or choose a correction and reason. |
| [01:32](https://starirene9.github.io/MediScan-AI/#t=92.4) | [Report](docs/screenshots/report.png) | Structure synthetic notes into an editable draft. |
| [01:49](https://starirene9.github.io/MediScan-AI/#t=109.667) | [History](docs/screenshots/history.png) | Inspect the study’s recorded events. |
| [01:57](https://starirene9.github.io/MediScan-AI/#t=117.333) | [Study tools](docs/screenshots/study-assistant.png) | Inspect findings near the model threshold. |
| [02:06](https://starirene9.github.io/MediScan-AI/#t=126) | Model evaluation | Open the evaluation metrics in the assistant. |
| [02:15](https://starirene9.github.io/MediScan-AI/#t=135.267) | [Clinical chat](docs/screenshots/chat.png) | Compose a question in the separate chat tab. The example is unsent. |
| [02:31](https://starirene9.github.io/MediScan-AI/#t=151.467) | [AI Quality](docs/screenshots/quality.png) | Separate analysis success from review decisions. |
| [02:41](https://starirene9.github.io/MediScan-AI/#t=161.933) | [Activity](docs/screenshots/activity.png) | Scroll through recent AI activity. |

Recorded locally with automated pointer interactions and synthetic notes. We selected [public JPEG case C](public/samples/CREDITS.md) for visual clarity. The scores and overlay are unchanged. This single example cannot establish diagnostic accuracy. [Product decisions](docs/case-study.md) · [Run locally](#local-development)

## Guest demo

[Run an interactive analysis](https://mediscan-ai-production-d681.up.railway.app/demo) using a fixed sample. Compare the X-ray with Grad-CAM and accept or override the suggestion. Use **Try another case** to clear the current review. Never upload personal medical records.

![Case A showing the DICOM viewer, Grad-CAM, per-finding thresholds, review actions and Try another case](docs/screenshots/demo-review.png)

*The heatmap highlights regions that influenced a model score. It cannot establish a lesion boundary or diagnosis. [Image credits and conversions](public/samples/CREDITS.md) · [External evaluation](docs/eval/phase28/adult/README.md)*

| NIH test images | Finding labels | Mean AUROC |
| :---: | :---: | :---: |
| **25,596** | **14** | **0.717** |

## Phase 8.2–8.8 · From queue to review

Start with **Pending Review** or **Recently reviewed**. The summary cards lead to the corresponding worklist filters. A study opens with its image and four tabs. **Findings** shows model output, **Review** records a decision, **Report** contains notes and drafts, and **History** lists reviewed versions. Switch tabs without losing edits. Navigation warns before discarding unfinished work. Opt in to open the next pending study after review. The queue follows upload time, with no urgency ranking.

![Saved study with image controls and tabbed findings](docs/screenshots/study-tabs.png)

Open **Clinical Assistant** from the study toolbar for a right-hand panel on desktop or a full-screen panel on phones. The comparison shown here uses unrelated public samples linked for a simulated workflow.

[Assistant beside the image](docs/screenshots/study-assistant.png) · [Mobile queue](docs/screenshots/queue-mobile.png) · [Activity filter](docs/screenshots/activity.png)

## Phase 3 · Interactive demo

The [case selector](src/pages/demo/Demo.tsx) always serves the same three published adult radiographs from the Phase 2.8 external evaluation. The API runs inference on demand. The examples illustrate the workflow and cannot establish accuracy or independence from pretraining.

| Case | Input | What to inspect |
| --- | --- | --- |
| A | 8-bit DICOM Secondary Capture derived from a published JPEG | Adjust window and level. The conversion preserves the published grayscale input, with no original scanner bit depth or physical spacing available. |
| B | PNG | The arrow belongs to the published figure. Switch off Grad-CAM to see it independently. |
| C | JPEG | Compare the full set of scores and try an override. |

![Three fixed cases with a preview, source credit and analysis button](docs/screenshots/demo-cases.png)

Guest reviews live in page memory and never enter the worklist. The API still writes rendered images and overlays to demo storage. When the server returns HTTP 429, the demo shows the wait time and disables analysis until the countdown ends. It never resubmits automatically.

## Phase 3.5 · Understanding the scores

Each finding shows the threshold used by the [inference service](backend/app/services/inference_service.py) when available. The server flags findings before rounding. A displayed score of 50% is not a calibrated probability of disease. Older records without threshold metadata omit that field.

All three external cases carry the pneumonia dataset label. Only B cleared the model's pneumonia threshold in our evaluation. The primary finding can be a different label. Inspect all 14 scores to see how the model can miss a reference label.

| Tablet review in dark mode | Mobile case selection |
| --- | --- |
| ![Tablet review showing scores, overlay controls and review actions](docs/screenshots/demo-tablet.png) | <img src="docs/screenshots/demo-mobile.png" width="230" alt="Mobile dark mode case selector with the original publication arrow"> |

## Phase 4.8 · Rule-based clinical documentation

After analysis, select **Generate structured report**. The demo notes are synthetic writing exercises independent of the X-ray. In the workspace, the report uses the current **Radiologist Notes**. The [server-side formatter](backend/app/services/documentation.py) expands supported abbreviations, preserves negations and keeps model scores in a separate reference panel. Unsupported wording stays verbatim for manual review. Reviewers can edit, compare and save versions on a saved study.

Report generation makes **zero LLM requests** and needs no provider key. The [Clinical Assistant](backend/app/services/chat_service.py) still uses Groq for conversational questions. Notes go to the application server, so use synthetic data only.

| Structured draft from Case A notes | Edited impression flagged for review |
| --- | --- |
| [![Original notes, rule-based draft and separate model reference](docs/screenshots/clinical-documentation.png)](docs/screenshots/clinical-documentation.png) | [![Review showing a manual change alongside the original impression](docs/screenshots/note-comparison.png)](docs/screenshots/note-comparison.png) |

[Mobile dark mode](docs/screenshots/mobile-documentation.png) · [Tablet layout](docs/screenshots/tablet-documentation.png) · [Review workflow and limits](docs/phase4-reports.md)

## Phase 4.9 · Did an LLM improve these drafts?

We compared three archived Qwen 3.8 27B responses with the current formatter on the same synthetic notes. The [offline evaluation](backend/scripts/evaluate_documentation.py) checks the observation list, including negation, then compares the rendered findings, impression and limitations. Both paths share the same renderer.

| Example | Source observations | Preserved after validation | Rendered text matches rules |
| --- | ---: | ---: | :---: |
| A · Abbreviations and coordinated negation | 4 | 4 | Yes |
| B · Left-sided findings | 3 | 3 | Yes |
| C · Negative observations only | 3 | 3 | Yes |

All 10 observations were preserved. The validated drafts matched the rule-based output in **3 of 3 cases**. We removed the provider dependency from reporting to avoid token charges and rate-limit failures for this workflow. This comparison covers three short examples. It does not establish clinical accuracy, time savings or equivalence on unrestricted notes.

To reproduce without a provider key, run `python -m scripts.evaluate_documentation` from `backend/`. [Evaluation details and limitations](docs/phase4-reports.md) · [Archived outputs](backend/tests/fixtures/clinical-notes.json)

## Phase 5 · Clinical Assistant

Open a saved study in the signed-in workspace and select **Clinical Assistant → Study tools**. The public guest demo does not include this panel. Each button runs a read-only lookup on the application server without an LLM key.

| Study tools | Compare previous study |
|---|---|
| ![Five saved-study lookups and optional question field](docs/screenshots/assistant-tools.png) | ![Simulated comparison with linked source IDs and score changes in percentage points](docs/screenshots/assistant-comparison.png) |

- **Summarize findings** shows flagged scores and the saved review decision when available.
- **Review near-threshold scores** lists scores within five percentage points of their stored cutoffs. Distance from a cutoff does not measure clinical certainty.
- **Compare previous study** uses the latest earlier upload with the same patient ID and modality. To link a new upload, choose **Upload follow-up**, confirm the patient link and save to the worklist. The screenshots pair unrelated public samples under a synthetic ID to demonstrate navigation. Score changes cannot establish disease progression.
- **Check saved notes** compares recognized terms and explicit negation with model flags. It skips location and severity and leaves unmentioned findings unknown.
- **Model performance & limits** shows per-label counts from the [Phase 2.8 evaluation](docs/eval/phase28/adult/README.md). These numbers describe agreement with dataset labels.

| Tablet · Thresholds | Mobile · Dark mode | Desktop · Evaluation |
|---|---|---|
| ![Score gaps on tablet](docs/screenshots/tablet-assistant.png) | ![Synthetic note and model disagreement on mobile](docs/screenshots/phone-assistant.png) | ![Pneumonia sensitivity and specificity with denominators](docs/screenshots/assistant-metrics.png) |

**Where the LLM fits.** Typing a question in Study tools sends the question and routing instructions to Groq. The [server](backend/app/services/assistant_tools.py) accepts one allowlisted tool with empty arguments, then retrieves the data itself. It does not send the lookup result back to Groq. The separate **Clinical chat** tab can send conversation history and study context, including notes. Use synthetic data only. Provider calls may incur charges.

In a three-question smoke test, Groq selected the expected tool for thresholds, previous studies and notes (3/3). This small check covers routing only. [Automated tests](backend/tests/test_assistant_tools.py) also cover invalid tool calls and patient boundaries.

## Phase 6 · AI Quality

In the signed-in workspace, select **AI Quality** to inspect analysis success and latency, tool use, errors and reviewer feedback. Select **Override label** on a saved study to record an optional reason. The activity filter links saved decisions and report versions to their study.

![AI Quality desktop dashboard with local test traffic and seeded decisions](docs/screenshots/quality.png)

[Mobile dark mode](docs/screenshots/quality-mobile.png) · [Tablet](docs/screenshots/quality-tablet.png) · [Metric definitions and limitations](docs/quality.md)

The screenshot shows local test requests, not production outcomes. Success means an HTTP 2xx analysis response. Review counts use the latest decision per saved study. Neither metric measures diagnostic accuracy.

## Phase 7 · Access and readiness

The optional private workspace gate covers the UI, API and uploads. It is disabled by default. The demo login alone does not protect data. Use synthetic data only. See the [deployment checklist](DEPLOY.md) before enabling private access. The readiness probe checks storage, schema and the frontend separately from model warmup.

## Inside the review workflow

1. [Image inference](backend/app/services/inference_service.py) prepares the image and computes per-label scores with a pretrained DenseNet-121.
2. [The review panel](src/components/shared/ClinicalReviewPanel.tsx) captures the reviewer’s decision and optional note.
3. For saved workspace studies, [the study service](backend/app/services/study_service.py) stores the decision separately from the original prediction.

[See the threshold decision](#threshold-decision) · [Inspect the evaluation data](docs/eval/nih_test_auroc.json) · [Explore API tests](backend/tests)

## Recent engineering work

**Phase 2.8 · Model validation.** We retained the multi-source DenseNet-121 and its 0.5 operating points. On 2,109 adult NIH images, candidate thresholds raised mean sensitivity from 73.1% to 78.5% but lowered macro F1 from 0.202 to 0.180. The offline evaluation checks patient separation, duplicate inputs and sensitivity to image transformations. The separate four-class training script now selects checkpoints on validation patients and reserves the official test set for an explicit final run.

[Read the evaluation](docs/eval/phase28/README.md) · [Compare adult results](docs/eval/phase28/adult/adult.csv) · [Inspect the threshold experiment](backend/scripts/compare_adult.py)

| Phase | What changed | How to check locally |
| --- | --- | --- |
| 1 · Clinical review | [Review drafts](src/components/shared/reviewDraft.ts) exclude the predicted label from override choices and isolate unsaved notes. | Start an override, type a note, cancel and accept. Only the previously saved note should remain. |
| 2 · DICOM viewer | [DICOM decoding](backend/app/services/dicom_service.py) preserves pixel samples for interactive windowing. The viewer supports zoom, inversion, reset and Grad-CAM opacity. | Analyze a supported file, adjust Width and Level, then save and reopen the study from the worklist. Display adjustments leave model scores unchanged. |
| 2.5 · Loading performance | The workspace, routes and chat Markdown renderer load on demand. The main production JS chunk went from about 1.28 MB to 493 kB (161 kB gzip) in local builds. | Run `npm run build` and inspect the index chunk. Other chunks load separately, so this measures entry size only. |
| 2.6 · Upload validation | [Server-side validation](backend/app/services/raster_service.py) checks decoded images, handles EXIF rotation and scales 16-bit grayscale PNGs. Replacing an image clears prior results and notes. | Choose **Same patient** to retain the name once. Try an animated GIF, then a valid PNG. A rejected replacement clears the prior name and disables analysis until a valid preview loads. |
| 2.7 · Responsive workspace | The header groups language and theme controls. Study metadata, image controls and prediction details adapt to the available width. The upload area shows the privacy notice, formats and size limits before selection. | Switch themes, compare the original and overlay side by side, then narrow the window and open a study from the mobile worklist. |
| Dashboard and worklist | Select a 7-, 30- or 90-day trend window. The distribution chart shows the total. Summary cards link to the worklist, where [filters](src/pages/studies/worklistFilters.ts) combine search, review status and upload date. | Select **Pending Review**, compare the count, then narrow the date range. Open a row to see notes or use its menu for edit and delete actions. |
| Read reliability | [API reads](src/services/apiClient.ts) have a five-second deadline per attempt. Network failures, timeouts and HTTP 408, 500, 502, 503 or 504 trigger one retry after 350 ms. The dashboard and worklist show a localized **Retry** action on failure. | With the frontend running separately, stop the API and reload the dashboard. Restart the API and select **Retry**. [Tests](src/services/read.test.ts) also cover stale responses and recovery. |

The two attempts take about 10.35 seconds if both time out. Browser scheduling can add delay. Automatic retries exclude writes, uploads, AI analysis and chat. A late response from an earlier list or dashboard request cannot overwrite a newer request's result.

### Supported inputs and privacy

- Use synthetic or de-identified data only. Selecting a file sends it to the server for preview, before analysis. The app cannot detect identifying text embedded in pixels.
- **Limits** — one frame, up to 32 MiB, 4,096 pixels per side and 12 million pixels total. Corrupt files and images with no usable contrast are rejected.
- **JPEG, PNG, WebP and static GIF** are normalized to grayscale PNG for analysis and storage.
- **DICOM** requires uncompressed little-endian, monochrome DX or CR chest images with AP or PA view, linear windowing and `BurnedInAnnotation=NO`. The server saves a rendered PNG, pixel samples and display parameters. The annotation flag cannot guarantee anonymity.

These changes can be tested locally. The public demo may run an earlier revision. [Upload tests](backend/tests/test_upload_validation.py) and [DICOM tests](backend/tests/test_dicom.py) check software behavior. The model evaluation below is separate.

## Screenshots

Additional workspace views captured locally with seeded examples. Select a screenshot to inspect it at full size.

| Dashboard and recent studies | Worklist and review details |
| --- | --- |
| [![Dashboard with a pending review queue and summary cards](docs/screenshots/queue.png)](docs/screenshots/queue.png) | [![Worklist showing search, filters and study rows](docs/screenshots/worklist.png)](docs/screenshots/worklist.png) |

| X-ray upload | Mobile worklist |
| --- | :---: |
| [![Upload preview with a public sample](docs/screenshots/upload.png)](docs/screenshots/upload.png) | <a href="docs/screenshots/mobile-worklist.png"><img src="docs/screenshots/mobile-worklist.png" width="180" alt="Mobile study cards with filters and review status"></a> |

## Architecture

```mermaid
flowchart LR
    Browser["React 19 SPA<br/>Redux Toolkit · MUI · i18n"] -->|"/api, /uploads"| API["FastAPI"]
    API --> DB[("SQLite<br/>studies + reviews")]
    API --> Inference["Inference service<br/>TorchXRayVision DenseNet-121"]
    Inference --> GradCAM["Grad-CAM<br/>heatmap + focus badge"]
    API --> Chat["Clinical chat"] --> Groq["Groq LLM API"]
    API --> Tools["Read-only study tools"]
    Tools -. "Typed question routing only" .-> Groq
    API --> Guard["Demo guard<br/>rate limits · periodic reset"]
```

In production a single Docker container serves the API, uploaded images, and the built SPA from one origin.

## AI/ML

### Data

[NIH ChestX-ray14](https://nihcc.app.box.com/v/ChestXray-NIHCC): 112,120 frontal chest X-rays with 14 disease labels mined from radiology reports. Evaluation uses the official patient-wise `test_list.txt` split.

### Model

[TorchXRayVision](https://github.com/mlmed/torchxrayvision) DenseNet-121 (`densenet121-res224-all`), pretrained on several public chest X-ray datasets.

- **Multi-label output** matches the clinical reality that one X-ray can show several findings, and every NIH-14 class can be explained with its own Grad-CAM.
- **Operating-point scaling:** TorchXRayVision normalizes each pathology so that 0.5 is its validation operating point, which gives a principled default threshold.
- **Runtime:** CPU inference on Railway. Upload, model warm-up and Grad-CAM add latency beyond the forward pass.

### Evaluation

Full NIH official test split, 25,596 images, same preprocessing as the `/analyze` endpoint. Sensitivity and specificity are at the deployed thresholds.

| Pathology | Positives | AUROC | Sensitivity | Specificity |
|--|--:|--:|--:|--:|
| Hernia | 86 | 0.874 | 0.663 | 0.971 |
| Cardiomegaly | 1,069 | 0.847 | 0.643 | 0.865 |
| Effusion | 4,658 | 0.780 | 0.837 | 0.572 |
| Edema | 925 | 0.774 | 0.615 | 0.760 |
| Mass | 1,748 | 0.736 | 0.954 | 0.213 |
| Atelectasis | 3,279 | 0.717 | 0.797 | 0.504 |
| Consolidation | 1,815 | 0.695 | 0.901 | 0.368 |
| Pleural Thickening | 1,143 | 0.691 | 0.815 | 0.419 |
| Fibrosis | 435 | 0.688 | 0.956 | 0.212 |
| Infiltration | 6,112 | 0.662 | 0.938 | 0.139 |
| Pneumothorax | 2,665 | 0.660 | 0.887 | 0.357 |
| Nodule | 1,623 | 0.657 | 0.882 | 0.231 |
| Pneumonia | 555 | 0.653 | 0.517 | 0.682 |
| Emphysema | 1,093 | 0.597 | 0.741 | 0.387 |
| **Mean** | | **0.717** | | |

Raw output: [`docs/eval/nih_test_auroc.json`](docs/eval/nih_test_auroc.json). Reproduce with:

```bash
cd backend && source .venv/bin/activate
python scripts/eval_nih_auroc.py --archive /path/to/nih-archive --out ../docs/eval/nih_test_auroc.json
```

### External evaluation

[Phase 2.8 validation report](docs/eval/phase28/README.md) compares two frozen models on NIH samples and a separate pediatric pneumonia dataset. At the current threshold the multi-source model flagged only 67 of 390 pneumonia-positive external images. The report covers population differences, limitations and sensitivity to brightness changes.

[Adult comparison](docs/eval/phase28/adult/README.md) · Lowering the pneumonia threshold found 9 more positive labels at the cost of 328 more false positives on a 2,109-image NIH subset. We kept the original settings for the demo.

### Threshold decision

The product is a screening worklist: a missed finding is worse than an extra one a radiologist dismisses. I first auto-tuned per-pathology thresholds (`tune_pathology_thresholds.py`) to maximize exact label-set match. That pushed some cut-offs to 0.85–0.90 (Mass, Pneumonia, Hernia), and on a hand-built 600-image test set most disease images came back as "Normal". A screening tool that hides findings fails its main job, so I went back to the default 0.5 operating point for every class (`backend/models/pathology_thresholds.json`).

The trade-off is visible in the table: sensitivity is high for most findings, but specificity is low for Infiltration, Mass, Nodule, and Fibrosis, so a typical abnormal image shows several positive findings. The UI handles this by ranking findings by score, using the top finding as the summary label, and requiring a human review before a study is final.

### Why the fine-tuned model is not deployed

I also fine-tuned the same DenseNet backbone on NIH as a 4-class classifier (Normal, Nodule, Pneumonia, Other; `train_mediscan_classifier.py`). I kept the pretrained multi-label model instead because:

- Collapsing 14 findings into 4 buckets lost clinical information. "Other" mixed nine unrelated diseases, and "Pneumonia" absorbed Infiltration and Consolidation.
- A single softmax label cannot represent X-rays with several findings, which are common in NIH.
- Grad-CAM on a broad bucket such as "Other" does not tell the radiologist what the model saw.

### Limitations

- **Not an independent validation.** The pretrained weights include NIH ChestX-ray14 in their training data, so overlap with the test split cannot be ruled out and these numbers may be optimistic.
- **Noisy labels.** NIH labels were extracted from reports by NLP, not read by radiologists for this dataset.
- **Patient-level failures.** Several follow-up images of the same patient were all read as Mass, so errors are not independent across studies.
- **Grad-CAM shows attention, not lesion localization.**
- **Not a medical device.** Limited frontal chest DICOM support, demo-only authentication, CPU inference and SQLite. For demonstration only.

## Live demo

[Open the guest demo](https://mediscan-ai-production-d681.up.railway.app/demo) or [sign in to the workspace](https://mediscan-ai-production-d681.up.railway.app/login).

| | |
|--|--|
| Login | `admin` / `admin123` (or `user` / `user123`) |
| Health | https://mediscan-ai-production-d681.up.railway.app/api/health |
| API docs | https://mediscan-ai-production-d681.up.railway.app/docs |

**Notes**
- The demo runs with `DEMO_MODE=true`: deleting studies and editing patient details are disabled, chat and uploads are rate-limited per visitor, and data resets to the seed studies every hour.
- A cold start and the first model load can take 1–3 minutes; later analyses are faster.

More detail: [DEPLOY.md](DEPLOY.md)

## Stack

- **Frontend:** React 19, TypeScript, Vite, MUI, Redux Toolkit, Tailwind CSS
- **Backend:** FastAPI, SQLAlchemy, SQLite, TorchXRayVision (DenseNet)
- **LLM:** Groq (OpenAI-compatible API) with model fallback on rate limits
- **Deploy:** Docker (multi-stage) → Railway (or local `docker compose` / Render)

## Features

- Studies worklist (CRUD, search, detail view)
- X-ray upload with NIH-14 inference and Grad-CAM overlay
- Clinical review: accept or override the AI result, with override rate on the dashboard
- Clinical Assistant chat grounded in the selected study
- Dashboard KPIs, finding distribution, and study trends
- Dark mode (header toggle, persisted in localStorage)
- i18n: English, Korean, Spanish

## Local development

### Prerequisites

- Node.js 20+
- Python 3.11+

### 1. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

- API docs: http://localhost:8000/docs
- Health: http://localhost:8000/api/health

### 2. Frontend

```bash
npm install
npm run dev
```

- App: http://localhost:5173

Vite proxies `/api` and `/uploads` to `http://127.0.0.1:8000`.

### 3. Login

Copy `.env.example` to `.env` in the project root and set demo credentials:

```
VITE_ADMIN_USERNAME=admin
VITE_ADMIN_PASSWORD=admin123
```

## Deployment

Single container: FastAPI serves the API, `/uploads`, and the built React SPA on one origin.

### Local Docker

```bash
docker compose up --build
```

Open http://localhost:8000 — same demo login as above.

### Railway (current public demo)

The live URL above is deployed on Railway from this repo’s root `Dockerfile`.

To redeploy or recreate:

1. Connect the GitHub repo in [Railway](https://railway.app)
2. Use the root `Dockerfile` (see `railway.toml`)
3. Health check: `/api/ready`

See [DEPLOY.md](DEPLOY.md) for Render, build-time login args, demo protection settings, volumes, and troubleshooting.

## Branch strategy

| Branch | Purpose |
|--------|---------|
| `main` | Integration branch. CI runs on pull requests targeting main and on pushes to main. |
| `feature/*` | Short-lived branches for new capabilities |
| `improve/*` | Focused changes to existing workflows, reviewed before merging |

Legacy feature branches (`feature/backend`, `feature/gradcam-viewer`, etc.) are kept for history but superseded by `main`.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Typecheck + production build |
| `npm run lint` | ESLint |
| `npm run test` | Vitest unit tests |

Backend API tests:

```bash
cd backend
source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
pytest
```

See [backend/README.md](backend/README.md) for API details and ML configuration.
