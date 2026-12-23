# Adult X-ray evaluation · Phases 2.8.5 and 2.8.6

**Decision — retain the demo model and thresholds.** On 2,109 NIH adult images, an exploratory pneumonia threshold of 0.05 caught nine additional positive labels but added 328 false alerts. Pneumonia F1 fell from 0.135 to 0.078. No production change was made.

## Paired comparison

Each row uses the same 2,109 adult patients, one frontal study per patient. Metrics are unweighted averages across the 14 binary finding labels. They measure agreement with dataset annotations, not clinical performance or the single summary label.

| Setting | Sensitivity | Specificity | Balanced accuracy | F1 | AUROC |
|---|---:|---:|---:|---:|---:|
| Current multi-source weights, 0.50 | 73.1% | 76.5% | 74.8% | .202 | .853 |
| Same weights, per-label candidates | 78.5% | 72.6% | 75.5% | .180 | .853 |
| Same candidates plus exploratory pneumonia adjustment | 81.0% | 71.4% | 76.2% | .176 | .853 |
| NIH-only weights, 0.50 | 79.0% | 69.2% | 74.1% | .148 | .821 |

For the primary candidate, balanced accuracy rose by 0.69 percentage points (paired patient bootstrap, 1,000 draws, 95% percentile interval +0.04 to +1.41 points). Across three disjoint groups of 703 patients, balanced accuracy changed from 77.05% to 77.59%, 73.00% to 74.43%, and 73.08% to 73.18%. F1 declined in all three. These are subsets of one test cohort, not three independent hospitals. Threshold changes preserve ranking, so AUROC is unchanged.

## External case series

[COVID-19 Image Data Collection, Cohen et al.](https://github.com/ieee8023/covid-chestxray-dataset/tree/78543292f8b01d5e0ed1d0e15dce71949f0657bb) supplied 185 adult cases after filtering. We used only the pneumonia channel. Of 178 pneumonia-labelled images, the current setting flagged 75, the exploratory setting 132 and the NIH-only model 116. Among just seven No Finding images the respective false positives were 1, 4 and 3. This highly selected case series cannot estimate general screening utility. Collection labels, imaging conditions and prevalence differ from NIH. The report contains aggregate metrics. Three CC BY 4.0 figures are separately credited in the [interactive demo](../../../../public/samples/CREDITS.md).

## Protocol

- Restrict to ages 18–100. Select PA/AP on NIH. Exclude patients from the prior 1,000-image pilot per split, shuffle patient IDs with seed 285 and select one eligible image per patient. Use 3,000 development patients and all 2,109 eligible test patients. These eligibility rules change the case mix. Do not compare this subset's AUROC as a gain over the earlier 25,596-image result. Both models may have seen NIH examples in pretraining.
- For each label maximize validation balanced accuracy over 0.05–0.95 in 0.01 increments. Limit validation sensitivity loss to five points. Prefer the closest threshold to 0.5 on ties. Require 20 positives and negatives each, otherwise retain 0.5. The primary comparison leaves pneumonia unchanged because just 17 development images had that label.
- A follow-up after seeing the external baseline added 138 positives from remaining development patients to the pneumonia search only. The optimum hit the lower grid boundary. Treat this as exploratory. The exported validation metrics still use the original 3,000. No test scores enter threshold fitting.
- External selection uses frontal X-rays including AP supine, one file per patient ID in filename order. Include Pneumonia and its subtypes or No Finding with explicit CC BY 4.0, CC BY-NC-SA or CC BY-NC-SA 4.0 metadata. Respect source-specific rights and noncommercial restrictions. The offline loader retains the source metadata outside Git. No exact input hashes were shared across cohorts. Patient identities across sources cannot be verified.

[Primary CSV](adult.csv) · [Primary JSON](adult.json) · [Exploratory CSV](../exploratory/adult.csv) · [Weight comparison](weights.json)

## Reproduce locally

Use the backend environment described in the [earlier report](../README.md). Check the source terms before fetching. Keep the private cache outside the repository. Only aggregate reports belong in Git.

```bash
cd backend
D=$(mktemp -d)
python -m scripts.fetch_adult_cases "$D"
for split in validation test supplement; do
  python -m scripts.adult_validation --root ~/Downloads/archive --out "$D" --cohort "$split"
done
python -m scripts.adult_validation --root "$D" --out "$D" --cohort external
python -m scripts.adult_validation --root "$D" --out "$D" --cohort external --challenger
python -m scripts.adult_validation --root ~/Downloads/archive --out "$D" --cohort test --challenger
python -m scripts.compare_adult --cache "$D" --benchmark --out ../docs/eval/phase28/adult
python -m scripts.compare_adult --cache "$D" --supplement --out ../docs/eval/phase28/exploratory
```
