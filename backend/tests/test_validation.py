import numpy as np
import pytest
import torch
from app.services.inference_service import preprocess
from PIL import Image
from scripts.nih_splits import audit, split_for_training
from scripts.validate_models import evaluate, metrics, tensor, variants


def test_ties_and_threshold():
    m = metrics([1, 0, 1, 0], [0.5, 0.5, 0.8, 0.1])
    assert m["auroc"] == pytest.approx(0.875)
    assert m["average_precision"] == pytest.approx((1 + 2 / 3) / 2)
    assert (m["tp"], m["fp"], m["tn"], m["fn"]) == (2, 1, 1, 0)


def test_degenerate():
    m = metrics([0, 0], [0.1, 0.2])
    assert m["auroc"] is m["precision"] is m["sensitivity"] is None


@pytest.mark.parametrize("scores", [[1.1], [float("nan")], [], [-0.1]])
def test_bad_input(scores):
    with pytest.raises(ValueError):
        metrics([1], scores)


def test_split(tmp_path):
    (tmp_path / "Data_Entry_2017.csv").write_text(
        "Image Index,Patient ID\na,1\nb,1\nc,2\nd,3\n"
    )
    (tmp_path / "train_val_list.txt").write_text("a\nb\nc\n")
    (tmp_path / "test_list.txt").write_text("d\n")
    train, val, test = split_for_training(tmp_path)
    assert ({"a", "b"} in (train, val)) and not train & val and test == {"d"}
    (tmp_path / "train_val_list.txt").write_text("a\nc\n")
    (tmp_path / "test_list.txt").write_text("b\nd\n")
    with pytest.raises(ValueError, match="patient"):
        audit(tmp_path)


def test_tensor_matches_service(tmp_path):
    img = Image.fromarray(np.arange(320 * 256, dtype=np.uint8).reshape(320, 256))
    for key, variant in variants(img):
        path = tmp_path / (key + ".png")
        variant.save(path)
        assert torch.equal(tensor(variant).unsqueeze(0), preprocess(path))


def test_shared_inputs_rejected():
    image = Image.linear_gradient("L")
    seen = set()
    evaluate([(image, {"Pneumonia": 0})], {}, seen)
    with pytest.raises(ValueError, match="shared"):
        evaluate([(image, {"Pneumonia": 0})], {}, seen)


def test_conflicting_duplicate():
    image = Image.linear_gradient("L")
    with pytest.raises(ValueError, match="Conflicting"):
        evaluate([(image, {"Pneumonia": 0}), (image, {"Pneumonia": 1})], {}, set())


def test_threshold_equality_counts_as_positive():
    assert metrics([1, 0], [.25, .24], .25)["tp"] == 1


def test_threshold_out_of_range():
    with pytest.raises(ValueError, match="threshold"):
        metrics([1, 0], [.25, .24], 1.1)
