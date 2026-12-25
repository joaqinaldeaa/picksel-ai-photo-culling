# LAPORAN PKM-GFT

## PICKSEL — APLIKASI WEB PHOTO CULLING BERBANTUAN KECERDASAN ARTIFISIAL

**Kategori:** PKM-GFT (Gagasan Futuristik Terapan)
**Tahun:** 2026
**Bidang:** Rekayasa Teknologi Informasi dan Komunikasi

---

<!-- HALAMAN JUDUL (placeholder untuk format formal) -->

# HALAMAN JUDUL

**PKM-GFT PICKSEL**
**Aplikasi Web Photo Culling Berbantuan Kecerdasan Artifisial untuk Fotografer**

Logo Tim:

*(Tim PKM-GFT — Picksel)*

Ketua Anggota:
- Nama : ..................................................
- NIM  : ..................................................

Anggota:
- Nama : ..................................................
- NIM  : ..................................................

Institusi: ..................................................
Program Studi: ..................................................
Alamat: ..................................................

*(Isi data anggota pada titik-titik di atas sebelum dicetak.)*

---

# LEMBAR PENGESAHAN

Laporan ini berjudul "Picksel — Aplikasi Web Photo Culling Berbantuan Kecerdasan Artifisial" telah diperiksa dan disetujui untuk pengumpulan.

| Peran | Nama | Tanda Tangan |
|---|---|---|
| Ketua Tim | ........................ | ................ |
| Anggota | ........................ | ................ |
| Dosen Pengampu | ........................ | ................ |

Tanggal pengesahan: ......................

---

# DAFTAR ISI

1. RINGKASAN
2. BAB I PENDAHULUAN
   - 1.1 Latar Belakang
   - 1.2 Tujuan
   - 1.3 Manfaat
   - 1.4 Solusi yang Ditawarkan
3. BAB II GAGASAN
   - 2.1 Latar Belakang Fenomena Sosial dan Budaya
   - 2.2 Tawaran Solusi
   - 2.3 Pihak yang Dilibatkan
   - 2.4 Langkah Strategis Pelaksanaan
4. BAB III KESIMPULAN
5. DAFTAR PUSTAKA
6. LAMPIRAN

---

# RINGKASAN

Fotografer profesional menghasilkan 1.500–2.000 foto atau lebih dalam satu sesi pemotretan acara, mulai dari pernikahan hingga dokumentasi komersial. Seleksi foto (*photo culling*) dilakukan secara manual, satu per satu, sebelum tahap penyuntingan. Proses ini merupakan pekerjaan repetitif yang paling menyita waktu dalam alur kerja fotografer dan menjadi sumber kelelahan kognitif (*decision fatigue*), karena fotografer harus mengambil keputusan "simpan atau buang" ribuan kali dengan kriteria visual yang berulang: fokus atau blur, eksposur tepat atau tidak, subjek berada di posisi komposisi yang baik atau tidak.

Picksel adalah aplikasi web photo culling berbantuan kecerdasan artifisial yang menjawab permasalahan tersebut dengan pendekatan berbasis *computer vision* dan *machine learning* klasik. Sistem ini menganalisis setiap foto menggunakan 24 fitur visual terukur — meliputi ketajaman (variansi Laplacian, gradien Tenengrad, analisis frekuensi FFT), eksposur (statistik luminansi, clipping highlight/shadow), komposisi (posisi subjek relatif terhadap pusat bingkai), dan kualitas (estimasi noise, blok artefak kompresi) — kemudian mengklasifikasikan foto ke lima label kualitas: *blur*, *off_center*, *poor_quality*, *overexposed*, dan *underexposed*.

Model machine learning dilatih pada dataset KonIQ-10k (10.073 foto nyata, lebih dari 1,2 juta penilaian kualitas manusia, University of Konstanz, lisensi CC-BY 4.0) menggunakan algoritma Logistic Regression, Random Forest, HistGradientBoosting, dan SVM yang digabungkan dalam ensemble *soft-voting* multi-label. Pelatihan dilakukan di Google Colab dan menghasilkan akurasi 96,98% serta Macro-F1 89,60% pada himpunan uji terpisah (*held-out test set*) berisi 1.986 foto. Model Logistic Regression hasil pelatihan juga diserialisasi menjadi bobot JSON yang dijalankan langsung di dalam browser pengguna, sehingga aplikasi versi web yang di-deploy pada Vercel dapat melakukan analisis kualitas foto sepenuhnya di sisi klien tanpa mengunggah foto ke server eksternal.

