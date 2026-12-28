// Small, dependency-free linear regression helpers for the Kubernetes CPU series.
// Model: cpu = w_pods * pods + w_rps * rps (no intercept: CPU of the app's pods only).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gaussian(rand) {
  // Box-Muller transform
  const u = Math.max(rand(), 1e-12);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter((l) => l && !l.startsWith('#'));
  const header = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(',');
    const row = {};
    header.forEach((h, i) => {
      const v = cells[i]?.trim();
      row[h] = v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : v;
    });
    return row;
  });
}

export function toCsv(rows, columns) {
  return [columns.join(','), ...rows.map((r) => columns.map((c) => r[c]).join(','))].join('\n') + '\n';
}

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const std = (xs) => {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length);
};

export function correlation(a, b) {
  const ma = mean(a);
  const mb = mean(b);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return num / Math.sqrt(da * db);
}

// Variance inflation factor for two features: 1 / (1 - r^2). Above ~10 is a common warning level.
export function vif(a, b) {
  const r = correlation(a, b);
  return 1 / (1 - r * r);
}

function solve(A, b) {
  // Gaussian elimination with partial pivoting. Throws on a (near-)singular matrix.
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) throw new Error('singular matrix: features carry the same information');
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

// Least squares via the normal equations, optionally with ridge penalty `lambda`.
// The penalty is applied to standardised features (so both weights are penalised fairly),
// and the weights are returned in original units.
export function fitLinear(X, y, { lambda = 0 } = {}) {
  const k = X[0].length;
  const scales = [...Array(k).keys()].map((j) => Math.sqrt(mean(X.map((r) => r[j] ** 2))));
  const Z = X.map((r) => r.map((v, j) => v / scales[j]));
  const A = [...Array(k).keys()].map((i) =>
    [...Array(k).keys()].map((j) => Z.reduce((s, r) => s + r[i] * r[j], 0) + (i === j ? lambda * Z.length : 0)),
  );
  const b = [...Array(k).keys()].map((i) => Z.reduce((s, r, n) => s + r[i] * y[n], 0));
  return solve(A, b).map((w, j) => w / scales[j]);
}

// Batch gradient descent on mean squared error. With scale=true, features are divided by
// their root-mean-square first, so one learning rate suits both.
export function gradientDescent(X, y, { lr = 0.1, steps = 2000, scale = true } = {}) {
  const k = X[0].length;
  const scales = scale ? [...Array(k).keys()].map((j) => Math.sqrt(mean(X.map((r) => r[j] ** 2)))) : Array(k).fill(1);
  const Z = X.map((r) => r.map((v, j) => v / scales[j]));
  let w = Array(k).fill(0);
  for (let s = 0; s < steps; s++) {
    const grad = Array(k).fill(0);
    for (let n = 0; n < Z.length; n++) {
      const err = Z[n].reduce((acc, v, j) => acc + v * w[j], 0) - y[n];
      for (let j = 0; j < k; j++) grad[j] += (2 / Z.length) * err * Z[n][j];
    }
    w = w.map((wj, j) => wj - lr * grad[j]);
    if (!w.every(Number.isFinite)) return { weights: w, diverged: true, steps: s + 1 };
  }
  return { weights: w.map((wj, j) => wj / scales[j]), diverged: false, steps };
}

export const predict = (w, x) => x.reduce((s, v, j) => s + v * w[j], 0);

export function rmse(w, X, y) {
  return Math.sqrt(mean(X.map((x, n) => (predict(w, x) - y[n]) ** 2)));
}

// Refit on bootstrap resamples to show how stable each weight is.
export function bootstrapWeights(X, y, { samples = 200, seed = 7, lambda = 0 } = {}) {
  const rand = mulberry32(seed);
  const out = [];
  for (let s = 0; s < samples; s++) {
    const idx = X.map(() => Math.floor(rand() * X.length));
    try {
      out.push(fitLinear(idx.map((i) => X[i]), idx.map((i) => y[i]), { lambda }));
    } catch {
      // a resample can be exactly singular; skip it
    }
  }
  const k = X[0].length;
  return [...Array(k).keys()].map((j) => {
    const ws = out.map((w) => w[j]).sort((a, b) => a - b);
    return { mean: mean(ws), std: std(ws), p5: ws[Math.floor(0.05 * ws.length)], p95: ws[Math.floor(0.95 * ws.length)] };
  });
}
