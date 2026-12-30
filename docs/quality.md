# How to read AI Quality

Open a saved study and choose **Override label**. Select a different label and optionally classify the reason. Save, then open **AI Quality**. Filter the activity list by the study ID. Accepting the original label later clears the active reason while preserving previous review events. Guest reviews stay temporary.

## What each measure counts

| Measure | Definition | Caveat |
|---|---|---|
| Success rate | 2xx analysis responses divided by all recorded analysis POSTs | Includes invalid input, rate limits and guest analyses. It does not measure clinical accuracy. |
| Mean latency | Mean server duration of successful analysis requests through response construction | Includes upload processing, inference and Grad-CAM. Excludes browser rendering and network transfer to the user. |
| Rate limits | HTTP 429 responses to API POSTs | Can reflect application or upstream limits. |
| Errors | Failed calls on monitored paths grouped by supplied extension or request kind and HTTP status | Extensions are display hints. Preview failures are separate from analysis failures. |
| Decisions | Latest decision per saved study in the database, including seed studies | Pending means no decision, regardless of the worklist status. |
| Overrides | Original label and optional reason for currently overridden studies | A disagreement is a review signal. It cannot determine which interpretation is correct. |
| Tool selections | Returned routing results, split by direct selection and automatic routing | Frequency alone cannot establish routing quality. |

The [quality API](../backend/app/api/quality.py) uses the latest 1,000 events for request statistics. The activity filter operates on the latest 50 events. Saved decisions use all current studies independently of these windows. Refresh pulls a new snapshot. Empty denominators appear as a dash. The ring summarizes saved decisions. Override percentages use the current override count. The UTC period selector applies only to daily analysis counts. Dates without observations are omitted. The chart uses the same event window as the other request metrics. A demo reset may leave less history than the selected period.

### Activity status

Expand an activity name to inspect its details. The desktop table becomes a card list on smaller screens. The study and status filters apply together to the latest 50 events. Counts reflect the selected study. Successful requests (2xx) and saved study actions appear under Success. Server failures (5xx) appear under Error. Other responses, including validation failures and rate limits, appear under Warning. Hover, focus or tap a request badge for its HTTP code. Saved actions have no HTTP response attached.

## Data boundaries

Operational records contain UTC time, request category, optional tool or format, HTTP status, duration and the configured weight identifier for analysis. They exclude filenames, images, notes, prompts and provider responses. The weight identifier is not a checkpoint hash. The application still stores images and notes separately. Use public samples and fictional notes only.

Study saves, edits, decisions and report drafts or reviews write activity events in the same transaction. The app does not infer that someone examined Grad-CAM just because the panel loaded. An upload analyzed before saving has no study ID. Its telemetry is independent of a later save. Study deletion removes its linked events. Demo resets clear events. Outside demo mode the display window does not limit database retention. Operational logging is best effort. This is a demo history without individual actor attribution or tamper protection.

## Local verification

Run the [automated checks](../README.md#scripts), then open the workspace. Confirm that a missing Groq key still permits direct lookups. Check a saved override, refresh and follow the activity link to the study. A deliberately malformed sample should produce an error count without exposing its filename. Use an isolated demo database for reset tests.
