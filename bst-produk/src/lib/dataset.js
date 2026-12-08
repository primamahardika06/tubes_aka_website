/**
 * Pengelola Dataset Amazon Products 2023 (Kaggle: asaniczka/amazon-products-dataset-2023-1-4m-products)
 * Mendukung streaming CSV langsung dari browser (untuk file besar >100MB sekalipun)
 * maupun pembacaan otomatis dari /data/amazon_products.csv di folder public/.
 */

export const DEFAULT_MAX_LOAD_ROWS = 0;

const SAMPLE_CATEGORIES = [
  'Electronics & Accessories',
  'Home & Kitchen',
  'Computers & Peripherals',
  'Sports & Outdoors',
  'Books & Stationery',
  'Smart Home & Lighting',
  'Audio & Headphones',
  'Health & Personal Care',
  'Office Supplies',
  'Tools & Home Improvement',
];

const SAMPLE_ADJECTIVES = [
  'Pro',
  'Ultra',
  'Compact',
  'Wireless',
  'Ergonomic',
  'Smart',
  'Heavy-Duty',
  'Precision',
  'Portable',
  'Essential',
  'Studio',
  'Eco',
];

const SAMPLE_NOUNS = [
  'Mechanical Keyboard',
  'USB-C Hub Adapter',
  'LED Desk Lamp',
  'Insulated Tumbler',
  'Bluetooth Speaker',
  'Laptop Stand Aluminum',
  'Noise Cancelling Earbuds',
  'Digital Kitchen Scale',
  'Air Purifier Filter',
  'Webcam 1080p HD',
  'Power Bank 20000mAh',
  'Resistance Bands Set',
  'Cast Iron Skillet',
  'Memory Foam Pillow',
  'SSD Enclosure NVMe',
  'Monitor Arm Mount',
];

/**
 * Menghasilkan dataset sampel deterministik bergaya Amazon Products Dataset 2023
 * hingga jumlah baris yang diminta sehingga aplikasi siap diuji langsung tanpa unggah file.
 */
export function generateSampleDataset(count = 50000) {
  const products = new Array(count);
  let seed = 20231208;

  for (let i = 0; i < count; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const adj = SAMPLE_ADJECTIVES[seed % SAMPLE_ADJECTIVES.length];
    const noun = SAMPLE_NOUNS[(seed >>> 5) % SAMPLE_NOUNS.length];
    const cat = SAMPLE_CATEGORIES[(seed >>> 10) % SAMPLE_CATEGORIES.length];

    // Distribusi harga realistis $4.99 - $349.99 (terkonsentrasi di $10 - $150)
    const u = ((seed >>> 14) & 0xffff) / 65535;
    const rawPrice = 4.99 + Math.pow(u, 1.55) * 345;
    const price = Math.round(rawPrice * 100) / 100;

    const listPrice = Math.round(price * (1.1 + ((seed >>> 4) % 25) / 100) * 100) / 100;
    const stars = Number((3.4 + ((seed >>> 8) % 17) * 0.1).toFixed(1));
    const reviews = 12 + ((seed >>> 12) % 4800);
    const asinNum = (10000000 + i).toString(36).toUpperCase().padStart(6, '0');

    products[i] = {
      asin: `B0${asinNum}`,
      title: `${adj} ${noun} Series ${((i % 9) + 1) * 100}`,
      price,
      listPrice,
      stars: Math.min(5.0, stars),
      reviews,
      category: cat,
      isBestSeller: (seed & 0x1f) === 0,
      productURL: '',
    };
  }

  return products;
}

/**
 * Mem-parse satu baris CSV dengan fast-path untuk baris tanpa tanda kutip,
 * dan penanganan tanda kutip ganda (RFC 4180) bila diperlukan.
 */
