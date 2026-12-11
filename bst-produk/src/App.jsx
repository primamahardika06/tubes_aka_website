import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import FormPencarian from './components/FormPencarian.jsx';
import GrafikWaktu from './components/GrafikWaktu.jsx';
import {
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconChevronDown,
  IconDownload,
  IconGauge,
  IconHome,
  IconProducts,
  IconRefresh,
  IconSearch,
  IconSliders,
  IconTable,
  IconTree,
  IconUpload,
} from './components/Icons.jsx';
import TabelProduk from './components/TabelProduk.jsx';
import TabelWaktu from './components/TabelWaktu.jsx';
import {
  buildInputSizesForDataset,
  collectMatchesForN,
  DEFAULT_REPEATS,
  MAX_REPEATS,
  MIN_REPEATS,
  runBenchmarkSuiteAsync,
} from './lib/benchmark.js';
import {
  DEFAULT_MAX_LOAD_ROWS,
  generateSampleDataset,
  parseCsvStream,
  tryLoadPublicDataset,
} from './lib/dataset.js';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Ringkasan', tooltip: 'Dashboard Analisis', Icon: IconHome },
  { id: 'products', label: 'Produk BST', mobileLabel: 'Produk', tooltip: 'Hasil Produk BST', Icon: IconProducts },
  { id: 'analysis', label: 'Analisis O(n)', mobileLabel: 'Analisis', tooltip: 'Tabel & Kompleksitas O(n)', Icon: IconTable },
  { id: 'dataset', label: 'Dataset', mobileLabel: 'Dataset', tooltip: 'Dataset Kaggle & Panduan', Icon: IconSliders },
];

const TRAVERSAL_OPTIONS = [
  { id: 'preorder', label: 'Preorder Traversal', desc: 'Root → Left → Right' },
  { id: 'inorder', label: 'Inorder Traversal', desc: 'Left → Root → Right' },
  { id: 'postorder', label: 'Postorder Traversal', desc: 'Left → Right → Root' },
];

const DEFAULT_SAMPLE_ROWS = 50000;

