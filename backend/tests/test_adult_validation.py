import csv
import random

import numpy as np
import pytest

from scripts.adult_validation import LABELS, adult_names, cases
from scripts.compare_adult import BASE, choose, compare, load, paired_interval


def test_prior_patients_and_minors_excluded():
    meta = {
        str(i): {
            "Patient ID": str(i // 2),
            "Patient Age": str(17 if i % 5 == 0 else 40),
            "View Position": "PA",
        }
        for i in range(2000)
    }
    names = list(meta)
    prior = {
        meta[n]["Patient ID"] for n in random.Random(28).sample(sorted(names), 1000)
    }
    result = adult_names(meta, names)
    ids = {meta[n]["Patient ID"] for n in result}
    assert result == adult_names(meta, names[::-1])
    assert ids and not ids & prior and len(ids) == len(result)
    assert all(int(meta[n]["Patient Age"]) >= 18 for n in result)


def test_external_filters(tmp_path):
    with (tmp_path / "metadata.csv").open("w") as f:
        writer = csv.writer(f)
        writer.writerow(
            [
                "patientid",
                "age",
                "filename",
                "license",
                "finding",
                "modality",
                "view",
                "folder",
            ]
        )
        for pid, age, name, license, label in [
            ("a", 18, "a", "CC BY 4.0", "No Finding"),
            ("a", 19, "z", "CC BY 4.0", "Pneumonia"),
            ("b", 40, "b", "", "Pneumonia"),
            ("c", 15, "c", "CC BY 4.0", "Pneumonia"),
            ("d", 58, "d", "CC BY-NC-SA", "Pneumonia/Viral"),
        ]:
            writer.writerow([pid, age, name, license, label, "X-ray", "AP", "images"])
    assert cases(tmp_path) == [("a", 0), ("d", 1)]


def test_guard_preserves_sparse_and_tied_baselines():
    assert choose(np.ones(10), np.ones(10)) == BASE
    y = np.repeat([0, 1], 20)
    assert choose(y, np.full(len(y), 0.1)) == BASE


def test_improved_cutoff_preserves_recall():
    y = np.repeat([0, 1], 25)
    s = np.repeat([0.55, 0.8], 25)
    c = choose(y, s)
    assert 0.55 < c <= 0.8
    assert (s[y == 1] >= c).mean() == 1


def test_validation_sensitivity_constraint():
    y = np.repeat([0, 1], 100)
    s = np.r_[np.full(100, 0.6), np.full(10, 0.55), np.full(90, 0.8)]
    assert choose(y, s) <= 0.55


def test_cached_input_overlap(tmp_path):
    y = np.zeros((2, len(LABELS)))
    np.savez(tmp_path / "test", y=y, s=y, h=["a", "a"])
    seen = set()
    assert load(tmp_path, "test", seen)[2] == 1
    with pytest.raises(ValueError, match="overlap"):
        load(tmp_path, "test", seen)


def test_unchanged_score_ranking_and_paired_delta():
    y = np.tile(np.arange(100)[:, None] % 2, (1, len(LABELS)))
    s = np.where(y, 0.8, 0.55)
    cuts = dict.fromkeys(LABELS, 0.6)
    result = compare(y, s, cuts, LABELS)
    assert result["macro"]["before"]["auroc"] == result["macro"]["after"]["auroc"] == 1
    assert paired_interval(y, s, cuts, 20)["percentiles"] == [0.5, 0.5]


def test_reject_unpaired_weights(tmp_path):
    for name, h in [("external", "x"), ("nih_external", "y")]:
        np.savez(tmp_path / f"{name}.npz", y=[[1]], s=np.zeros((1, 14)), h=[h])
    with pytest.raises(ValueError, match="Unpaired"):
        load(tmp_path, "external", set(), challenger=True)


def test_pneumonia_f1_example():
    from scripts.validate_models import metrics

    y = np.r_[np.ones(25), np.zeros(2084)]
    scores = np.r_[
        np.ones(10),
        np.full(9, 0.2),
        np.zeros(6),
        np.ones(113),
        np.full(328, 0.2),
        np.zeros(1643),
    ]
    assert metrics(y, scores)["f1"] == pytest.approx(20 / 148)
    assert metrics(y, scores, 0.05)["f1"] == pytest.approx(38 / 485)
