import { Request, Response } from 'express'; // Mengimpor tipe Request dan Response dari Express
import cloudinary from '../config/cloudinary.js'; // Mengimpor instance Cloudinary yang sudah dikonfigurasi
import { db } from '../config/database.js'; // Mengimpor koneksi database MySQL

// Helper upload buffer gambar ke Cloudinary dan mengembalikan secure_url
function uploadBufferToCloudinary(fileBuffer: Buffer, folder = 'ruang-seduh/products'): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder },
      (error, result) => {
        if (error || !result) {
          return reject(error || new Error('Gagal mengunggah gambar ke Cloudinary'));
        }
        resolve(result.secure_url);
      }
    );
    stream.end(fileBuffer);
  });
}

// Helper opsional jika masih ada kiriman base64 dari client lama
function uploadBase64ToCloudinary(base64Data?: string, folder = 'ruang-seduh/products'): Promise<string | null> {
  if (!base64Data) return Promise.resolve(null);
  const formattedBase64 = base64Data.startsWith('data:')
    ? base64Data
    : `data:image/jpeg;base64,${base64Data}`;

  return cloudinary.uploader
    .upload(formattedBase64, { folder })
    .then((result) => result.secure_url);
}

// Ambil Kategori
export const getCategories = (req: Request, res: Response) => {
  db.query('SELECT * FROM categories', (err, results) => {
    if (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, data: results });
  });
};

// Ambil Produk / Menu Ruang Seduh
export const getProducts = (req: Request, res: Response) => {
  const query = `
    SELECT p.*, c.name as category_name 
    FROM products p 
    LEFT JOIN categories c ON p.category_id = c.id
  `;
  db.query(query, (err, results) => {
    if (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
    res.json({ success: true, data: results });
  });
};

// Tambah Produk Baru (Untuk Admin)
export const addProduct = async (req: Request, res: Response) => {
  try {
    const { name, price, stock, category_id, description, image, image_url, image_base64 } = req.body;

    const categoryIdNum = Number(category_id) || 1;
    const priceNum = Number(price);
    const stockNum = stock !== undefined && stock !== '' ? Number(stock) : 10;

    if (!name || Number.isNaN(priceNum)) {
      return res.status(400).json({
        success: false,
        message: 'Name dan price wajib diisi dengan format yang valid',
      });
    }

    // Pastikan category_id tersedia di tabel categories
    db.query('SELECT id FROM categories WHERE id = ?', [categoryIdNum], async (catErr, catRows: any) => {
      if (catErr) {
        return res.status(500).json({ success: false, message: catErr.message });
      }
      if (!catRows || catRows.length === 0) {
        return res.status(400).json({
          success: false,
          message: `Kategori dengan id ${categoryIdNum} tidak ditemukan di tabel categories`,
        });
      }

      try {
        let savedImageUrl: string | null = null;
        if (req.file) {
          savedImageUrl = await uploadBufferToCloudinary(req.file.buffer);
        } else if (image_base64) {
          savedImageUrl = await uploadBase64ToCloudinary(image_base64);
        } else {
          savedImageUrl = image ?? image_url ?? null;
        }

        const query = `
          INSERT INTO products (name, price, stock, category_id, description, image) 
          VALUES (?, ?, ?, ?, ?, ?)
        `;

        db.query(
          query,
          [
            name,
            priceNum,
            Number.isNaN(stockNum) ? 10 : stockNum,
            categoryIdNum,
            description || '',
            savedImageUrl,
          ],
          (err, results: any) => {
            if (err) {
              return res.status(500).json({ success: false, message: err.message });
            }
            res.status(201).json({
              success: true,
              message: 'Produk berhasil ditambahkan!',
              productId: results.insertId,
              image: savedImageUrl,
            });
          }
        );
      } catch (uploadError: any) {
        return res.status(500).json({
          success: false,
          message: uploadError?.message || 'Gagal mengunggah gambar produk ke Cloudinary',
        });
      }
    });
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      message: error?.message || 'Terjadi kesalahan pada server',
    });
  }
};

// Edit Produk (Untuk Admin)
export const updateProduct = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, price, stock, category_id, description, image, image_url, image_base64 } = req.body;

    const categoryIdNum =
      category_id !== undefined && category_id !== '' ? Number(category_id) : null;
    const priceNum =
      price !== undefined && price !== '' ? Number(price) : null;
    const stockNum =
      stock !== undefined && stock !== '' ? Number(stock) : null;

    if (categoryIdNum !== null && Number.isNaN(categoryIdNum)) {
      return res.status(400).json({
        success: false,
        message: 'category_id harus berupa angka yang valid',
      });
    }

    if (priceNum !== null && Number.isNaN(priceNum)) {
      return res.status(400).json({
        success: false,
        message: 'price harus berupa angka yang valid',
      });
    }

    if (stockNum !== null && Number.isNaN(stockNum)) {
      return res.status(400).json({
        success: false,
        message: 'stock harus berupa angka yang valid',
      });
    }

    const lanjutUpdate = async () => {
      try {
        let savedImageUrl: string | null = null;
        if (req.file) {
          savedImageUrl = await uploadBufferToCloudinary(req.file.buffer);
        } else if (image_base64) {
          savedImageUrl = await uploadBase64ToCloudinary(image_base64);
        } else {
          savedImageUrl = image ?? image_url ?? null;
        }

        const query = `
          UPDATE products 
          SET name = COALESCE(?, name),
              price = COALESCE(?, price),
              stock = COALESCE(?, stock),
              category_id = COALESCE(?, category_id),
              description = COALESCE(?, description),
              image = COALESCE(?, image)
          WHERE id = ?
        `;

        db.query(
          query,
          [
            name ?? null,
            priceNum,
            stockNum,
            categoryIdNum,
            description ?? null,
            savedImageUrl,
            id,
          ],
          (err, results: any) => {
            if (err) {
              return res.status(500).json({ success: false, message: err.message });
            }
            if (results.affectedRows === 0) {
              return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
            }
            res.json({
              success: true,
              message: 'Produk berhasil diperbarui!',
              image: savedImageUrl,
            });
          }
        );
      } catch (uploadError: any) {
        return res.status(500).json({
          success: false,
          message: uploadError?.message || 'Gagal mengunggah gambar produk ke Cloudinary',
        });
      }
    };

    if (categoryIdNum !== null) {
      db.query('SELECT id FROM categories WHERE id = ?', [categoryIdNum], (catErr, catRows: any) => {
        if (catErr) {
          return res.status(500).json({ success: false, message: catErr.message });
        }
        if (!catRows || catRows.length === 0) {
          return res.status(400).json({
            success: false,
            message: `Kategori dengan id ${categoryIdNum} tidak ditemukan di tabel categories`,
          });
        }
        lanjutUpdate();
      });
    } else {
      await lanjutUpdate();
    }
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      message: error?.message || 'Gagal mengunggah gambar produk ke Cloudinary',
    });
  }
};

// Hapus Produk (Untuk Admin)
export const deleteProduct = (req: Request, res: Response) => {
  const { id } = req.params;

  db.query('DELETE FROM products WHERE id = ?', [id], (err, results: any) => {
    if (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
    if (results.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
    }
    res.json({
      success: true,
      message: 'Produk berhasil dihapus!',
    });
  });
};