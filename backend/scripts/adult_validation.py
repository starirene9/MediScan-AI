"""Local-only scores for threshold analysis. Keep the private cache outside Git."""

import argparse
import csv
import hashlib
import random
from collections import defaultdict
from itertools import islice
from pathlib import Path

import numpy as np
import torch
import torchxrayvision as xrv
from PIL import Image, ImageOps

from app.config import settings
from app.services.inference_service import get_model
from scripts.nih_splits import audit
from scripts.validate_models import (
    LABELS,
    MODELS,
    SEED,
    build_image_index,
    predict,
    tensor,
)

REVISION = "78543292f8b01d5e0ed1d0e15dce71949f0657bb"
EXPERIMENT_SEED = 285


def adult_names(meta, names, limit=None):
    # Keep patients used for the earlier 1,000-image pilot out of this experiment.
    names = sorted(names)
    previous = {meta[n]["Patient ID"] for n in random.Random(SEED).sample(names, 1000)}
    groups = defaultdict(list)
    for n in names:
        r = meta[n]
        if (
            r["Patient ID"] not in previous
            and 18 <= int(r["Patient Age"]) <= 100
            and r["View Position"] in ("PA", "AP")
        ):
            groups[r["Patient ID"]].append(n)
    rng = random.Random(EXPERIMENT_SEED)
    ids = sorted(groups)
    rng.shuffle(ids)
    return [rng.choice(groups[i]) for i in ids[:limit]]


def cases(root):
    groups = defaultdict(list)
    with (root / "metadata.csv").open() as f:
        for r in csv.DictReader(f):
            label = r["finding"].split("/")[0]
            if (
                r["license"] in {"CC BY-NC-SA", "CC BY-NC-SA 4.0", "CC BY 4.0"}
                and r["modality"] == "X-ray"
                and r["view"] in {"PA", "AP", "AP Supine"}
                and 18 <= float(r["age"] or 0) <= 100
                and r["patientid"].strip()
                and label in {"Pneumonia", "No Finding"}
            ):
                name = r["filename"]
                if Path(name).name != name or r["folder"] != "images":
                    raise ValueError("Unexpected path")
                groups[r["patientid"]].append((name, int(label == "Pneumonia")))
    return [min(groups[pid]) for pid in sorted(groups)]


def rows(root, cohort):
    if cohort == "external":
        for name, label in cases(root):
            yield root / "images" / name, [label]
    else:
        meta, parts, _ = audit(root)
        names = adult_names(meta, parts[1 if cohort == "test" else 0])
        if cohort == "validation":
            names = names[:3000]
        elif cohort == "supplement":
            names = [
                n
                for n in names[3000:]
                if "Pneumonia" in meta[n]["Finding Labels"].split("|")
            ]
        index = build_image_index(root)
        for name in names:
            labels = meta[name]["Finding Labels"].split("|")
            yield index[name], [int(k in labels) for k in LABELS]


def collect(root, cohort, out, challenger=False):
    if settings.inference_model_name != MODELS[0]:
        raise ValueError("Expected the current multi-source weights")
    torch.set_num_threads(3)
    model = xrv.models.DenseNet(weights=MODELS[1]).eval() if challenger else get_model()
    stream = iter(rows(root, cohort))
    truth, scores, digests = [], [], []
    while block := list(islice(stream, 12)):
        batch = []
        for path, target in block:
            with Image.open(path) as img:
                x = tensor(ImageOps.exif_transpose(img).convert("L"))
            batch.append(x)
            digests.append(hashlib.sha256(x.numpy().tobytes()).hexdigest())
            truth.append(target)
        scores.extend(predict(model, batch))
        if len(scores) % 600 == 0:
            print(cohort, len(scores), flush=True)
    if not truth:
        raise ValueError("No eligible images")
    print(cohort, len(scores), np.sum(truth, axis=0), flush=True)
    filename = f"nih_{cohort}" if challenger else cohort
    np.savez(out / filename, y=truth, s=scores, h=digests)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--root", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument(
        "--cohort",
        choices=["validation", "test", "external", "supplement"],
        required=True,
    )
    p.add_argument("--challenger", action="store_true")
    args = p.parse_args()
    if args.out.resolve().is_relative_to(Path(__file__).resolve().parents[2]):
        p.error("Store private intermediate arrays outside Git")
    args.out.mkdir(mode=0o700, parents=True, exist_ok=True)
    collect(args.root, args.cohort, args.out, args.challenger)
