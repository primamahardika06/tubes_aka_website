# Analisis BST Produk Amazon 2023

Website dashboard untuk menganalisis perbandingan **algoritma traversal Binary Search Tree (BST)** secara **Iteratif (Stack eksplisit)** dan **Rekursif (Call Stack)** pada dataset produk Amazon 2023.

## Struktur Project

```text
src/
├── lib/
│   ├── bst.js          # Insert BST berdasarkan harga + Preorder/Inorder/Postorder (Iteratif & Rekursif)
│   ├── benchmark.js    # Pengukuran waktu eksekusi (ms) & suite perbandingan multi-n
│   └── dataset.js      # Streaming parser CSV (aman untuk file besar) + dataset sampel bawaan
├── components/
│   ├── FormPencarian.jsx  # Konfigurasi metode, jumlah produk (n), dan rentang harga ($)
│   ├── GrafikWaktu.jsx    # Grafik running time (ms) & beban waktu komparatif
│   ├── TabelWaktu.jsx     # Tabel perbandingan running time per ukuran input
│   ├── TabelProduk.jsx    # Daftar produk hasil traversal BST dalam rentang harga
│   └── Icons.jsx          # Ikon SVG konsisten
├── App.jsx
└── main.jsx
```

## Cara Memasangkan Dataset Amazon Products 2023 (Kaggle)

Dataset asli (`amazon-products-dataset-2023-1-4m-products`) berukuran besar (~220 MB, 1,4 juta baris). Aplikasi ini menggunakan **Streaming CSV Parser** di browser sehingga file besar tetap dapat dimuat dengan ringan.

### Cara 1 — Otomatis dari Folder Project (Direkomendasikan)
1. Unduh dataset dari Kaggle: `kaggle.com/datasets/asaniczka/amazon-products-dataset-2023-1-4m-products`
2. Ekstrak file `amazon_products.csv`.
3. Letakkan file tersebut ke dalam folder:
   ```text
   bst-produk/public/data/amazon_products.csv
   ```
4. Jalankan ulang atau refresh halaman web (`npm run dev`). Website otomatis mendeteksi `/data/amazon_products.csv` dan memuat seluruh baris valid (~1,39 juta produk) secara streaming.

### Cara 2 — Unggah Langsung di Browser
1. Buka website, klik tombol **Unggah CSV Kaggle** pada strip status di atas dashboard (atau buka menu **Dataset Kaggle & Panduan** di sidebar kiri).
2. Atur batas baris yang ingin dimuat (`10.000` – `500.000`, atau **Semua Baris (1,4 Juta+)**), lalu pilih file `amazon_products.csv` dari komputer Anda.
3. Anda juga dapat menekan **Muat dari public/data/** pada halaman Dataset jika ingin memuat ulang file `public/data/amazon_products.csv` dengan batas baris baru. Data diproses secara lokal di browser tanpa dikirim ke server mana pun.

### Cara 3 — Tanpa File Eksternal (Default)
Jika `public/data/amazon_products.csv` belum tersedia, aplikasi otomatis menjalankan **Dataset Sampel Amazon 2023 (Bawaan)** sebanyak 50.000 produk agar seluruh fitur pengujian, grafik, dan tabel langsung dapat digunakan.

## Menjalankan Aplikasi

```bash
npm install
npm run dev
```

