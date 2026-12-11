import { IconPlay, IconSliders } from './Icons.jsx';

const METHODS = [
  { id: 'iteratif', label: 'Iteratif' },
  { id: 'rekursif', label: 'Rekursif' },
  { id: 'keduanya', label: 'Keduanya' },
];

const PRESET_COUNTS = [1000, 10000, 30000];

export default function FormPencarian({
  method,
  onMethodChange,
  inputCount,
  onInputCountChange,
  minPrice,
  onMinPriceChange,
  maxPrice,
  onMaxPriceChange,
  repeats,
  onRepeatsChange,
  minRepeats = 3,
  maxRepeats = 30,
  maxDatasetSize,
  isRunning,
  onRun,
  validationError,
}) {
  const sliderMax = Math.max(1000, maxDatasetSize);
  const clampedCount = Math.min(Math.max(1, Number(inputCount) || 1), sliderMax);
  const sliderPercent = Math.min(100, Math.max(0, (clampedCount / sliderMax) * 100));

  function handleSubmit(e) {
    e.preventDefault();
    onRun();
  }

  return (
    <section className="card" aria-labelledby="config-heading">
      <div className="card-header">
        <div>
          <h2 id="config-heading" className="card-title">
            Konfigurasi Pengujian
          </h2>
          <p className="card-subtitle">
            Pilih metode, jumlah produk (n), dan rentang harga BST
          </p>
        </div>
        <span style={{ color: 'var(--ink-secondary)', paddingTop: 2 }} aria-hidden="true">
          <IconSliders size={18} />
        </span>
      </div>

      <form onSubmit={handleSubmit}>
        <span className="config-section-label">Pilih Metode Eksekusi</span>
        <div className="segmented-track" role="radiogroup" aria-label="Pilih metode eksekusi">
          {METHODS.map((item) => {
            const active = method === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`segmented-btn ${active ? 'is-active' : ''}`}
                onClick={() => onMethodChange(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="config-inputs-row">
          <div className="input-pill-group">
            <div className="input-pill-row">
              <label htmlFor="input-n" className="input-label-inline">
                Jumlah Produk (n)
              </label>
              <input
                id="input-n"
                type="number"
                min={1}
                max={sliderMax}
                value={inputCount}
                onChange={(e) => onInputCountChange(e.target.value)}
                className="pill-number-input input-n-field"
              />
            </div>
            <input
              type="range"
              aria-label="Slider jumlah produk n"
              min={100}
              max={sliderMax}
              step={sliderMax > 100000 ? 1000 : 100}
              value={clampedCount}
              onChange={(e) => onInputCountChange(Number(e.target.value))}
              className="range-slider"
              style={{
                background: `linear-gradient(to right, var(--primary-container) 0%, var(--primary-container) ${sliderPercent}%, var(--surface-container) ${sliderPercent}%, var(--surface-container) 100%)`,
              }}
            />
          </div>

          <div className="input-pill-group">
            <label htmlFor="input-min-price" className="input-label-inline">
              Min ($)
            </label>
            <input
              id="input-min-price"
              type="number"
              min={0}
              step="0.01"
              value={minPrice}
              onChange={(e) => onMinPriceChange(e.target.value)}
              className={`pill-number-input ${validationError ? 'is-error' : ''}`}
            />
          </div>

          <div className="input-pill-group">
            <label htmlFor="input-max-price" className="input-label-inline">
              Max ($)
            </label>
            <input
              id="input-max-price"
              type="number"
              min={0}
              step="0.01"
              value={maxPrice}
              onChange={(e) => onMaxPriceChange(e.target.value)}
              className={`pill-number-input ${validationError ? 'is-error' : ''}`}
            />
          </div>
        </div>

        <div className="preset-chips" aria-label="Preset ukuran input">
          {PRESET_COUNTS.filter((preset) => preset <= maxDatasetSize).map((preset) => {
            const isSelected = Number(inputCount) === preset;
            return (
              <button
                key={preset}
                type="button"
                className={`preset-chip ${isSelected ? 'is-active' : ''}`}
                onClick={() => onInputCountChange(preset)}
              >
                n={preset}
              </button>
            );
          })}
          {maxDatasetSize >= 50000 && (
            <button
              type="button"
              className={`preset-chip ${Number(inputCount) === 50000 ? 'is-active' : ''}`}
              onClick={() => onInputCountChange(50000)}
            >
              n=50000
            </button>
          )}
          {maxDatasetSize > 50000 && (
            <button
              type="button"
              className={`preset-chip ${Number(inputCount) === maxDatasetSize ? 'is-active' : ''}`}
              onClick={() => onInputCountChange(maxDatasetSize)}
            >
              Semua ({maxDatasetSize.toLocaleString('id-ID')})
            </button>
          )}
        </div>

        <div className="form-actions-row">
          <button
            type="submit"
            className="btn-primary-run"
            disabled={isRunning || Boolean(validationError)}
          >
            <IconPlay size={12} />
            <span>{isRunning ? 'Mengukur Waktu...' : 'Jalankan Pengujian'}</span>
          </button>

          <div className="repeats-inline-group">
            <label htmlFor="input-repeats" className="input-label-inline">
              Pengulangan
            </label>
            <input
              id="input-repeats"
              type="number"
              min={minRepeats}
              max={maxRepeats}
              value={repeats}
              onChange={(e) => onRepeatsChange(e.target.value)}
              className={`pill-number-input repeats-field ${validationError ? 'is-error' : ''}`}
              title={`Jumlah pengulangan pengukuran median (${minRepeats}–${maxRepeats})`}
            />
          </div>
        </div>

        {validationError && (
          <p className="form-error-msg" role="alert">
            {validationError}
          </p>
        )}
      </form>
    </section>
  );
}