Kata kunci: photo culling, computer vision, machine learning, image quality assessment, KonIQ-10k, aplikasi web.

---

# BAB I PENDAHULUAN

## 1.1 Latar Belakang

Kondisi dan permasalahan dalam proses pemilihan foto dijelaskan sebagai berikut.

Fotografer profesional dalam satu sesi pemotretan — misalnya acara pernikahan, dokumentasi event, atau sesi potret — menghasilkan jumlah foto yang sangat besar. Praktik umum di industri adalah mengambil banyak bidikan untuk satu momen yang sama (mode *burst*) agar tidak ada momen penting yang terlewat, lalu memilih satu foto terbaik dari setiap rangkaian. Akibatnya, satu acara pernikahan dapat menghasilkan 1.500–2.000 foto atau lebih yang seluruhnya harus ditinjau.

*Photo culling* adalah tahap menyaring foto yang layak dipertahankan sebelum masuk tahap penyuntingan (*editing*). Dalam praktik manual, fotografer membuka seluruh koleksi di perangkat lunak galeri, menilai setiap foto satu per satu, dan memberi tanda simpan/buang. Penilaian yang dilakukan sebenarnya bersifat teknis dan berulang: apakah foto *blur* (tidak fokus), apakah eksposur terlalu terang (*overexposed*) atau terlalu gelap (*underexposed*), apakah subjek berada jauh dari pusat komposisi, dan apakah kualitas keseluruhan foto rendah. Keputusan serupa diambil ribuan kali, sehingga muncul *decision fatigue*: konsistensi penilaian menurun setelah ratusan foto ditinjau, waktu penyelesaian pembayaran ke klien mundur, dan energi kreatif fotografer terkuras untuk pekerjaan yang sifatnya mekanis.

Permasalahan foto *blur*, tidak fokus, eksposur tidak tepat, dan kualitas visual lainnya tersebut pada dasarnya dapat dideteksi secara komputasional. Bidang *image quality assessment* (IQA) telah lama menetapkan bahwa ketajaman, eksposur, noise, dan komposisi dapat diukur dari piksel gambar itu sendiri tanpa memerlukan foto referensi (IQA *no-reference*). Dataset publik KonIQ-10k menyediakan 10.073 foto nyata dengan lebih dari 1,2 juta penilaian kualitas manusia, sehingga memungkinkan model pembelajaran mesin belajar memetakan fitur visual terukur menuju label kualitas yang bermakna. Sementara itu, perkembangan WebAssembly, IndexedDB, dan API *File System Access* pada peramban modern memungkinkan pemrosesan citra berskala koleksi terjadi sepenuhnya di perangkat pengguna.

Peluang pemanfaatan AI dan computer vision inilah yang mendasari pengembangan Picksel. Picksel AI Photo Culling dikembangkan sebagai aplikasi web yang mengotomasi penilaian teknis kualitas foto: setiap foto dianalisis 24 fitur visual, diklasifikasikan ke lima label kualitas, dikelompokkan ke rangkaian *burst* yang saling mirip, dan diberi rekomendasi simpan/periksa/eliminasi. Fotografer tetap memegang kendali akhir — seluruh rekomendasi dapat dibatalkan satu per satu. Dengan demikian Picksel tidak menggantikan judgment artistik fotografer, melainkan mengambil alih pekerjaan mekanis yang melelahkannya.

## 1.2 Tujuan

Tujuan pengembangan aplikasi dari sisi teknologi adalah membangun sistem klasifikasi multi-label kualitas foto yang akurat dan dapat dijalankan pada dua kanal: model ensemble di backend lokal (FastAPI, scikit-learn) dan model Logistic Regression yang diserialisasi ke JSON untuk berjalan langsung di browser. Model harus dilatih dari dataset publik yang terdokumentasi (KonIQ-10k), dievaluasi pada himpunan uji terpisah, dan seluruh angka evaluasinya dapat direproduksi dari notebook Colab yang bersifat publik.

