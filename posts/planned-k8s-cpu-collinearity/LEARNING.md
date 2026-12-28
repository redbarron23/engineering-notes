# Study plan: linear models with more than one feature (two short sessions)

Review before posting the collinearity part. About 2 hours a day. Each block: read the idea, run the command, answer the check questions without looking. All commands run from `benchmarks/k8s-cpu` and need only Node.js.

## Day 1: the model and how it learns (about 2 hours)

**1. A linear model with two features (20 min)**
`cpu = w₁ × pods + w₂ × rps`. Each input is a feature; each weight is "cores per unit of that feature". Prediction is a weighted sum.
- Run: `node simulate.mjs designed 15 1` and read the rows.
- Check: with w₁ = 0.05 and w₂ = 0.002, what is the CPU of 2 pods at 150 rps? (0.4 cores.) What does w₂ mean in plain words?

**2. The loss: mean squared error (20 min)**
Training means choosing weights that make predictions close to measurements. MSE = average of (prediction − actual)². RMSE is its square root, in cores.
- Run: `node fit.mjs /tmp/designed.csv` (create it first with `node simulate.mjs designed 24 1 > /tmp/designed.csv`) and find the RMSE.
- Check: why square the errors instead of averaging them? (Errors of opposite sign would cancel; large errors count more.) The RMSE is about 0.02: where does that come from? (The simulated noise.)

**3. Gradient descent and the learning rate (30 min)**
Start with weights at 0; the gradient says in which direction each weight lowers the loss; step a little that way; repeat. The learning rate is the step size.
- Read: `gradientDescent` in [regression.mjs](../../benchmarks/k8s-cpu/regression.mjs) (about 20 lines).
- Check: what happens if the learning rate is too large? Too small?

**4. Feature scaling (30 min)**
Pods are 1–8, rps are 20–800. The gradient for the rps weight is hundreds of times larger, so a learning rate that suits one is wrong for the other. Rescaling features to similar ranges fixes it.
- Run: `node fit.mjs /tmp/designed.csv` and compare "Gradient descent, scaled" with "unscaled".
- Check: after scaling, why must you convert the weights back before reading them as cores per pod?

**5. Closed-form least squares (20 min, optional)**
For a linear model the best weights can also be computed directly (normal equations). `fitLinear` does that; gradient descent should land on the same answer.
- Check: if a direct formula exists, why use gradient descent at all? (Large models and data, non-linear models, online updates.)

## Day 2: when the data can't tell features apart (about 2 hours)

**6. Collinearity (30 min)**
If rps ≈ 100 × pods, the two features carry the same information. Many weight pairs fit equally well; the model can't separate overhead from per-request cost.
- Run: `node simulate.mjs autoscaled 24 1 > /tmp/autoscaled.csv && node fit.mjs /tmp/autoscaled.csv`
- Check: the RMSE is about as good as for the designed data. Why is that not reassuring?

**7. Measuring it: correlation and VIF (20 min)**
Correlation near ±1 between features is a warning. The variance inflation factor, 1 / (1 − r²), says how much the uncertainty of a weight is inflated; above ~10 is a common warning level.
- Check: correlation 0.998 gives VIF ≈ 250–300. What does a VIF of 1 mean?

**8. Uncertainty with the bootstrap (20 min)**
Refit on many resamples of the data and look at the range of each weight. Wide range = the data doesn't pin it down.
- Run: compare the bootstrap ranges for autoscaled and designed data.
- Check: the pod weight range includes negative values for the autoscaled day. What would a negative cost per pod mean physically?

**9. Fixes: data design first, regularisation second (30 min)**
Best fix: collect data where the features move separately (load test at fixed pods, nights at minimum replicas, periods at the HPA maximum). Ridge regression adds a penalty on large weights, which steadies them but pulls them towards a compromise.
- Run: `node fit.mjs /tmp/autoscaled.csv --lambda 0.01` and compare with least squares.
- Check: why can't ridge recover the true split if the data never separates the features?

**10. Extrapolation and holding out recent days (20 min)**
A model is only tested inside the pattern it has seen. Predicting 4 pods at 800 rps asks for a combination that never occurred in autoscaled data. Testing on held-back recent days (time-based split) catches some of this, but not a pattern change that hasn't happened yet.
- Check: which future situation would break the autoscaled model first? (The HPA hitting its maximum, a new release that changes per-request cost, a traffic spike.)

## Explain it back (15 min, end of day 2)

Without notes, explain to an imaginary platform team in five sentences: what the two weights mean, why autoscaled data can't separate them, how you would tell from the numbers, what data you would collect, and why that matters for capacity planning. If you can do that, the post is ready.

Optional: say the same five sentences in German. Useful words: *das Merkmal* (feature), *das Gewicht* (weight), *die Kollinearität*, *der Lasttest*, *die Kapazitätsplanung*.
