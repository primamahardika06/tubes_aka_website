# 🌳 BST Produk — Analisis Traversal Binary Search Tree pada Dataset Amazon 2023

Dashboard web untuk membandingkan performa algoritma traversal **Binary Search Tree (BST)** secara **Iteratif** (stack eksplisit) dan **Rekursif** (call stack) pada data produk Amazon 2023. BST disusun berdasarkan **harga produk**, lalu dilakukan pencarian rentang harga dengan traversal **Preorder**, **Inorder**, atau **Postorder**. Waktu eksekusi diukur langsung di browser dan ditampilkan dalam grafik serta tabel perbandingan.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)

## ✨ Fitur

- **Tiga metode eksekusi**: Iteratif, Rekursif, atau Keduanya (untuk dibandingkan langsung).
- **Tiga jenis traversal**: Preorder (Root → Left → Right), Inorder (Left → Root → Right, hasil terurut harga), dan Postorder (Left → Right → Root).
- **Pencarian rentang harga** `[min, max]` dalam dolar pada BST yang sudah dibangun.
- **Benchmark multi-ukuran input** (default `n` = 1.000, 2.500, 5.000, 10.000, 25.000, 50.000) dengan warm-up dan pengulangan adaptif agar hasil stabil.
- **Grafik running time** dan **tabel perbandingan** (waktu iteratif, waktu rekursif, dan rasio).
- **Tabel hasil produk** dengan pencarian (judul / ASIN / kategori) dan paginasi.
- **Statistik pohon**: jumlah simpul dan kedalaman.
- **Dataset fleksibel**: dataset sampel bawaan, CSV otomatis dari folder project, atau unggah CSV langsung di browser (streaming, file >200 MB tetap aman).

## 🧠 Konsep Singkat

| Aspek | Iteratif | Rekursif |
| --- | --- | --- |
| Mekanisme | Stack eksplisit (`Array`) | Call stack fungsi |
| Kompleksitas waktu | O(n) | O(n) |
| Kompleksitas ruang | O(h) | O(h) |

`h` adalah tinggi pohon. Harga kembar ditangani dengan kunci pembanding sekunder (`tieKey`), dan proses insert dibuat iteratif agar tidak terjadi stack overflow saat membangun pohon yang dalam.

## 🛠️ Tech Stack

- [React](https://react.dev/) 19
- [Vite](https://vite.dev/) 8 + `@vitejs/plugin-react`
- [oxlint](https://oxc.rs/docs/guide/usage/linter) untuk linting
- Tanpa library chart eksternal (grafik dibuat dengan SVG sendiri)

## 🚀 Memulai

### Prasyarat

- [Node.js](https://nodejs.org/) (disarankan versi LTS terbaru) dan npm

### Instalasi & menjalankan

```bash
# 1. Clone repo
git clone https://github.com/commitrahh/bst-produk.git
cd bst-produk

# 2. Pasang dependensi
npm install

# 3. Jalankan dev server
npm run dev
```

Buka alamat yang tampil di terminal (biasanya `http://localhost:5173`).

### Script yang tersedia

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan dev server |
| `npm run build` | Build produksi ke folder `dist/` |
| `npm run preview` | Menjalankan hasil build secara lokal |
| `npm run lint` | Linting dengan oxlint |

## 📦 Dataset

Dataset asli: [Amazon Products Dataset 2023 (1.4M Products)](https://www.kaggle.com/datasets/asaniczka/amazon-products-dataset-2023-1-4m-products) di Kaggle (~220 MB, ±1,4 juta baris). Aplikasi membacanya dengan **streaming CSV parser** sehingga file besar tidak membebani browser.

Kolom wajib: `title` dan `price`. Kolom lain (`asin`, `stars`, `listPrice`, `category`, dll.) dipetakan secara fleksibel bila tersedia.

**Cara 1 — Otomatis dari folder project (direkomendasikan)**

1. Unduh dataset dari Kaggle dan ekstrak `amazon_products.csv`.
2. Letakkan di `public/data/amazon_products.csv`.
3. Jalankan/refresh aplikasi. File terdeteksi otomatis dan hingga **50.000 baris pertama** dimuat.

**Cara 2 — Unggah langsung di browser**

1. Klik **Unggah CSV Kaggle** pada strip status dashboard, atau buka menu **Dataset Kaggle & Panduan** di sidebar.
2. Atur batas baris (10.000 – 100.000), lalu pilih file CSV. Data diproses lokal di browser dan tidak dikirim ke server mana pun.

**Cara 3 — Dataset sampel bawaan (default)**

Bila tidak ada CSV, aplikasi membuat **50.000 produk sampel** secara deterministik (harga ±$4,99 – $349,99) sehingga semua fitur langsung bisa dicoba.

> 💡 File CSV Kaggle berukuran besar. Sebaiknya jangan di-commit ke Git; tambahkan `public/data/*.csv` ke `.gitignore`.

## 📁 Struktur Project

```text
bst-produk/
├── public/
│   └── data/              # Tempat meletakkan amazon_products.csv
├── src/
│   ├── lib/
│   │   ├── bst.js         # Insert BST berdasarkan harga + traversal Preorder/Inorder/Postorder (iteratif & rekursif)
│   │   ├── benchmark.js   # Pengukuran waktu (ms) & suite perbandingan multi-n
│   │   └── dataset.js     # Streaming parser CSV + generator dataset sampel
│   ├── components/
│   │   ├── FormPencarian.jsx  # Konfigurasi metode, jumlah produk (n), rentang harga
│   │   ├── GrafikWaktu.jsx    # Grafik running time
│   │   ├── TabelWaktu.jsx     # Tabel perbandingan waktu per ukuran input
│   │   ├── TabelProduk.jsx    # Daftar produk hasil traversal
│   │   └── Icons.jsx          # Ikon SVG
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── index.html
├── vite.config.js
└── package.json
```

## 🧪 Cara Membaca Hasil

- **Rasio** pada tabel perbandingan menunjukkan perbandingan waktu antara kedua metode pada ukuran `n` yang sama.
- Waktu adalah rata-rata dari beberapa pengulangan setelah warm-up JIT, sehingga bisa sedikit bervariasi antar-eksekusi tergantung browser dan perangkat.
- Karena input berupa data harga acak, bentuk pohon (dan kedalamannya) memengaruhi penggunaan stack.

## 👥 Author

| Nama | GitHub |
| --- | --- |
| Muhammad Ihsan Aidil Fitrah | [commitrahh](https://github.com/commitrahh) |
| I Dewa Made Prima Mahardika | [primamahardika06](https://github.com/primamahardika06) |
| Aminur Rochman | [rhcmnn](https://github.com/rhcmnn) |

Mahasiswa S1 Informatika, Telkom University.

## 📄 Lisensi

Proyek ini dibuat untuk keperluan akademik. Tambahkan berkas `LICENSE` bila ingin menentukan lisensi tertentu.