Dari sisi efisiensi pekerjaan fotografer, tujuannya adalah memangkas waktu tahap *culling* dari berjam-jam peninjauan manual menjadi proses analisis otomatis yang diselesaikan dalam hitungan menit, dengan pengelompokan otomatis rangkaian *burst* sehingga fotografer cukup meninjau perwakilan terbaik dari tiap rangkaian, bukan setiap bidikan.

Dari sisi pemanfaatan AI, tujuannya adalah menerapkan pembelajaran mesin klasik multi-label (Logistic Regression, Random Forest, HistGradientBoosting, SVM, ensemble *soft-voting*) di atas 24 fitur *computer vision* terukur — bukan model kotak hitam — sehingga setiap keputusan model dapat dijelaskan kembali kepada pengguna melalui fitur-fitur yang menjadi dasar penilaian.

Dari sisi pengembangan solusi digital, tujuannya adalah menghasilkan aplikasi web yang berjalan sepenuhnya di sisi klien untuk menjaga privasi foto klien, mendukung ekspor hasil seleksi non-destruktif (sidecar `.xmp`, CSV, arsip ZIP), serta menyediakan dokumentasi teknis dan akademik yang lengkap sehingga proyek dapat diaudit dan dikembangkan lebih lanjut.

## 1.3 Manfaat

Bagi fotografer profesional, Picksel menghemat waktu seleksi dan mengurangi kelelahan kognitif; rekomendasi AI bersifat advisory sehingga kendali artistik tetap sepenuhnya milik fotografer.

Bagi fotografer pemula, Picksel berfungsi sebagai alat bantu belajar: setiap rekomendasi disertai penjelasan fitur teknis yang mendasarinya (nilai ketajaman, eksposur, posisi subjek), sehingga pemula belajar mengenali *blur*, *overexposure*, dan komposisi lewat contoh nyata di foto mereka sendiri.

Bagi studio fotografi, Picksel menekan biaya waktu per proyek dan mempercepat siklus pengiriman ke klien; sifat analisis lokal di perangkat menjaga kerahasiaan foto klien yang sering kali sensitif.

Bagi industri kreatif, Picksel memperlihatkan pola penerapan AI yang "mengangkat pekerjaan mekanis, bukan menggantikan judgment kreatif" — pola yang dapat direplikasi ke disiplin kreatif lain yang menghadapi volume berkas serupa.

Bagi pengembang teknologi dan pendidikan, repositori Picksel terbuka dan berisi pipeline ML lengkap (dataset → fitur → pelatihan → evaluasi → integrasi aplikasi) yang dapat dipelajari, dikritik, dan direproduksi; notebook Colab publik memungkinkan mahasiswa lain menjalankan ulang seluruh pelatihan tanpa infrastruktur khusus.

## 1.4 Solusi yang Ditawarkan

Picksel menyelesaikan permasalahan culling dengan cara kerja berikut, yang seluruhnya telah terimplementasi dalam aplikasi.

Pengguna membuka situs web, memulai sesi, lalu mengunggah koleksi foto — melalui tombol pilih berkas, seret-lepas, atau *Zero-Copy Folder Import* (API `showDirectoryPicker` di Chrome/Edge yang membaca foto langsung dari folder tanpa menyalinnya ke memori ganda). Sebelum analisis, pengguna mengatur *preset* jenis pemotretan (wedding, portrait, event low-light, sports, architecture), mode culling (otomatis/dibantu), dan tingkat keketatan (lenient/balanced/strict) yang menyesuaikan ambang keputusan model.

Sistem kemudian memvalidasi tiap berkas (format, ukuran), membaca metadata EXIF (termasuk `DateTimeOriginal` untuk pengelompokan waktu), membuat *thumbnail* ringan, dan menghitung 24 fitur visual per foto: lima fitur ketajaman (termasuk variansi Laplacian dan gradien Tenengrad), sembilan fitur eksposur (statistik luminansi, persentil, clipping), enam fitur komposisi (termasuk offset subjek terhadap pusat bingkai, didukung deteksi wajah), dan empat fitur kualitas (termasuk estimasi noise dan deteksi blok kompresi). Model AI — Logistic Regression pada mode browser, ensemble multi-model pada mode backend lokal — menghasilkan probabilitas untuk lima label kualitas; probabilitas dibandingkan terhadap ambang per-label, menghasilkan bendera `blur`, `off_center`, `poor_quality`, `overexposed`, `underexposed` beserta skor kualitas keseluruhan.

