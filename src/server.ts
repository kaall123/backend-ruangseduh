import express, { Request, Response } from 'express'; // Mengimpor Express serta tipe Request dan Response untuk membangun server & endpoint API
import cors from 'cors'; // Mengimpor middleware CORS agar frontend (seperti Flutter Web) bisa memanggil API lintas origin
import { db } from './config/database.js'; // Mengimpor koneksi database MySQL
import apiRoutes from './routes/apiRoutes.js'; // Mengimpor router modular yang berisi rute auth, categories, dan products

const app = express(); // Membuat instance aplikasi Express
const PORT = 3000; // Menentukan port lokal tempat server backend berjalan (http://localhost:3000)

// Middleware
app.use(cors({ // Mengaktifkan CORS pada seluruh endpoint
  origin: '*', // Mengizinkan akses dari origin/domain manapun (termasuk Flutter Web)
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], // Metode HTTP yang diizinkan
  allowedHeaders: ['Content-Type', 'Authorization'] // Header HTTP yang diizinkan pada request
}));
app.use(express.json({ limit: '10mb' })); // Mem-parsing body request berformat JSON dengan batas ukuran maksimal 10MB (mendukung gambar/base64)
app.use(express.urlencoded({ extended: true, limit: '10mb' })); // Mem-parsing body request form-urlencoded hingga batas 10MB
app.use(express.static('public')); // Menyajikan file statis di folder 'public' (misal gambar hasil upload di /uploads/...)

// Jalur Utama API (Semua rute auth, products, categories, orders diatur di sini)
app.use('/api', apiRoutes); // Memasang apiRoutes dengan prefix '/api' (sehingga /forgot-password menjadi /api/forgot-password)

// Endpoint Statistik Ringkasan Dashboard Admin (Data Asli dari MySQL)
app.get('/api/admin/summary', async (req: Request, res: Response) => { // Handler GET untuk mengambil angka ringkasan dashboard admin
  try {
    const [[productCount]]: any = await db // Menjalankan query Promise untuk menghitung total produk
      .promise() // Menggunakan antarmuka Promise dari mysql2 agar bisa di-await
      .query('SELECT COUNT(*) AS total FROM products'); // Mengambil jumlah baris pada tabel products

    const [[categoryCount]]: any = await db // Query untuk menghitung total kategori
      .promise()
      .query('SELECT COUNT(*) AS total FROM categories'); // Mengambil jumlah baris pada tabel categories

    const [[orderCount]]: any = await db // Query untuk menghitung total seluruh pesanan
      .promise()
      .query('SELECT COUNT(*) AS total FROM orders'); // Mengambil jumlah baris pada tabel orders

    const [[pendingOrderCount]]: any = await db // Query untuk menghitung pesanan yang masih aktif/belum selesai
      .promise()
      .query(
        `SELECT COUNT(*) AS total 
         FROM orders 
         WHERE LOWER(status) IN ('sedang dibuat', 'menunggu', 'pending')` // Mencocokkan status secara case-insensitive
      );

    const [[customerCount]]: any = await db // Query untuk menghitung jumlah pengguna dengan role 'customer'
      .promise()
      .query("SELECT COUNT(*) AS total FROM users WHERE role = 'customer'"); // Menghitung akun customer di tabel users

    res.json({ // Mengirimkan respons JSON berisi statistik ringkasan
      success: true, // Penanda request berhasil
      data: {
        totalProducts: Number(productCount.total) || 0, // Total produk (konversi ke number, fallback 0)
        totalCategories: Number(categoryCount.total) || 0, // Total kategori
        totalOrders: Number(orderCount.total) || 0, // Total pesanan
        pendingOrders: Number(pendingOrderCount.total) || 0, // Total pesanan yang masih diproses/menunggu
        totalCustomers: Number(customerCount.total) || 0, // Total akun customer
      },
    });
  } catch (err: any) { // Menangkap error jika terjadi kegagalan query atau koneksi database
    res.status(500).json({ success: false, message: err.message }); // Mengembalikan status 500 beserta pesan error
  }
});

// Endpoint Order
app.get('/api/orders', async (req: Request, res: Response) => { // Handler GET untuk mengambil daftar seluruh pesanan beserta username pemesan
  try {
    const [rows] = await db.promise().query(`
      SELECT o.*, u.username 
      FROM orders o 
      JOIN users u ON o.user_id = u.id 
      ORDER BY o.created_at DESC
    `); // Menggabungkan tabel orders dengan users untuk mendapatkan username, diurutkan dari pesanan terbaru
    res.json({ success: true, orders: rows }); // Mengirimkan daftar pesanan dalam properti 'orders'
  } catch (err: any) { // Menangani error database
    res.status(500).json({ success: false, message: err.message }); // Mengembalikan status 500 beserta pesan error
  }
});

