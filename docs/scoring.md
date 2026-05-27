# Scoring

AxioMap computes two deterministic scores. Both are explainable: every point
is attributable to a specific factor.

## Architecture health score (0–100)

Starts at 100 and subtracts a penalty per category. Each category's penalty is
**capped by its configured weight**, so a weight is the maximum impact a
category can have.

| Category                     | Penalty per item                 | Cap (default weight) |
| ---------------------------- | -------------------------------- | -------------------- |
| Boundary violations          | error `-10`, warning `-5`        | `35`                 |
| Circular dependencies        | `-5` per cycle                   | `20`                 |
| Critical files without tests | `-3` per file                    | `20`                 |
| Highly coupled files         | `-2` per file                    | `15`                 |
| Missing agent context        | flat penalty when configured     | `10`                 |

The score never drops below 0. Grades:

```
A: 90-100   B: 80-89   C: 70-79   D: 60-69   F: 0-59
```

`axiomap check` fails when the score is below `scoring.failBelow` (default 70)
or when there is any error-level finding.

## PR risk score (0–100)

Computed by `axiomap diff` from the changed files and the current snapshot.

| Factor                                       | Points |
| -------------------------------------------- | ------ |
| Touches a critical path                      | `+30`  |
| Boundary violation in a changed file         | `+25`  |
| Changes a high-impact (high inbound) file     | `+20`  |
| Changes a package manifest                   | `+15`  |
| Changes a database migration                 | `+15`  |
| Critical code changed without related tests  | `+10`  |

Capped at 100. Levels:

```
0-24: low   25-49: medium   50-74: high   75-100: critical
```

These formulas are intentionally simple and transparent rather than
statistically precise — the goal is an explainable signal, not a black box.
