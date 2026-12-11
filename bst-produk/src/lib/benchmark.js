import {
  buildPriceBST,
  getTreeStats,
  searchRangeIterative,
  searchRangeRecursive,
} from './bst.js';

export const DEFAULT_INPUT_SIZES = [1000, 2500, 5000, 10000, 25000, 50000];
export const DEFAULT_REPEATS = 10;
export const MIN_REPEATS = 3;
export const MAX_REPEATS = 30;

const WARMUP_RUNS = 2;
const SMALL_EXEC_THRESHOLD_MS = 2;
const TARGET_CALIBRATION_BATCH_MS = 4;
const MAX_CALIBRATION_BATCH_SIZE = 2048;
const SLOW_EXEC_THRESHOLD_MS = 500;
const REDUCED_REPEATS = 5;

function clampRepeats(value) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num)) return DEFAULT_REPEATS;
  return Math.min(MAX_REPEATS, Math.max(MIN_REPEATS, num));
}

/**
 * Menghitung statistik deskriptif dari array sampel waktu eksekusi (ms).
 */
export function computeStats(samples) {
  if (!samples || samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const len = sorted.length;
  const mid = Math.floor(len / 2);
  const median = len % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const min = sorted[0];
  const max = sorted[len - 1];
  const sum = sorted.reduce((acc, val) => acc + val, 0);
  const mean = sum / len;
  const variance =
    len > 1 ? sorted.reduce((acc, val) => acc + (val - mean) ** 2, 0) / (len - 1) : 0;
  const stdDev = Math.sqrt(variance);

  return {
    median,
    min,
    max,
    mean,
    stdDev,
    samples: [...samples],
  };
}

/**
 * Kalibrasi ukuran batch sekali untuk eksekusi sangat cepat (< 2 ms)
 * agar resolusi timer performance.now() tetap presisi.
 */
function calibrateBatchSize(fn) {
  const t0 = performance.now();
  fn();
  const singleMs = performance.now() - t0;

  if (singleMs >= SMALL_EXEC_THRESHOLD_MS) {
    return 1;
  }

  let batchSize = 2;
  while (batchSize < MAX_CALIBRATION_BATCH_SIZE) {
    const start = performance.now();
    for (let i = 0; i < batchSize; i++) {
      fn();
    }
    const elapsed = performance.now() - start;
    if (elapsed >= TARGET_CALIBRATION_BATCH_MS) {
      return batchSize;
    }
    batchSize *= 2;
  }

  return batchSize;
}

function measureOneSample(fn, batchSize) {
  const start = performance.now();
  for (let i = 0; i < batchSize; i++) {
    fn();
  }
  const elapsed = performance.now() - start;
  return Math.max(0.001, elapsed / batchSize);
}

/**
 * Menentukan daftar titik ukuran input n untuk grafik & tabel berdasarkan total dataset yang dimuat.
 */
export function buildInputSizesForDataset(maxAvailable) {
  if (maxAvailable <= 50000) {
    return DEFAULT_INPUT_SIZES;
  }
  const base = [1000, 10000, 50000, 250000, 500000, 1000000];
  const filtered = base.filter((s) => s < maxAvailable);
  filtered.push(maxAvailable);
  return filtered.slice(-6);
}

/**
 * Mengumpulkan daftar produk hasil traversal untuk ukuran input n tanpa mengukur ulang waktu.
 */
export function collectMatchesForN({
  products,
  n,
  minPrice,
  maxPrice,
  traversalOrder = 'preorder',
}) {
  const safeN = Math.max(1, Math.min(n, products.length));
  const root = buildPriceBST(products, safeN);
  const treeStats = getTreeStats(root);
  const iterRes = searchRangeIterative(root, minPrice, maxPrice, traversalOrder, true);
  return {
    n: safeN,
    matches: iterRes.matches,
    matchCount: iterRes.matches.length,
    visited: iterRes.visited,
    treeStats,
  };
}

function prepareBenchmarkContext({
  products,
  n,
  minPrice,
  maxPrice,
  traversalOrder,
  method,
  collectMatches,
  repeats,
}) {
  const safeN = Math.max(1, Math.min(n, products.length));
  const requestedRepeats = clampRepeats(repeats);
  const buildStart = performance.now();
  const root = buildPriceBST(products, safeN);
  const buildMs = Math.max(0.001, performance.now() - buildStart);
  const treeStats = getTreeStats(root);

  const runIterFlag = method === 'iteratif' || method === 'keduanya';
  const runRecFlag = method === 'rekursif' || method === 'keduanya';

  const iterSamples = [];
  const recSamples = [];
  let matches = [];
  let visited = 0;
  let matchCount = 0;
  let error = null;
  let recFailed = false;

  const runIter = () => searchRangeIterative(root, minPrice, maxPrice, traversalOrder, false);
  const runRec = () => searchRangeRecursive(root, minPrice, maxPrice, traversalOrder, false);

  if (collectMatches) {
    if (runIterFlag) {
      const iterRes = searchRangeIterative(root, minPrice, maxPrice, traversalOrder, true);
      matches = iterRes.matches;
      visited = iterRes.visited;
      matchCount = matches.length;
    } else if (runRecFlag) {
      try {
        const recRes = searchRangeRecursive(root, minPrice, maxPrice, traversalOrder, true);
        matches = recRes.matches;
        visited = recRes.visited;
        matchCount = matches.length;
      } catch (err) {
        recFailed = true;
        error =
          err instanceof RangeError
            ? 'Call stack melebihi batas pada pendekatan rekursif.'
            : err?.message || 'Gagal menjalankan pendekatan rekursif.';
      }
    }
  }

  // Minimal 2 warm-up yang dibuang untuk tiap metode (secara bergantian jika keduanya aktif)
  for (let w = 0; w < WARMUP_RUNS; w++) {
    const iterFirst = w % 2 === 0;
    if (iterFirst) {
      if (runIterFlag) runIter();
      if (runRecFlag && !recFailed) {
        try {
          runRec();
        } catch (err) {
          recFailed = true;
          error =
            err instanceof RangeError
              ? 'Call stack melebihi batas pada pendekatan rekursif.'
              : err?.message || 'Gagal menjalankan pendekatan rekursif.';
        }
      }
    } else {
      if (runRecFlag && !recFailed) {
        try {
          runRec();
        } catch (err) {
          recFailed = true;
          error =
            err instanceof RangeError
              ? 'Call stack melebihi batas pada pendekatan rekursif.'
              : err?.message || 'Gagal menjalankan pendekatan rekursif.';
        }
      }
      if (runIterFlag) runIter();
    }
  }

  const iterBatchSize = runIterFlag ? calibrateBatchSize(runIter) : 1;
  let recBatchSize = 1;
  if (runRecFlag && !recFailed) {
    try {
      recBatchSize = calibrateBatchSize(runRec);
    } catch (err) {
      recFailed = true;
      error =
        err instanceof RangeError
          ? 'Call stack melebihi batas pada pendekatan rekursif.'
          : err?.message || 'Gagal menjalankan pendekatan rekursif.';
    }
  }

  return {
    safeN,
    buildMs,
    treeStats,
    requestedRepeats,
    runIterFlag,
    runRecFlag,
    runIter,
    runRec,
    iterBatchSize,
    recBatchSize,
    iterSamples,
    recSamples,
    matches,
    visited,
    matchCount,
    get error() {
      return error;
    },
    get recFailed() {
      return recFailed;
    },
    runRound(roundIdx) {
      const iterFirst = roundIdx % 2 === 0;
      let iterSample = null;
      let recSample = null;

      const execIterSample = () => {
        if (!runIterFlag) return;
        iterSample = measureOneSample(runIter, iterBatchSize);
        iterSamples.push(iterSample);
      };

      const execRecSample = () => {
        if (!runRecFlag || recFailed) return;
        try {
          recSample = measureOneSample(runRec, recBatchSize);
          recSamples.push(recSample);
        } catch (err) {
          recFailed = true;
          error =
            err instanceof RangeError
              ? 'Call stack melebihi batas pada pendekatan rekursif.'
              : err?.message || 'Gagal menjalankan pendekatan rekursif.';
        }
      };

      if (iterFirst) {
        execIterSample();
        execRecSample();
      } else {
        execRecSample();
        execIterSample();
      }

      return { iterSample, recSample };
    },
    finalize(repeatsUsed, repeatsReduced) {
      const iterativeStats =
        iterSamples.length > 0
          ? { ...computeStats(iterSamples), batchSize: iterBatchSize }
          : null;
      const recursiveStats =
        recSamples.length > 0 && !recFailed
          ? { ...computeStats(recSamples), batchSize: recBatchSize }
          : null;

      const iterativeMs = iterativeStats ? iterativeStats.median : null;
      const recursiveMs = recursiveStats ? recursiveStats.median : null;
      const ratio =
        iterativeMs != null && recursiveMs != null && iterativeMs > 0 && recursiveMs > 0
          ? Number((recursiveMs / iterativeMs).toFixed(2))
          : null;

      return {
        n: safeN,
        buildMs,
        iterativeMs,
        recursiveMs,
        iterativeStats,
        recursiveStats,
        ratio,
        repeatsUsed,
        repeatsRequested: requestedRepeats,
        repeatsReduced,
        matches,
        matchCount,
        visited,
        treeStats,
        minPrice,
        maxPrice,
        traversalOrder,
        method,
        error,
      };
    },
  };
}

/**
 * Menjalankan pengujian tunggal secara sinkron untuk ukuran input n dan rentang harga tertentu.
 */
export function runSingleBenchmark({
  products,
  n,
  minPrice,
  maxPrice,
  traversalOrder = 'preorder',
  method = 'keduanya',
  collectMatches = true,
  repeats = DEFAULT_REPEATS,
}) {
  const ctx = prepareBenchmarkContext({
    products,
    n,
    minPrice,
    maxPrice,
    traversalOrder,
    method,
    collectMatches,
    repeats,
  });

  let targetRepeats = ctx.requestedRepeats;
  let repeatsReduced = false;

  for (let r = 0; r < targetRepeats; r++) {
    const { iterSample, recSample } = ctx.runRound(r);
    if (
      r === 0 &&
      targetRepeats > REDUCED_REPEATS &&
      ((iterSample != null && iterSample > SLOW_EXEC_THRESHOLD_MS) ||
        (recSample != null && recSample > SLOW_EXEC_THRESHOLD_MS))
    ) {
      targetRepeats = REDUCED_REPEATS;
      repeatsReduced = true;
    }
  }

  return ctx.finalize(targetRepeats, repeatsReduced);
}

/**
 * Menjalankan pengujian tunggal secara asinkron dengan jeda event-loop antar putaran
 * agar halaman tetap responsif pada dataset jutaan baris.
 */
export async function runSingleBenchmarkAsync({
  products,
  n,
  minPrice,
  maxPrice,
  traversalOrder = 'preorder',
  method = 'keduanya',
  collectMatches = true,
  repeats = DEFAULT_REPEATS,
  onRoundProgress,
  shouldAbort,
}) {
  const ctx = prepareBenchmarkContext({
    products,
    n,
    minPrice,
    maxPrice,
    traversalOrder,
    method,
    collectMatches,
    repeats,
  });

  let targetRepeats = ctx.requestedRepeats;
  let repeatsReduced = false;

  for (let r = 0; r < targetRepeats; r++) {
    if (shouldAbort && shouldAbort()) return null;
    if (onRoundProgress) {
      onRoundProgress(r + 1, targetRepeats);
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (shouldAbort && shouldAbort()) return null;

    const { iterSample, recSample } = ctx.runRound(r);
    if (
      r === 0 &&
      targetRepeats > REDUCED_REPEATS &&
      ((iterSample != null && iterSample > SLOW_EXEC_THRESHOLD_MS) ||
        (recSample != null && recSample > SLOW_EXEC_THRESHOLD_MS))
    ) {
      targetRepeats = REDUCED_REPEATS;
      repeatsReduced = true;
    }
  }

  return ctx.finalize(targetRepeats, repeatsReduced);
}

function toSuiteRow(result) {
  return {
    n: result.n,
    iterativeMs: result.iterativeMs,
    recursiveMs: result.recursiveMs,
    iterativeStats: result.iterativeStats,
    recursiveStats: result.recursiveStats,
    ratio: result.ratio,
    repeatsUsed: result.repeatsUsed,
    repeatsReduced: result.repeatsReduced,
    matchCount: result.matchCount,
    buildMs: result.buildMs,
    maxDepth: result.treeStats.maxDepth,
    error: result.error,
  };
}

/**
 * Menjalankan rangkaian benchmark untuk beberapa ukuran input n guna memvisualisasikan grafik pertumbuhan O(n)
 * dan tabel perbandingan running time.
 */
export function runBenchmarkSuite({
  products,
  sizes = DEFAULT_INPUT_SIZES,
  activeN,
  minPrice,
  maxPrice,
  traversalOrder = 'preorder',
  method = 'keduanya',
  repeats = DEFAULT_REPEATS,
}) {
  const maxAvailable = products.length;
  const normalizedSizes = new Set(
    sizes
      .filter((size) => size >= 1 && size <= maxAvailable)
      .concat(activeN >= 1 && activeN <= maxAvailable ? [activeN] : [])
  );

  // Jika dataset sampel lebih kecil dari 1000, pastikan minimal ada 1 ukuran
  if (normalizedSizes.size === 0 && maxAvailable > 0) {
    normalizedSizes.add(maxAvailable);
  }

  const sortedSizes = Array.from(normalizedSizes).sort((a, b) => a - b);
  const targetDetailN = sortedSizes.includes(activeN)
    ? activeN
    : sortedSizes[sortedSizes.length - 1];
  let activeDetail = null;

  const rows = sortedSizes.map((size) => {
    const isTarget = size === targetDetailN;
    const result = runSingleBenchmark({
      products,
      n: size,
      minPrice,
      maxPrice,
      traversalOrder,
      method,
      collectMatches: isTarget,
      repeats,
    });

    if (isTarget) {
      activeDetail = result;
    }

    return toSuiteRow(result);
  });

  return {
    rows,
    activeDetail,
  };
}

/**
 * Menjalankan benchmark suite secara bertahap (async yield) antar ukuran input dan antar putaran
 * agar UI tetap responsif saat menguji dataset berukuran jutaan produk.
 */
export async function runBenchmarkSuiteAsync({
  products,
  sizes = DEFAULT_INPUT_SIZES,
  activeN,
  minPrice,
  maxPrice,
  traversalOrder = 'preorder',
  method = 'keduanya',
  repeats = DEFAULT_REPEATS,
  onProgress,
  shouldAbort,
}) {
  const maxAvailable = products.length;
  const normalizedSizes = new Set(
    sizes
      .filter((size) => size >= 1 && size <= maxAvailable)
      .concat(activeN >= 1 && activeN <= maxAvailable ? [activeN] : [])
  );

  if (normalizedSizes.size === 0 && maxAvailable > 0) {
    normalizedSizes.add(maxAvailable);
  }

  const sortedSizes = Array.from(normalizedSizes).sort((a, b) => a - b);
  const targetDetailN = sortedSizes.includes(activeN)
    ? activeN
    : sortedSizes[sortedSizes.length - 1];
  let activeDetail = null;
  const rows = [];

  for (const size of sortedSizes) {
    if (shouldAbort && shouldAbort()) return null;
    if (onProgress) {
      onProgress({ n: size, round: 0, totalRounds: clampRepeats(repeats) });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    const isTarget = size === targetDetailN;
    const result = await runSingleBenchmarkAsync({
      products,
      n: size,
      minPrice,
      maxPrice,
      traversalOrder,
      method,
      collectMatches: isTarget,
      repeats,
      onRoundProgress: (round, totalRounds) => {
        if (onProgress) {
          onProgress({ n: size, round, totalRounds });
        }
      },
      shouldAbort,
    });

    if (!result || (shouldAbort && shouldAbort())) return null;

    if (isTarget) {
      activeDetail = result;
    }

    rows.push(toSuiteRow(result));
  }

  return {
    rows,
    activeDetail,
  };
}
