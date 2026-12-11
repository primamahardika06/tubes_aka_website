function formatRangeTooltip(label, stats) {
  if (!stats) return '';
  return `${label} — Min: ${stats.min.toFixed(3)} ms | Median: ${stats.median.toFixed(3)} ms | Max: ${stats.max.toFixed(3)} ms | SD: ${stats.stdDev.toFixed(3)} ms`;
}

export default function TabelWaktu({ rows, selectedN, onSelectN, searchFilter, repeats = 10 }) {
  const normalizedFilter = String(searchFilter || '').trim();
  const filteredRows = normalizedFilter
    ? rows.filter((row) => String(row.n).includes(normalizedFilter))
    : rows;

  const displayedRepeats = rows[0]?.repeatsUsed ?? repeats;
  const anyReduced = rows.some((row) => row.repeatsReduced);

  return (
    <section className="card" aria-labelledby="table-heading">
      <div className="card-header">
        <div>
          <h2 id="table-heading" className="card-title">
            Tabel Perbandingan
          </h2>
          <p className="card-subtitle">
            Median dari {displayedRepeats} pengulangan per ukuran input
            {anyReduced ? ' (sebagian disesuaikan ke 5 pengulangan karena > 500 ms)' : ''}
          </p>
        </div>
        <span className="pill-badge mono-num">{filteredRows.length} baris</span>
      </div>

      <div className="comparison-table-wrap">
        <table className="comparison-table">
          <thead>
            <tr>
              <th>Input (n)</th>
              <th>Iteratif</th>
              <th>Rekursif</th>
              <th>Rasio</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', padding: '24px 8px', color: 'var(--ink-muted)' }}>
                  Tidak ada baris untuk pencarian &ldquo;{normalizedFilter}&rdquo;.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const isSelected = row.n === selectedN;
                return (
                  <tr
                    key={row.n}
                    className={isSelected ? 'is-highlighted' : ''}
                    onClick={() => onSelectN && onSelectN(row.n)}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && onSelectN) {
                        e.preventDefault();
                        onSelectN(row.n);
                      }
                    }}
                    tabIndex={0}
                    aria-selected={isSelected}
                    title={`Pilih hasil pengujian n = ${row.n.toLocaleString('id-ID')}`}
                  >
                    <td className="td-input">
                      <div>n = {row.n.toLocaleString('id-ID')}</div>
                      {row.repeatsReduced && (
                        <div className="td-subrange">({row.repeatsUsed}x uji)</div>
                      )}
                    </td>
                    <td
                      className="td-iter"
                      title={formatRangeTooltip('Iteratif', row.iterativeStats)}
                    >
                      {row.iterativeMs != null ? (
                        <>
                          <div>{row.iterativeMs.toFixed(3)} ms</div>
                          {row.iterativeStats && (
                            <div className="td-subrange">
                              {row.iterativeStats.min.toFixed(2)}–{row.iterativeStats.max.toFixed(2)} ms
                            </div>
                          )}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td
                      className="td-rec"
                      title={formatRangeTooltip('Rekursif', row.recursiveStats)}
                    >
                      {row.recursiveMs != null ? (
                        <>
                          <div>{row.recursiveMs.toFixed(3)} ms</div>
                          {row.recursiveStats && (
                            <div className="td-subrange">
                              {row.recursiveStats.min.toFixed(2)}–{row.recursiveStats.max.toFixed(2)} ms
                            </div>
                          )}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="td-ratio">
                      {row.ratio != null ? `${row.ratio.toFixed(2)}x` : '—'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