function parseCsvLine(line) {
  if (line.indexOf('"') === -1) {
    return line.split(',');
  }
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

/**
 * Membersihkan string harga seperti "$24.99", "1,299.00", atau "24.99" menjadi angka float.
 */
function parsePrice(raw) {
  if (raw == null) return NaN;
  const cleaned = String(raw).replace(/[^0-9.]/g, '');
  if (!cleaned) return NaN;
  const val = parseFloat(cleaned);
  return Number.isFinite(val) && val > 0 ? Math.round(val * 100) / 100 : NaN;
}

/**
 * Memetakan indeks kolom secara fleksibel agar mendukung format Kaggle Amazon 2023
 * maupun variasi kolom dataset Amazon lainnya.
 */
function resolveColumnMap(headers) {
  const lower = headers.map((h) => h.trim().toLowerCase().replace(/^\ufeff/, ''));
  const findCol = (candidates) => {
    for (const c of candidates) {
      const idx = lower.indexOf(c);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  return {
    asin: findCol(['asin', 'id', 'product_id']),
    title: findCol(['title', 'name', 'product_name']),
    price: findCol(['price', 'discount_price', 'actual_price', 'selling_price']),
    listPrice: findCol(['listprice', 'list_price', 'actual_price']),
    stars: findCol(['stars', 'rating', 'ratings']),
    reviews: findCol(['reviews', 'no_of_ratings', 'review_count']),
    category: findCol(['category_name', 'category', 'main_category', 'category_id']),
    isBestSeller: findCol(['isbestseller', 'is_best_seller']),
    productURL: findCol(['producturl', 'product_url', 'link']),
  };
}

/**
 * Mem-parse ReadableStream CSV secara bertahap (streaming) sampai maksimal `maxRows` produk valid.
 * Jika `maxRows` bernilai 0 atau Infinity, seluruh baris CSV (1,4 juta+) akan dimuat.
 */
export async function parseCsvStream(readableStream, { maxRows = DEFAULT_MAX_LOAD_ROWS, onProgress } = {}) {
  const reader = readableStream.getReader();
  const decoder = new TextDecoder('utf-8');
  const unlimited = !maxRows || !Number.isFinite(maxRows);

  let buffer = '';
  let colMap = null;
  const products = [];
  const categoryCache = new Map();
  let totalLinesRead = 0;
  let lastProgressAt = 0;

  function resolveCategory(raw) {
    if (!raw) return 'Amazon Product';
    let cached = categoryCache.get(raw);
    if (cached !== undefined) return cached;
    cached = raw.match(/^\d+$/) ? `Category #${raw}` : raw;
    categoryCache.set(raw, cached);
    return cached;
  }

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (value) {
        buffer += decoder.decode(value, { stream: !done });
      }

      let lineStart = 0;
      let nlIdx;
      while ((nlIdx = buffer.indexOf('\n', lineStart)) !== -1) {
        let line = buffer.slice(lineStart, nlIdx);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        lineStart = nlIdx + 1;

        if (line.length === 0) continue;

        if (!colMap) {
          const headers = parseCsvLine(line);
          colMap = resolveColumnMap(headers);
          if (colMap.title === -1 || colMap.price === -1) {
            throw new Error(
              'Format CSV tidak sesuai: kolom wajib "title" dan "price" tidak ditemukan.'
            );
          }
          continue;
        }

        totalLinesRead++;
        const cols = parseCsvLine(line);
        const price = parsePrice(cols[colMap.price]);
        const title = (cols[colMap.title] || '').trim();

        if (!title || !Number.isFinite(price)) continue;

        const parsedStars = colMap.stars !== -1 ? parseFloat(cols[colMap.stars]) : NaN;
        const rawCategory = colMap.category !== -1 ? (cols[colMap.category] || '').trim() : '';

        products.push({
          asin: colMap.asin !== -1 ? (cols[colMap.asin] || '').trim() : `ROW-${products.length + 1}`,
          title,
          price,
          stars: Number.isFinite(parsedStars) ? parsedStars : 0,
          category: resolveCategory(rawCategory),
        });

        if (onProgress && products.length - lastProgressAt >= 25000) {
          lastProgressAt = products.length;
          onProgress(products.length);
          await new Promise((resolve) => setTimeout(resolve, 0));
        }

        if (!unlimited && products.length >= maxRows) {
          await reader.cancel();
          return { products, totalLinesRead, truncated: true };
        }
      }

      buffer = buffer.slice(lineStart);
      if (done) break;
    }

    // Proses sisa baris terakhir jika tidak diakhiri newline
    if (buffer.trim().length > 0 && colMap && (unlimited || products.length < maxRows)) {
      const cols = parseCsvLine(buffer.trim());
      const price = parsePrice(cols[colMap.price]);
      const title = (cols[colMap.title] || '').trim();
      if (title && Number.isFinite(price)) {
        const parsedStars = colMap.stars !== -1 ? parseFloat(cols[colMap.stars]) : NaN;
        const rawCategory = colMap.category !== -1 ? (cols[colMap.category] || '').trim() : '';
        products.push({
          asin: colMap.asin !== -1 ? (cols[colMap.asin] || '').trim() : `ROW-${products.length + 1}`,
          title,
          price,
          stars: Number.isFinite(parsedStars) ? parsedStars : 0,
          category: resolveCategory(rawCategory),
        });
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Abaikan jika reader sudah dilepas saat cancel
    }
  }

  if (products.length === 0) {
    throw new Error('Tidak ada data produk dengan harga valid yang berhasil dibaca dari CSV.');
  }

  return { products, totalLinesRead, truncated: false };
}

/**
 * Mencoba memuat dataset lokal dari public/data/amazon_products.csv jika sudah diletakkan user.
 */
export async function tryLoadPublicDataset(maxRows = DEFAULT_MAX_LOAD_ROWS, onProgress) {
  const candidates = ['/data/amazon_products.csv', '/data/amazon_products_sample.csv'];

  for (const url of candidates) {
    try {
      const response = await fetch(url);
      if (!response.ok || !response.body) continue;

      const contentType = response.headers.get('content-type') || '';
      // Vite SPA fallback mengembalikan text/html jika file tidak ada
      if (contentType.includes('text/html')) continue;

      const parsed = await parseCsvStream(response.body, { maxRows, onProgress });
      return {
        ...parsed,
        sourceName: url.split('/').pop(),
        isExternalCsv: true,
      };
    } catch {
      // Lanjut ke kandidat berikutnya atau fallback
    }
  }

  return null;
}

