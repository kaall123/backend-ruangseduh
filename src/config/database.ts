import mysql from 'mysql2';
import dotenv from 'dotenv';

dotenv.config();

// --- Bagian khusus Aiven (dikomentari sementara saat pakai Wi-Fi sekolah / MySQL lokal) ---
// import fs from 'fs';
// import path from 'path';
// const caPath = path.resolve('certs/ca.pem');
// const sslConfig = fs.existsSync(caPath)
//   ? { ca: fs.readFileSync(caPath) }
//   : { rejectUnauthorized: false };

export const db = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'db_ruang_seduh',
  // ssl: sslConfig, // Nonaktifkan SSL saat memakai MySQL lokal
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

db.getConnection((err, connection) => {
  if (err) {
    console.error('Koneksi database GAGAL:', err.message);
    return;
  }
  console.log('Database berhasil terhubung');
  connection.release();
});