#!/usr/bin/env node
// Fit cpu = w_pods * pods + w_rps * rps to a CSV with columns pods,rps,cpu_cores.
// Usage: node fit.mjs data.csv [--lambda 0.001] [--at 4,800]
import { readFileSync } from 'node:fs';
import { parseCsv, correlation, vif, fitLinear, gradientDescent, rmse, predict, bootstrapWeights } from './regression.mjs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--') && !/^[\d.,]+$/.test(a));
if (!file) {
  console.error('usage: node fit.mjs data.csv [--lambda 0.001] [--at 4,800]');
  process.exit(1);
}
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};
const lambda = Number(opt('--lambda', '0.001'));
const at = opt('--at', '4,800').split(',').map(Number);

const rows = parseCsv(readFileSync(file, 'utf8'));
const X = rows.map((r) => [r.pods, r.rps]);
const y = rows.map((r) => r.cpu_cores);
const f = (x, d = 4) => (Number.isFinite(x) ? x.toFixed(d) : String(x));

console.log(`${rows.length} measurements from ${file}`);
const r = correlation(X.map((x) => x[0]), X.map((x) => x[1]));
console.log(`correlation(pods, rps) = ${f(r, 3)}   VIF = ${f(vif(X.map((x) => x[0]), X.map((x) => x[1])), 1)}  (above ~10: the model can't separate the two)`);

const report = (label, w) =>
  console.log(
    `${label.padEnd(28)} pods ${f(w[0])} cores/pod   rps ${f(w[1], 5)} cores per req/s   ` +
      `RMSE ${f(rmse(w, X, y), 3)}   predict ${at[0]} pods @ ${at[1]} rps = ${f(predict(w, at), 2)} cores`,
  );

try {
  report('Least squares', fitLinear(X, y));
} catch (e) {
  console.log(`Least squares: ${e.message}`);
}
report(`Ridge (lambda ${lambda})`, fitLinear(X, y, { lambda }));

const gd = gradientDescent(X, y, { lr: 0.1, steps: 5000, scale: true });
report('Gradient descent, scaled', gd.weights);
const raw = gradientDescent(X, y, { lr: 0.1, steps: 5000, scale: false });
console.log(`Gradient descent, unscaled   ${raw.diverged ? `diverged after ${raw.steps} steps (learning rate too large for rps)` : `pods ${f(raw.weights[0])} rps ${f(raw.weights[1], 5)}`}`);

const boot = bootstrapWeights(X, y);
console.log('Bootstrap (200 resamples), 90% range of each weight:');
console.log(`  pods ${f(boot[0].p5)} to ${f(boot[0].p95)}   rps ${f(boot[1].p5, 5)} to ${f(boot[1].p95, 5)}`);
console.log('  A wide range means the data can\'t pin that weight down.');