Foto yang sejenis dikelompokkan menjadi rangkaian *burst* memakai *perceptual hash* dHash 64-bit plus selisih waktu EXIF; dari tiap rangkaian dipilih otomatis satu frame terbaik. Hasil analisis ditampilkan sebagai antarmuka tinjauan: kontak lembar (*contact sheet*) berkategori Simpan/Periksa/Eliminasi, panel detail per foto dengan skor dan alasan bendera, serta perbandingan foto berdampingan. Pengguna dapat membalikkan rekomendasi apa pun (override satu foto maupun massal), memfilter hasil menurut kategori, lalu mengekspor hasil seleksi sebagai sidecar `.xmp` untuk Lightroom/Capture One, CSV, atau arsip ZIP berisi foto terpilih. Seluruh sesi tersimpan di IndexedDB (mode browser) atau SQLite (mode backend lokal) sehingga analisis tidak hilang saat halaman dimuat ulang.

Fitur tambahan yang telah tersedia: deteksi wajah dan mata tertutup (blink) memakai MediaPipe Face Landmarker (478 landmark 3D) yang berjalan di browser, sesi demo bawaan untuk mencoba aplikasi tanpa foto sendiri, serta halaman `/ethics` yang menjelaskan sumber dataset dan batasan model kepada pengguna akhir.

---

# BAB II GAGASAN

## 2.1 Latar Belakang Fenomena Sosial dan Budaya

Fenomena sosial dan budaya yang mendasari gagasan ini berakar pada transformasi fotografi dari medium langka menjadi medium melimpah.

Perkembangan industri fotografi digital mengubah ekonomi bidikan. Pada era film, tiap eksposur berbiaya nyata (belanja film dan cetak), sehingga fotografer menembak hemat dan menyeleksi sejak momen pemotretan. Sensor digital dan penyimpanan murah membalik keadaan: biaya marginal satu bidikan mendekati nol, dan kapasitas memori ratusan gigabyte memungkinkan ribuan foto per acara. Meningkatnya penggunaan kamera digital dan smartphone memperluas fenomena ini ke lapisan pengguna yang jauh lebih luas daripada fotografer profesional saja: setiap perjalanan, acara keluarga, dan kegiatan komersial kini menghasilkan arsip foto berskala ratusan hingga ribuan berkas.

Kebutuhan dokumentasi dalam acara, pernikahan, perjalanan, dan kegiatan komersial menjadikan kelengkapan hasil dokumentasi sebagai standar layanan. Klien pernikahan mengharapkan tidak ada momen penting yang terlewat, yang secara praktis dipenuhi dengan menembak berlebih lalu menyaring setelahnya. Karena itu meningkatnya jumlah foto dalam satu sesi pemotretan bukan efek samping yang bisa dihilangkan, melainkan konsekuensi langsung dari standar layanan yang tumbuh.

Kebutuhan workflow yang lebih efisien dalam industri kreatif muncul karena tahap seleksi kini menjadi hambatan nyata pada rantai nilai. Fotografer menghabiskan berjam-jam pada pekerjaan yang tidak bernilai jual langsung, menunda pengiriman ke klien dan menumpuk pekerjaan antarproyek. Sementara itu, perangkat lunak culling komersial yang ada umumnya berlangganan bulanan dan sebagian memproses foto di cloud, sehingga menimbulkan kekhawatiran privasi atas foto klien dan ketergantungan pada koneksi.

Transformasi pekerjaan kreatif melalui teknologi AI memberikan peluang untuk membalik kondisi tersebut: penilaian teknis yang repetitif diserahkan ke mesin, sementara keputusan artistik tetap milik manusia. Fenomena ini sejalan dengan pergeseran umum pekerjaan kreatif — AI menyusun draf, manusia menyunting dan memutuskan. Picksel menerapkan pola yang sama pada fotografi: mesin menilai ketajaman, eksposur, dan komposisi; fotografer memutuskan nuansa dan gaya.

