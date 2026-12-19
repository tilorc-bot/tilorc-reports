# Full assumptions benchmark

[Interactive results](https://sympy-95-benchmark.pebblysunflower5.chatgpt.site/) · [Largest changes](https://sympy-95-benchmark.pebblysunflower5.chatgpt.site/#changes) · [All raw timings](all-samples.csv)

The same nine test modules from upstream SymPy cbe4241 ran against cbe4241 and PR #95 at be44981. The 2,397 Python assertions and 28 standalone exception checks generate 2,882 cases after expanding loops, shared helpers and both exponential representations. Each source line refers to the master test file. Each test expression executes in the surrounding test function, including its assumptions and setup. The runner records outcomes and continues past failed checks, including in expected-failure tests.

## Reproduce on an idle Linux host

Use CPython 3.12.14 with mpmath 1.4.1, pytest 9.2.0 and hypothesis 6.177.1. Set MASTER and PR to absolute paths of full checkouts of the two revisions. Run from this folder on each host, reversing the revision order on the second machine.

```sh
export PYTHONHASHSEED=0
PYTHONPATH="$MASTER" taskset -c 4 python measure.py "$MASTER/sympy/assumptions/tests" > master.csv
PYTHONPATH="$PR" taskset -c 4 python measure.py "$MASTER/sympy/assumptions/tests" > pr.csv
```

Each row of all-samples.csv has five cleared and nine warm observations in nanoseconds separated by spaces. The test function, source line, mode and iteration identify a case within each file. Host medians are averaged with equal weights. The totals sum these per-case estimates. They exclude imports, fixture setup, cache clearing, test discovery and runner overhead. The timed expression includes a function call and conversion to a truth value. No change to an expected answer is needed for timing.

The dashboard computes 2,000 bootstrap replicates from the empirical distribution of the median of 5 or 9 draws with replacement. It samples each case, host and revision independently, averages the two host estimates and sums case times before computing aggregate ratios. It reports 95% percentile intervals for time differences and aggregate speedups. The geometric mean uses a normal 95% interval on the log scale with the bootstrap standard error. Repeated samples can be correlated. Intervals do not include systematic differences between runs or adjust for multiple comparisons.

The original 61-line benchmark used a separate measurement protocol and independent suite runs. Its timing estimates are available in [the earlier dashboard](../changed.html).
