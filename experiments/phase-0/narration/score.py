"""Scores a hand-labelled set: share of words whose model start is within 150 ms of the human mark."""
import json
import sys

import numpy as np

human = json.load(open(sys.argv[1]))
model = json.load(open(sys.argv[2]))
pairs = [(human[str(m["id"])], m["start"]) for m in model if human.get(str(m["id"])) is not None]
errors = np.array([abs(h - t) * 1000 for h, t in pairs])
print(f"words {len(errors)} of {len(model)}; median {np.median(errors):.0f} ms; p95 {np.percentile(errors, 95):.0f} ms")
share = (errors <= 150).mean() * 100
print(f"within 150 ms: {share:.1f}% -> {'PASS' if share >= 95 else 'FAIL'} (target 95%)")