## 2.2 Tawaran Solusi

Konsep aplikasi. Picksel adalah aplikasi web untuk seleksi foto berbantuan AI yang berjalan di peramban pengguna. Aplikasi terdiri atas dua lapis: situs publik multi-halaman yang menjelaskan produk, etika, dan cara kerja; dan ruang kerja `/workspace` tempat seluruh proses culling terjadi dalam satu halaman empat tab (unggah, progres analisis, tinjauan, ekspor).

Cara kerja aplikasi. Alurnya linier: mulai sesi → atur preset pemotretan → unggah koleksi foto → sistem mengekstraksi 24 fitur visual dan metadata EXIF per foto → model mengklasifikasikan lima label kualitas → foto dikelompokkan per rangkaian burst → rekomendasi simpan/periksa/eliminasi ditampilkan → pengguna meninjau, membalikkan rekomendasi bila perlu → ekspor hasil ke sidecar XMP/CSV/ZIP. Detail teknis tiap tahap didokumentasikan pada `docs/AI_ALGORITHM_AND_WORKFLOW.md` dan `docs/SYSTEM_ARCHITECTURE.md`.

Fitur utama: (1) analisis teknis multi-label lima label kualitas dari 24 fitur CV; (2) pengelompokan burst/duplikat via dHash 64-bit + EXIF; (3) deteksi wajah dan blink via MediaPipe; (4) override penuh per foto maupun massal; (5) preset jenis pemotretan dan tingkat keketatan; (6) ekspor non-destruktif XMP/CSV/ZIP; (7) persistensi sesi IndexedDB/SQLite; (8) sesi demo bawaan; (9) halaman etika transparan.

Teknologi yang digunakan: frontend Next.js 15 (App Router, TypeScript, Tailwind CSS) dengan engine CV browser (TypeScript) dan MediaPipe; backend lokal FastAPI (Python) dengan scikit-learn untuk inference model ensemble; pipeline ML Python (OpenCV, scikit-learn) yang dilatih di Google Colab; deployment frontend di Vercel. Model Logistic Regression diserialisasi ke JSON (`ml/models/browser_model_weights.json`) dan dimuat di browser, sementara `best_model.joblib` (ensemble) dipakai backend lokal. Backend FastAPI tidak di-host: ia berjalan lokal di komputer pengguna (localhost:8000) sebagai kanal analisis alternatif.

Implementasi Artificial Intelligence. Model dikembangkan melalui pipeline lima tahap: persiapan dataset KonIQ-10k (10.073 foto, metadata DaRUS), derivasi lima label kualitas dari kuantil populasi penuh, ekstraksi 24 fitur CV, pelatihan lima kandidat model multi-label (Logistic Regression, Random Forest, HistGradientBoosting, SVM RBF, dan ensemble soft-voting rata-rata probabilitas), serta evaluasi dan penyimpanan artefak. Split data memakai GroupShuffleSplit berbasis klaster semantik `deep_feature` (seed 42) sehingga foto serupa tidak pernah terbelah antar himpunan latih/validasi/uji — mencegah kebocoran data. Hasil pada himpunan uji 1.986 foto: akurasi keseluruhan 96,98%, Macro-F1 89,60%, exact-match 85,65%.

Perbedaan proses manual dengan proses menggunakan Picksel. Manual: fotografer meninjau ribuan foto satu per satu selama berjam-jam, konsistensi menurun karena kelelahan, kriteria teknis diterapkan tidak merata antar jam kerja. Dengan Picksel: mesin menilai seluruh koleksi dalam hitungan menit dengan kriteria identik pada foto pertama dan foto ke-2000, mengelompokkan burst sehingga fotografer cukup meninjau perwakilan terbaik, dan menyajikan alasan tiap rekomendasi; fotografer menghabiskan waktunya hanya pada foto yang benar-benar meragukan.

Potensi pengembangan di masa depan. Arah pengembangan yang telah teridentifikasi namun belum diimplementasikan: porting penuh engine ensemble ke WebAssembly agar kanal browser memakai model terbaik; dukungan format RAW; pelatihan ulang dengan dataset fotografi profesional di luar KonIQ-10k untuk memperkuat label `poor_quality` (F1 60,85%, kelas terlemah); integrasi ekspor langsung ke perangkat lunak penyuntingan; analisis estetika komposisi tingkat lanjut; dan mode kolaborasi tim studio. Seluruh butir ini berstatus rencana dan tidak diklaim sebagai fitur yang sudah tersedia.

