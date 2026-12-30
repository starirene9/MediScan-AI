"""Offline, aggregate-only comparison. Run from backend with python -m scripts.validate_models."""

import argparse
import csv
import hashlib
import io
import json
import random
import sys
from importlib.metadata import version
from itertools import islice
from pathlib import Path

import numpy as np
import torch
import torchxrayvision as xrv
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.ml.pathologies import NIH14_PATHOLOGIES
from scripts.eval_nih_auroc import auroc, build_image_index
from scripts.nih_splits import audit

MODELS = ("densenet121-res224-all", "densenet121-res224-nih")
PARQUET_SHA = "56c173b527abda58ca851a3ecfc094174b5ac9a0181204bcab4f66e999c65cfc"
SEED = 28
LABELS = tuple(NIH14_PATHOLOGIES)


def metrics(y, scores, threshold=0.5):
    y, scores = np.asarray(y), np.asarray(scores)
    if (
        not y.size
        or y.ndim != 1
        or y.shape != scores.shape
        or not np.isin(y, [0, 1]).all()
        or not ((scores >= 0) & (scores <= 1)).all()
    ):
        raise ValueError("Invalid labels or scores")
    if not 0 <= threshold <= 1:
        raise ValueError("Invalid threshold")
    pred = scores >= threshold
    tp = int(np.sum(pred & (y == 1)))
    fp = int(pred.sum()) - tp
    fn = int(y.sum()) - tp
    tn = len(y) - tp - fp - fn
    order = np.argsort(-scores)
    # Evaluate ties together, using stepwise precision at each recall increment.
    ends = np.r_[np.flatnonzero(np.diff(scores[order])), len(y) - 1]
    hits = np.cumsum(y[order])[ends]
    ap = (
        float(np.sum(np.diff(np.r_[0, hits]) * hits / (ends + 1)) / hits[-1])
        if hits[-1]
        else None
    )

    def ratio(a, b):
        return a / b if b else None

    return {
        "n": len(y),
        "positives": tp + fn,
        "tp": tp,
        "fp": fp,
        "tn": tn,
        "fn": fn,
        "auroc": auroc(y, scores),
        "average_precision": ap,
        "sensitivity": ratio(tp, tp + fn),
        "specificity": ratio(tn, tn + fp),
        "precision": ratio(tp, tp + fp),
        "f1": ratio(2 * tp, 2 * tp + fp + fn),
    }


def external(path):
    import pyarrow.parquet as pq

    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != PARQUET_SHA:
            raise ValueError("Expected pinned Guangzhou test split")
    for batch in pq.ParquetFile(path).iter_batches(batch_size=16):
        for row in batch.to_pylist():
            with Image.open(io.BytesIO(row["image"]["bytes"])) as image:
                yield image.convert("L"), {"Pneumonia": row["label"]}


def nih_rows(meta, index, names):
    for n in names:
        labels = meta[n]["Finding Labels"].split("|")
        with Image.open(index[n]) as image:
            yield image.convert("L"), {k: int(k in labels) for k in LABELS}


def tensor(img):
    # Identical to inference_service.preprocess after raster decoding, without writing PHI.
    a = xrv.datasets.normalize(np.asarray(img, dtype=np.float32), maxval=255)
    a = xrv.datasets.XRayResizer(224)(xrv.datasets.XRayCenterCrop()(a[None]))
    if not np.isfinite(a).all() or not np.ptp(a):
        raise ValueError("Invalid image")
    return torch.from_numpy(a).float()


def variants(img):
    yield "original", img
    for power in (0.9, 1.1):
        yield (
            f"gamma_{power}",
            Image.fromarray(
                np.rint(255 * (np.asarray(img) / 255) ** power).astype("uint8")
            ),
        )
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=75)
    yield "jpeg_75", Image.open(io.BytesIO(buf.getvalue())).convert("L")


@torch.inference_mode()
def predict(model, batch):
    cols = [model.pathologies.index(k) for k in LABELS]
    a = model(torch.stack(batch))[:, cols].numpy()
    if not ((a >= 0) & (a <= 1)).all():
        raise ValueError("Invalid model output")
    return a


