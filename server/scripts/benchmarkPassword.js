
import argon2 from "argon2";
import os from "node:os";

import {
  performance,
} from "node:perf_hooks";

import {
  argon2Options,
} from "../src/config/password.config.js";

const PASSWORD =
  "Fictional password used for benchmarking";

const ITERATIONS = 10;

const profiles = [
  {
    name: "OWASP baseline",
    memoryCost: 19 * 1024,
    timeCost: 2,
    parallelism: 1,
  },
  {
    name: "Balanced",
    memoryCost: 32 * 1024,
    timeCost: 3,
    parallelism: 1,
  },
  {
    name: "Current configuration",
    memoryCost: argon2Options.memoryCost,
    timeCost: argon2Options.timeCost,
    parallelism: argon2Options.parallelism,
  },
  {
    name: "Higher memory",
    memoryCost: 128 * 1024,
    timeCost: 3,
    parallelism: 1,
  },
];

function calculateStats(values) {
  const sorted = [...values].sort(
    (a, b) => a - b
  );

  const average =
    sorted.reduce((sum, value) => sum + value, 0) /
    sorted.length;

  const middle = Math.floor(sorted.length / 2);

  const median =
    sorted.length % 2 === 0
      ? (sorted[middle - 1] + sorted[middle]) / 2
      : sorted[middle];

  const p95Index = Math.max(
    0,
    Math.ceil(sorted.length * 0.95) - 1
  );

  return {
    average: Number(average.toFixed(2)),
    median: Number(median.toFixed(2)),
    p95: Number(sorted[p95Index].toFixed(2)),
    max: Number(sorted.at(-1).toFixed(2)),
  };
}

async function benchmarkProfile(profile) {
  const { name, ...parameters } = profile;

  const options = {
    ...argon2Options,
    ...parameters,
  };

  const hashTimes = [];
  const verifyTimes = [];

  // Warm-up operation.
  const warmupHash = await argon2.hash(
    PASSWORD,
    options
  );

  await argon2.verify(
    warmupHash,
    PASSWORD
  );

  for (let i = 0; i < ITERATIONS; i++) {
    const hashStartedAt = performance.now();

    const hash = await argon2.hash(
      PASSWORD,
      options
    );

    hashTimes.push(
      performance.now() - hashStartedAt
    );

    const verifyStartedAt = performance.now();

    const isValid = await argon2.verify(
      hash,
      PASSWORD
    );

    verifyTimes.push(
      performance.now() - verifyStartedAt
    );

    if (!isValid) {
      throw new Error(
        "Password verification failed during benchmark"
      );
    }
  }

  const hashStats = calculateStats(hashTimes);
  const verifyStats = calculateStats(verifyTimes);

  return {
    Profile: name,
    "Memory MiB": options.memoryCost / 1024,
    Iterations: options.timeCost,
    Parallelism: options.parallelism,
    "Hash avg ms": hashStats.average,
    "Hash median ms": hashStats.median,
    "Hash p95 ms": hashStats.p95,
    "Verify avg ms": verifyStats.average,
    "Verify p95 ms": verifyStats.p95,
  };
}

async function main() {
  console.log("Argon2id password benchmark");
  console.log("--------------------------");

  console.log("Platform:", os.platform());
  console.log("CPU:", os.cpus()[0]?.model);
  console.log("Logical CPUs:", os.cpus().length);
  console.log("Node.js:", process.version);

  console.log(
    "Total RAM GiB:",
    (os.totalmem() / 1024 ** 3).toFixed(2)
  );

  console.log(
    "Samples per profile:",
    ITERATIONS
  );

  const results = [];

  for (const profile of profiles) {
    console.log(
      `Benchmarking: ${profile.name}`
    );

    results.push(
      await benchmarkProfile(profile)
    );
  }

  console.table(results);

  console.log(
    "Benchmark completed successfully."
  );
}

main().catch((error) => {
  console.error(
    "Benchmark failed:",
    error.message
  );

  process.exitCode = 1;
});