## 2.3 Pihak yang Dilibatkan

Fotografer (profesional dan pemula) adalah pengguna utama dan sumber kebutuhan; mereka yang menentukan apakah rekomendasi sistem berguna dalam alur kerja nyata, serta pemegang kendali akhir atas setiap keputusan seleksi.

Studio fotografi adalah konteks penerapan organisasional: manfaat efisiensi waktu dan jaminan privasi foto klien dievaluasi pada skala banyak proyek.

Pengembang perangkat lunak (frontend/backend) membangun antarmuka, engine CV browser, API lokal, dan lapisan persistensi; keputusan arsitektur dual-engine (browser vs backend lokal) merupakan hasil kerja peran ini.

Pengembang AI/ML merancang derivasi label, memilih dan melatih kandidat model, menyetel ambang per-label, dan memvalidasi metrik; seluruh proses ini tereksekusi di notebook Colab publik.

Pengguna aplikasi secara umum (termasuk pengguna non-profesional yang mengarsip foto pribadi) memanfaatkan mode browser yang tidak memerlukan instalasi.

Institusi pendidikan berperan sebagai lingkungan pengembangan dan evaluasi akademik: proyek ini disusun sebagai karya kuliah kecerdasan artifisial dengan tuntutan pelatihan model sungguhan, dataset terverifikasi, dan metrik yang dapat direproduksi.

Industri kreatif adalah pihak penerima dampak jangka panjang: pola "AI menangani penilaian mekanis, manusia memutuskan artistik" yang dimodelkan Picksel dapat diadopsi disiplin kreatif lain yang menghadapi volume aset serupa.

## 2.4 Langkah Strategis Pelaksanaan

Tahapan berikut disesuaikan dengan proses pengembangan yang benar-benar terjadi. Status tiap tahap dinyatakan secara jujur.