def evaluate(rows, models, seen, stress=0):
    rows = iter(rows)
    truth, scores, changed = [], {k: [] for k in models}, {}
    local = {}
    while block := list(islice(rows, 12)):
        batch = []
        for img, labels in block:
            x = tensor(img)
            digest = hashlib.sha256(x.numpy().tobytes()).digest()
            if digest in seen:
                raise ValueError("Exact input shared between cohorts")
            if digest in local and truth[local[digest]] != labels:
                raise ValueError("Conflicting labels on identical inputs")
            local.setdefault(digest, len(truth))
            truth.append(labels)
            batch.append(x)
            if len(truth) <= stress:
                for variant, v in variants(img):
                    changed.setdefault(variant, []).append(tensor(v))
        for name, model in models.items():
            scores[name].extend(predict(model, batch))
        if len(truth) % 240 == 0:
            print("images", len(truth), flush=True)
    if not truth:
        raise ValueError("Empty cohort")
    seen.update(local)
    results = {}
    for name, values in scores.items():
        result = {
            k: metrics(
                [row[k] for row in truth], np.asarray(values)[:, LABELS.index(k)]
            )
            for k in truth[0]
        }
        valid = [m["auroc"] for m in result.values() if m["auroc"] is not None]
        results[name] = {
            "labels": result,
            "macro_auroc": float(np.mean(valid)) if valid else None,
            "valid_labels": len(valid),
        }
        if len(local) < len(truth):
            keep = list(local.values())
            results[name]["unique_inputs"] = {
                k: metrics(
                    [truth[i][k] for i in keep],
                    np.asarray(values)[keep, LABELS.index(k)],
                )
                for k in truth[0]
            }
    stability = {}
    if changed:

        def infer(items):
            return np.vstack(
                [
                    predict(models[MODELS[0]], items[i : i + 12])
                    for i in range(0, len(items), 12)
                ]
            )

        base = infer(changed.pop("original"))
        for k, items in changed.items():
            alt = infer(items)
            flips = (base >= 0.5) != (alt >= 0.5)
            stability[k] = {
                "n": len(base),
                "any_label_flips": int(flips.any(axis=1).sum()),
                "score_mae": float(np.abs(base - alt).mean()),
                "per_label": dict(zip(LABELS, map(int, flips.sum(axis=0)))),
            }
    return {
        "models": results,
        "repeated_inputs": len(truth) - len(local),
        "stability": stability,
    }


def export(report, out):
    out.mkdir(parents=True, exist_ok=True)
    (out / "results.json").write_text(
        json.dumps(report, indent=2, allow_nan=False) + "\n"
    )
    with (out / "metrics.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        header = True
        for cohort, data in report["cohorts"].items():
            for name, result in data["models"].items():
                for label, m in result["labels"].items():
                    if header:
                        writer.writerow(["cohort", "model", "label", *m])
                        header = False
                    writer.writerow([cohort, name, label, *m.values()])


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--nih", type=Path, required=True)
    p.add_argument("--external", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--n", type=int, default=1000)
    args = p.parse_args()
    torch.set_num_threads(2)
    meta, parts, split = audit(args.nih)
    print(split)
    index = build_image_index(args.nih)
    models = {name: xrv.models.DenseNet(weights=name).eval() for name in MODELS}
    report = {
        "seed": SEED,
        "threshold": 0.5,
        "nih_split": split,
        "external_sha256": PARQUET_SHA,
        "versions": {
            k: version(k)
            for k in ("torch", "torchxrayvision", "numpy", "Pillow", "pyarrow")
        },
        "cohorts": {},
    }
    seen = set()
    cohorts = {"guangzhou_test": external(args.external)}
    for key, names in zip(("nih_train_val_sample", "nih_test_sample"), parts):
        selected = random.Random(SEED).sample(sorted(names), args.n)
        cohorts[key] = nih_rows(meta, index, selected)
    for key, data in cohorts.items():
        result = evaluate(
            data, models, seen, 100 if key == "nih_train_val_sample" else 0
        )
        print(key, [(k, v["labels"]["Pneumonia"]) for k, v in result["models"].items()])
        report["cohorts"][key] = result
    export(report, args.out)


if __name__ == "__main__":
    main()
