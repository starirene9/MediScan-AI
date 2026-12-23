"""Compare frozen per-label operating points without editing serving config."""

import argparse
import csv
import json
from pathlib import Path

import numpy as np

from scripts.adult_validation import EXPERIMENT_SEED, REVISION
from scripts.validate_models import LABELS, MODELS, metrics

BASE = 0.5
MIN_CASES = 20
MAX_SENS_LOSS = 0.05
GRID = np.arange(5, 96, 1) / 100


def choose(y, s):
    """Maximize balanced accuracy subject to a validation sensitivity floor."""
    pos = s[y == 1]
    neg = s[y == 0]
    if min(len(pos), len(neg)) < MIN_CASES:
        return BASE
    sensitivity = (pos[:, None] >= GRID).mean(axis=0)
    specificity = (neg[:, None] < GRID).mean(axis=0)
    floor = (pos >= BASE).mean() - MAX_SENS_LOSS
    objective = np.where(sensitivity >= floor, (sensitivity + specificity) / 2, -1)
    best = GRID[np.isclose(objective, objective.max(), rtol=0, atol=1e-12)]
    return float(best[np.argmin(abs(best - BASE))])


def load(folder, cohort, seen, challenger=False):
    if challenger:
        with (
            np.load(folder / f"{cohort}.npz", allow_pickle=False) as base,
            np.load(folder / f"nih_{cohort}.npz", allow_pickle=False) as candidate,
        ):
            if any(not np.array_equal(base[k], candidate[k]) for k in ("y", "h")):
                raise ValueError("Unpaired challenger data")
    prefix = "nih_" if challenger else ""
    with np.load(folder / f"{prefix}{cohort}.npz", allow_pickle=False) as f:
        y, s, h = f["y"], f["s"], f["h"]
    if (
        not len(y)
        or y.shape != (len(h), 1 if cohort == "external" else len(LABELS))
        or s.shape != (len(h), len(LABELS))
        or not np.isin(y, [0, 1]).all()
        or not ((s >= 0) & (s <= 1)).all()
    ):
        raise ValueError("Invalid input")
    if seen.intersection(h):
        raise ValueError("Exact input overlap across cohorts")
    seen.update(h)
    _, idx = np.unique(h, return_index=True)
    idx.sort()
    if len(idx) != len(h):
        first = dict(zip(h[idx], y[idx]))
        if any(not np.array_equal(first[k], target) for k, target in zip(h, y)):
            raise ValueError("Conflicting duplicate labels")
    return y[idx], s[idx], len(h) - len(idx)


def compare(y, s, cutoffs, labels):
    rows = {}
    for i, name in enumerate(labels):
        score = s[:, LABELS.index(name)]
        before = metrics(y[:, i], score)
        after = metrics(y[:, i], score, cutoffs[name])
        rows[name] = {"before": before, "after": after}
    means = {}
    for side in ("before", "after"):
        valid = [r[side] for r in rows.values() if r[side]["auroc"] is not None]
        if not valid:
            continue
        mean = {
            k: float(np.mean([r[k] for r in valid]))
            for k in ("sensitivity", "specificity", "f1", "auroc")
        }
        mean["balanced_accuracy"] = (mean["sensitivity"] + mean["specificity"]) / 2
        mean["labels"] = len(valid)
        means[side] = mean
    return {"n": len(y), "macro": means, "labels": rows}


def paired_interval(y, s, cutoffs, repeats=1000):
    """Paired bootstrap over patients. Keep the original label set fixed."""
    rng = np.random.default_rng(EXPERIMENT_SEED)
    baseline = s >= BASE
    candidate = s >= np.array([cutoffs[k] for k in LABELS])
    delta = (candidate == y).astype(float) - (baseline == y)
    vals = []
    for _ in range(repeats):
        weights = np.bincount(rng.integers(len(y), size=len(y)), minlength=len(y))
        positives = weights @ y
        negatives = len(y) - positives
        if min(positives.min(), negatives.min()) == 0:
            continue
        vals.append(
            float(
                np.mean(
                    (
                        weights @ (delta * y) / positives
                        + weights @ (delta * (1 - y)) / negatives
                    )
                    / 2
                )
            )
        )
    return {
        "valid": len(vals),
        "attempted": repeats,
        "percentiles": np.percentile(vals, [2.5, 97.5]).tolist() if vals else None,
    }