1. Identifikasi masalah — **telah dilaksanakan.** Perumusan masalah culling manual: volume foto per sesi, repetisi kriteria teknis, kelelahan kognitif. Output: spesifikasi kebutuhan aplikasi.
2. Studi literatur dan penelitian — **telah dilaksanakan.** Kajian *image quality assessment* tanpa referensi, dataset KonIQ-10k (Hosu et al., 2020), metode estimasi noise (Immerkaer, 1996), dan praktik culling otomatis industri.
3. Pengumpulan dataset — **telah dilaksanakan.** Metadata KonIQ-10k (10.073 foto, DaRUS DOI 10.18419/DARUS-2435, lisensi CC-BY 4.0) diunduh dan diverifikasi; seluruh populasi dataset digunakan tanpa sampling.
4. Preprocessing data — **telah dilaksanakan.** Pembersihan metadata, validasi berkas, normalisasi ukuran untuk ekstraksi fitur, dan derivasi lima label kualitas dari kuantil populasi penuh (blur, off_center, poor_quality, overexposed, underexposed).
5. Pengembangan dan training model AI — **telah dilaksanakan.** Ekstraksi 24 fitur CV; pelatihan lima kandidat model multi-label; tuning ambang per-label pada himpunan validasi; seleksi ensemble soft-voting sebagai model terbaik; eksekusi di Google Colab; penyimpanan artefak model (joblib, bobot JSON browser, laporan evaluasi JSON).
6. Pengembangan backend — **telah dilaksanakan.** FastAPI lokal dengan endpoint sesi/ingest/analisis/grup/keputusan/ekspor, penyimpanan SQLite WAL, dan pengujian API termasuk benchmark 500 foto.
7. Pengembangan frontend — **telah dilaksanakan.** Situs publik multi-halaman dan ruang kerja `/workspace` empat tab; engine CV browser; integrasi MediaPipe; animasi dan sistem desain Atomic Age.
8. Integrasi model AI dengan aplikasi — **telah dilaksanakan.** Dua kanal inference: bobot LR JSON dimuat di browser (mode browser) dan `best_model.joblib` dimuat backend FastAPI (mode backend lokal); hasil prediksi menggerakkan UI rekomendasi dan export.
9. Pengujian sistem — **telah dilaksanakan.** Uji API backend (pytest), benchmark latensi 500 foto, pemeriksaan tipe/lint frontend, dan verifikasi fitur pada aplikasi live.
10. Deployment aplikasi — **telah dilaksanakan untuk frontend.** Situs live di Vercel (https://picksel-tau.vercel.app/). Backend FastAPI tidak di-host secara publik dan dirancang berjalan lokal; aplikasi tetap fungsional penuh pada mode browser.
11. Evaluasi dan pengembangan lanjutan — **berjalan.** Evaluasi model selesai dengan metrik terdokumentasi; pengembangan lanjutan (port ensemble ke WASM, dukungan RAW, penguatan label poor_quality) berstatus rencana.

---

# BAB III KESIMPULAN

Kesimpulan dari gagasan Picksel adalah bahwa tahap paling melelahkan dalam alur kerja fotografi — seleksi teknis ribuan foto — dapat diserahkan kepada sistem kecerdasan artifisial yang transparan, privat, dan tetap menempatkan manusia sebagai pengambil keputusan akhir. Gagasan ini tidak berhenti pada konsep: ia telah diwujudkan menjadi aplikasi web yang berfungsi, dengan model machine learning yang dilatih dari dataset penelitian publik dan dievaluasi dengan metrik yang dapat direproduksi publik.

Solusi yang ditawarkan terhadap permasalahan berupa analisis 24 fitur computer vision per foto, klasifikasi multi-label lima label kualitas oleh ensemble model machine learning, pengelompokan otomatis rangkaian burst, antarmuka tinjauan dengan override penuh, dan ekspor non-destruktif — seluruhnya berjalan di perangkat pengguna sehingga foto klien tidak pernah meninggalkan komputer fotografer.

Potensi implementasi terdekat adalah adoption oleh fotografer tunggal dan studio kecil-menengah yang volume pemotretannya tinggi namun belum mampu atau belum bersedia membayar langganan culling cloud. Basis teknologi web-only juga membuat Picksel dapat langsung dicoba tanpa instalasi, memperluas populasi pengguna ke fotografer pemula dan pengguna arsip pribadi.

Dampak yang diharapkan meliputi penghematan waktu seleksi dari jam menjadi menit, konsistensi kriteria teknis antar foto dan antar proyek, penurunan kelelahan kognitif fotografer, percepatan siklus pengiriman hasil ke klien, serta terbangunnya kepercayaan karena privasi foto dijaga dan setiap rekomendasi dapat dijelaskan alasan fiturnya.

Peluang pengembangan jangka panjang mencakup porting engine ensemble penuh ke WebAssembly, dukungan format RAW, perluasan dataset pelatihan untuk memperkuat label kualitas estetik, integrasi langsung dengan perangkat lunak penyuntingan, analisis komposisi tingkat lanjut, dan pola kolaborasi tim studio. Dengan fondasi arsitektur dual-engine yang sudah ada, jalur-jalur tersebut terbuka tanpa perombakan menyeluruh.

---

# DAFTAR PUSTAKA

Hosu, V., Lin, H., Sziranyi, T., & Saupe, D. (2020). KonIQ-10k: An ecologically valid database for deep learning of blind image quality assessment. *IEEE Transactions on Image Processing*, 29, 4041–4056. https://doi.org/10.1109/TIP.2020.2967829

Immerkaer, J. (1996). Fast noise variance estimation. *Computer Vision and Image Understanding*, 64(2), 300–302. https://doi.org/10.1006/cviu.1996.0026

Pedregosa, F., Varoquaux, G., Gramfort, A., Michel, V., Thirion, B., Grisel, O., Blondel, M., Prettenhofer, P., Weiss, R., Dubourg, V., Vanderplas, J., Passos, A., Cournapeau, D., Brucher, M., Perrot, M., & Duchesnay, É. (2011). Scikit-learn: Machine learning in Python. *Journal of Machine Learning Research*, 12, 2825–2830.

Ponomarenko, N., Jin, L., Ieremeiev, O., Lukin, V., Egiazarian, K., Astola, J., Vozel, B., & Chehdi, K. (2015). Image database TID2013: Peculiarities, results and perspectives. *Signal Processing: Image Communication*, 30, 57–77. https://doi.org/10.1016/j.image.2014.10.009

Google AI Edge. (2024). *MediaPipe Face Landmarker*. Google. https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker

DaRUS — Datenrepositorium der Universität Stuttgart. (2020). *KonIQ-10k dataset archive*. University of Stuttgart. https://doi.org/10.18419/DARUS-2435

Vercel Inc. (2024). *Next.js documentation — App Router*. https://nextjs.org/docs

---

# LAMPIRAN

## Lampiran A — Tautan Proyek

- Repositori source code: https://github.com/joaqinaldeaa/picksel-ai-photo-culling
- Notebook pelatihan AI (Google Colab, publik): https://colab.research.google.com/drive/12Q553DNadwHNBM_4hMfrsBGzrZP9i-1q?usp=sharing
- Aplikasi live: https://picksel-tau.vercel.app/

## Lampiran B — Dokumentasi Pendukung dalam Repositori

- `README.md` — ringkasan proyek, tautan enam sumber daya utama, panduan menjalankan
- `docs/DATASET_AND_TRAINING_REPORT.md` — laporan dataset, pelatihan, algoritma
- `docs/AI_ALGORITHM_AND_WORKFLOW.md` — alur algoritma AI lengkap dengan diagram Mermaid
- `docs/SYSTEM_ARCHITECTURE.md` — arsitektur sistem dan pipeline deployment
- `docs/design/UI_UX_DESIGN_PROCESS.md` — proses desain UI/UX dengan artefak Lo-Fi dan Hi-Fi
- `docs/HOW_PICKSEL_WORKS.md` — penjelasan cara kerja aplikasi dalam dua versi (sederhana dan teknis)
- `docs/INSTRUCTION_MANUAL.md` — panduan penggunaan aplikasi
- `docs/FORM_OF_CONTRIBUTORSHIP.md` — formulir kontribusi anggota tim
- `docs/PRESENTATION_SCRIPT.md` — materi dan naskah presentasi
- `docs/submission/AI_USE_DECLARATION.md` — deklarasi penggunaan AI dalam pengerjaan proyek

## Lampiran C — Tabel Status Komponen

| Komponen | Status | Bukti | Catatan |
|---|---|---|---|
| Frontend | Verified | `frontend/src/app/`, build produksi lolos; situs live https://picksel-tau.vercel.app/ | Next.js 15, App Router, TypeScript |
| Backend | Verified (lokal) | `backend/app/main.py`, `backend/tests/test_api.py` | FastAPI berjalan lokal; tidak di-host publik |
| Model AI | Verified | `ml/models/best_model.joblib`, `ml/models/browser_model_weights.json`, `ml/models/model_metadata.json` | Ensemble multi-label + LR browser engine |
| Dataset | Verified | KonIQ-10k, DaRUS DOI 10.18419/DARUS-2435 | 10.073 foto, CC-BY 4.0 |
| Training | Verified | Notebook Colab publik; artefak JSON/model tersimpan di repo | Split 6.344/1.743/1.986, seed 42 |
| Deployment | Verified (frontend) | https://picksel-tau.vercel.app/ | Backend sengaja lokal |

## Lampiran D — Ringkasan Metrik Evaluasi Model

Sumber angka: eksekusi notebook Colab pada seluruh populasi KonIQ-10k (run 10.073 foto; himpunan uji 1.986 foto). Artefak JSON di repositori (`evaluation_report.json`, `training_summary.json`) berasal dari run pilot 2.000 foto yang mendahului run penuh; angka run 10k yang dilaporkan di dokumen ini bersifat authoritative, dan hubungan kedua run dijelaskan pada laporan dataset (`docs/DATASET_AND_TRAINING_REPORT.md`).

| Metrik (test 1.986 foto) | Nilai |
|---|---:|
| Overall accuracy | 96,98% |
| Macro-F1 | 89,60% |
| Exact-match accuracy | 85,65% |

F1 per label: underexposed 99,30%, off_center 98,85%, overexposed 95,57%, blur 93,44%, poor_quality 60,85%.
