# Clinical documentation · Phases 4.4–4.9

Use **Generate structured report** after analysis. The demo supplies synthetic observations independent of each published image. They are writing exercises and are not reference interpretations of those images. Replace the text to try another note. On upload and study detail screens, the source is the current Radiologist Notes field. Only synthetic notes belong in this prototype.

## 4.4 · Source boundaries

The English draft contains Findings, Impression and Limitations. It uses the supplied observations only. A separate, collapsible Model reference lists flagged scores and is excluded from the report and clipboard text. Clinical Assistant retains its existing endpoint and configuration.

- The browser sends notes to the application server. Both note transcription and the legacy score-summary endpoint use deterministic rules. Report generation does not load archived outputs or contact Groq. Clinical Assistant remains a separate Groq-powered feature.
- Try one observation per line, such as “Mild RLL opacity” and “No pleural effusion or PTX”. Unsupported phrases preserve the complete input for manual review. The user must write an impression before approval in this mode. The parser supports a limited vocabulary.
- Demo and upload reports are temporary. To retain reviews, first save a study, then generate from that study. A saved draft snapshots the current note separately from the study notes. Applying a report edit does not change the study note, original prediction or clinical decision. Regeneration replaces the outstanding draft and retains reviewed versions. Shared demo storage resets periodically in production.

## 4.5 · Threshold display

The UI marks individual scores within five percentage points of the recorded cutoff, including both boundaries. The signed gap is rounded to two decimal places. This is a display convention only. It cannot measure diagnostic confidence. Missing cutoffs remain missing. No weights, flags or thresholds changed.

## 4.6 · Consistency checks

The formatter builds findings and impression directly from the source observations. All-negative examples produce no inferred normal diagnosis. Unsupported text requires human review. Edited reports use a separate comparison that flags differences, including polarity, laterality, severity, additions and omissions. The saved-review endpoint recalculates these checks and records acknowledged exceptions. Acknowledgement does not establish correctness. The checker does not validate the original observations against images.

## 4.7–4.9 · Offline comparison and decision

Run these commands from backend/ without an API key.

```sh
python -m scripts.evaluate_documentation
python -m pytest -q
```

| Synthetic case | Source observations | Preserved in validated output | Matches rule baseline |
| --- | ---: | ---: | --- |
| A · Abbreviations and coordinated negation | 4 | 4 | Yes |
| B · Left effusion and atelectasis | 3 | 3 | Yes |
| C · Negative observations only | 3 | 3 | Yes |

All three Qwen 3.8 27B replies passed the checks. The archived structured responses and current rules produced identical text after shared normalization and rendering in all three cases. The comparison script reads the archived JSON only during offline evaluation. The application uses rules exclusively for new reports. These examples are too small and constrained to demonstrate an LLM benefit, safety on real reports or time saved. Keep the rule baseline and compare blinded editing time and correction counts on independently authored synthetic notes before expanding provider use.

The offline test suite also mutates archived outputs to verify rejection of false diagnoses, inverted negation, changed laterality or severity, omissions, duplicates, extra fields and malformed JSON. Frontend tests cover stale drafts, threshold boundaries, editing and review. Run npm test from the project root.