def benchmark(folder):
    report = {}
    for mode in (False, True):
        seen = set()
        model = MODELS[int(mode)]
        report[model] = {}
        for cohort, labels in [("test", LABELS), ("external", ["Pneumonia"])]:
            y, s, _ = load(folder, cohort, seen, challenger=mode)
            result = compare(y, s, dict.fromkeys(LABELS, BASE), labels)
            report[model][cohort] = {
                "n": len(y),
                "macro": result["macro"]["before"],
                "labels": {
                    label: result["labels"][label]["before"] for label in labels
                },
            }
    return report


def experiment(folder, supplement=False):
    seen = set()
    y, s, dups = load(folder, "validation", seen)
    frozen = {k: choose(y[:, i], s[:, i]) for i, k in enumerate(LABELS)}
    added = 0
    if supplement:
        extra, scores, repeats = load(folder, "supplement", seen)
        idx = LABELS.index("Pneumonia")
        if repeats or not np.all(extra[:, idx] == 1):
            raise ValueError("Expected unique positive supplement")
        added = len(extra)
        frozen["Pneumonia"] = choose(
            np.r_[y[:, idx], extra[:, idx]], np.r_[s[:, idx], scores[:, idx]]
        )
    result = {
        "supplement_positives": added,
        "model": MODELS[0],
        "external_revision": REVISION,
        "seed": EXPERIMENT_SEED,
        "baseline": BASE,
        "cutoffs": frozen,
        "repeated_inputs": {"validation": dups},
        "validation": compare(y, s, frozen, LABELS),
    }
    y, s, dups = load(folder, "test", seen)
    result["repeated_inputs"]["test"] = dups
    result["test"] = compare(y, s, frozen, LABELS)
    result["balanced_accuracy_delta_ci"] = paired_interval(y, s, frozen)
    result["subgroups"] = [
        compare(y[idx], s[idx], frozen, LABELS)
        for idx in np.array_split(np.arange(len(y)), 3)
    ]
    y, s, dups = load(folder, "external", seen)
    result["repeated_inputs"]["external"] = dups
    result["external"] = compare(y, s, frozen, ["Pneumonia"])
    return result


def export(report, out):
    out.mkdir(parents=True, exist_ok=True)
    (out / "adult.json").write_text(
        json.dumps(report, indent=2, allow_nan=False) + "\n"
    )
    with (out / "adult.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        keys = [
            "n",
            "positives",
            "auroc",
            "average_precision",
            "sensitivity",
            "specificity",
            "f1",
            "tp",
            "fn",
            "fp",
            "tn",
        ]
        writer.writerow(["cohort", "label", "setting", "threshold", *keys])
        datasets = {k: report[k] for k in ("validation", "test", "external")}
        for i, group in enumerate(report["subgroups"], start=1):
            datasets[f"test_{i}"] = group
        for cohort, data in datasets.items():
            for label, pair in data["labels"].items():
                for side, r in pair.items():
                    cutoff = BASE if side == "before" else report["cutoffs"][label]
                    writer.writerow(
                        [cohort, label, side, cutoff, *[r[k] for k in keys]]
                    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--supplement", action="store_true")
    parser.add_argument("--benchmark", action="store_true")
    args = parser.parse_args()
    if args.benchmark:
        data = benchmark(args.cache)
        args.out.mkdir(parents=True, exist_ok=True)
        (args.out / "weights.json").write_text(
            json.dumps(data, indent=2, allow_nan=False) + "\n"
        )
    export(experiment(args.cache, args.supplement), args.out)
