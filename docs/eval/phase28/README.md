# Phase 2.8 · Offline validation

**Decision:** keep the current weights for the demo while investigating sensitivity. Neither the model nor the threshold has been changed. These results describe agreement with dataset labels. They do not establish diagnostic accuracy in practice.

[Machine-readable results](results.json) · [Per-label metrics](metrics.csv) · [Earlier NIH benchmark](../nih_test_auroc.json)

## Pneumonia at a fixed score threshold of 0.5

| Cohort | DenseNet-121 weights | Images | Positive labels | AUROC | Sensitivity | Specificity |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| NIH official test, earlier run | all | 25,596 | 555 | 0.653 | 51.7% | 68.2% |
| Guangzhou pediatric test | all | 624 | 390 | 0.791 | 17.2% | 99.1% |
| Guangzhou pediatric test | nih | 624 | 390 | 0.880 | 65.6% | 89.7% |

The current multi-source model ranked positive cases above negative cases more often in Guangzhou than in the earlier NIH run. Yet only 67 of 390 positive labels cleared its fixed threshold. The NIH-only model found 256 and produced 24 false positives compared with 2 for the current model. These are scores for the pneumonia channel, regardless of which label ranks first. The settings use TorchXRayVision operating points. A score of 0.5 does not mean a 50% probability of disease.

Six repeated inputs were found after preprocessing. Retaining the first of each exact tensor gives 618 images and sensitivities of 17.1% and 65.4%, respectively. The full external pass was reproduced twice. Patient independence cannot be inferred from pixel hashes.

The external set contains AP radiographs from children aged 1–5 and only two classes. NIH includes other diseases among pneumonia negatives. Population, label definitions, prevalence and image processing all differ. No threshold search was run. Any model selection using this comparison will need a fresh holdout.

## NIH split audit and paired comparison

The official lists account for 112,120 images. Development has 28,008 patients and test has 2,797, with zero shared patient IDs. Training code for the separate four-class experiment now holds out 20% of development patients for checkpoint selection. The resulting raw counts before filtering are 69,219 training, 17,305 validation and 25,596 test images. Use --final-test only for a frozen training recipe. No training was performed for this report.

| Weights | Development sample, 13 labels | Test sample, same 13 labels | Test sample, all 14 labels |
| --- | ---: | ---: | ---: |
| all | 0.780 | 0.694 | 0.707 |
| nih | 0.759 | 0.669 | 0.667 |

Each column reports macro AUROC. Each split used 1,000 images sampled without replacement from sorted filenames with seed 28. Hernia had no development positives, so the paired comparison excludes it on both sides. The full 14-label NIH test benchmark for all weights remains 0.717. The smaller samples contained only 8 and 18 pneumonia positives. Prefer the full benchmark for that label.

Both weight sets were pretrained with NIH data. This is a split comparison of frozen models. The samples are not known to match their actual training patients. A gap can reflect differing case mix or prior exposure and cannot establish overfitting. No identical model inputs crossed the three sampled cohorts.

## Input sensitivity

For the first 100 sampled development images, at least one of 14 binary decisions changed on 30 images under gamma 0.9, 27 under gamma 1.1 and 4 under JPEG quality 75. These are paired perturbations of the same 100 images. They do not add independent examples. A change in any label does not necessarily change the top label.

## Reproduction

Use Python 3.13 with the backend dependencies. Keep inputs outside the repository. The pinned [Hugging Face test file](https://huggingface.co/datasets/hf-vision/chest-xray-pneumonia/blob/c1a67c18df1a52ec332ffc00418f4eaa61a9f2bc/data/test-00000-of-00001.parquet) is checked by SHA-256. The evaluation runs locally and exports aggregates. Weights can be downloaded by TorchXRayVision on first use.

```sh
cd backend
python -m pip install -r requirements-validation.txt
python -m scripts.validate_models --nih ~/Downloads/archive --external /path/to/test.parquet --out ../docs/eval/phase28
```

The JSON records package versions and deduplication results. CSV includes full-cohort counts, AUROC, stepwise average precision, sensitivity, specificity, precision and F1. Undefined metrics are null in JSON and empty in CSV.

External source: Kermany, Zhang and Goldbaum (2018), [Mendeley Data v2](https://doi.org/10.17632/rscbjbr9sj.2), via [hf-vision](https://huggingface.co/datasets/hf-vision/chest-xray-pneumonia), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Images were converted to grayscale, center cropped and resized to 224 pixels. No images or identifiers are distributed here.

## Adult evaluation

[Adult comparison and decision](adult/README.md) covers the follow-up evaluation on adult frontal X-rays. The production configuration is unchanged.