app.post('/api/orders', async (req: Request, res: Response) => { // Handler POST untuk membuat pesanan baru dari checkout
  try {
    const { user_id, total_price, status, items } = req.body; // Mengambil data pesanan dari body request

    const [result]: any = await db.promise().query( // Menyimpan data pesanan baru ke tabel orders
      'INSERT INTO orders (user_id, total_price, status, items) VALUES (?, ?, ?, ?)',
      [user_id, total_price, status || 'Sedang Dibuat', items || 'Paket Kopi Ruang Seduh'] // Menggunakan nilai default jika status atau items kosong
    );

    res.status(201).json({ // Mengembalikan status 201 (Created) karena pesanan berhasil dibuat
      success: true, // Penanda pesanan berhasil disimpan
      message: 'Pesanan berhasil dibuat!', // Pesan konfirmasi
      orderId: result.insertId, // Mengembalikan ID pesanan baru yang dibuat MySQL
    });
  } catch (err: any) { // Menangani error saat insert pesanan
    res.status(500).json({ success: false, message: err.message }); // Mengembalikan status 500 beserta pesan error
  }
});

// Update Status Pesanan (Untuk Admin: misal 'Sedang Dibuat' -> 'Selesai')
app.patch('/api/orders/:id/status', async (req: Request, res: Response) => { // Handler PATCH untuk mengubah status pesanan berdasarkan :id
  try {
    const { id } = req.params; // Mengambil ID pesanan dari parameter URL
    const { status } = req.body; // Mengambil status baru dari body request

    if (!status || typeof status !== 'string' || status.trim() === '') { // Validasi agar status tidak kosong atau bukan string
      return res.status(400).json({ // Mengembalikan status 400 (Bad Request)
        success: false,
        message: 'Status pesanan wajib diisi.',
      });
    }

    const [result]: any = await db // Menjalankan query UPDATE status pesanan
      .promise()
      .query('UPDATE orders SET status = ? WHERE id = ?', [status.trim(), id]);

    if (result.affectedRows === 0) { // Jika tidak ada baris yang terubah berarti ID pesanan tidak ditemukan
      return res.status(404).json({ // Mengembalikan status 404 (Not Found)
        success: false,
        message: 'Pesanan tidak ditemukan.',
      });
    }

    res.json({ // Mengembalikan respons sukses update status
      success: true,
      message: `Status pesanan #${id} diperbarui menjadi "${status.trim()}".`,
    });
  } catch (err: any) { // Menangani error database saat update status
    res.status(500).json({ success: false, message: err.message }); // Mengembalikan status 500 beserta pesan error
  }
});

// Endpoint Users
app.get('/api/users', async (req: Request, res: Response) => { // Handler GET untuk mengambil daftar pengguna (tanpa kolom password)
  try {
    const [rows] = await db.promise().query('SELECT id, username, email, role FROM users'); // Memilih kolom aman saja dari tabel users
    res.json({ success: true, users: rows }); // Mengirimkan daftar pengguna dalam properti 'users'
  } catch (err: any) { // Menangani error query users
    res.status(500).json({ success: false, message: err.message }); // Mengembalikan status 500 beserta pesan error
  }
});

// Hapus Customer dari Dashboard Admin
app.delete('/api/users/:id', async (req: Request, res: Response) => { // Handler DELETE untuk menghapus akun user berdasarkan :id
  try {
    const { id } = req.params; // Mengambil ID pengguna dari URL

    const [rows]: any = await db // Mengecek data pengguna target terlebih dahulu
      .promise()
      .query('SELECT id, role, username FROM users WHERE id = ?', [id]);

    if (!rows || rows.length === 0) { // Jika pengguna dengan ID tersebut tidak ada
      return res.status(404).json({ // Mengembalikan status 404 (Not Found)
        success: false,
        message: 'Pengguna tidak ditemukan.',
      });
    }

    if (rows[0].role === 'admin') { // Proteksi agar akun ber-role 'admin' tidak bisa dihapus
      return res.status(403).json({ // Mengembalikan status 403 (Forbidden)
        success: false,
        message: 'Akun admin tidak boleh dihapus.',
      });
    }

    await db.promise().query('DELETE FROM users WHERE id = ?', [id]); // Menghapus data customer dari tabel users

    res.json({ // Mengembalikan respons sukses penghapusan
      success: true,
      message: `Customer "${rows[0].username}" berhasil dihapus.`,
    });
  } catch (err: any) { // Menangani error saat menghapus user
    res.status(500).json({ success: false, message: err.message }); // Mengembalikan status 500 beserta pesan error
  }
});

// Tes Server
app.get('/', (req: Request, res: Response) => { // Handler GET root '/' untuk mengecek apakah server backend aktif
  res.json({ message: 'Selamat datang di API Backend Ruang Seduh (Modular TS)!' }); // Mengembalikan pesan sambutan JSON
});

// Jalankan Server
app.listen(PORT, () => { // Menjalankan server Express agar mendengarkan request di PORT yang ditentukan
  console.log(`Server TS Ruang Seduh berjalan di http://localhost:${PORT}`); // Menampilkan log di terminal saat server berhasil jalan
});