"""Fetch the license-filtered research subset outside the repository."""

import argparse
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote

import httpx

from scripts.adult_validation import REVISION, cases


def fetch(root):
    if root.resolve().is_relative_to(Path(__file__).resolve().parents[2]):
        raise ValueError("Use a private directory outside Git")
    (root / "images").mkdir(mode=0o700, parents=True, exist_ok=True)
    url = f"https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/{REVISION}/"
    with httpx.Client(base_url=url, timeout=40) as client:

        def get(name):
            for attempt in range(3):
                try:
                    response = client.get(quote(name))
                    response.raise_for_status()
                    (root / name).write_bytes(response.content)
                    return
                except httpx.HTTPError:
                    if attempt == 2:
                        raise
                    time.sleep(2**attempt)

        get("metadata.csv")
        files = ["images/" + n for n, _ in cases(root)]
        with ThreadPoolExecutor(max_workers=4) as pool:
            for i, _ in enumerate(pool.map(get, files), 1):
                if i % 50 == 0 or i == len(files):
                    print(i, len(files), flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("root", type=Path)
    fetch(p.parse_args().root)
