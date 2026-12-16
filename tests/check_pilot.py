"""Recompute statistics independently of the JS simulator. Synthetic records only."""
from itertools import chain
from pathlib import Path
from statistics import correlation, mean, pvariance
import json

base = Path("test-results")


def check(actual, expected):
    assert abs(actual - expected) < 0.000051, (actual, expected)


def verify(rows, report):
    totals = [[sum(r["score"] for r in form) for form in student] for student in rows]
    first, second = zip(*totals)
    items = [[s[0][i]["score"] for s in rows] for i in range(10)]
    alpha = 10 / 9 * (1 - sum(map(pvariance, items)) / pvariance(first))
    check(alpha, report["alphaA"])
    check(correlation(first, second), report["formCorrelation"])
    check(mean(abs(a - b) / 10 for a, b in totals), report["meanAbsoluteFormDifference"])
    for i, column in enumerate(items):
        rest = [v - u for v, u in zip(first, column)]
        check(correlation(column, rest), report["correctedItemTotal"][i])
    cases = list(chain.from_iterable(chain.from_iterable(rows)))
    assert len(cases) == report["n"]
    check(mean(c["score"] for c in cases), report["mean"])
    check(mean(c["covered"] for c in cases) * 100 / 3, report["coveragePercent"])
    flagged = [c["fit"] >= 12 and c["transfer"] < 25 for c in cases]
    check(mean(flagged) * 100, report["highFitWeakTransferPct"])
    return cases


matched = []
for edition in (2, 3):
    raw = json.loads((base / f"cohort-{edition}.json").read_text())
    report = json.loads((base / f"synthetic-{edition}.json").read_text())
    assert report["synthetic"] and len(raw) == 192 and report["edition"] == edition
    matched.append(verify(raw, report["standard"]))
    pairs = [(a["score"], b["score"]) for forms in raw for a, b in zip(*forms)]
    print("Edition", edition, "paired single-world mean absolute difference",
          round(mean(abs(a - b) for a, b in pairs), 2))
    for threshold in (55, 80):
        disagreement = mean((a >= threshold) != (b >= threshold) for a, b in pairs)
        print("Opposite sides of", threshold, round(100 * disagreement, 2), "%")
    for i, values in enumerate(report["strategies"].values()):
        verify(raw[48 * i:48 * (i + 1)], values)

for before, after in zip(*matched, strict=True):
    for field in ("transfer", "fail", "covered", "budget"):
        assert before[field] == after[field]
assert len(matched[0]) == 3840
print("Both synthetic editions checked. Matched transfer, coverage, verdict screen and spending.")
