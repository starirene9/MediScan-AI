# MediScan AI · Product engineering case study

[Full workspace tour · 2:43](https://raw.githubusercontent.com/starirene9/MediScan-AI/main/docs/media/review-workflow.mp4) · [Review the metric definitions](quality.md) · [See the model evaluation](../README.md#evaluation)

**Problem.** A reviewer sees a highlighted region and a model score. Can they inspect the cutoff, compare their note, change the decision and later see where reviewers disagreed? I built this portfolio prototype to explore that workflow using public chest radiographs and synthetic notes.

**A consequential decision.** I tested model-generated documentation against local rules on three synthetic notes. The small comparison offered no compelling reason to keep a paid generation step. I kept deterministic drafts, editable sections and reviewed versions. For questions about a saved study, I used the LLM to select a read-only tool. The server retrieves the values and the reviewer can inspect the source. Direct buttons work without a provider.

**How I evaluated it.** On a 2,109-image NIH subset, the pneumonia flag matched 10 of 25 positive labels at the displayed cutoff. That small denominator and potential pretraining overlap limit interpretation. I exposed counts alongside rates in the product. The demonstration pairs unrelated samples under a simulated ID to exercise follow-up navigation only.

**What I would measure next.** In a supervised usability study with synthetic cases, time how long reviewers need to locate a conflicting note and check whether they identify the correct source. Compare the assistant workflow with direct inspection, counterbalance the order and record erroneous overrides separately. No user outcome or time saving has been established.

## Engineering walkthrough

1. Inspect the original score and the stored cutoff. Explain why the difference is not a clinical confidence interval.
2. Compare a simulated prior study, then check a negated finding against a flag.
3. Show sensitivity with its denominator. Describe the limitations of a small evaluation subset.
4. Open AI Quality. Distinguish service availability, current review decisions and the underlying event history.

## Résumé bullets

- Built a React, TypeScript and FastAPI chest X-ray review prototype with DICOM and raster ingestion, PyTorch inference, Grad-CAM overlays and versioned reviewer decisions.
- Integrated optional Groq tool routing with five read-only lookups, local fallbacks and tests for cross-study boundaries and malformed tool calls.
- Implemented an operational dashboard for analysis latency, failure rates and reviewer overrides, with separate denominators for service requests and saved studies.
