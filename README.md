# Majority Vote Check

What asking an LLM the same yes/no question 3 times actually buys you.

## What it shows

- Majority voting cancels random errors but cannot fix items that are wrong on every call (systematic errors). That share is a floor on the voted error rate.
- A live simulation over 10,000 items: single-call error, voted error, floor, average calls with early stopping, cost multiplier, and errors fixed per 10,000.
- A bar chart of 1 call vs voted vs floor.
- The textbook independent-error formula with your current error rate plugged in.
- A one-item explorer with a running tally.

**Demo data only.** The systematic share is a slider you set to explore the shape. It is not a measurement of any particular model.

## How to run

Open `index.html` in a browser, or serve the folder statically, for example `python3 -m http.server` and visit `http://localhost:8000`. No build step, no dependencies, no network access.

## Model assumptions

- Each item is "always wrong" with probability equal to the systematic share. Every vote on such an item is wrong.
- Every other item is wrong on each call independently, at the rate needed so the total single-call error matches the slider.
- The systematic share is clamped so it never exceeds the single-call error.
- Votes are a simple majority of 1, 3, or 5 calls.
- Early stopping (yes/no only): if the first two answers agree, skip the third call. This gives the same verdict as always asking 3 times. For 5 votes the demo counts all 5 calls.
- The simulation uses a mulberry32 generator with a fixed seed (shown in the page), and the random numbers are drawn once, so moving a slider changes thresholds rather than reshuffling the noise.
- The explorer draws one item at a time from the same settings, always with 3 calls, using its own seeded generator.

## Screenshots

![Majority Vote Check at the defaults: 10% single-call error, 6% systematic share, voted error 6.71% against a 6.00% floor. Demo data only.](docs/images/majority-vote-default.png)

![The one-item explorer drawing a systematic-error item: all three calls wrong, majority verdict wrong. Demo data only.](docs/images/majority-vote-explorer-systematic.png)

![With the systematic share at 0%: voted error falls to 2.94%, close to the 2.80% textbook figure for independent errors. Demo data only.](docs/images/majority-vote-random-errors.png)
