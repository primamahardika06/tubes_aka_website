import {
  buildPriceBST,
  getTreeStats,
  searchRangeIterative,
  searchRangeRecursive,
} from './bst.js';

export const DEFAULT_INPUT_SIZES = [1000, 2500, 5000, 10000, 25000, 50000];

/**
 * Mengukur waktu eksekusi rata-rata per iterasi dalam milidetik (ms).
 * Melakukan pengulangan adaptif agar pengukuran akurat meskipun resolusi timer browser dibulatkan.
 */
function measureAverageMs(fn, baseIterations) {
  // Warm-up untuk menghindari bias JIT pada eksekusi awal
  fn();

  let iterations = Math.max(1, baseIterations);
  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    fn();
  }
  let elapsed = performance.now() - start;

  // Jika eksekusi terlalu singkat (< 4 ms), lakukan iterasi tambahan agar resolusi stabil
  if (elapsed < 4 && iterations < 64) {
    const extraRuns = Math.min(64, iterations * 4);
    const t0 = performance.now();
    for (let i = 0; i < extraRuns; i++) {
      fn();
    }
    elapsed = performance.now() - t0;
    iterations = extraRuns;
  }

  return Math.max(0.001, elapsed / iterations);
}

function getIterationsForSize(n) {
  if (n <= 1000) return 30;
  if (n <= 2500) return 20;
  if (n <= 5000) return 12;
  if (n <= 10000) return 8;
  if (n <= 25000) return 4;
  if (n <= 100000) return 2;
  return 1;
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
 * Menjalankan pengujian tunggal untuk ukuran input n dan rentang harga tertentu.
 */
export function runSingleBenchmark({
  products,
  n,
  minPrice,
  maxPrice,
  traversalOrder = 'preorder',
  method = 'keduanya',
  collectMatches = true,
}) {
  const safeN = Math.max(1, Math.min(n, products.length));
  const buildStart = performance.now();
  const root = buildPriceBST(products, safeN);
  const buildMs = Math.max(0.001, performance.now() - buildStart);
  const treeStats = getTreeStats(root);
  const iterations = getIterationsForSize(safeN);

  let iterativeMs = null;
  let recursiveMs = null;
  let matches = [];
  let visited = 0;
  let matchCount = 0;
  let error = null;

  if (method === 'iteratif' || method === 'keduanya') {
    if (collectMatches) {
      const iterRes = searchRangeIterative(root, minPrice, maxPrice, traversalOrder, true);
      matches = iterRes.matches;
      visited = iterRes.visited;
      matchCount = matches.length;
    }
    iterativeMs = measureAverageMs(() => {
      searchRangeIterative(root, minPrice, maxPrice, traversalOrder, false);
    }, iterations);
  }

  if (method === 'rekursif' || method === 'keduanya') {
    try {
      if (collectMatches && matches.length === 0) {
        const recRes = searchRangeRecursive(root, minPrice, maxPrice, traversalOrder, true);
        matches = recRes.matches;
        visited = recRes.visited;
        matchCount = matches.length;
      }
      recursiveMs = measureAverageMs(() => {
        searchRangeRecursive(root, minPrice, maxPrice, traversalOrder, false);
      }, iterations);
    } catch (err) {
      error =
        err instanceof RangeError
          ? 'Call stack melebihi batas pada pendekatan rekursif.'
          : err?.message || 'Gagal menjalankan pendekatan rekursif.';
    }
  }

  const ratio =
    iterativeMs != null && recursiveMs != null && iterativeMs > 0 && recursiveMs > 0
      ? Number((recursiveMs / iterativeMs).toFixed(2))
      : null;

  return {
    n: safeN,
    buildMs,
    iterativeMs,
    recursiveMs,
    ratio,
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
    });

    if (isTarget) {
      activeDetail = result;
    }

    return {
      n: result.n,
      iterativeMs: result.iterativeMs,
      recursiveMs: result.recursiveMs,
      ratio: result.ratio,
      matchCount: result.matchCount,
      buildMs: result.buildMs,
      maxDepth: result.treeStats.maxDepth,
      error: result.error,
    };
  });

  return {
    rows,
    activeDetail,
  };
}

/**
 * Menjalankan benchmark suite secara bertahap (async yield) agar UI tetap responsif
 * saat menguji dataset berukuran jutaan produk.
 */
export async function runBenchmarkSuiteAsync({
  products,
  sizes = DEFAULT_INPUT_SIZES,
  activeN,
  minPrice,
  maxPrice,
  traversalOrder = 'preorder',
  method = 'keduanya',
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
      onProgress(size);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    const isTarget = size === targetDetailN;
    const result = runSingleBenchmark({
      products,
      n: size,
      minPrice,
      maxPrice,
      traversalOrder,
      method,
      collectMatches: isTarget,
    });

    if (isTarget) {
      activeDetail = result;
    }

    rows.push({
      n: result.n,
      iterativeMs: result.iterativeMs,
      recursiveMs: result.recursiveMs,
      ratio: result.ratio,
      matchCount: result.matchCount,
      buildMs: result.buildMs,
      maxDepth: result.treeStats.maxDepth,
      error: result.error,
    });
  }

  return {
    rows,
    activeDetail,
  };
}

