import { useMemo, useState } from 'react';

const PAGE_SIZE = 12;

export default function TabelProduk({
  matches = [],
  traversalOrder,
  minPrice,
  maxPrice,
  totalNodes,
  treeDepth,
}) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.asin.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [matches, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const visibleItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const orderLabel =
    traversalOrder === 'inorder'
      ? 'Inorder (Urut Harga)'
      : traversalOrder === 'postorder'
        ? 'Postorder'
        : 'Preorder';

  return (
    <section className="card products-card" aria-labelledby="products-heading">
      <div className="products-toolbar">
        <div>
          <h2 id="products-heading" className="card-title">
            Hasil Pencarian Produk BST ({orderLabel})
          </h2>
          <p className="card-subtitle">
            Menampilkan produk pada rentang{' '}
            <strong className="mono-num">
              ${Number(minPrice).toFixed(2)} – ${Number(maxPrice).toFixed(2)}
            </strong>{' '}
            dari{' '}
            <strong className="mono-num">{totalNodes.toLocaleString('id-ID')}</strong> simpul
            (kedalaman pohon <span className="mono-num">{treeDepth}</span>)
          </p>
        </div>

        <div className="products-toolbar-actions">
          <span className="pill-badge mono-num">
            {matches.length.toLocaleString('id-ID')} produk cocok
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Filter nama produk / ASIN / kategori..."
            aria-label="Filter produk hasil traversal BST"
            className="products-filter-input"
          />
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="empty-state-box">
          <p style={{ margin: 0, fontWeight: 600, color: 'var(--ink)' }}>
            Tidak ada produk yang ditemukan pada rentang harga ini.
          </p>
          <p style={{ margin: '6px 0 0', fontSize: 12.5 }}>
            Coba perlebar batas Min ($) dan Max ($) atau hapus filter kata kunci.
          </p>
        </div>
      ) : (
        <>
          <div className="comparison-table-wrap">
            <table className="products-table">
              <thead>
                <tr>
                  <th style={{ width: 64 }}>Urutan</th>
                  <th style={{ width: 118 }}>ASIN</th>
                  <th>Nama Produk</th>
                  <th>Kategori</th>
                  <th style={{ width: 110 }}>Rating</th>
                  <th style={{ width: 110 }}>Harga</th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((item, idx) => {
                  const orderNum = (safePage - 1) * PAGE_SIZE + idx + 1;
                  return (
                    <tr key={`${item.asin}-${orderNum}`}>
                      <td className="mono-num product-col-order" data-label="Urutan">
                        #{orderNum}
                      </td>
                      <td className="mono-num product-col-asin" data-label="ASIN">
                        {item.asin}
                      </td>
                      <td className="product-title-cell" data-label="Nama Produk">
                        {item.title}
                      </td>
                      <td className="product-col-category" data-label="Kategori">
                        <span className="category-tag">{item.category}</span>
                      </td>
                      <td className="mono-num product-col-rating" data-label="Rating">
                        {item.stars > 0 ? `${item.stars.toFixed(1)} / 5` : '—'}
                      </td>
                      <td className="mono-num product-col-price" data-label="Harga">
                        ${item.price.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar">
            <span>
              Menampilkan{' '}
              <strong className="mono-num">
                {((safePage - 1) * PAGE_SIZE + 1).toLocaleString('id-ID')}–
                {Math.min(safePage * PAGE_SIZE, filtered.length).toLocaleString('id-ID')}
              </strong>{' '}
              dari <strong className="mono-num">{filtered.length.toLocaleString('id-ID')}</strong>{' '}
              produk
            </span>

            <div className="pagination-controls">
              <button
                type="button"
                className="btn-chip"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Sebelumnya
              </button>
              <span className="mono-num">
                Hal {safePage} / {totalPages}
              </span>
              <button
                type="button"
                className="btn-chip"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Berikutnya
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

