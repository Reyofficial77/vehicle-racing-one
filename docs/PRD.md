# Vehicle Racing 1 — Product Requirements Document (PRD)

> **Versi:** 1.0  
> **Tanggal:** 25 Desember 2026  
> **Status:** Baseline perencanaan — siap menjadi acuan implementasi bertahap  
> **Jenis produk:** Game balap 3D berbasis browser, single-player dan online multiplayer  
> **Bahasa dokumen:** Indonesia

---

## Daftar Isi

1. [Ringkasan Produk](#1-ringkasan-produk)
2. [Visi, Tujuan, dan Prinsip Produk](#2-visi-tujuan-dan-prinsip-produk)
3. [Target Platform dan Pengguna](#3-target-platform-dan-pengguna)
4. [Batas Pemain dan Mode Permainan](#4-batas-pemain-dan-mode-permainan)
5. [Core Gameplay dan Race Flow](#5-core-gameplay-dan-race-flow)
6. [Kendaraan, Kategori, dan Garage](#6-kendaraan-kategori-dan-garage)
7. [Map dan Lingkungan](#7-map-dan-lingkungan)
8. [Cuaca dan Siklus Siang-Malam](#8-cuaca-dan-siklus-siang-malam)
9. [Physics, Damage, Nitro, dan Respawn](#9-physics-damage-nitro-dan-respawn)
10. [AI Opponent](#10-ai-opponent)
11. [Kontrol dan Kamera](#11-kontrol-dan-kamera)
12. [UI, HUD, dan Pengalaman Pengguna](#12-ui-hud-dan-pengalaman-pengguna)
13. [Guest Identity dan Profil Pemain](#13-guest-identity-dan-profil-pemain)
14. [Progression, Economy, dan Reward](#14-progression-economy-dan-reward)
15. [Leaderboard dan Multiplayer Rating](#15-leaderboard-dan-multiplayer-rating)
16. [Audio](#16-audio)
17. [Asset Pipeline dan 3D Modeling](#17-asset-pipeline-dan-3d-modeling)
18. [Technical Specifications](#18-technical-specifications)
19. [Arsitektur Sistem dan Data](#19-arsitektur-sistem-dan-data)
20. [Security dan Anti-Cheat](#20-security-dan-anti-cheat)
21. [Performance dan Optimasi](#21-performance-dan-optimasi)
22. [Testing Strategy dan Quality Assurance](#22-testing-strategy-dan-quality-assurance)
23. [Deployment dan Operasional](#23-deployment-dan-operasional)
24. [Roadmap Pengembangan](#24-roadmap-pengembangan)
25. [Acceptance Criteria](#25-acceptance-criteria)
26. [Risiko dan Mitigasi](#26-risiko-dan-mitigasi)
27. [Keputusan Final dan Hal yang Masih Perlu Dituning](#27-keputusan-final-dan-hal-yang-masih-perlu-dituning)
28. [Referensi Teknis](#28-referensi-teknis)

---

## 1. Ringkasan Produk

**Vehicle Racing 1** adalah game balap kendaraan 3D berbasis browser dengan pengalaman simulasi yang mudah diakses. Pemain dapat mengendarai tiga kategori kendaraan — Motor, Mobil, dan Bajaj — dalam lintasan dengan karakter lingkungan yang berbeda. Game menyediakan Single Player, Online Multiplayer, Circuit Race, dan Time Trial.

Game menggunakan rendering 3D berbasis Three.js dan simulasi fisika berbasis Rapier 3D. Frontend dan backend aplikasi direncanakan berjalan di Vercel. Fitur realtime multiplayer menggunakan WebSocket pada Vercel Functions, dengan penyimpanan bersama eksternal untuk state room/presence/pub-sub dan PostgreSQL untuk data persisten.

### 1.1 Keputusan Produk yang Sudah Ditetapkan

| Area | Keputusan |
|---|---|
| Nama produk | Vehicle Racing 1 |
| Genre | 3D racing simulation, semi-realistic dan accessible |
| Platform | Browser desktop dan mobile |
| Gameplay | Single Player dan Online Multiplayer |
| Kategori kendaraan | Motor, Mobil, Bajaj |
| Kamera | Third-person chase camera |
| Kontrol | Keyboard, touchscreen, dan gamepad; dapat di-remap |
| Identitas pemain | Guest only; tidak ada registrasi/login pada versi awal |
| Mode balapan | Circuit Race dan Time Trial |
| Map awal | Desert, Cliff, Forest, City |
| Cuaca | Random Dynamic Weather, semua jenis cuaca dapat muncul pada semua map |
| Waktu | Dynamic day/night |
| Nitro | Energi terbatas, mengonsumsi energi saat digunakan dan mengisi ulang saat tidak digunakan |
| Durability 0 | Kendaraan tetap dapat bergerak dengan performa sangat berkurang |
| Respawn | Checkpoint terakhir |
| Asset | Hybrid: aset penting/custom dibuat khusus; aset umum boleh memakai aset gratis yang lisensinya sesuai |
| Frontend hosting | Vercel |
| Backend hosting | Vercel Functions, termasuk WebSocket Functions untuk realtime |
| Database | PostgreSQL + Prisma |
| Multiplayer per room | 2–8 pemain manusia; target awal maksimum 8 |
| Single Player Circuit | 1 pemain manusia + maksimal 11 AI |
| Time Trial | 1 pemain manusia |
| Monetisasi versi awal | Tidak ada pembelian uang asli dan tidak ada pay-to-win |

### 1.2 Ruang Lingkup Versi Awal

Versi awal berfokus pada pengalaman balap yang berfungsi dari awal hingga akhir: memilih kendaraan, memilih map, menjalankan balapan, menyelesaikan race, menerima hasil, dan menyimpan progression. Multiplayer dibatasi sampai delapan pemain per room sebagai target awal yang harus dibuktikan melalui load testing.

Fitur sosial lanjutan, party/friends system, voice chat, cross-platform account login, dan monetisasi uang asli tidak termasuk dalam ruang lingkup initial release.

---

## 2. Visi, Tujuan, dan Prinsip Produk

### 2.1 Visi

Membuat game balap 3D browser yang menyenangkan dan mudah dimainkan, tetapi memiliki perbedaan handling yang terasa antara Motor, Mobil, dan Bajaj, serta menyediakan pengalaman lintasan dan cuaca yang bervariasi.

### 2.2 Tujuan Produk

1. Pemain dapat langsung bermain tanpa membuat akun.
2. Tiga kategori kendaraan memiliki karakter fisika yang berbeda, bukan hanya model visual berbeda.
3. Setiap map memiliki bentuk lintasan, permukaan, dan lingkungan yang khas.
4. Single Player dapat dimainkan tanpa server multiplayer aktif.
5. Multiplayer dapat menyinkronkan pemain, kondisi lingkungan, dan hasil balapan secara konsisten.
6. Progression dan reward divalidasi server agar tidak mudah dimanipulasi.
7. Game tetap dapat menyesuaikan kualitas visual untuk perangkat dengan kemampuan berbeda.

### 2.3 Prinsip Desain

- **Gameplay first:** stabilitas kontrol dan rasa berkendara lebih penting daripada efek visual berat.
- **Fair progression:** level dan skin tidak boleh menciptakan keuntungan tersembunyi yang merusak fairness multiplayer.
- **Server authority:** server memvalidasi hasil dan reward multiplayer.
- **Consistent simulation:** kualitas grafis tidak mengubah fisika kendaraan atau efek grip cuaca.
- **Progressive loading:** hanya memuat aset yang dibutuhkan.
- **Browser-friendly:** hindari download awal yang sangat besar dan penggunaan memori yang tidak terkendali.
- **Accessible simulation:** handling semi-realistis, tetapi tetap dapat dipelajari oleh pemain kasual.

---

## 3. Target Platform dan Pengguna

### 3.1 Platform

- Desktop browser dengan keyboard dan gamepad.
- Mobile browser dengan touchscreen dalam orientasi landscape.
- Browser utama yang harus diuji: Chrome, Brave, Edge, Firefox, dan Safari.
- WebGL/WebGPU capability harus dideteksi saat startup. Implementasi baseline menggunakan WebGL yang kompatibel dengan Three.js; WebGPU dapat dievaluasi sebagai peningkatan terpisah.

### 3.2 Target Pengguna

- Pemain kasual yang ingin bermain langsung di browser.
- Pemain yang menyukai game balap dengan kendaraan dan lintasan bervariasi.
- Pemain yang ingin bermain sendiri melawan AI.
- Pemain yang ingin balapan bersama teman melalui room multiplayer.

### 3.3 Orientasi Mobile

Mode mobile dirancang terutama untuk landscape. Jika perangkat berada pada portrait, tampilkan petunjuk untuk memutar layar. Game tetap harus menghindari kontrol yang tertutup oleh browser safe area atau notch.

---

## 4. Batas Pemain dan Mode Permainan

### 4.1 Batas Pemain

| Mode | Pemain manusia | AI | Total kendaraan |
|---|---:|---:|---:|
| Single Player — Circuit Race | 1 | 1–11 | Maksimal 12 |
| Online Multiplayer — Circuit Race | 2–8 | 0 pada initial release | Maksimal 8 |
| Private Room | 2–8 | 0 pada initial release | Maksimal 8 |
| Time Trial | 1 | 0 | 1 kendaraan aktif, ghost opsional |

### 4.2 Aturan Multiplayer Room

- Minimum 2 pemain untuk memulai pertandingan.
- Maksimum 8 pemain manusia pada satu room.
- Setiap room memiliki satu host.
- Pemain harus memilih kendaraan dan menekan Ready sebelum countdown.
- Countdown lobby awal: 10 detik setelah semua pemain siap dan host memulai.
- Host dapat memilih map, jumlah lap, dan pengaturan pertandingan yang tersedia.
- Room privat menggunakan kode undangan.
- Room publik dapat memakai matchmaking sederhana.
- Jika host terputus sebelum race dimulai, host dipindahkan ke pemain lain yang masih terhubung.
- Jika host terputus saat race berjalan, server tetap mengendalikan pertandingan; pemain lain tidak menunggu keputusan host.
- Reconnect didukung. Client yang kembali harus melakukan autentikasi Guest token dan memulihkan snapshot state dari server.
- Jika reconnect tidak berhasil dalam batas waktu konfigurasi, pemain ditandai disconnected dan hasil/reward diproses sesuai aturan validasi.

### 4.3 AI pada Multiplayer

AI tidak digunakan pada multiplayer initial release. Keputusan ini menjaga jumlah entitas, bandwidth, kompleksitas fairness, dan beban simulasi tetap terkendali. AI dapat dipertimbangkan untuk mode multiplayer khusus pada versi berikutnya.

---

## 5. Core Gameplay dan Race Flow

### 5.1 Race Flow Utama

```text
Main Menu
  → Play
  → Race Setup
  → Vehicle Selection
  → Map Selection
  → Loading
  → Countdown (3, 2, 1)
  → Racing
  → Race Finished
  → Results
  → Play Again / Main Menu
```

Untuk Online Multiplayer, alur menambahkan lobby, room code/matchmaking, Ready state, dan sinkronisasi countdown server.

### 5.2 Circuit Race

- Pemain berlomba menyelesaikan lintasan dengan jumlah lap yang dipilih.
- Pilihan lap: 1, 3, 5, atau 10.
- Single Player menyediakan 1–11 AI opponents.
- Difficulty AI: Easy, Normal, Hard, Expert.
- Multiplayer menggunakan 2–8 manusia.
- Checkpoint harus dilewati sesuai urutan.
- Posisi akhir dihitung dari progress lap/checkpoint dan finish state yang divalidasi server.
- Durability, collision, nitro, cuaca, dan siklus waktu aktif.

### 5.3 Time Trial

- Mode solo tanpa AI kompetitif.
- Timer mulai ketika pemain melewati start trigger.
- Lap harus melewati seluruh checkpoint dalam urutan yang benar.
- Sistem menyimpan best lap dan personal best.
- Ghost replay dapat diputar sebagai pembanding.
- Split time dapat ditampilkan pada titik tertentu.
- Pemain dapat reset kendaraan atau mengulang sesi.
- Lap yang melewatkan checkpoint dinyatakan tidak valid.
- Aturan track-cut penalty dan reset manual harus diuji dan ditetapkan pada balancing pass; keduanya belum menjadi keputusan final.
- Leaderboard Time Trial hanya membandingkan run dengan konfigurasi yang kompatibel, termasuk map, kendaraan/class, dan aturan kondisi balapan.

### 5.4 Race Setup

| Pengaturan | Opsi |
|---|---|
| Mode | Quick Race / Multiplayer / Time Trial |
| Map | Desert / Cliff / Forest / City |
| Laps | 1 / 3 / 5 / 10 untuk Circuit Race |
| AI opponents | 1–11 untuk Single Player |
| AI difficulty | Easy / Normal / Hard / Expert |
| Kendaraan | Motor / Mobil / Bajaj dan skin yang dimiliki |
| Cuaca | Random; tidak dipilih langsung pemain pada mode normal |
| Waktu | Dynamic day/night |

---

## 6. Kendaraan, Kategori, dan Garage

### 6.1 Kategori Kendaraan

Game mempunyai tiga kategori kendaraan:

1. **Motor:** kendaraan ringan, lincah, dapat melakukan lean saat menikung, tetapi lebih rentan terhadap benturan dan memiliki stabilitas lebih rendah.
2. **Mobil:** kendaraan empat roda, lebih berat dan stabil, dengan karakter understeer/oversteer yang dapat dipengaruhi kecepatan, grip, dan distribusi berat.
3. **Bajaj:** kendaraan tiga roda dengan distribusi berat dan pusat gravitasi khusus. Handling dan kestabilan menikung harus berbeda dari Motor dan Mobil.

Setiap kategori wajib memiliki model fisika, konfigurasi roda, suspensi, distribusi massa, dan handling yang sesuai.

### 6.2 Daftar Skin Awal

**Motor — nama dari perencanaan:**
1. Supra Bapak
2. Motor Butut
3. Vario Racing
4. Mega Beat
5. Supra Meletup

**Mobil — nama dari perencanaan:**
1. Aseli
2. Alphard
3. Kijang Broken
4. Car i i'am
5. Mobil Leceng

**Bajaj — nama usulan, belum dikonfirmasi final:**
1. Bajaj Sultan
2. Bajaj Racing
3. Bajaj Sport
4. Bajaj Tua
5. Bajaj Rongsok

Setiap kategori memiliki lima skin dengan tier 1–5. Nama final, desain visual, dan penempatan tier harus dikonfirmasi pada fase art/content production.

### 6.3 Parameter Kendaraan

Parameter physics internal minimum:

- Mass.
- Engine power dan torque.
- Maximum speed.
- Acceleration.
- Brake force.
- Steering response dan steering limit.
- Tire grip/friction.
- Suspension stiffness/damping.
- Center of mass.
- Wheelbase/track width sesuai kategori.
- Wheel radius dan wheel collider/contact configuration.
- Durability.
- Nitro capacity dan consumption/recharge.

Contoh interface konfigurasi:

```ts
interface VehicleConfig {
  id: string;
  category: "motorcycle" | "car" | "bajaj";
  maxSpeed: number;
  acceleration: number;
  brakeForce: number;
  steering: number;
  grip: number;
  durability: number;
  mass: number;
  centerOfMass: [number, number, number];
  wheelCount: number;
}
```

Nilai final harus diperoleh melalui playtesting dan balancing, bukan menyalin angka contoh ke physics engine tanpa kalibrasi.

### 6.4 Baseline Statistik Garage (Konseptual)

Skala UI 1–100. Angka di bawah adalah baseline konseptual kategori, bukan spesifikasi physics final.

| Atribut | Motor | Mobil | Bajaj |
|---|---:|---:|---:|
| Speed | 85 | 90 | 55 |
| Agility | 95 | 70 | 60 |
| Durability | 45 | 90 | 75 |
| Acceleration | 90 | 80 | 55 |
| Stability | 55 | 95 | 60 |
| Braking | 75 | 90 | 60 |

Setiap skin dapat memiliki variasi statistik. Tidak boleh ada tier yang otomatis meningkatkan seluruh statistik. Perubahan performa harus terlihat dan dijelaskan pada garage; cosmetic-only skin tidak boleh memberikan bonus tersembunyi.

### 6.5 Garage UX

- Kategori tab: Motor, Mobil, Bajaj.
- Menampilkan model kendaraan 3D yang dapat diputar.
- Kamera studio memiliki animasi halus.
- Menampilkan nama, kategori, tier, status unlock, dan statistik.
- Status kendaraan: Locked, Available, Owned, Selected.
- Tombol Select hanya aktif untuk kendaraan yang dimiliki.
- Pembelian menggunakan Racing Credits (RC).
- Preview tidak boleh memerlukan pemuatan seluruh aset game.

---

## 7. Map dan Lingkungan

Empat map awal memiliki layout lintasan dan karakter lingkungan yang berbeda. Map bukan sekadar mengganti texture pada lintasan yang sama.

### 7.1 Desert — Sandstorm Circuit

- Bukit pasir dan area gurun terbuka.
- Lintasan lebar dengan tikungan cepat dan beberapa bagian teknis.
- Angin gurun dan efek partikel pasir.
- Permukaan pasir mempunyai grip lebih rendah.
- Sandstorm dapat mengurangi visibilitas dan mengubah kontrol pada permukaan berpasir.

### 7.2 Cliff — Edge of Danger

- Jalan pegunungan dan tebing.
- Elevation change, tikungan tajam, dan hairpin.
- Guardrail pada area yang membutuhkan perlindungan lintasan.
- Risiko jatuh dari area lintasan harus ditangani dengan collision/respawn yang jelas.
- Efek angin pegunungan dan kabut dapat digunakan.

### 7.3 Forest — Wildwood Circuit

- Area hutan tropis.
- Kombinasi tikungan beruntun dan lintasan teknis.
- Pohon, batu, vegetasi, dan detail lingkungan.
- Permukaan dapat berubah menjadi basah atau berlumpur.
- Kabut dan hujan dapat memengaruhi visibilitas serta grip.

### 7.4 City — Downtown Rush

- Jalan perkotaan dengan bangunan dan lorong/tunnel.
- Kombinasi jalan lebar dan sempit.
- Street light, marka jalan, dan elemen urban.
- Permukaan aspal basah dapat menampilkan refleksi sesuai preset grafis.
- Properti kota harus menggunakan instancing/LOD bila memungkinkan.

### 7.5 Komponen Lintasan

Setiap map harus memiliki:

- Starting grid.
- Main straight.
- Technical corners.
- Hairpin atau tikungan lambat.
- Chicane atau kombinasi tikungan.
- Long corner.
- Checkpoint berurutan.
- Finish line.
- Valid track boundaries.
- Collision boundary dan recovery area.

### 7.6 Surface Types

| Permukaan | Karakter gameplay |
|---|---|
| Asphalt | Grip standar |
| Wet Asphalt | Grip turun dan jarak pengereman meningkat |
| Sand | Traksi rendah |
| Gravel | Lebih sulit dikendalikan |
| Mud | Traksi dan resistance berubah |
| Grass | Grip rendah |

Physics harus memeriksa material permukaan pada titik kontak ban, bukan hanya posisi pusat kendaraan atau jenis map.

---

## 8. Cuaca dan Siklus Siang-Malam

### 8.1 Keputusan Cuaca: Random Dynamic Weather — All Weather

Semua jenis cuaca yang didukung dapat muncul pada semua map. Efek visual dan gameplay harus disesuaikan dengan lokasi dan surface agar tetap masuk akal, tetapi sistem tidak membatasi jenis cuaca hanya berdasarkan map.

Jenis cuaca:

- Clear.
- Cloudy.
- Rain.
- Heavy Rain.
- Fog.
- Sandstorm.

### 8.2 Random Weather Logic

1. Server membuat weather seed untuk satu pertandingan.
2. Seed menentukan kondisi awal dan urutan/event cuaca yang mungkin terjadi.
3. Weather Manager mengatur transisi secara terkendali.
4. Semua client pada room menerima kondisi dan waktu transisi yang sama.
5. Kondisi visual berubah bertahap, bukan langsung melompat secara ekstrem.
6. Physics Surface Manager memperbarui grip dan braking condition berdasarkan kondisi permukaan.
7. Surface dapat mengering secara bertahap setelah hujan berhenti.

Probabilitas setiap cuaca, durasi, dan interval perubahan dibuat configurable. Angka final ditetapkan melalui balancing; jangan hard-code probabilitas sebelum pengujian.

### 8.3 Efek Gameplay Cuaca

- Rain: mengurangi grip, meningkatkan jarak pengereman, dan membasahi permukaan.
- Heavy Rain: efek rain lebih kuat dan visibilitas menurun.
- Fog: jarak pandang menurun.
- Sandstorm: visibilitas dan traksi pada permukaan berpasir menurun.
- Cloudy: perubahan pencahayaan tanpa harus mengubah grip.
- Clear: kondisi visual cerah dan permukaan sesuai keadaan map.

Efek cuaca harus diuji agar tidak membuat balapan mustahil atau tidak adil. Kondisi yang sama berlaku untuk seluruh peserta multiplayer.

### 8.4 Dynamic Day/Night

Fase waktu:

- Morning.
- Day.
- Sunset.
- Night.

Sistem waktu mengatur posisi matahari, ambient lighting, warna langit, bayangan, fog, lampu kendaraan, dan street lights. Jumlah dynamic lights perlu dibatasi demi performa.

### 8.5 Visual vs Physics

Graphics Low boleh mengurangi particle, shadow, reflection, dan volumetric effect. Namun, perubahan physics akibat cuaca dan jenis permukaan harus tetap identik untuk semua preset grafis.

---

## 9. Physics, Damage, Nitro, dan Respawn

### 9.1 Physics

- Rapier 3D digunakan untuk rigid bodies, collision, dan physics primitives.
- Rendering Three.js dipisahkan dari simulasi physics.
- Physics menggunakan fixed timestep.
- Rendering berjalan pada requestAnimationFrame dan dapat memiliki FPS berbeda dari physics.
- Vehicle controller memperhitungkan mass, torque/power, grip, steering, suspension, dan center of mass.
- Setiap kategori kendaraan memiliki controller/konfigurasi fisika tersendiri.

### 9.2 Damage System

Durability 0 tidak menghentikan kendaraan. Kendaraan masih bisa bergerak, tetapi performanya sangat berkurang.

| Durability | Status | Efek gameplay |
|---:|---|---|
| 76–100% | Excellent | Performa normal |
| 51–75% | Good | Kerusakan ringan |
| 26–50% | Damaged | Handling mulai terpengaruh |
| 1–25% | Critical | Pengurangan performa berat |
| 0% | Severe | Tetap bergerak, performa sangat terbatas |

Sumber damage:

- Front collision.
- Side collision.
- Rear collision.
- Wall collision.
- Cliff/fall impact.
- Vehicle-to-vehicle collision.

Visual damage dapat mencakup goresan, penyok, atau bagian terlepas. Visual damage tidak harus mengubah physics secara langsung; dampak gameplay berasal dari sistem durability dan damage model yang terkontrol.

### 9.3 Nitro / Boost

- Kapasitas energi: 100% sebagai baseline awal.
- Mengonsumsi energi selama boost aktif.
- Mengisi ulang ketika boost tidak digunakan.
- Nitro tidak boleh aktif ketika energi tidak mencukupi.
- UI menampilkan energi yang tersisa.

Draft balancing awal:

| Parameter | Nilai draft |
|---|---:|
| Kapasitas | 100% |
| Konsumsi | 35% per detik |
| Recharge | 10% per detik |
| Durasi boost kontinu dari penuh | ±2,86 detik |
| Cooldown | Tidak ada; recharge berjalan ketika tidak aktif |

Nilai ini belum final dan harus dites untuk setiap kategori kendaraan.

### 9.4 Respawn

- Respawn pada checkpoint terakhir yang valid.
- Posisi dan orientasi respawn harus menghadap arah lintasan yang benar.
- Hindari respawn di dalam kendaraan lain, dinding, atau permukaan yang tidak bisa dilalui.
- Respawn harus tetap menggunakan checkpoint server-authoritative pada multiplayer.
- Penalti waktu respawn belum diputuskan dan perlu ditentukan pada balancing pass.

---

## 10. AI Opponent

AI digunakan pada Single Player Circuit Race.

### 10.1 Perilaku AI

- Mengikuti racing line/waypoints.
- Mengatur steering dan kecepatan.
- Mengerem sebelum tikungan.
- Melakukan overtake ketika aman.
- Menghindari collision.
- Menggunakan nitro secara strategis.
- Dapat melakukan kesalahan kecil agar balapan terasa natural.
- Menghormati checkpoint dan batas lintasan.

### 10.2 Difficulty

| Difficulty | Karakter |
|---|---|
| Easy | Kecepatan lebih rendah, lebih sering melakukan kesalahan |
| Normal | Perilaku seimbang untuk pemain umum |
| Hard | Racing line dan braking lebih konsisten |
| Expert | Reaksi, konsistensi, dan keputusan overtaking lebih baik |

Difficulty tidak boleh dicapai dengan teleport, manipulasi posisi, atau peningkatan kecepatan yang tidak terlihat oleh pemain.

### 10.3 Implementasi

- Waypoint/racing-line graph.
- Steering and speed controller.
- Corner speed estimation.
- Overtaking logic.
- Collision avoidance.
- Difficulty parameter set.
- AI decision update dapat berjalan pada interval yang lebih rendah daripada physics timestep untuk menghemat CPU.

---

## 11. Kontrol dan Kamera

### 11.1 Keyboard Default

| Tombol | Aksi |
|---|---|
| W / Arrow Up | Gas |
| S / Arrow Down | Rem |
| A / Arrow Left | Belok kiri |
| D / Arrow Right | Belok kanan |
| Space | Handbrake |
| Shift | Nitro |
| C | Ganti kamera |
| Esc | Pause |

Semua key binding dapat di-remap.

### 11.2 Touchscreen

- Virtual joystick atau steering control di kiri bawah.
- Gas dan rem di kanan bawah.
- Tombol handbrake dan camera.
- Tombol nitro.
- Pengaturan ukuran dan opacity kontrol.
- Layout tidak boleh menutupi HUD penting.
- Dukungan safe area untuk notch dan browser UI.

### 11.3 Gamepad

| Input | Aksi default |
|---|---|
| Left Stick | Steering |
| Right Trigger | Gas |
| Left Trigger | Rem |
| B / Circle | Handbrake |
| Y / Triangle | Kamera |
| Start | Pause |

Gamepad harus terdeteksi otomatis ketika tersedia. Sediakan remapping dan calibration untuk dead zone bila diperlukan.

### 11.4 Kamera

- Default: third-person chase camera.
- Kamera mengikuti kendaraan dengan smoothing.
- Kamera menghindari clipping terhadap lingkungan.
- Camera distance dan sensitivity dapat diatur.
- Tombol C / kontrol UI mengganti mode kamera jika mode alternatif ditambahkan.

---

## 12. UI, HUD, dan Pengalaman Pengguna

### 12.1 Main Menu

Menu utama menyediakan:

- Play.
- Garage.
- Settings.
- Credits.
- Exit.

Versi game tampil di pojok kanan atas. Tombol Exit di kanan bawah pada platform yang mendukung perilaku tersebut. Layout harus responsif terhadap resolusi.

### 12.2 Garage

Garage menampilkan kendaraan 3D di studio dengan animasi kamera halus, kategori, skin, tier, statistik, status kepemilikan, harga RC, dan tombol Select/Unlock.

### 12.3 Settings

Kategori pengaturan:

- Graphics.
- Audio.
- Controls.
- Camera.
- Gameplay.
- Language.

Pengaturan disimpan dalam profil Guest/browser dan dapat disesuaikan kembali.

### 12.4 Race HUD

HUD minimal menampilkan:

- Posisi pemain.
- Lap dan checkpoint.
- Race timer.
- Speedometer dan gear jika sistem gear digunakan.
- Durability bar.
- Nitro bar.
- Minimap/race map.
- Informasi peserta.
- Race cues.

HUD harus dapat dibaca pada desktop maupun mobile landscape.

### 12.5 Pause Menu

- Resume.
- Restart Race (Single Player saja).
- Settings.
- Return to Main Menu.

Di multiplayer, restart tidak boleh me-restart pertandingan seluruh pemain. Keluar dari pertandingan multiplayer memerlukan konfirmasi.

### 12.6 Race Results

Menampilkan:

- Position.
- Race Time.
- Best Lap.
- Vehicle.
- Collision count jika tersedia.
- Remaining Durability.
- Reward XP dan RC.

Multiplayer menampilkan hasil seluruh peserta. Reward final ditampilkan setelah server memvalidasi hasil.

---

## 13. Guest Identity dan Profil Pemain

### 13.1 Guest Only

Tidak ada sistem registrasi dan login pada initial release. Pemain otomatis memperoleh identitas Guest.

Profil mencakup:

- Guest ID.
- Guest token.
- Username yang dapat diedit.
- Avatar default.
- Level dan XP.
- Racing Credits.
- Kendaraan dan skin yang dimiliki.
- Kendaraan yang dipilih.
- Race history.
- Settings.
- Statistik balapan.
- Multiplayer Rating jika sudah tersedia.

### 13.2 Keamanan Guest Identity

- Guest token dibuat menggunakan secure random oleh server.
- Token bukan sekadar browser fingerprint, timestamp, atau ID berurutan.
- Token digunakan sebagai credential untuk mengakses profil Guest.
- Jangan mengirim token mentah ke log, analytics, atau URL publik.
- Simpan token menggunakan mekanisme browser yang aman sesuai threat model.
- Server menyimpan hash/token verifier bila arsitektur autentikasi menerapkannya.

### 13.3 Batasan Pemulihan Data

Karena tidak ada login, menghapus browser storage/cookie atau berpindah perangkat dapat menyebabkan pemain kehilangan akses ke Guest profile. UI harus memberi penjelasan yang jujur. Mekanisme export/recovery code dapat dipertimbangkan sebagai fitur berikutnya tanpa membuat sistem akun tradisional.

---

## 14. Progression, Economy, dan Reward

### 14.1 XP

Draft reward awal:

| Aktivitas | XP |
|---|---:|
| Finish Race | 100 |
| Posisi 1 | +100 |
| Posisi 2 | +60 |
| Posisi 3 | +30 |
| Best Lap | +25 |
| Clean Race | +50 |

Definisi Clean Race harus jelas, misalnya berdasarkan tidak adanya collision penalizable atau pelanggaran lintasan. Aturan final perlu ditentukan agar mudah diuji dan tidak merugikan secara tidak konsisten.

### 14.2 Level

Level dapat membuka:

- Skin.
- Pilihan map atau konten.
- Daily challenge.
- Cosmetics.
- Titles.

Level tidak secara langsung meningkatkan statistik physics kendaraan. Ini menjaga fairness multiplayer.

### 14.3 Racing Credits (RC)

Draft reward awal:

| Aktivitas | RC |
|---|---:|
| Finish Race | 200 |
| Posisi 1 | +300 |
| Posisi 2 | +200 |
| Posisi 3 | +100 |
| Best Lap | +75 |
| Clean Race | +100 |

RC digunakan untuk membuka kendaraan, skin, dan kosmetik. Initial release tidak memiliki pembelian RC menggunakan uang asli.

### 14.4 Draft Harga Unlock

| Tier | Draft harga |
|---|---:|
| Tier 5 | Gratis |
| Tier 4 | 2.000 RC |
| Tier 3 | 4.000 RC |
| Tier 2 | 7.000 RC |
| Tier 1 | 12.000 RC |
| Cosmetics | 500–3.000 RC |

Harga merupakan draft balancing, bukan final. Pastikan kurva reward tidak membuat pemain harus melakukan grind berlebihan.

### 14.5 Daily Challenges

Contoh challenge:

- Selesaikan 3 race: 300 RC.
- Menangkan 2 race: 500 RC.
- Gunakan Motor sebanyak 5 kali: 250 RC.
- Dapatkan 3 best lap: 400 RC.

Daily challenge harus memiliki reset time server-authoritative dan mencegah reward claim ganda.

### 14.6 Achievements

Contoh:

- First Race.
- Speed Demon.
- Clean Driver.
- Champion — 10 wins.
- Collector — 10 skins.

Hadiah dapat berupa XP, RC, title, atau kosmetik.

### 14.7 Milestones

Contoh milestone:

- Level 10, 25, 50.
- 100 races.
- 50 wins.

Hadiah berupa kosmetik atau title; bukan peningkatan statistik kendaraan permanen.

---

## 15. Leaderboard dan Multiplayer Rating

### 15.1 Leaderboard

Kategori:

- Global Wins.
- Best Lap.
- Highest Level.
- Total Races.

Periode:

- Weekly.
- Monthly.
- All Time.

Tab Friends dapat ditambahkan setelah friend system tersedia.

### 15.2 Multiplayer Racing Rating (RR)

RR digunakan untuk mengukur performa multiplayer dan terpisah dari level/RC.

Draft rank:

| Rank | Rating |
|---|---:|
| Bronze | 0–999 |
| Silver | 1.000–1.499 |
| Gold | 1.500–1.999 |
| Platinum | 2.000–2.499 |
| Diamond | 2.500+ |

Perhitungan RR dan perubahan rating harus ditentukan dengan sistem rating yang diuji. RC dan level tidak boleh memengaruhi RR.

### 15.3 Validitas Leaderboard

- Server memverifikasi urutan checkpoint dan lap.
- Server memeriksa batas waktu lap yang masuk akal.
- Time Trial hanya dibandingkan dalam konfigurasi yang setara.
- Hasil invalid tidak masuk leaderboard.
- Simpan riwayat pertandingan untuk audit.
- Gunakan rate limit untuk submission.

---

## 16. Audio

### 16.1 Kategori Audio

- Engine.
- Vehicle SFX.
- Environment.
- UI.
- Race cues.
- Music.

### 16.2 Engine Audio

Suara mesin berbeda antara Motor, Mobil, dan Bajaj, dan dapat berubah mengikuti RPM, throttle, speed, serta gear bila sistem gear digunakan.

### 16.3 Vehicle SFX

- Gear shifting.
- Tire squeal.
- Braking.
- Drifting.
- Suspension.
- Collision.
- Nitro.

### 16.4 Environment Audio

- Desert: angin dan pasir.
- Cliff: angin pegunungan.
- Forest: burung, serangga, dan vegetasi.
- City: ambience perkotaan dan lalu lintas latar.

### 16.5 UI dan Race Cues

- Button click.
- Menu transition.
- Vehicle selection.
- Purchase/unlock.
- Error.
- Countdown.
- Race start.
- Lap complete.
- Best lap.
- Final lap.
- Finish.
- Victory/defeat.

### 16.6 Audio Settings

Volume terpisah:

- Master.
- Engine.
- Vehicle SFX.
- Environment.
- UI.
- Music.

Gunakan spatial audio, distance attenuation, dan Doppler secara selektif. Browser umumnya membutuhkan interaksi pengguna sebelum memulai audio; tampilkan tombol/aksi awal yang mengaktifkan audio context.

---

## 17. Asset Pipeline dan 3D Modeling

### 17.1 Strategi Asset: Hybrid

- Kendaraan playable, visual utama, dan aset identitas game dibuat khusus.
- Objek umum seperti batu, vegetasi sekunder, props generik, atau elemen dekorasi dapat menggunakan aset gratis.
- Setiap aset eksternal harus memiliki bukti lisensi dan attribution jika diwajibkan.
- Jangan memasukkan aset yang status hak penggunaannya tidak jelas.

### 17.2 Format Asset

| Asset | Format utama |
|---|---|
| 3D model | GLB / glTF |
| Texture | KTX2 untuk runtime; PNG/WebP untuk sumber sesuai kebutuhan |
| Audio | OGG / MP3 |
| Environment map | HDR / EXR sumber; hasil runtime sesuai pipeline |
| Font | WOFF2 |
| UI icon | SVG |
| Animation | GLB animation clips |
| Config | JSON / TypeScript |

### 17.3 Pipeline Produksi

```text
Asset Planning
  → Modeling / Design
  → UV Mapping
  → Texturing & Materials
  → Rigging & Animation (jika diperlukan)
  → Export GLB
  → Asset Validation
  → Compression / Optimization
  → Three.js Integration
  → Visual & Performance Testing
  → Release
```

### 17.4 Struktur Folder Asset

```text
public/assets/
├── vehicles/
│   ├── motorcycles/
│   ├── cars/
│   └── bajaj/
├── maps/
│   ├── desert/
│   ├── cliff/
│   ├── forest/
│   └── city/
├── environments/
│   ├── skyboxes/
│   ├── vegetation/
│   ├── buildings/
│   ├── props/
│   └── weather/
├── textures/
├── audio/
│   ├── engines/
│   ├── vehicles/
│   ├── environment/
│   ├── ui/
│   └── music/
├── ui/
└── fonts/
```

### 17.5 Vehicle Model Requirements

Setiap model playable harus memiliki:

- Body mesh.
- Wheel meshes dan pivot/axis yang benar.
- Material assignment.
- Collision geometry terpisah atau collision primitives yang sesuai.
- Center of mass reference.
- Camera target.
- Headlight/taillight anchors jika relevan.
- Exhaust/smoke/dust anchors jika relevan.
- Audio source anchors bila spatial audio diperlukan.
- Animation clips jika model memerlukannya.

Perbedaan kategori:

- Motor: dua roda, steering, lean behavior, suspensi depan/belakang.
- Mobil: empat roda, steering depan, suspensi per roda atau model yang sesuai.
- Bajaj: tiga roda, distribusi massa dan stabilitas tiga roda yang unik.

### 17.6 LOD dan Optimasi Model

Setiap kendaraan dan objek penting sebaiknya memiliki LOD:

- LOD 0: detail tinggi untuk jarak dekat/garage.
- LOD 1: detail menengah.
- LOD 2: detail rendah untuk jarak jauh.

LOD ditentukan berdasarkan jarak kamera dan anggaran performa. Gunakan Draco/Meshopt bila kompatibel dengan pipeline, KTX2/Basis untuk texture compression, frustum culling, instanced rendering, dan object pooling.

### 17.7 Map Asset Requirements

- Track mesh.
- Terrain mesh.
- Collision mesh.
- Checkpoint trigger volumes.
- Starting grid.
- Finish trigger.
- Props/environment.
- Lighting setup.
- Surface type metadata.
- Respawn transforms.
- Map bounds dan off-track recovery areas.

Collision mesh dapat lebih sederhana daripada visual mesh. Pohon, lampu, batu, dan objek berulang sebaiknya di-instancing apabila cocok.

### 17.8 Asset Loading

Tahapan loading:

1. Initial: UI, font, data konfigurasi, dan aset dasar.
2. Garage: kendaraan yang sedang dipreview.
3. Map: track, collision, checkpoint, dan objek utama.
4. Environment: props dan detail jarak jauh.
5. Race: audio dan efek tambahan.

Gunakan GLTFLoader, KTX2Loader, DRACOLoader bila dipakai, LoadingManager, caching, dan staged loading. Sediakan fallback/error state untuk asset yang gagal dimuat.

---

## 18. Technical Specifications

### 18.1 Stack Utama

| Lapisan | Teknologi |
|---|---|
| Frontend | React + Vite + TypeScript |
| 3D rendering | Three.js |
| Physics | Rapier 3D |
| Realtime transport | WebSocket |
| Multiplayer room/state coordination | Vercel Functions + shared external state/pub-sub |
| API backend | Vercel Functions |
| Database | PostgreSQL |
| ORM | Prisma |
| Asset format | GLB/glTF, KTX2, OGG/MP3 |
| Testing | Unit, integration, browser, multiplayer, performance, security tests |

Colyseus dapat dievaluasi sebagai room/state framework, tetapi integrasinya dengan lifecycle Vercel Functions dan shared state harus dibuktikan melalui prototype. Jangan mengasumsikan room manager in-memory akan bertahan atau dibagi otomatis antar-instance.

### 18.2 Runtime Targets

| Sistem | Target awal |
|---|---:|
| Client rendering | 60 FPS target desktop |
| Mobile rendering | 30–60 FPS adaptif |
| Physics timestep | 60 Hz fixed timestep |
| Multiplayer simulation/snapshot target | 30 Hz awal |
| Input sampling | Per frame / sesuai input event |
| Client interpolation | Mengikuti render frame |
| Room capacity | 2–8 pemain manusia |

Angka adalah target pengembangan dan perlu divalidasi pada perangkat serta deployment nyata.

### 18.3 Game Loop

- Input dikumpulkan pada client.
- Physics dijalankan dengan fixed timestep.
- Rendering menggunakan frame loop terpisah.
- Jika render tertinggal, accumulator mengelola beberapa physics steps dengan batas catch-up untuk menghindari spiral of death.
- Pada multiplayer, client prediction/interpolation digunakan untuk responsivitas, sedangkan server menjadi sumber validasi state dan hasil.

### 18.4 Multiplayer Synchronization

Data yang perlu disinkronkan:

- Position dan rotation.
- Velocity/speed.
- Steering/input state yang diperlukan.
- Nitro state.
- Durability.
- Lap/checkpoint.
- Race phase/status.
- Weather seed dan weather state.
- Time-of-day state.

Snapshot dan input harus memiliki sequence/timestamp. Client melakukan interpolation untuk pemain remote. Client prediction dapat digunakan untuk kendaraan lokal, disertai reconciliation terhadap server state.

### 18.5 Server Tick dan Validasi

- Server tick target awal: 30 Hz.
- Server memvalidasi urutan checkpoint/lap, batas speed, hasil, reward, dan aksi ekonomi.
- Client tidak boleh menjadi sumber kebenaran untuk reward, saldo RC, unlock, atau leaderboard.
- Perlu mekanisme backpressure, payload size limit, heartbeat, timeout, dan reconnect backoff.

### 18.6 Graphics Pipeline

Graphics preset:

| Efek | Low | Medium | High |
|---|---|---|---|
| Texture | Low | Medium | High |
| Shadows | Off/Low | Medium | High |
| Ambient Occlusion | Off | Low | High |
| Reflections | Off | Limited | High |
| Bloom | Off | Low | High |
| Fog | Simple | Medium | Volumetric bila mampu |
| Particles | Low | Medium | High |
| Anti-aliasing | Minimal | Standard | High |

Custom graphics memungkinkan pengaturan tiap fitur. Efek visual lanjutan seperti procedural noise, normal/roughness maps, ambient occlusion, soft shadows, subsurface scattering, planar reflections, water caustics, Fresnel rim light, volumetric fog, emissive bloom, dan ACES tone mapping dievaluasi sesuai manfaat visual dan anggaran GPU. Tidak semua efek wajib aktif bersamaan.

---

## 19. Arsitektur Sistem dan Data

### 19.1 Deployment Architecture

Frontend dan backend aplikasi berada di Vercel. WebSocket Functions menangani koneksi realtime. Karena koneksi terikat pada function instance yang menerimanya dan dapat ditutup saat mencapai batas durasi, sistem harus memiliki reconnect serta shared state eksternal.

```text
Browser Client
  ├── React + Vite UI
  ├── Three.js Renderer
  ├── Rapier Client Simulation
  └── WebSocket Client
         │
         ▼
Vercel WebSocket Functions / API Functions
  ├── Room Gateway
  ├── Input Validation
  ├── Match/Race Logic
  ├── Snapshot & Event Handling
  └── Reward/Result Validation
         │
         ├── Shared External Store / Redis-compatible PubSub
         │     ├── Room state
         │     ├── Presence / heartbeat
         │     ├── Pub/sub events
         │     └── Reconnect snapshots / event cursor
         │
         └── PostgreSQL + Prisma
               ├── Guest profiles
               ├── Vehicle ownership
               ├── Skin unlocks
               ├── Race results
               ├── Leaderboards
               └── Player settings
```

External shared state adalah infrastruktur pendukung, bukan pemindahan frontend/backend utama dari Vercel. Pilihan provider Redis-compatible atau realtime store harus ditentukan melalui evaluasi kompatibilitas, durability, latency, biaya, dan region.

### 19.2 Catatan Kritis Vercel WebSocket

Vercel Functions mendukung WebSocket pada Fluid Compute. Namun:

- Satu koneksi tetap berada pada function instance yang menerimanya.
- Pemain dalam room yang sama dapat berada pada instance berbeda.
- Reconnect atau deployment baru dapat mengarahkan client ke instance lain.
- State room dan presence tidak boleh hanya disimpan dalam memory instance.
- Gunakan shared store/pub-sub eksternal dan reconnect/resubscribe flow.
- Koneksi berakhir ketika mencapai maximum function duration.
- Function duration, memory, billing, dan batas lainnya bergantung pada plan/configuration.

Karena multiplayer racing memiliki update frekuensi tinggi, wajib membuat prototype 2-player dan 8-player sebelum memutuskan desain final room coordinator. Jika pendekatan Vercel Functions + shared state tidak mencapai target latency/stability/cost, evaluasi managed realtime provider atau dedicated realtime service sebagai perubahan arsitektur yang memerlukan persetujuan produk.

### 19.3 Candidate Services

- PostgreSQL yang dapat diakses dari Vercel dengan connection pooling yang sesuai.
- Redis-compatible shared state/pub-sub untuk room presence, coordination, dan recovery.
- Object/static asset delivery melalui Vercel static assets/CDN atau object storage yang cocok.

Nama provider final tidak dikunci dalam PRD ini.

### 19.4 Database Entities

Entitas minimum:

- `players`
- `player_settings`
- `vehicles`
- `vehicle_skins`
- `player_unlocks`
- `race_results`
- `leaderboards`
- `achievements`
- `daily_challenges`
- `player_challenge_progress`
- `multiplayer_rating_history`

Data race state per frame tidak disimpan di PostgreSQL. Simpan hanya data persisten, ringkasan pertandingan, hasil, dan data audit yang diperlukan.

### 19.5 Data Ownership

- Guest profile dan progression: PostgreSQL.
- Active room state/presence: shared ephemeral store.
- Live socket connections: Vercel function instances.
- Static assets: CDN/static asset storage.
- Authoritative reward and result: server-side validation before database write.

### 19.6 Monorepo Structure

```text
vehicle-racing-1/
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── pages/
│   │   │   ├── game/
│   │   │   ├── garage/
│   │   │   ├── multiplayer/
│   │   │   ├── settings/
│   │   │   └── ui/
│   │   └── public/assets/
│   └── server/
│       └── src/
│           ├── api/
│           ├── websocket/
│           ├── rooms/
│           ├── matchmaking/
│           ├── validation/
│           └── database/
├── packages/
│   ├── physics/
│   ├── vehicles/
│   ├── maps/
│   ├── game-core/
│   ├── shared/
│   └── ui/
├── prisma/
│   └── schema.prisma
├── tests/
├── package.json
├── pnpm-workspace.yaml
├── README.md
└── vercel.json
```

Struktur dapat disesuaikan dengan framework routing dan pola deployment yang akhirnya dipilih. Folder `apps/server` berisi backend logic/API/WebSocket yang dideploy sebagai Vercel Functions; bukan asumsi bahwa satu proses server Node.js selalu hidup.

---

## 20. Security dan Anti-Cheat

### 20.1 Server Validation

Server harus memvalidasi:

- Guest token dan kepemilikan room.
- Room capacity dan membership.
- Input message schema dan ukuran payload.
- Lap/checkpoint sequence.
- Race start/finish state.
- Kecepatan dan akselerasi yang masuk akal.
- Hasil Time Trial dan validitas lap.
- Saldo RC dan transaksi unlock.
- Reward XP/RC.
- Leaderboard submissions.
- Multiplayer Rating updates.

### 20.2 Proteksi Ekonomi

- Transaksi pembelian menggunakan database transaction.
- Saldo tidak diubah berdasarkan nilai saldo dari client.
- Reward harus idempotent agar tidak dapat diklaim berulang.
- Simpan ledger transaksi RC/reward untuk audit.
- Terapkan rate limit pada endpoint sensitif.

### 20.3 WebSocket Security

- Validasi origin dan autentikasi saat upgrade/join.
- Validasi setiap message berdasarkan schema.
- Batasi message size dan message rate.
- Jangan percaya room ID atau player ID dari client tanpa verifikasi membership.
- Implementasikan heartbeat dan stale presence cleanup.
- Gunakan reconnect token/session flow yang aman.
- Hindari menyimpan credential di log.

### 20.4 Anti-Cheat Limits

Anti-cheat initial release berfokus pada validasi server dan deteksi anomali. Jangan menjanjikan pencegahan cheat 100%. Catat anomali untuk review dan hindari ban otomatis hanya dari satu sinyal yang lemah.

---

## 21. Performance dan Optimasi

### 21.1 Target

| Area | Sasaran awal |
|---|---|
| Desktop rendering | 60 FPS target |
| Mobile rendering | 30–60 FPS adaptif |
| Physics | Fixed timestep 60 Hz |
| Multiplayer room | 2–8 pemain |
| Server snapshot target | 30 Hz awal |
| Asset loading | Bertahap, hindari load semua map/vehicle sekaligus |
| Memory | Tidak terus meningkat selama race berulang |

### 21.2 Teknik Optimasi

- Level of Detail.
- Frustum culling.
- Instanced rendering.
- Texture compression (KTX2/Basis).
- Geometry compression.
- Asset streaming/staged loading.
- Object pooling untuk particle dan efek yang berulang.
- Shadow distance/resolution scaling.
- Adaptive resolution bila diperlukan.
- Batasi jumlah dynamic lights.
- Hindari alokasi object besar setiap frame.
- Gunakan collision geometry sederhana.
- Dispose geometry, material, texture, render target, dan audio resources saat tidak digunakan.

### 21.3 Performance Isolation

Graphics quality tidak boleh mengubah:

- Vehicle physics.
- Weather grip.
- Collision rules.
- Checkpoint validation.
- Race timing.

---

## 22. Testing Strategy dan Quality Assurance

### 22.1 Jenis Testing

1. Unit testing.
2. Integration testing.
3. Gameplay testing.
4. Multiplayer testing.
5. Performance testing.
6. Security testing.
7. Cross-browser/device compatibility testing.
8. Asset validation testing.

### 22.2 Unit Test Scope

- Vehicle config validation.
- Vehicle category rules.
- Damage thresholds.
- Nitro consumption/recharge.
- Weather probability/transition rules.
- Surface grip mapping.
- Checkpoint sequence validation.
- Lap validity.
- XP/RC calculations.
- Transaction idempotency.
- Rating calculation.

### 22.3 Integration Test Scope

- Three.js + Rapier vehicle integration.
- Vehicle wheel/contact + surface material detection.
- Weather Manager + Surface Manager.
- Race state + checkpoint system.
- Guest profile + PostgreSQL.
- WebSocket join/leave/reconnect.
- Shared room state across multiple function instances.
- Reward calculation + database transaction.

### 22.4 Gameplay Test Cases

| Skenario | Hasil yang diharapkan |
|---|---|
| Kendaraan menabrak dinding | Durability berkurang sesuai damage rule |
| Durability mencapai 0 | Kendaraan tetap bergerak dengan performa sangat berkurang |
| Kendaraan melewati checkpoint | Progress bertambah sesuai urutan |
| Kendaraan melewatkan checkpoint | Lap tidak valid |
| Hujan dimulai | Grip/braking berubah sesuai konfigurasi |
| Cuaca berubah di multiplayer | Semua peserta menerima state yang sama |
| Graphics preset diturunkan | Physics tidak berubah |
| Kendaraan jatuh/off-track | Respawn pada checkpoint valid |
| Race selesai | Server memvalidasi urutan dan hasil |
| Reward diklaim ulang | Tidak ada reward duplikat |

### 22.5 Multiplayer Testing

Uji setidaknya:

- 2 pemain dalam satu room.
- 4 pemain dalam satu room.
- 8 pemain dalam satu room.
- Pemain pada function instance berbeda.
- Reconnect setelah koneksi terputus.
- Function duration/connection close.
- Deployment ketika pemain sedang berada di room.
- Host disconnect sebelum race dan saat race.
- Burst input dan message rate.
- Latency, jitter, packet loss, dan out-of-order messages.
- Shared state/pub-sub recovery.

Target latency dan toleransi jitter harus diukur dari lokasi pengguna yang ditargetkan; jangan menganggap angka tertentu terpenuhi hanya dari simulasi lokal.

### 22.6 Device Matrix

| Device profile | Fokus pengujian |
|---|---|
| Desktop low-end | Low graphics, FPS, memory |
| Desktop mid-range | Medium graphics, stability |
| Desktop high-end | High graphics, visual quality |
| Android low-end | Touch control, memory, thermal behavior |
| Android mid-range | Adaptive graphics, stability |
| Android high-end | High mobile graphics, heat/performance |
| Chrome/Brave/Edge | WebGL, input, WebSocket |
| Firefox | Rendering and WebSocket compatibility |
| Safari | WebGL, audio activation, touch/input behavior |

### 22.7 Balancing Tests

Untuk kendaraan dan map, kumpulkan:

- Average lap time.
- Best lap time.
- Average speed.
- Collision frequency.
- Durability remaining.
- Off-track frequency.
- Win rate.
- AI overtake success rate.

Gunakan banyak percobaan sebelum mengubah statistik kendaraan. Bandingkan kendaraan pada kondisi map/cuaca yang setara.

### 22.8 Release Gate

Build tidak boleh dirilis jika terdapat:

- Crash/blocker pada race flow utama.
- Checkpoint bypass yang dapat menghasilkan hasil valid.
- Reward duplikat atau saldo negatif akibat race condition.
- Multiplayer room state yang hilang saat reconnect.
- Cuaca yang tidak sinkron pada satu room.
- Kontrol utama yang tidak bekerja pada platform target.
- Kebocoran memory yang terus bertambah setelah race diulang.
- Aset dengan lisensi tidak jelas.

---

## 23. Deployment dan Operasional

### 23.1 Environments

- Development.
- Preview/Staging.
- Production.

Setiap environment harus memakai database dan shared-state namespace terpisah agar pemain preview tidak bercampur dengan production.

### 23.2 Vercel Deployment

- Frontend build dideploy ke Vercel.
- API dan WebSocket Functions dideploy pada project/environment yang sesuai.
- Gunakan Fluid Compute untuk endpoint WebSocket sesuai dokumentasi platform.
- Atur function duration berdasarkan kebutuhan dan plan.
- Gunakan environment variables untuk database/shared-state credentials.
- Jangan memasukkan secret ke source code atau bundle frontend.
- Terapkan health checks dan observability untuk API, WebSocket, database, dan room state.

### 23.3 Database Operations

- Gunakan Prisma migrations yang terkontrol.
- Jalankan migration melalui workflow deployment yang aman.
- Gunakan connection pooling yang sesuai dengan PostgreSQL provider.
- Backup dan uji proses restore.
- Simpan log transaksi economy dan race result untuk investigasi.

### 23.4 Observability

Pantau:

- FPS client dan frame time.
- Asset load duration/failures.
- WebSocket connection count dan duration.
- Reconnect rate.
- Room creation/join/failure.
- Snapshot processing latency.
- Database query latency.
- Redis/shared-state errors.
- Invalid race/result submissions.
- Reward transaction failures.
- Function invocations, duration, memory, dan biaya.

Jangan mencatat Guest token atau credential mentah.

---

## 24. Roadmap Pengembangan

### Phase 1 — Technical Foundation

- Setup monorepo.
- React + Vite + TypeScript.
- Three.js renderer dan camera.
- Rapier physics integration.
- Asset loading pipeline.
- Fixed timestep game loop.
- Basic menu shell.

**Output:** aplikasi browser dengan scene 3D dasar dan physics loop stabil.

### Phase 2 — Vehicle Prototype

- Satu prototype Motor.
- Satu prototype Mobil.
- Satu prototype Bajaj.
- Steering, suspension, collision, braking, durability, nitro.
- Keyboard/touch/gamepad input abstraction.

**Output:** tiga kendaraan dapat dikendarai dan terasa berbeda.

### Phase 3 — Map Prototype

- Bangun satu lintasan vertikal-slice.
- Starting grid, checkpoint, lap, finish.
- Terrain, surface materials, respawn.
- HUD race dasar.

**Output:** satu race offline dapat diselesaikan end-to-end.

### Phase 4 — Environment System

- Random weather seed.
- Weather transitions.
- Surface grip integration.
- Dynamic day/night.
- Visual effects scaled by graphics preset.

**Output:** cuaca/waktu berfungsi dan tidak bergantung pada graphics preset untuk physics.

### Phase 5 — Single Player

- AI opponents.
- Circuit Race.
- Time Trial.
- Garage dan vehicle selection.
- Results screen.
- Audio dan settings.

**Output:** single-player game loop lengkap.

### Phase 6 — Multiplayer Prototype

- WebSocket on Vercel.
- Shared state/pub-sub.
- Guest identity.
- Room join/leave/ready.
- Server-authoritative race state.
- 2-player then 4-player then 8-player load tests.
- Reconnect dan host migration.

**Output:** multiplayer 2–8 pemain lolos prototype teknis dan pengujian beban.

### Phase 7 — Progression and Economy

- PostgreSQL schema.
- Guest profile persistence.
- XP/RC.
- Unlocks dan garage ownership.
- Daily challenge/achievement.
- Leaderboards dan RR.
- Anti-cheat validation.

**Output:** progression persisten dan hasil tervalidasi.

### Phase 8 — Content Production and Optimization

- Lengkapi empat map.
- Lengkapi model kendaraan/skin.
- Audio final.
- LOD dan asset compression.
- Mobile optimization.
- Cross-browser testing.

**Output:** konten initial release lengkap dan performa terukur.

### Phase 9 — Release Readiness

- Security audit.
- Load test.
- Backup/restore test.
- Accessibility/usability pass.
- Bug fixing.
- Documentation.
- Public release.

**Output:** release candidate yang memenuhi acceptance criteria.

---

## 25. Acceptance Criteria

Initial release dianggap memenuhi PRD apabila:

### Gameplay
- [ ] Pemain dapat memulai dan menyelesaikan Single Player Circuit Race.
- [ ] Pemain dapat memainkan Time Trial dan menyimpan personal best.
- [ ] Semua kategori kendaraan dapat dikendarai.
- [ ] Kendaraan Motor, Mobil, dan Bajaj memiliki handling yang berbeda.
- [ ] Checkpoint dan lap validation bekerja.
- [ ] Durability 0 tidak menghentikan kendaraan.
- [ ] Nitro mengonsumsi dan mengisi ulang energi sesuai konfigurasi.
- [ ] Respawn menggunakan checkpoint terakhir yang valid.

### Content
- [ ] Empat map awal tersedia: Desert, Cliff, Forest, City.
- [ ] Setiap map mempunyai layout lintasan berbeda.
- [ ] Lima skin per kategori tersedia setelah finalisasi nama/desain.
- [ ] Asset eksternal memiliki lisensi yang sesuai.

### Environment
- [ ] Semua jenis cuaca yang didukung dapat dipilih oleh random system pada semua map.
- [ ] Weather seed dibuat dan dikendalikan server pada multiplayer.
- [ ] Semua pemain dalam satu room menerima weather/time state yang sama.
- [ ] Surface grip dipengaruhi cuaca dan permukaan.
- [ ] Graphics preset tidak mengubah physics.

### Multiplayer
- [ ] Room mendukung 2–8 pemain.
- [ ] Ready/countdown bekerja.
- [ ] Race state tersinkronisasi.
- [ ] Reconnect memulihkan state yang diperlukan.
- [ ] Room state tidak bergantung pada memory satu Vercel Function instance.
- [ ] Hasil dan reward divalidasi server.

### Identity and Progression
- [ ] Guest profile dibuat otomatis tanpa login.
- [ ] Username dapat diedit.
- [ ] Progression dan vehicle unlock tersimpan di database.
- [ ] Transaksi RC tidak dapat diklaim berulang.
- [ ] UI menjelaskan risiko kehilangan akses Guest profile bila browser data dihapus.

### Quality
- [ ] Kontrol keyboard, touchscreen, dan gamepad berfungsi pada perangkat yang didukung.
- [ ] Game dapat menyesuaikan graphics preset.
- [ ] Tidak ada blocker pada race flow utama.
- [ ] Load test 8 pemain lulus pada konfigurasi deployment yang ditetapkan.
- [ ] Observability tersedia untuk error dan performa utama.

---

## 26. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| WebSocket function mencapai duration limit | Koneksi race terputus | Reconnect, snapshot recovery, batas race yang realistis, uji duration |
| Pemain satu room berada di function instance berbeda | State tidak sinkron | Shared state/pub-sub eksternal, room coordinator, cross-instance tests |
| Vercel serverless kurang cocok untuk simulasi 30 Hz pada skala target | Latency/biaya tinggi | Prototype 2/4/8 pemain, profiling, evaluasi managed realtime/dedicated service bila gagal |
| Physics kategori kendaraan sulit diseimbangkan | Kendaraan terasa tidak adil | Parameter terpisah, telemetry, playtest lintas map |
| Asset 3D terlalu berat | Loading lama/FPS rendah | LOD, KTX2, geometry compression, staged loading |
| Mobile thermal/memory pressure | FPS turun/crash | Graphics scaling, profiling pada perangkat nyata, asset budget |
| Guest data hilang | Pemain kehilangan progression | Peringatan jelas, rencana recovery/export code lanjutan |
| Client memalsukan reward | Ekonomi/leaderboard rusak | Server authority, idempotency, transaction ledger |
| Aset pihak ketiga tidak jelas lisensinya | Risiko legal | Asset register dan license review sebelum release |
| Random weather terasa tidak adil | Race terlalu sulit/acak | Transisi terkendali, konfigurasi per weather, balancing dan shared state |

---

## 27. Keputusan Final dan Hal yang Masih Perlu Dituning

### 27.1 Keputusan yang Sudah Final

- Vehicle Racing 1 adalah game balap 3D browser.
- Single Player dan Online Multiplayer tersedia.
- Kamera default third-person chase.
- Kategori: Motor, Mobil, Bajaj.
- Mode: Circuit Race dan Time Trial.
- Map: Desert, Cliff, Forest, City.
- Cuaca random dynamic dan semua jenis cuaca tersedia pada semua map.
- Dynamic day/night.
- Guest only, tanpa registrasi/login pada initial release.
- Kontrol keyboard, touchscreen, dan gamepad.
- Durability 0: kendaraan masih dapat bergerak dengan performa sangat berkurang.
- Nitro memakai energi dan mengisi ulang saat tidak digunakan.
- Respawn di checkpoint terakhir.
- AI pada Single Player.
- Asset pipeline hybrid.
- Frontend dan backend aplikasi di Vercel.
- Multiplayer target 2–8 pemain per room.
- Single Player Circuit: 1 pemain + maksimal 11 AI.
- Time Trial: 1 pemain.
- Database PostgreSQL + Prisma.
- Tidak ada real-money purchase/pay-to-win pada initial release.

### 27.2 Draft/Parameter yang Perlu Divalidasi

- Angka physics final per kendaraan/skin.
- Harga kendaraan dan kosmetik.
- Reward XP/RC.
- Nitro consumption/recharge.
- Probabilitas dan durasi tiap cuaca.
- Penalti respawn.
- Track-cut penalty Time Trial.
- Detail recovery Guest profile.
- Algoritma RR.
- Target latency dan biaya multiplayer.
- Provider shared state/Redis-compatible service.
- Apakah Colyseus dapat digunakan dengan baik pada desain Vercel Functions yang dipilih.
- Bajaj skin names dan final vehicle art direction.

Parameter draft harus disimpan sebagai konfigurasi agar mudah disesuaikan tanpa mengubah banyak bagian kode.

---

## 28. Referensi Teknis

Dokumentasi platform dapat berubah; detail deployment harus diverifikasi kembali saat implementasi.

- [Vercel — Serving WebSockets with Vercel Functions](https://vercel.com/docs/functions/websockets)
- [Vercel — Functions Limits](https://vercel.com/docs/functions/limitations)
- [Vercel — Configuring Maximum Duration](https://vercel.com/docs/functions/configuring-functions/duration)
- [Vercel Changelog — WebSocket Support Generally Available](https://vercel.com/changelog/websocket-support-is-now-generally-available)
- [Three.js Documentation](https://threejs.org/docs/)
- [Rapier Documentation](https://rapier.rs/docs/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [Prisma Documentation](https://www.prisma.io/docs)
- [glTF Specification](https://registry.khronos.org/glTF/)

---

**Akhir dokumen — Vehicle Racing 1 PRD v1.0**
