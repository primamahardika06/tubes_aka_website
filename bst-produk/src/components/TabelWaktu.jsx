export default function TabelWaktu({ rows, selectedN, onSelectN, searchFilter }) {
  const normalizedFilter = String(searchFilter || '').trim();
  const filteredRows = normalizedFilter
    ? rows.filter((row) => String(row.n).includes(normalizedFilter))
    : rows;

  return (
    <section className="card" aria-labelledby="table-heading">
      <div className="card-header">
        <div>
          <h2 id="table-heading" className="card-title">
            Tabel Perbandingan
          </h2>
          <p className="card-subtitle">
            Hasil pengukuran waktu eksekusi per ukuran input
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
                    title={`Pilih hasil pengujian n = ${row.n}`}
                  >
                    <td className="td-input">n = {row.n.toLocaleString('id-ID')}</td>
                    <td className="td-iter">
                      {row.iterativeMs != null ? `${row.iterativeMs.toFixed(3)} ms` : '—'}
                    </td>
                    <td className="td-rec">
                      {row.recursiveMs != null ? `${row.recursiveMs.toFixed(3)} ms` : '—'}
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

