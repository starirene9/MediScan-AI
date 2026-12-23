"""NIH split checks for offline evaluation and checkpoint selection."""

import csv
import random


def audit(root):
    with (root / "Data_Entry_2017.csv").open() as f:
        rows = list(csv.DictReader(f))
    meta = {r["Image Index"]: r for r in rows}
    parts = [
        (root / f"{name}_list.txt").read_text().splitlines()
        for name in ("train_val", "test")
    ]
    names = parts[0] + parts[1]
    if (
        len(meta) != len(rows)
        or len(set(names)) != len(names)
        or set(names) != set(meta)
    ):
        raise ValueError("Missing or duplicated NIH records")
    groups = [{meta[n]["Patient ID"].strip() for n in part} for part in parts]
    if groups[0] & groups[1] or "" in groups[0] | groups[1]:
        raise ValueError("Invalid NIH patient split")
    return (
        meta,
        parts,
        {
            "images": list(map(len, parts)),
            "patients": list(map(len, groups)),
            "shared_patients": 0,
        },
    )


def split_for_training(root, seed=28):
    meta, (development, test), _ = audit(root)
    ids = {n: meta[n]["Patient ID"].strip() for n in development}
    patients = sorted(set(ids.values()))
    if len(patients) < 2:
        raise ValueError("Need distinct training and validation patients")
    held = set(random.Random(seed).sample(patients, max(1, round(0.2 * len(patients)))))
    validation = {n for n, pid in ids.items() if pid in held}
    return set(development) - validation, validation, set(test)
