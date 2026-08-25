+++
title = "Bootstrapping essentials in Python"
type = "blog"
date = 2021-11-15T12:00:00Z
description = "A practical guide to estimating confidence intervals with bootstrapping in Python: from the naive percentile method to empirical, m-out-of-n, and BCa methods."
image = "/img/blogs/pic10.jpg"
tags = ["python", "statistics", "data-science", "bootstrapping", "d3js"]
categories = ["python", "statistics"]
math = true
d3 = true
unlisted = false
+++

Bootstrapping is a versatile statistical technique that allows you to estimate the uncertainty and confidence intervals of virtually **any** statistic of interest directly from your data sample, without relying on restrictive parametric assumptions.

In this post, we will build an intuitive understanding of the bootstrap principle, implement it step-by-step in Python, compare different bootstrap confidence interval methods (Percentile, Basic/Empirical, and BCa), and examine when and why bootstrapping shines compared to classical analytical methods.

---

## Well-known things first: confidence intervals for the mean

Let’s say you are presented with some data about people's heights and want to know the mean height at a 95% confidence level.

The **Central Limit Theorem (CLT)** tells us that the sample mean $\bar{x}$ of a random variable is approximately normally distributed around the true population mean $\mu$ (even if the underlying variable itself is not normally distributed), with a standard error:

$$\text{SE} = \frac{s}{\sqrt{n}}$$

Where $s$ is the sample standard deviation and $n$ is the sample size[^1]. Under the CLT, the classical 95% confidence interval (CI) for the mean is expressed as:

$$\left[ \bar{x} - 1.96 \frac{s}{\sqrt{n}}, \; \bar{x} + 1.96 \frac{s}{\sqrt{n}} \right]$$

