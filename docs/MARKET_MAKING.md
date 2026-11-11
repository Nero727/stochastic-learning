# The common thread: what each level is for in market making

Every level ends with a short market-making link (format in
[AUTHORING.md](AUTHORING.md#market-making-link-one-per-level)). Together the
32 links tell one story in the order of the weekly plan: the eight weeks of
the preparation plan and their extension, weeks 9–12. This file fixes that
story, so the links fit together.

## The setting

You are a market maker for one share. You continuously quote a bid (the
price at which you buy) and an ask (the price at which you sell) around the
mid-price. You earn roughly half the spread whenever a market order hits one
of your quotes (a fill). Three things threaten that income:

1. **Fills are random**: how often and when market orders arrive, and how far
   from the mid-price you may quote and still be filled.
2. **Inventory risk**: every fill changes your position; while you hold
   shares, the mid-price moves and your position gains or loses value.
3. **Adverse selection**: some counterparties know more than you; after
   trading with them the price tends to move against you.

The eight-week plan ends in Prozesse 8 with an outlook on the
Avellaneda–Stoikov model, which puts the first two together: the mid-price as
Brownian motion, fills with intensity \(A e^{-\kappa\delta}\) at distance
\(\delta\) from the mid-price, and a reservation price
\(r = s - q\gamma\sigma^2(T-t)\) that shifts the quotes against the inventory
\(q\). The basic model has no informed traders; adverse selection
(Wahrscheinlichkeit 3), clustered order flow (Prozesse 3) and changing regimes
(Prozesse 5) are extensions that research adds on top.

The extension (weeks 9–12, the area Statistik und Märkte) picks the thread up
where Prozesse 8 leaves it. Its first half asks how the model's inputs and a
strategy's results are measured: estimating fill rates, \(\kappa\) and
\(\sigma\), testing whether a profit is luck, regressing price moves on order
flow, and reading a backtest honestly. Its second half supplies the calculus
the outlook skipped (Itô, geometric Brownian motion, option pricing) and ends
in Märkte 8, where the reservation price and the optimal spread are derived
and quoting strategies are simulated against each other. **The thread now
ends in Märkte 8**: its link looks back over the whole course.

## The thread, level by level (study order)

| Week | Level | Situation | Tool from the level | Comes back in |
|---|---|---|---|---|
| 1 | Werkzeuge 1 – functions, exponential | The further from the mid-price you quote, the rarer the fills | the fill rate falls exponentially with the distance, \(A e^{-\kappa\delta}\); exponential decay of waiting probabilities | Prozesse 1–2, Prozesse 8 |
| 1 | Werkzeuge 2 – logarithms | You want a fill probability of 30 %: how far may you quote? How long until inventory has halved? | solving \(e^{-\kappa\delta} = c\) for \(\delta\); half-life \(\ln 2/\theta\); log returns | Prozesse 2, Prozesse 8 (OU half-life) |
| 1 | Werkzeuge 3 – sums and series | A day's profit is the sum of hundreds of small trades | sum notation, arithmetic and geometric series (chance that the first fill comes in minute k), the exponential series behind the Poisson probabilities | Wahrscheinlichkeit 4, Prozesse 1 |
| 1 | Werkzeuge 4 – derivatives | Wider quotes earn more per fill but fill less often: where is the best distance? | maximise \(\delta \cdot A e^{-\kappa\delta}\): derivative zero gives \(\delta^* = 1/\kappa\); rates of change | Prozesse 8 |
| 1 | Werkzeuge 5 – integrals | Order flow is busy at the open and close and quiet at noon | expected number of orders \(\int \lambda(t)\,dt\) under a time-varying rate; probabilities as areas | Wahrscheinlichkeit 6, Prozesse 3 |
| 1 | Werkzeuge 6 – combinatorics | Of 10 quotes, 3 were filled: how many ways, how likely? | counting orders and paths; binomial coefficients | Wahrscheinlichkeit 5 (binomial), Prozesse 6 (paths of a random walk) |
| 2 | Wahrscheinlichkeit 1 – chance and events | Will the next market order be a buy or a sell? Will at least one of your quotes be filled? | probability as a long-run share; complement for "at least one" | everywhere |
| 2 | Wahrscheinlichkeit 2 – conditional probability | A large buy order arrives: does that change the chance that the price rises? | conditioning on what you have seen; independence of consecutive orders | Wahrscheinlichkeit 3, 7 |
| 2 | Wahrscheinlichkeit 3 – Bayes | Is the trader behind a large order informed? | Bayes' rule turns "how often do informed traders send large orders" into "how likely is this large order informed" – the core of adverse selection and of a wider spread | Wahrscheinlichkeit 7, Prozesse 8 |
| 3 | Wahrscheinlichkeit 4 – random variables, expectation | Does your quoting actually earn money on average? | expected profit per trade = half spread minus expected adverse move minus fees: your edge | Wahrscheinlichkeit 8, Prozesse 6 (fair game) |
| 3 | Wahrscheinlichkeit 5 – variance, discrete distributions | Two strategies with the same mean profit, one with wild swings | variance of the daily profit; binomial number of fills; Poisson number of orders | Wahrscheinlichkeit 8, Prozesse 1 |
| 3 | Wahrscheinlichkeit 6 – continuous distributions | How long until the next fill? How far can the price move in a minute? | exponential waiting times, normal price changes, quantiles for risk limits | Prozesse 2, Prozesse 7 |
| 4 | Wahrscheinlichkeit 7 – several random variables | Your inventory is the sum of many fills; fills and later price moves are linked | sums of random variables, covariance (adverse selection as a positive covariance), variance of a sum | Prozesse 6, Prozesse 8 (inventory risk) |
| 4 | Wahrscheinlichkeit 8 – limit theorems, bootstrap | A backtest shows +0.05 ticks per trade: real or luck? | law of large numbers, central limit theorem, confidence intervals, bootstrap; dependence and selection bias in backtests | Prozesse 3, Prozesse 8 (model error) |
| 5 | Prozesse 1 – Poisson: counting | How many market orders reach the book in the next minute? | the Poisson process: counts in windows, at least one fill in a window | Prozesse 2–3, Prozesse 8 |
| 5 | Prozesse 2 – Poisson: waiting times | Your quote has waited 40 seconds: is a fill "due"? | exponential waiting times, memorylessness, inspection paradox when you measure gaps | Prozesse 8 |
| 5 | Prozesse 3 – merging, estimating, testing | Only some orders reach your price level; is the flow really Poisson? | thinning (fill rate \(\lambda p\)), superposition of buy and sell flow, estimating \(\lambda\) with an interval, checking for clustering | Prozesse 8 (\(A e^{-\kappa\delta}\) is a thinning) |
| 6 | Werkzeuge 7 – vectors, matrices | The book is thin, normal or deep, and switches from minute to minute | the state as a probability vector, one step as vector times matrix | Prozesse 4 |
| 6 | Werkzeuge 8 – matrices in action | In the long run, how often is the book thin – and how fast do you get there? | matrix powers, fixed vector, speed of convergence | Prozesse 5 |
| 6 | Prozesse 4 – Markov chains: transitions | The book is thin right now: what is likely in a minute, and what spread should you expect? | transition matrix, n-step probabilities, distribution after n steps | Prozesse 5 |
| 6 | Prozesse 5 – Markov chains: long run | Planning a whole day versus reacting right after a shock | stationary distribution as long-run share of time; it is not the distribution right now | Prozesse 8 (regimes as a model extension) |
| 7 | Prozesse 6 – random walks, martingales | Your inventory moves ±1 with every fill; you have a limit | the random walk, √n growth, fair games (no stopping trick beats a fair price), gambler's ruin = chance to hit the limit first | Prozesse 7–8 |
| 8 | Prozesse 7 – Brownian motion | Price risk over the next t minutes; a stop-loss level | Brownian motion as the limit of the walk, risk grows like \(\sqrt t\), reflection and hitting probabilities, realised variance | Prozesse 8 |
| 8 | Prozesse 8 – SDEs, simulation | Putting it together | drift and diffusion, Euler–Maruyama, OU for mean reversion, discretisation vs. model error, and the Avellaneda–Stoikov outlook – the end of the eight-week plan, looking back over it | Märkte 5–8 |
| 9 | Märkte 1 – estimation | 14 fills in 200 quotes at two ticks: how sure is that fill rate? | estimators and standard errors; maximum likelihood for \(\lambda\) and \(\kappa\) | Märkte 3, 8 |
| 9 | Märkte 2 – hypothesis tests | A new quoting rule earned +0.05 ticks per trade over 400 trades: luck? | test statistic, p-value, power; many tried rules mean many lucky hits | Märkte 4 |
| 10 | Märkte 3 – regression | How far does the price move after a buy-heavy minute? | slope of price change on order-flow imbalance, its uncertainty, pitfalls | Märkte 4, 8 |
| 10 | Märkte 4 – time series, backtests | A backtest shows a Sharpe ratio of 2 over three months | bid–ask bounce and Roll's spread estimate, realised volatility, Sharpe ratio as a t-statistic, honest backtests | Märkte 6, 8 |
| 11 | Märkte 5 – Itô calculus | Your profit is position times price change, moment by moment | the Itô integral as trading gains, Itô's formula | Märkte 6–8 |
| 11 | Märkte 6 – geometric Brownian motion | Quoting a €5 share and a €500 share: the same risk in per cent? | percentage moves, the lognormal distribution, estimating \(\sigma\) | Märkte 7–8 |
| 12 | Märkte 7 – options, Black–Scholes | A client asks for a price on a call option | replication, the Black–Scholes formula, delta hedging, gamma against theta | Märkte 8 |
| 12 | Märkte 8 – optimal market making | How wide, and how far skewed against your inventory? | reservation price and optimal spread derived, strategies simulated, the model's limits – the end of the thread | – |
