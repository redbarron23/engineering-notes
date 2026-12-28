#!/usr/bin/env node
// Simulated CPU measurements with known true weights, for learning and for testing the fit.
// Usage: node simulate.mjs <autoscaled|designed> [rows] [seed] > data.csv
import { mulberry32, gaussian, toCsv } from './regression.mjs';

export const TRUE_WEIGHTS = { pods: 0.05, rps: 0.002 }; // cores per pod, cores per request/s

export function simulate(scenario, rows = 96, seed = 42, noise = 0.02) {
  const rand = mulberry32(seed);
  const data = [];
  for (let i = 0; i < rows; i++) {
    let pods;
    let rps;
    if (scenario === 'autoscaled') {
      // Traffic follows the day; the autoscaler keeps each pod near 100 requests/s.
      const hour = i % 24;
      const traffic = 100 + 350 * (1 - Math.cos((2 * Math.PI * (hour - 3)) / 24)); // low at 03:00
      pods = Math.max(1, Math.min(8, Math.round(traffic / 100)));
      rps = pods * 100 * (1 + 0.05 * gaussian(rand));
    } else if (scenario === 'designed') {
      // Load test: several traffic levels at each fixed pod count.
      const grid = [1, 2, 4].flatMap((p) => [20, 50, 100, 200, 400].map((r) => [p, r]));
      [pods, rps] = grid[i % grid.length];
      rps *= 1 + 0.05 * gaussian(rand);
    } else {
      throw new Error(`unknown scenario: ${scenario}`);
    }
    const cpu = TRUE_WEIGHTS.pods * pods + TRUE_WEIGHTS.rps * rps + noise * gaussian(rand);
    data.push({ scenario, pods, rps: Number(rps.toFixed(1)), cpu_cores: Number(Math.max(0, cpu).toFixed(4)) });
  }
  return data;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [scenario = 'autoscaled', rows = '96', seed = '42'] = process.argv.slice(2);
  process.stdout.write(toCsv(simulate(scenario, Number(rows), Number(seed)), ['scenario', 'pods', 'rps', 'cpu_cores']));
}