Where does the `1.96` come from? That number is the critical value $z_{\alpha/2}$ corresponding to the chosen [confidence level](https://openstax.org/books/introductory-business-statistics/pages/8-1-a-confidence-interval-for-a-population-standard-deviation-known-or-large-sample-size) ($1 - \alpha = 0.95$, so $\alpha = 0.05$), which is determined prior to analysis.

Recall what this interval means: if you were to repeat the experiment and sample from the population many times, 95% of the calculated intervals would contain the true population mean $\mu$. The width of the interval shrinks with the square root of the sample size $\sqrt{n}$: collecting **100 times more samples** yields a CI that is **10 times narrower**.

### The fine print of the CLT

The CLT is often presented as a universal silver bullet, but it relies on several crucial conditions that are easy to overlook in practice:

1. **It specifically targets linear statistics (the sample mean):**
   A statistic is *linear* if it can be written as a weighted sum of the individual data points: $T(X) = \sum_{i=1}^n c_i X_i$. The sample mean is the classic example ($\bar{x} = \frac{1}{n} \sum X_i$). Because expectation and variance are linear operators over sums of independent variables ($\text{Var}(\sum X_i) = \sum \text{Var}(X_i)$), finding the analytical variance $\text{Var}(\bar{x}) = \frac{\sigma^2}{n}$ is mathematically straightforward.
   
   **Non-linear statistics** (such as the median, 90th percentile, interquartile range, correlation coefficient $r$, or metric ratios like $\frac{\bar{X}}{\bar{Y}}$ in A/B testing) involve sorting, dividing, or non-linear thresholds. For these, no simple additive variance formula exists, making closed-form analytical confidence intervals either notoriously hard or practically impossible.

2. **How large is "sufficiently large" ($n \ge 30$)?**
   The popular rule of thumb "$n \ge 30$" is largely a pedagogical convenience. In reality, how large $n$ must be depends entirely on the **skewness** and **tail thickness** of the underlying population:
   - For **symmetric, bell-shaped data** (e.g., adult heights), $n = 5 \text{ to } 10$ is already remarkably close to normal.
   - For **moderately skewed data** (e.g., exponential wait times), $n \approx 30 \text{ to } 50$ is sufficient.
   - For **heavily skewed or fat-tailed natural/economic phenomena** (e.g., daily rainfall amounts, river discharges, web response latencies, income, financial losses), the sample mean may require $n = 500$, $5{,}000$, or even more to converge!
   
   The formal mathematical bound is given by the **Berry-Esseen Theorem**, which proves that the approximation error between the true distribution of $\bar{x}$ and a Gaussian is bounded by $\frac{C \cdot \rho}{\sigma^3 \sqrt{n}}$, where $\rho / \sigma^3$ is the skewness. The more skewed the data, the larger $n$ must be.

3. **What does "asymptotic normality" actually mean?**
   "Asymptotic" simply means *"in the limit as the sample size $n \to \infty$"*. Asymptotic normality promises that if you had infinite data, your estimator's sampling distribution would look like a smooth Gaussian bell curve. But in the real world, **we never have infinite data**—we only have our finite sample $n$. Assuming asymptotic normality on small or skewed samples can severely underestimate tail risk and distort confidence intervals.

This is where bootstrapping enters the stage.

---

## A toy dataset: child heights

Let's generate a synthetic sample of 50 child heights (in centimeters) to use across our initial examples.

```python
import numpy as np

# Reproducible random generator
rng = np.random.default_rng(seed=42)

# Sample of 50 child heights (mean ~ 120 cm, std ~ 8 cm)
heights = rng.normal(loc=120.0, scale=8.0, size=50)

n = len(heights)
sample_mean = np.mean(heights)
sample_std = np.std(heights, ddof=1)
se = sample_std / np.sqrt(n)

# Analytical CLT 95% CI
ci_clt = (sample_mean - 1.96 * se, sample_mean + 1.96 * se)

print(f"Sample size (n): {n}")
print(f"Sample mean:     {sample_mean:.2f} cm")
print(f"Standard Error:  {se:.2f} cm")
print(f"CLT 95% CI:      [{ci_clt[0]:.2f}, {ci_clt[1]:.2f}] cm")
```

Output:
```text
Sample size (n): 50
Sample mean:     119.54 cm
Standard Error:  0.91 cm
CLT 95% CI:      [117.75, 121.32] cm
```

Now, let's see how bootstrapping estimates this interval without relying on the analytical formula $\bar{x} \pm 1.96 \cdot \text{SE}$.

---

## Naively bootstrapping CIs (percentile method)

The core idea of bootstrapping is the **plug-in principle**:

> *The sample is the best empirical representation of the population from which it came.*

Since we cannot draw fresh samples from the unknown real-world population, we approximate that process by drawing samples of the same size $n$ **with replacement** from our observed dataset.

### Why do we resample exactly $n$ items with replacement?

If your dataset has $n = 4$ observations, say $[11, 12, 11, 9]$, you always draw **exactly 4 numbers with replacement** (for instance, $[11, 11, 12, 9]$ or $[9, 9, 11, 12]$).

Why this specific recipe?
- **Why exactly $n$ items?** The uncertainty (standard error) of any statistic directly scales with the sample size ($\text{SE} \propto \frac{1}{\sqrt{n}}$). If you drew $m = 2$ items, you would be measuring the variability of a 2-sample experiment (artificially inflating your uncertainty). If you drew $m = 100$ items, you would artificially collapse the variance to near zero! Resampling exactly $n$ items faithfully reproduces the sampling variability of your actual experiment.
- **Why with replacement?** If you sampled $n$ items *without* replacement, you would simply get back the exact same 4 numbers in a different order every time—giving zero variability. Sampling *with replacement* means some observations appear multiple times and others are omitted. In fact, on average, each bootstrap sample contains about **$63.2\%$** ($1 - 1/e$) unique observations, while the remaining $\approx 36.8\%$ are left out ("out-of-bag").

> [!NOTE]
> **Can we resample $m < n$ and correct the variance? Meet the $m$-out-of-$n$ Bootstrap!**
> Yes! In statistics, this is known as the **$m$-out-of-$n$ bootstrap** (Bickel, Götze & van Zwet, 1997). When you draw $m < n$ samples with replacement, the variance of the resampled statistic is inflated by a factor of $\frac{n}{m}$. By multiplying the bootstrap errors by $\sqrt{\frac{m}{n}}$, you can rescale the distribution back to the effective sample size $n$:
> $$\delta_n \approx \sqrt{\frac{m}{n}} \left( \hat{\theta}_m^* - \hat{\theta}_n \right)$$
> **When is this useful?** It is used in cases where standard $n$-out-of-$n$ bootstrap fails (such as estimating sample extremes $\max(X)$, heavy-tailed distributions with infinite variance, or non-differentiable estimators at boundary points). For standard statistics (means, medians, percentiles), the classical $n$-out-of-$n$ bootstrap is preferred because it achieves a faster rate of convergence and avoids having to tune the parameter $m$.

---

### Implementing the Percentile Bootstrap

Here is how the **Percentile Bootstrap** works:
1. Draw $B$ resamples (e.g., $B = 10{,}000$), each of size $n$, with replacement from our original sample.
2. Calculate the statistic of interest (e.g., the mean $\bar{x}^*$) for each resample.
3. Take the empirical $\alpha/2$ and $1 - \alpha/2$ percentiles (e.g., 2.5th and 97.5th percentiles) of the distribution of bootstrap estimates.

```python
# Number of bootstrap resamples
B = 10_000

# Vectorized resampling with replacement: shape (B, n)
boot_samples = rng.choice(heights, size=(B, n), replace=True)

# Compute the mean for each bootstrap resample
boot_means = np.mean(boot_samples, axis=1)

# Compute 2.5th and 97.5th percentiles
ci_percentile = np.percentile(boot_means, [2.5, 97.5])

print(f"Percentile Bootstrap 95% CI: [{ci_percentile[0]:.2f}, {ci_percentile[1]:.2f}] cm")
```

Output:
```text
Percentile Bootstrap 95% CI: [117.73, 121.25] cm
```

Notice how close $[117.73, 121.25]$ is to the theoretical CLT interval $[117.75, 121.32]$!

---

## Bootstrapping: a better way (empirical method & BCa)

### 1. The Empirical / Basic (Pivotal) Bootstrap

Why is the percentile method considered "naive"? Because it makes a tacit assumption that the bootstrap distribution is symmetric and centered on the true parameter. 

If the underlying sampling distribution is skewed, the percentile method can shift the confidence interval in the **wrong direction**.

The **Basic Bootstrap** (also known as the empirical or pivotal method) fixes this by focusing on the distribution of the estimation error:

$$\delta = \hat{\theta} - \theta$$

We estimate the distribution of $\delta$ using the bootstrap errors:

$$\delta^* = \hat{\theta}^* - \hat{\theta}$$

If $\delta^*_{\alpha/2}$ and $\delta^*_{1-\alpha/2}$ are the $\alpha/2$ and $1-\alpha/2$ quantiles of $\delta^*$, then:

$$P\left( \delta^*_{\alpha/2} \le \hat{\theta}^* - \hat{\theta} \le \delta^*_{1-\alpha/2} \right) \approx 1 - \alpha$$

Rearranging the inequality to solve for the true parameter $\theta$ gives:

$$\left[ \hat{\theta} - \delta^*_{1-\alpha/2}, \; \hat{\theta} - \delta^*_{\alpha/2} \right]$$

Substituting $\delta^* = \hat{\theta}^* - \hat{\theta}$ yields the **Basic Bootstrap CI formula**:

$$\left[ 2\hat{\theta} - \hat{\theta}^*_{1-\alpha/2}, \; 2\hat{\theta} - \hat{\theta}^*_{\alpha/2} \right]$$

Notice the reversal of indices: the upper bootstrap quantile $\hat{\theta}^*_{1-\alpha/2}$ determines the **lower** bound of the confidence interval, properly compensating for skewness and bias!

```python
# Basic / Empirical (Pivotal) Bootstrap Interval
ci_basic_low = 2 * sample_mean - ci_percentile[1]
ci_basic_high = 2 * sample_mean - ci_percentile[0]

print(f"Basic / Empirical Bootstrap 95% CI: [{ci_basic_low:.2f}, {ci_basic_high:.2f}] cm")
```

Output:
```text
Basic / Empirical Bootstrap 95% CI: [117.83, 121.34] cm
```

---

### 2. The Gold Standard: BCa (Bias-Corrected and Accelerated)

The **BCa** method (introduced by Bradley Efron) is the most robust general-purpose bootstrap confidence interval. It automatically adjusts for both:
1. **Bias**: when the median of the bootstrap estimates differs from the original sample estimate.
2. **Acceleration ($a$)**: which accounts for how the standard error of the estimate changes with the true parameter value (skewness).

Starting in SciPy 1.7.0+, you can compute BCa confidence intervals out of the box using `scipy.stats.bootstrap`:

```python
from scipy import stats

# Compute BCa bootstrap confidence interval for the mean
res = stats.bootstrap(
    (heights,), 
    statistic=np.mean, 
    confidence_level=0.95, 
    n_resamples=10_000, 
    method='BCa', 
    random_state=rng
)

print(f"SciPy BCa Bootstrap 95% CI: [{res.confidence_interval.low:.2f}, {res.confidence_interval.high:.2f}] cm")
```

Output:
```text
SciPy BCa Bootstrap 95% CI: [117.75, 121.28] cm
```

---

## Interactive D3.js: Skewed natural data (daily rainfall) vs symmetric data

To see why the difference between Percentile, Basic, and BCa intervals matters in the real world, let's look at natural phenomena like **daily rainfall** (modeled by a Gamma distribution). 

Most days have little to no rain ($0 \div 5\text{ mm}$), while occasional severe storm events bring $40 \div 80+\text{ mm}$. This produces strong positive skewness.

Use the interactive simulation below to switch between datasets and statistics, run bootstrap resamples in real time, and observe how the different CI methods behave:

<div id="bootstrap-d3-viz"></div>
<script src="/js/bootstrapping/bootstrap_demo.js"></script>

---

## When the CLT does not help

The real superpower of bootstrapping is handling scenarios where standard analytical formulas fail.

### Scenario 1: Estimating Extreme Percentiles (e.g., API Latency p90)

Suppose you are monitoring web server response times. The data is heavily skewed (log-normally distributed), and you want to place a 95% confidence interval on the **90th percentile (p90)** latency.

There is no simple textbook formula for the confidence interval of the 90th percentile of an arbitrary skewed distribution. With bootstrapping, the code remains clean and concise:

```python
# Simulate 80 API response times in milliseconds (Log-normal distribution)
response_times = rng.lognormal(mean=2.0, sigma=0.8, size=80)

sample_p90 = np.percentile(response_times, 90)

# Bootstrap 95% CI for the 90th percentile
res_p90 = stats.bootstrap(
    (response_times,), 
    statistic=lambda x: np.percentile(x, 90), 
    confidence_level=0.95, 
    n_resamples=10_000, 
    method='percentile', 
    random_state=rng
)

print(f"Sample p90:           {sample_p90:.2f} ms")
print(f"Bootstrap 95% CI p90: [{res_p90.confidence_interval.low:.2f}, {res_p90.confidence_interval.high:.2f}] ms")
```

Output:
```text
Sample p90:           20.14 ms
Bootstrap 95% CI p90: [14.16, 28.69] ms
```

### Scenario 2: Comparing two groups (A/B testing medians or ratios)

If you are comparing two groups (e.g., Conversion Rate Ratio, or difference in median session durations between variants A and B), `scipy.stats.bootstrap` accepts multiple independent samples:

```python
group_a = rng.exponential(scale=10.0, size=60)
group_b = rng.exponential(scale=8.0, size=60)

def median_diff(x, y):
    return np.median(x) - np.median(y)

res_diff = stats.bootstrap(
    (group_a, group_b), 
    statistic=median_diff, 
    confidence_level=0.95, 
    n_resamples=10_000, 
    method='basic', 
    random_state=rng
)

diff_estimate = np.median(group_a) - np.median(group_b)
print(f"Median Difference:      {diff_estimate:.2f}")
print(f"95% CI for Difference:  [{res_diff.confidence_interval.low:.2f}, {res_diff.confidence_interval.high:.2f}]")
```

If the 95% CI for the difference does not contain $0$, you can conclude that the difference between the two groups is statistically significant at the 5% significance level ($\alpha = 0.05$).

---

## Hackers beware: common pitfalls & practical advice

Bootstrapping feels like magic, but it is not without caveats. Here are three critical rules to keep in mind:

1. **Bootstrapping cannot create new information:**
   If your original sample of size $n$ is biased, non-representative, or misses the tails of the population distribution entirely, resampling will simply amplify that bias.
2. **More bootstrap resamples ($B$) $\ne$ more data ($n$):**
   Setting $B = 1{,}000{,}000$ only eliminates *Monte Carlo simulation noise* in your computation; it does **not** make a small sample of $n=15$ any more statistically precise. Typically, $B = 2{,}000$ to $10{,}000$ is more than enough for 95% confidence intervals.
3. **Beware of dependent data:**
   Standard bootstrapping assumes data points are independent and identically distributed (i.i.d.). If you have time-series, spatial, or clustered data, simple resampling breaks the autocorrelation structure. Use **block bootstrap** or hierarchical resampling instead.

---

## Summary comparison of CI methods

| Method | Best Used When | Pros | Cons |
| :--- | :--- | :--- | :--- |
| **CLT (Analytical)** | Linear statistics (mean), large $n > 30$, near-normal data | Fast, exact formula | Fails on medians, percentiles, ratios, or heavy skew |
| **Percentile Bootstrap** | Quick exploratory analysis, symmetric statistics | Intuitive, bounds always stay within data support | Poor coverage on skewed distributions or small samples |
| **Basic / Empirical** | General statistics, moderately skewed data | Inverts error distribution correctly | Can occasionally produce bounds outside valid range |
| **BCa Bootstrap** | Production analysis, non-linear statistics, asymmetric data | Corrects for both bias and acceleration/skewness | Computationally heavier (implemented in SciPy) |
| **$m$-out-of-$n$ Bootstrap** | Extremes ($\max, \min$), heavy tails, non-smooth statistics | Rescues consistency where standard bootstrap fails | Requires tuning hyperparameter $m$ |

---

## Further reading & references

1. [Statistics for Hackers](https://speakerdeck.com/jakevdp/statistics-for-hackers?slide=138) by Jake VanderPlas.
2. [Hackers Beware: Bootstrap Sampling May Be Harmful](https://yanirseroussi.com/2019/01/08/hackers-beware-bootstrap-sampling-may-be-harmful/) by Yanir Seroussi.
3. [Many is Not Enough: Counting Simulations to Bootstrap the Right Way](https://yanirseroussi.com/2020/08/24/many-is-not-enough-counting-simulations-to-bootstrap-the-right-way/) by Yanir Seroussi.
4. [The Hacker's Guide to Uncertainty Estimates](https://erikbern.com/2018/10/08/the-hackers-guide-to-uncertainty-estimates.html) by Erik Bernhardsson.
5. Bradley Efron and Robert J. Tibshirani, *An Introduction to the Bootstrap* (Chapman & Hall/CRC, 1994).
6. Peter J. Bickel, Friedrich Götze, and Willem R. van Zwet, *Resampling Fewer than $n$ Observations: $m$-out-of-$n$ Bootstrap* (Statistica Sinica, 1997).

[^1]: For smaller samples ($n < 30$), the Student's $t$-distribution critical value $t_{\alpha/2, n-1}$ is conventionally used instead of $1.96$. Read more [here](https://openstax.org/books/introductory-business-statistics/pages/8-2-a-confidence-interval-for-a-population-standard-deviation-unknown-small-sample-case).