export default function App() {
  // Navigasi sidebar: 'dashboard' | 'products' | 'analysis' | 'dataset'
  const [activeTab, setActiveTab] = useState('dashboard');

  // State Dataset
  const [products, setProducts] = useState(() => generateSampleDataset(DEFAULT_SAMPLE_ROWS));
  const [datasetInfo, setDatasetInfo] = useState({
    sourceName: 'Dataset Sampel Amazon 2023 (Bawaan)',
    isExternalCsv: false,
    count: DEFAULT_SAMPLE_ROWS,
    truncated: false,
    loading: true,
    progressCount: 0,
    error: null,
  });
  const [maxLoadRows, setMaxLoadRows] = useState(DEFAULT_MAX_LOAD_ROWS);

  // State Konfigurasi Uji
  const [method, setMethod] = useState('keduanya');
  const [traversalOrder, setTraversalOrder] = useState('preorder');
  const [inputCount, setInputCount] = useState(DEFAULT_SAMPLE_ROWS);
  const [minPrice, setMinPrice] = useState(15);
  const [maxPrice, setMaxPrice] = useState(120);
  const [repeats, setRepeats] = useState(DEFAULT_REPEATS);
  const [searchNQuery, setSearchNQuery] = useState('');

  // Dropdown & Refs
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const fileInputRef = useRef(null);
  const benchmarkRunIdRef = useRef(0);

  // Hasil Benchmark (satu sumber kebenaran + simpan hasil terakhir per jenis traversal)
  const [isRunning, setIsRunning] = useState(false);
  const [benchmarkProgress, setBenchmarkProgress] = useState(null);
  const [suiteRows, setSuiteRows] = useState([]);
  const [selectedN, setSelectedN] = useState(DEFAULT_SAMPLE_ROWS);
  const [activeDetail, setActiveDetail] = useState(null);
  const [resultsByTraversal, setResultsByTraversal] = useState({});

  // Validasi input rentang harga, n, dan jumlah pengulangan
  const validationError = useMemo(() => {
    const minVal = Number(minPrice);
    const maxVal = Number(maxPrice);
    const nVal = Number(inputCount);
    const repVal = Number(repeats);
    if (!Number.isFinite(nVal) || nVal < 1) {
      return 'Jumlah produk (n) harus minimal 1.';
    }
    if (nVal > products.length) {
      return `Jumlah produk (n) maksimal ${products.length.toLocaleString('id-ID')} sesuai dataset yang dimuat.`;
    }
    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || minVal < 0 || maxVal < 0) {
      return 'Harga Min dan Max harus bernilai angka >= 0.';
    }
    if (minVal > maxVal) {
      return 'Harga Min ($) tidak boleh lebih besar dari Max ($).';
    }
    if (!Number.isInteger(repVal) || repVal < MIN_REPEATS || repVal > MAX_REPEATS) {
      return `Jumlah pengulangan harus bilangan bulat antara ${MIN_REPEATS} dan ${MAX_REPEATS}.`;
    }
    return null;
  }, [minPrice, maxPrice, inputCount, repeats, products.length]);

  const executeSuite = useCallback(
    async (sourceProducts, targetN, minP, maxP, order, execMethod, targetRepeats = DEFAULT_REPEATS) => {
      if (!sourceProducts || sourceProducts.length === 0) return;
      const runId = ++benchmarkRunIdRef.current;
      setIsRunning(true);
      setBenchmarkProgress(null);

      const clampedN = Math.min(Math.max(1, Number(targetN) || 1000), sourceProducts.length);
      const sizes = buildInputSizesForDataset(sourceProducts.length);
      const result = await runBenchmarkSuiteAsync({
        products: sourceProducts,
        sizes,
        activeN: clampedN,
        minPrice: Number(minP),
        maxPrice: Number(maxP),
        traversalOrder: order,
        method: execMethod,
        repeats: targetRepeats,
        onProgress: (progress) => {
          if (benchmarkRunIdRef.current === runId) {
            setBenchmarkProgress(progress);
          }
        },
        shouldAbort: () => benchmarkRunIdRef.current !== runId,
      });

      if (!result || benchmarkRunIdRef.current !== runId) return;

      const resolvedN = result.activeDetail ? result.activeDetail.n : clampedN;
      setSuiteRows(result.rows);
      setSelectedN(resolvedN);
      setActiveDetail(result.activeDetail);
      setResultsByTraversal((prev) => ({
        ...prev,
        [order]: {
          traversal: order,
          rows: result.rows,
          activeDetail: result.activeDetail,
          selectedN: resolvedN,
          minPrice: Number(minP),
          maxPrice: Number(maxP),
          method: execMethod,
          repeatsUsed: result.activeDetail?.repeatsUsed ?? Number(targetRepeats),
        },
      }));
      setBenchmarkProgress(null);
      setIsRunning(false);
    },
    []
  );

  // Deteksi otomatis file Kaggle CSV di public/data/amazon_products.csv saat startup
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded = await tryLoadPublicDataset(DEFAULT_MAX_LOAD_ROWS, (count) => {
        if (!cancelled) {
          setDatasetInfo((prev) => ({ ...prev, progressCount: count }));
        }
      });

      if (cancelled) return;

      if (loaded && loaded.products.length > 0) {
        setProducts(loaded.products);
        const nextN = loaded.products.length;
        setInputCount(nextN);
        setDatasetInfo({
          sourceName: loaded.sourceName,
          isExternalCsv: true,
          count: loaded.products.length,
          truncated: loaded.truncated,
          loading: false,
          progressCount: loaded.products.length,
          error: null,
        });
        executeSuite(loaded.products, nextN, 15, 120, 'preorder', 'keduanya', DEFAULT_REPEATS);
      } else {
        const fallback = generateSampleDataset(DEFAULT_SAMPLE_ROWS);
        setProducts(fallback);
        setDatasetInfo({
          sourceName: 'Dataset Sampel Amazon 2023 (Bawaan)',
          isExternalCsv: false,
          count: fallback.length,
          truncated: false,
          loading: false,
          progressCount: fallback.length,
          error: null,
        });
        executeSuite(fallback, DEFAULT_SAMPLE_ROWS, 15, 120, 'preorder', 'keduanya', DEFAULT_REPEATS);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [executeSuite]);

  // Tutup dropdown traversal saat klik di luar atau tekan Escape
  useEffect(() => {
    function handleOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    function handleKey(e) {
      if (e.key === 'Escape') setDropdownOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  function handleRunTest() {
    if (validationError) return;
    executeSuite(products, inputCount, minPrice, maxPrice, traversalOrder, method, repeats);
  }

  function handleSelectTableRow(n) {
    setSelectedN(n);
    setInputCount(n);
    // Gunakan hasil pengukuran yang sudah ada di suiteRows (satu sumber kebenaran);
    // hanya kumpulkan daftar produk untuk TabelProduk tanpa mengukur ulang waktu.
    if (activeDetail?.n !== n) {
      const productSlice = collectMatchesForN({
        products,
        n,
        minPrice: Number(minPrice),
        maxPrice: Number(maxPrice),
        traversalOrder,
      });
      const existingRow = suiteRows.find((r) => r.n === n);
      setActiveDetail((prev) => ({
        ...(prev || {}),
        ...productSlice,
        iterativeMs: existingRow?.iterativeMs ?? prev?.iterativeMs ?? null,
        recursiveMs: existingRow?.recursiveMs ?? prev?.recursiveMs ?? null,
        iterativeStats: existingRow?.iterativeStats ?? prev?.iterativeStats ?? null,
        recursiveStats: existingRow?.recursiveStats ?? prev?.recursiveStats ?? null,
        ratio: existingRow?.ratio ?? prev?.ratio ?? null,
        repeatsUsed: existingRow?.repeatsUsed ?? prev?.repeatsUsed ?? Number(repeats),
        buildMs: existingRow?.buildMs ?? prev?.buildMs ?? 0,
        error: existingRow?.error ?? null,
      }));
    }
  }

  function handleTraversalSelect(orderId) {
    setTraversalOrder(orderId);
    setDropdownOpen(false);
    if (!validationError) {
      executeSuite(products, inputCount, minPrice, maxPrice, orderId, method, repeats);
    }
  }

  function handleSearchNSubmit(e) {
    e.preventDefault();
    const parsed = parseInt(searchNQuery.replace(/[^0-9]/g, ''), 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= products.length) {
      setInputCount(parsed);
      executeSuite(products, parsed, minPrice, maxPrice, traversalOrder, method, repeats);
    }
  }

  function handleReset() {
    const defaultN = products.length;
    setMethod('keduanya');
    setTraversalOrder('preorder');
    setInputCount(defaultN);
    setMinPrice(15);
    setMaxPrice(120);
    setRepeats(DEFAULT_REPEATS);
    setSearchNQuery('');
    setResultsByTraversal({});
    setActiveTab('dashboard');
    executeSuite(products, defaultN, 15, 120, 'preorder', 'keduanya', DEFAULT_REPEATS);
  }

  function handleExportCsv() {
    const headers = [
      'traversal',
      'n',
      'median_iteratif_ms',
      'min_iteratif',
      'max_iteratif',
      'median_rekursif_ms',
      'min_rekursif',
      'max_rekursif',
      'rasio',
      'tinggi_tree',
    ];

    const orderKeys = ['preorder', 'inorder', 'postorder'];
    const entries = orderKeys
      .map((key) => resultsByTraversal[key])
      .filter((entry) => entry && entry.rows && entry.rows.length > 0);

    const exportList =
      entries.length > 0
        ? entries
        : suiteRows.length > 0
          ? [{ traversal: traversalOrder, rows: suiteRows }]
          : [];

    if (exportList.length === 0) return;

    const fmt = (val, digits = 4) => (val != null && Number.isFinite(val) ? val.toFixed(digits) : '');
    const csvLines = [headers.join(',')];

    for (const group of exportList) {
      for (const row of group.rows) {
        csvLines.push(
          [
            group.traversal,
            row.n,
            fmt(row.iterativeMs, 4),
            fmt(row.iterativeStats?.min, 4),
            fmt(row.iterativeStats?.max, 4),
            fmt(row.recursiveMs, 4),
            fmt(row.recursiveStats?.min, 4),
            fmt(row.recursiveStats?.max, 4),
            fmt(row.ratio, 2),
            row.maxDepth ?? '',
          ].join(',')
        );
      }
    }

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hasil-benchmark-bst-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleReloadPublicDataset() {
    setDatasetInfo((prev) => ({
      ...prev,
      loading: true,
      progressCount: 0,
      error: null,
    }));

    const loaded = await tryLoadPublicDataset(maxLoadRows, (count) => {
      setDatasetInfo((prev) => ({ ...prev, progressCount: count }));
    });

    if (loaded && loaded.products.length > 0) {
      setProducts(loaded.products);
      const nextN = loaded.products.length;
      setInputCount(nextN);
      setDatasetInfo({
        sourceName: loaded.sourceName,
        isExternalCsv: true,
        count: loaded.products.length,
        truncated: loaded.truncated,
        loading: false,
        progressCount: loaded.products.length,
        error: null,
      });
      setResultsByTraversal({});
      executeSuite(loaded.products, nextN, minPrice, maxPrice, traversalOrder, method, repeats);
    } else {
      setDatasetInfo((prev) => ({
        ...prev,
        loading: false,
        error: 'File public/data/amazon_products.csv tidak ditemukan.',
      }));
    }
  }

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setDatasetInfo((prev) => ({
      ...prev,
      loading: true,
      progressCount: 0,
      error: null,
    }));

    try {
      const parsed = await parseCsvStream(file.stream(), {
        maxRows: maxLoadRows,
        onProgress: (count) => {
          setDatasetInfo((prev) => ({ ...prev, progressCount: count }));
        },
      });

      setProducts(parsed.products);
      const nextN = parsed.products.length;
      setInputCount(nextN);
      setDatasetInfo({
        sourceName: file.name,
        isExternalCsv: true,
        count: parsed.products.length,
        truncated: parsed.truncated,
        loading: false,
        progressCount: parsed.products.length,
        error: null,
      });
      setResultsByTraversal({});
      executeSuite(parsed.products, nextN, minPrice, maxPrice, traversalOrder, method, repeats);
    } catch (err) {
      setDatasetInfo((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'Gagal membaca file CSV.',
      }));
    } finally {
      e.target.value = '';
    }
  }

  // Hitung metrik untuk Kartu 1 (Waktu Terakhir) & Kartu 3 (Rasio Efisiensi)
  const displayedRow = useMemo(() => {
    return (
      suiteRows.find((r) => r.n === selectedN) ||
      activeDetail ||
      suiteRows[suiteRows.length - 1] ||
      null
    );
  }, [suiteRows, selectedN, activeDetail]);

  const iterMs = displayedRow?.iterativeMs ?? null;
  const recMs = displayedRow?.recursiveMs ?? null;
  const displayedN = displayedRow?.n ?? Number(inputCount);
  const displayedRepeats = displayedRow?.repeatsUsed ?? Number(repeats);
  const ratioVal =
    displayedRow?.ratio ??
    (iterMs != null && recMs != null && iterMs > 0 ? recMs / iterMs : null);

  // Hitung persentase efisiensi donut chart
  const efficiencyInfo = useMemo(() => {
    if (iterMs == null || recMs == null || (iterMs === 0 && recMs === 0)) {
      return { percent: 0, label: 'Siap Uji', iterShare: 50 };
    }
    const slower = Math.max(iterMs, recMs);
    const faster = Math.min(iterMs, recMs);
    const pctSaved = slower > 0 ? Math.round(((slower - faster) / slower) * 100) : 0;
    const total = iterMs + recMs;
    const iterShare = total > 0 ? Math.round((recMs / total) * 100) : 50;
    return {
      percent: pctSaved,
      label: iterMs <= recMs ? 'Lebih Cepat' : 'Selisih Waktu',
      iterShare: Math.min(92, Math.max(8, iterShare)),
    };
  }, [iterMs, recMs]);

  const currentTraversalObj =
    TRAVERSAL_OPTIONS.find((t) => t.id === traversalOrder) || TRAVERSAL_OPTIONS[0];

  const donutRadius = 44;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutOffset =
    donutCircumference - (efficiencyInfo.iterShare / 100) * donutCircumference;

  return (
    <div className="app-shell">
      {/* Sidebar Navigasi Kiri (Desktop/Tablet) & Top Bar Ringkas (Mobile) */}
      <aside className="sidebar" aria-label="Navigasi utama">
        <div className="sidebar-top">
          <button
            type="button"
            className="brand-badge"
            onClick={() => setActiveTab('dashboard')}
            title="AlgoBench — Analisis BST Produk Amazon"
            aria-label="Beranda AlgoBench"
          >
            <IconGauge size={20} />
          </button>

          <span className="mobile-brand-name">AlgoBench</span>

          <nav className="sidebar-nav" aria-label="Menu utama">
            {NAV_ITEMS.map(({ id, tooltip, Icon }) => (
              <button
                key={id}
                type="button"
                className={`nav-icon-btn ${activeTab === id ? 'is-active' : ''}`}
                onClick={() => setActiveTab(id)}
                data-tooltip={tooltip}
                aria-label={tooltip}
                aria-current={activeTab === id ? 'page' : undefined}
              >
                <Icon size={18} />
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="nav-icon-btn"
            onClick={handleReset}
            data-tooltip="Reset Pengujian"
            aria-label="Reset Pengujian"
          >
            <IconRefresh size={18} />
          </button>
        </div>
      </aside>

      {/* Navigasi Bawah Khusus Mobile */}
      <nav className="mobile-bottom-nav" aria-label="Navigasi seluler">
        {NAV_ITEMS.map(({ id, mobileLabel, tooltip, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              className={`mobile-nav-btn ${isActive ? 'is-active' : ''}`}
              onClick={() => setActiveTab(id)}
              aria-label={tooltip}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={19} />
              <span>{mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Kanvas Konten Utama */}
      <main className="main-canvas">
        <header className="dashboard-header">
          <div className="header-title-group">
            <h1 className="page-title">Analisis BST Produk Amazon 2023</h1>
            <p className="page-subtitle">
              Penyusunan Binary Search Tree berdasarkan harga untuk pencarian rentang harga cepat
              (Iteratif vs Rekursif)
            </p>
          </div>

          <div className="header-controls">
            <div className="header-top-actions">
              <div className="dropdown-wrapper" ref={dropdownRef}>
                <button
                  type="button"
                  className="traversal-trigger"
                  aria-haspopup="listbox"
                  aria-expanded={dropdownOpen}
                  onClick={() => setDropdownOpen((open) => !open)}
                >
                  <IconTree size={16} />
                  <span>{currentTraversalObj.label}</span>
                  <IconChevronDown size={14} />
                </button>

                {dropdownOpen && (
                  <div className="traversal-menu" role="listbox" aria-label="Pilih metode traversal">
                    {TRAVERSAL_OPTIONS.map((opt) => {
                      const selected = opt.id === traversalOrder;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          className={`traversal-option ${selected ? 'is-selected' : ''}`}
                          onClick={() => handleTraversalSelect(opt.id)}
                        >
                          <div>
                            <div>{opt.label}</div>
                            <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{opt.desc}</div>
                          </div>
                          {selected && <IconCheck size={14} />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <form className="search-pill" onSubmit={handleSearchNSubmit}>
              <input
                type="text"
                value={searchNQuery}
                onChange={(e) => setSearchNQuery(e.target.value)}
                placeholder="Cari jumlah simpul n..."
                aria-label="Cari jumlah simpul n"
              />
              <button
                type="submit"
                className="search-pill-btn"
                title="Cari atau jalankan ukuran simpul n"
                aria-label="Cari jumlah simpul n"
              >
                <IconSearch size={15} />
              </button>
            </form>
          </div>
        </header>

        {/* Bar Status Dataset Ringkas */}
        <div className="dataset-status-strip">
          <div className="dataset-status-info">
            <span
              className={`status-dot ${datasetInfo.isExternalCsv ? '' : 'is-sample'}`}
              aria-hidden="true"
            />
            <span>
              <strong>Sumber Data:</strong> {datasetInfo.sourceName} (
              <span className="mono-num">{datasetInfo.count.toLocaleString('id-ID')}</span> produk
              aktif{datasetInfo.truncated ? ', dibatasi streaming' : ''})
            </span>
            {datasetInfo.loading && (
              <span className="pill-badge mono-num">
                Memuat {datasetInfo.progressCount.toLocaleString('id-ID')} baris...
              </span>
            )}
            {isRunning && benchmarkProgress != null && (
              <span className="pill-badge mono-num">
                {benchmarkProgress.round > 0
                  ? `Menguji BST n = ${benchmarkProgress.n.toLocaleString('id-ID')} (putaran ${benchmarkProgress.round}/${benchmarkProgress.totalRounds})...`
                  : `Menyiapkan BST n = ${benchmarkProgress.n.toLocaleString('id-ID')}...`}
              </span>
            )}
            {datasetInfo.error && (
              <span style={{ color: 'var(--error)', fontWeight: 600 }}>{datasetInfo.error}</span>
            )}
          </div>

          <div className="dataset-status-actions">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              style={{ display: 'none' }}
            />
            <button
              type="button"
              className="btn-chip"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={14} />
              <span>Unggah CSV Kaggle</span>
            </button>
            <button
              type="button"
              className="btn-chip"
              onClick={handleExportCsv}
              disabled={suiteRows.length === 0 || isRunning}
              title="Ekspor hasil pengukuran semua traversal ke CSV"
            >
              <IconDownload size={14} />
              <span>Unduh CSV Hasil</span>
            </button>
            <button
              type="button"
              className="btn-chip"
              onClick={() => setActiveTab('dataset')}
            >
              <span>Cara Pasang Dataset</span>
            </button>
          </div>
        </div>

        {/* VIEW 1: DASHBOARD UTAMA (SESUAI GAMBAR 1 & 3) */}
        {activeTab === 'dashboard' && (
          <>
            <div className="dashboard-row-1">
              {/* Kartu 1: Waktu Terakhir */}
              <section className="card" aria-labelledby="last-time-heading">
                <div className="card-header">
                  <div>
                    <h2 id="last-time-heading" className="card-title">
                      Waktu Terakhir
                    </h2>
                    <p className="card-subtitle">
                      Median dari {displayedRepeats} pengulangan
                      {displayedRow?.repeatsReduced ? ' (otomatis 5x)' : ''}
                    </p>
                  </div>
                  <span className="pill-badge mono-num">
                    n = {Number(displayedN).toLocaleString('id-ID')}
                  </span>
                </div>

                <div className="metric-stack">
                  <div className="metric-block">
                    <div className="metric-value-row">
                      <span className="metric-arrow is-iter" aria-hidden="true">
                        {iterMs != null && recMs != null && iterMs > recMs ? (
                          <IconArrowUp size={13} />
                        ) : (
                          <IconArrowDown size={13} />
                        )}
                      </span>
                      <span className="metric-number">
                        {iterMs != null ? `${iterMs.toFixed(3)} ms` : '—'}
                      </span>
                    </div>
                    <p className="metric-desc">
                      Pendekatan <span className="text-iter">Iteratif</span> — menggunakan Stack
                      eksplisit
                    </p>
                  </div>

                  <div className="metric-block">
                    <div className="metric-value-row">
                      <span className="metric-arrow is-rec" aria-hidden="true">
                        {iterMs != null && recMs != null && recMs < iterMs ? (
                          <IconArrowDown size={13} />
                        ) : (
                          <IconArrowUp size={13} />
                        )}
                      </span>
                      <span className="metric-number">
                        {recMs != null ? `${recMs.toFixed(3)} ms` : '—'}
                      </span>
                    </div>
                    <p className="metric-desc">
                      Pendekatan <span className="text-rec">Rekursif</span> — menggunakan Call Stack
                      fungsi
                    </p>
                  </div>

                  {activeDetail?.error && (
                    <p className="form-error-msg" role="alert">
                      {activeDetail.error}
                    </p>
                  )}
                </div>
              </section>

              {/* Kartu 2: Konfigurasi Pengujian */}
              <FormPencarian
                method={method}
                onMethodChange={setMethod}
                inputCount={inputCount}
                onInputCountChange={setInputCount}
                minPrice={minPrice}
                onMinPriceChange={setMinPrice}
                maxPrice={maxPrice}
                onMaxPriceChange={setMaxPrice}
                repeats={repeats}
                onRepeatsChange={setRepeats}
                minRepeats={MIN_REPEATS}
                maxRepeats={MAX_REPEATS}
                maxDatasetSize={products.length}
                isRunning={isRunning}
                onRun={handleRunTest}
                validationError={validationError}
              />

              {/* Kartu 3: Rasio Efisiensi */}
              <section className="card" aria-labelledby="ratio-heading">
                <div className="card-header">
                  <div>
                    <h2 id="ratio-heading" className="card-title">
                      Rasio Efisiensi
                    </h2>
                    <p className="card-subtitle">Pencarian BST rentang harga</p>
                  </div>
                  <span className="pill-badge mono-num">
                    ${Number(minPrice)}–${Number(maxPrice)}
                  </span>
                </div>

                <div className="ratio-body">
                  <div className="donut-wrap">
                    <svg width="112" height="112" viewBox="0 0 112 112" aria-hidden="true">
                      <circle
                        cx="56"
                        cy="56"
                        r={donutRadius}
                        fill="none"
                        stroke="var(--coral-soft)"
                        strokeWidth="12"
                      />
                      <circle
                        cx="56"
                        cy="56"
                        r={donutRadius}
                        fill="none"
                        stroke="var(--primary-container)"
                        strokeWidth="12"
                        strokeLinecap="round"
                        strokeDasharray={donutCircumference}
                        strokeDashoffset={donutOffset}
                        transform="rotate(-90 56 56)"
                      />
                    </svg>
                    <div className="donut-center">
                      <span className="donut-percent">{efficiencyInfo.percent}%</span>
                      <span className="donut-caption">{efficiencyInfo.label}</span>
                    </div>
                  </div>

                  <div className="ratio-legend">
                    <div className="legend-item">
                      <span className="legend-dot is-iter" />
                      <div>
                        <div className="legend-title">Iteratif</div>
                        <div className="legend-sub">O(n) · Stack</div>
                      </div>
                    </div>
                    <div className="legend-item">
                      <span className="legend-dot is-rec" />
                      <div>
                        <div className="legend-title">Rekursif</div>
                        <div className="legend-sub">O(n) · Call Stack</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="ratio-footer-bar">
                  <span>Rasio Median ({displayedRepeats}x uji)</span>
                  <span className="ratio-footer-val">
                    {ratioVal != null ? `${ratioVal.toFixed(2)}x` : '—'}
                  </span>
                </div>
              </section>
            </div>

            {/* Baris 2: Grafik & Tabel Perbandingan */}
            <div className="dashboard-row-2">
              <GrafikWaktu
                rows={suiteRows}
                activeRow={displayedRow}
                method={method}
                repeats={displayedRepeats}
              />
              <TabelWaktu
                rows={suiteRows}
                selectedN={displayedN}
                onSelectN={handleSelectTableRow}
                searchFilter={searchNQuery}
                repeats={displayedRepeats}
              />
            </div>

            {/* Tabel Produk Hasil Traversal BST */}
            {activeDetail && (
              <TabelProduk
                matches={activeDetail.matches}
                traversalOrder={traversalOrder}
                minPrice={minPrice}
                maxPrice={maxPrice}
                totalNodes={activeDetail.treeStats.totalNodes}
                treeDepth={activeDetail.treeStats.maxDepth}
              />
            )}
          </>
        )}

        {/* VIEW 2: HASIL PRODUK BST */}
        {activeTab === 'products' && activeDetail && (
          <TabelProduk
            matches={activeDetail.matches}
            traversalOrder={traversalOrder}
            minPrice={minPrice}
            maxPrice={maxPrice}
            totalNodes={activeDetail.treeStats.totalNodes}
            treeDepth={activeDetail.treeStats.maxDepth}
          />
        )}

        {/* VIEW 3: TABEL & ANALISIS KOMPLEKSITAS O(n) */}
        {activeTab === 'analysis' && (
          <div className="stack-view">
            <div className="two-col-info">
              <TabelWaktu
                rows={suiteRows}
                selectedN={displayedN}
                onSelectN={handleSelectTableRow}
                searchFilter={searchNQuery}
                repeats={displayedRepeats}
              />

              <section className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Analisis Kompleksitas Algoritma</h2>
                    <p className="card-subtitle">
                      Traversal Pohon Biner (Preorder / Inorder / Postorder) pada BST Harga
                    </p>
                  </div>
                  <span className="pill-badge mono-num">O(n)</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
                  <div>
                    <strong style={{ color: 'var(--primary)' }}>
                      1. Kompleksitas Waktu — O(n)
                    </strong>
                    <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)' }}>
                      Pada traversal penuh (Preorder, Inorder, maupun Postorder), setiap simpul
                      dari total <span className="mono-num">n</span> produk di dalam BST dikunjungi
                      tepat satu kali untuk memeriksa apakah harga produk berada pada rentang{' '}
                      <span className="mono-num">[Min, Max]</span>. Sehingga T(n) = c·n ∈ Θ(n).
                    </p>
                  </div>

                  <div>
                    <strong style={{ color: 'var(--secondary)' }}>
                      2. Kompleksitas Ruang — O(h)
                    </strong>
                    <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)' }}>
                      Kedua pendekatan membutuhkan ruang tambahan sebanding dengan tinggi pohon{' '}
                      <span className="mono-num">h</span> (rata-rata{' '}
                      <span className="mono-num">O(log n)</span> pada BST seimbang, atau{' '}
                      <span className="mono-num">O(n)</span> pada kasus terburuk). Pendekatan
                      iteratif menyimpan simpul di <em>Stack eksplisit</em> pada heap, sedangkan
                      rekursif menggunakan <em>Call Stack</em> fungsi.
                    </p>
                  </div>

                  {activeDetail && (
                    <div className="ratio-footer-bar" style={{ marginTop: 6 }}>
                      <span>Statistik BST Aktif (n = {activeDetail.n.toLocaleString('id-ID')})</span>
                      <span className="mono-num" style={{ fontWeight: 600 }}>
                        Kedalaman: {activeDetail.treeStats.maxDepth} · Build:{' '}
                        {activeDetail.buildMs.toFixed(2)} ms
                      </span>
                    </div>
                  )}
                  <div className="ratio-footer-bar" style={{ marginTop: 4 }}>
                    <span>Hasil tersimpan untuk ekspor CSV</span>
                    <span className="mono-num" style={{ fontWeight: 600 }}>
                      {['preorder', 'inorder', 'postorder']
                        .map((k) => `${k}: ${resultsByTraversal[k] ? '✓' : '—'}`)
                        .join(' · ')}
                    </span>
                  </div>

                  <div>
                    <button
                      type="button"
                      className="btn-chip"
                      onClick={handleExportCsv}
                      disabled={suiteRows.length === 0 || isRunning}
                    >
                      <IconDownload size={14} />
                      <span>Unduh CSV Hasil</span>
                    </button>
                  </div>
                </div>
              </section>
            </div>

            <GrafikWaktu
              rows={suiteRows}
              activeRow={displayedRow}
              method={method}
              repeats={displayedRepeats}
            />
          </div>
        )}

        {/* VIEW 4: KELOLA DATASET KAGGLE & PANDUAN PEMASANGAN */}
        {activeTab === 'dataset' && (
          <div className="two-col-info">
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Muat Dataset CSV Kaggle Langsung</h2>
                  <p className="card-subtitle">
                    Mendukung file besar (&gt;200 MB) menggunakan streaming browser tanpa upload ke
                    server
                  </p>
                </div>
                <span className="pill-badge mono-num">CSV Stream</span>
              </div>

              <div className="dropzone-area" style={{ marginBottom: 16 }}>
                <p style={{ margin: '0 0 10px', fontWeight: 600, color: 'var(--ink)' }}>
                  Pilih file <code>amazon_products.csv</code> dari komputer Anda
                </p>
                <p style={{ margin: '0 0 14px', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  File dibaca secara streaming hingga batas baris maksimum agar RAM browser tetap
                  ringan dan responsif.
                </p>

                <div className="dataset-upload-controls">
                  <div className="dataset-select-group">
                    <label htmlFor="max-rows-select" style={{ fontSize: 12, fontWeight: 600 }}>
                      Batas baris dimuat:
                    </label>
                    <select
                      id="max-rows-select"
                      value={maxLoadRows}
                      onChange={(e) => setMaxLoadRows(Number(e.target.value))}
                      className="pill-number-input dataset-select-input"
                    >
                      <option value={0}>Semua Baris (1,4 Juta+)</option>
                      <option value={500000}>500.000 baris</option>
                      <option value={100000}>100.000 baris</option>
                      <option value={50000}>50.000 baris</option>
                      <option value={10000}>10.000 baris</option>
                    </select>
                  </div>

                  <div className="dataset-btn-group">
                    <button
                      type="button"
                      className="btn-primary-run"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <IconUpload size={14} />
                      <span>Pilih File CSV</span>
                    </button>

                    <button
                      type="button"
                      className="btn-chip"
                      onClick={handleReloadPublicDataset}
                      title="Muat ulang file dari public/data/amazon_products.csv"
                    >
                      <IconRefresh size={14} />
                      <span>Muat dari public/data/</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="ratio-footer-bar">
                <span>Dataset aktif saat ini</span>
                <span className="mono-num" style={{ fontWeight: 600 }}>
                  {datasetInfo.count.toLocaleString('id-ID')} produk
                </span>
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Cara Memasangkan Dataset Permanen</h2>
                  <p className="card-subtitle">
                    Amazon Products Dataset 2023 (Kaggle — asaniczka)
                  </p>
                </div>
                <span className="pill-badge">Panduan</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
                <div>
                  <strong>1. Unduh Dataset dari Kaggle</strong>
                  <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)' }}>
                    Buka{' '}
                    <span className="mono-num break-anywhere">
                      kaggle.com/datasets/asaniczka/amazon-products-dataset-2023-1-4m-products
                    </span>{' '}
                    lalu ekstrak file <span className="mono-num">amazon_products.csv</span>.
                  </p>
                </div>

                <div>
                  <strong>2. Letakkan di Folder Public Project</strong>
                  <p style={{ margin: '4px 0 6px', color: 'var(--ink-secondary)' }}>
                    Salin file CSV ke lokasi berikut agar otomatis terdeteksi saat website dibuka:
                  </p>
                  <div className="code-block-box">
                    bst-produk/public/data/amazon_products.csv
                  </div>
                </div>

                <div>
                  <strong>3. Kolom yang Didukung</strong>
                  <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)' }}>
                    Kolom standar Kaggle: <span className="mono-num">asin, title, price, stars, reviews, category_id</span>.
                    Website juga otomatis mengenali variasi kolom seperti{' '}
                    <span className="mono-num">name, discount_price, actual_price, rating, category</span>.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

