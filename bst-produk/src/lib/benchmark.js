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
  return 2;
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
  let error = null;

  if (method === 'iteratif' || method === 'keduanya') {
    const iterRes = searchRangeIterative(root, minPrice, maxPrice, traversalOrder, true);
    matches = iterRes.matches;
    visited = iterRes.visited;
    iterativeMs = measureAverageMs(() => {
      searchRangeIterative(root, minPrice, maxPrice, traversalOrder, false);
    }, iterations);
  }

  if (method === 'rekursif' || method === 'keduanya') {
    try {
      const recRes = searchRangeRecursive(root, minPrice, maxPrice, traversalOrder, matches.length === 0);
      if (matches.length === 0) {
        matches = recRes.matches;
        visited = recRes.visited;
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
    matchCount: matches.length,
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
  let activeDetail = null;

  const rows = sortedSizes.map((size) => {
    const result = runSingleBenchmark({
      products,
      n: size,
      minPrice,
      maxPrice,
      traversalOrder,
      method,
    });

    if (size === activeN || (activeDetail === null && size === sortedSizes[sortedSizes.length - 1])) {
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

