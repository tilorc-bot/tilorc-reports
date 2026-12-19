# Benchmark reports

[Open the interactive SymPy #95 report](https://tilorc-bot.github.io/tilorc-reports/sympy/95/) · [Original issue](https://github.com/tilorc-bot/sympy/issues/99) · [Full measurements](sympy/95/full/)

The main dashboard covers 2,882 cases in all nine upstream assumptions test files. See the [method and raw data](sympy/95/full/) for the full comparison.

[How SymPy answers an assumptions query](sympy/95/ARCHITECTURE.md) · [Interactive dependency graph](https://tilorc-bot.github.io/tilorc-reports/sympy/95/dependencies.html)

## Original subset

The [original report](sympy/95/changed.html) measures the 61 assertion lines whose expected answers changed, with 84 executions across exponential representations. Each revision is checked against its own expected answers.

## Reproduce the measurements

Use Python 3.12.14 with mpmath 1.4.1 and full SymPy checkouts for [master](https://github.com/sympy/sympy/commit/cbe4241ccf5f18d5e598ef3fd16f20a7a9219da7) and [PR #95](https://github.com/tilorc-bot/sympy/commit/be44981dd70bf5ee37ff76ece42fa7748b931d3a). From this repository on Linux, set MASTER and PR to the checkout paths and run on an idle core.

```sh
export PYTHONHASHSEED=0
for script in bench split; do
  PYTHONPATH="$MASTER" taskset -c 4 python sympy/95/$script.py master > "$script-master.csv"
  PYTHONPATH="$PR" taskset -c 4 python sympy/95/$script.py pr > "$script-pr.csv"
done
```

Output columns are machine, revision, source line, exponential representation, cache state, repetition, and nanoseconds. Line 0 represents the full suite, −1 excludes the radical-root test, and −2 measures only the radical-root test. The HTML contains its own data and works offline.
