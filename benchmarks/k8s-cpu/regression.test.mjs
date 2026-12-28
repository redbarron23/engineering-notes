import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitLinear, gradientDescent, bootstrapWeights, vif, parseCsv, toCsv } from './regression.mjs';
import { simulate, TRUE_WEIGHTS } from './simulate.mjs';

const xy = (rows) => [rows.map((r) => [r.pods, r.rps]), rows.map((r) => r.cpu_cores)];

test('designed data recovers the true weights', () => {
  const [X, y] = xy(simulate('designed', 96, 1));
  const [wp, wr] = fitLinear(X, y);
  assert.ok(Math.abs(wp - TRUE_WEIGHTS.pods) < 0.01, `pods weight ${wp}`);
  assert.ok(Math.abs(wr - TRUE_WEIGHTS.rps) < 0.0002, `rps weight ${wr}`);
});

test('autoscaled data has high VIF and a much less certain pod weight', () => {
  const [Xa, ya] = xy(simulate('autoscaled', 24, 1));
  const [Xd, yd] = xy(simulate('designed', 24, 1));
  assert.ok(vif(Xa.map((x) => x[0]), Xa.map((x) => x[1])) > 10);
  assert.ok(vif(Xd.map((x) => x[0]), Xd.map((x) => x[1])) < 2);
  const spread = (b) => b[0].p95 - b[0].p5;
  assert.ok(spread(bootstrapWeights(Xa, ya)) > 5 * spread(bootstrapWeights(Xd, yd)));
});

test('exactly collinear features are reported as singular', () => {
  const X = [1, 2, 3, 4].map((p) => [p, 100 * p]);
  const y = X.map(([p, r]) => 0.05 * p + 0.002 * r);
  assert.throws(() => fitLinear(X, y), /singular/);
  assert.doesNotThrow(() => fitLinear(X, y, { lambda: 0.01 }));
});

test('gradient descent needs feature scaling with one learning rate', () => {
  const [X, y] = xy(simulate('designed', 96, 2));
  const scaled = gradientDescent(X, y, { lr: 0.1, steps: 5000, scale: true });
  assert.equal(scaled.diverged, false);
  assert.ok(Math.abs(scaled.weights[1] - TRUE_WEIGHTS.rps) < 0.0002);
  assert.equal(gradientDescent(X, y, { lr: 0.1, steps: 5000, scale: false }).diverged, true);
});

test('csv round trip', () => {
  const rows = [{ pods: 2, rps: 50.5, cpu_cores: 0.201 }];
  assert.deepEqual(parseCsv(toCsv(rows, ['pods', 'rps', 'cpu_cores'])), rows);
});
