# Analisis BST Produk Amazon 2023

Website dashboard untuk menganalisis perbandingan **algoritma traversal Binary Search Tree (BST)** secara **Iteratif (Stack eksplisit)** dan **Rekursif (Call Stack)** pada dataset produk Amazon 2023 hingga **±1,39 juta produk** (`1.393.565` baris valid dari `1.426.337` baris CSV Kaggle).

## Struktur Project

```text
src/
├── lib/
│   ├── bst.js          # Insert BST berbasis harga (seed deterministik) + Preorder/Inorder/Postorder
│   ├── benchmark.js    # Pengukuran median berbasis N pengulangan, warm-up, kalibrasi, & interleaving
│   └── dataset.js      # Streaming parser CSV (hemat memori untuk file >350 MB) + sampel bawaan
├── components/
│   ├── FormPencarian.jsx  # Konfigurasi metode, n, rentang harga ($), dan jumlah pengulangan
│   ├── GrafikWaktu.jsx    # Grafik kurva median running time (ms) & beban waktu komparatif
│   ├── TabelWaktu.jsx     # Tabel perbandingan median + rentang min–max per ukuran input
│   ├── TabelProduk.jsx    # Daftar produk hasil traversal BST dalam rentang harga
│   └── Icons.jsx          # Ikon SVG konsisten
├── App.jsx
└── main.jsx
```

## Metodologi Pengukuran Waktu

Agar hasil pengukuran stabil, objektif, dan layak digunakan dalam laporan analisis kompleksitas:

1. **Median dari `N` Pengulangan (`REPEATS = 10`, dapat diatur `3–30`):**
   - Setiap ukuran input `n` diukur sebanyak 10 sampel terpisah dan dilaporkan menggunakan **median** (beserta statistik `min`, `max`, `mean`, dan `stdDev`). Pemilihan median mencegah lonjakan *Garbage Collection* (GC) atau aktivitas latar belakang merusak angka akhir.
   - Jika satu eksekusi melebihi `500 ms` pada perangkat lambat, jumlah pengulangan otomatis disesuaikan ke `5` agar sesi tetap selesai cepat dan ditandai pada UI.
2. **Warm-up & Kalibrasi Batch untuk `n` Kecil:**
   - Sebelum sampel dikumpulkan, tiap metode menjalani minimal **2 putaran *warm-up*** yang hasilnya dibuang agar optimasi JIT mesin JavaScript sudah stabil.
   - Untuk `n` kecil dengan waktu eksekusi `< 2 ms`, sistem melakukan kalibrasi ukuran batch sekali hingga durasi batch `>= 4 ms`, lalu mencatat `waktu batch / ukuran batch` per sampel untuk mengatasi pembulatan resolusi `performance.now()`. Untuk `n` besar (`>= 2 ms`), satu sampel sama dengan satu eksekusi penuh.
3. **Urutan Eksekusi Bergantian (*Interleaved*):**
   - Pada mode **Keduanya**, urutan eksekusi digilir tiap putaran: putaran ganjil menjalankan `Iteratif → Rekursif`, putaran genap menjalankan `Rekursif → Iteratif`, sehingga bias urutan dan efek *cache* hilang.
4. **Satu Sumber Kebenaran & Tree Deterministik:**
   - Pengacakan urutan sisip BST (*Fisher-Yates*) memakai *seed* deterministik berbasis `n`, sehingga bentuk dan tinggi pohon identik di setiap sesi.
   - Kartu **Waktu Terakhir**, **Rasio Efisiensi**, **Grafik Running Time**, dan **Tabel Perbandingan** seluruhnya membaca hasil sesi pengukuran yang sama tanpa mengukur ulang saat berpindah baris tabel.
5. **Ekspor CSV Hasil Laporan:**
   - Hasil pengukuran terakhir untuk setiap traversal (`preorder`, `inorder`, `postorder`) disimpan di state sesi yang sama dan dapat diunduh melalui tombol **Unduh CSV Hasil** dengan kolom: `traversal, n, median_iteratif_ms, min_iteratif, max_iteratif, median_rekursif_ms, min_rekursif, max_rekursif, rasio, tinggi_tree`.

## Cara Memasangkan Dataset Amazon Products 2023 (Kaggle)

Dataset asli (`asaniczka/amazon-products-dataset-2023-1-4m-products`) berukuran ±358 MB (~1,42 juta baris). Aplikasi memakai **Streaming CSV Parser** di browser sehingga seluruh ~1,39 juta produk valid dapat dimuat langsung tanpa backend.

### Cara 1 — Otomatis dari Folder Project (Direkomendasikan)
1. Unduh dataset dari Kaggle: `kaggle.com/datasets/asaniczka/amazon-products-dataset-2023-1-4m-products`
2. Ekstrak file `amazon_products.csv`.
3. Letakkan file tersebut ke dalam folder:
   ```text
   bst-produk/public/data/amazon_products.csv
   ```
4. Jalankan `npm run dev` atau refresh halaman web. Website otomatis mendeteksi `/data/amazon_products.csv` dan memuat seluruh baris valid (~1,39 juta produk) secara streaming.

### Cara 2 — Unggah Langsung di Browser
1. Buka website, klik tombol **Unggah CSV Kaggle** pada strip status di atas dashboard (atau buka menu **Dataset Kaggle & Panduan** di sidebar kiri).
2. Pilih batas baris yang ingin dimuat (`10.000` – `500.000`, atau **Semua Baris (1,4 Juta+)**), lalu pilih file `amazon_products.csv` dari komputer Anda.
3. Anda juga dapat menekan **Muat dari public/data/** pada tab Dataset untuk memuat ulang `public/data/amazon_products.csv` dengan batas baris baru. Seluruh pemrosesan berlangsung lokal di browser.

### Cara 3 — Tanpa File Eksternal (Default)
Jika `public/data/amazon_products.csv` belum tersedia, aplikasi otomatis memakai **Dataset Sampel Amazon 2023 (Bawaan)** sebanyak `50.000` produk.

## Menjalankan & Verifikasi

```bash
npm install
npm run dev
npm run lint
npm run build
```
