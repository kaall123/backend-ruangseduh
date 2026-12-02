import { Request, Response } from 'express';
import { db } from '../config/database.js';

// Buat pesanan baru (POST /api/orders)
export const createOrder = (req: Request, res: Response) => {
  const {
    user_id,
    userId,
    items,
    total_price,
    totalPrice,
    status,
  } = req.body;

  const rawUserId = user_id ?? userId;
  const resolvedUserId =
    rawUserId !== undefined &&
    rawUserId !== null &&
    String(rawUserId).trim() !== '' &&
    !Number.isNaN(Number(rawUserId))
      ? Number(rawUserId)
      : null;

  if (resolvedUserId === null) {
    return res.status(400).json({
      success: false,
      message: 'user_id wajib diisi dan harus berupa angka valid. Silakan login ulang.',
    });
  }

  const resolvedItems =
    typeof items === 'string' ? items : JSON.stringify(items ?? []);
  const resolvedTotalPrice = Number(total_price ?? totalPrice ?? 0);
  const resolvedStatus =
    (status ?? 'Sedang Dibuat').toString().trim() || 'Sedang Dibuat';

  if (Number.isNaN(resolvedTotalPrice)) {
    return res.status(400).json({
      success: false,
      message: 'total_price harus berupa angka yang valid',
    });
  }

  const insertQuery = `
    INSERT INTO orders (user_id, items, total_price, status)
    VALUES (?, ?, ?, ?)
  `;

  db.query(
    insertQuery,
    [resolvedUserId, resolvedItems, resolvedTotalPrice, resolvedStatus],
    (err, result: any) => {
      if (err) {
        return res.status(500).json({ success: false, message: err.message });
      }

      return res.status(201).json({
        success: true,
        message: 'Pesanan berhasil dibuat!',
        orderId: result.insertId,
      });
    }
  );
};

// Ambil daftar pesanan (GET /api/orders)
export const getOrders = (req: Request, res: Response) => {
  const userIdParam = req.query.userId ?? req.query.user_id;

  const parsedUserId =
    userIdParam !== undefined &&
    userIdParam !== null &&
    String(userIdParam).trim() !== '' &&
    !Number.isNaN(Number(userIdParam))
      ? Number(userIdParam)
      : null;

  const baseQuery = 'SELECT * FROM orders ORDER BY id DESC';

  db.query(baseQuery, (err, rows: any) => {
    if (err) {
      return res.status(500).json({ success: false, message: err.message });
    }

    const list: any[] = Array.isArray(rows) ? rows : [];

    if (parsedUserId === null) {
      return res.json({ success: true, orders: list, data: list });
    }

    const filtered = list.filter((row) => {
      const rowUserId =
        row.user_id !== undefined &&
        row.user_id !== null &&
        String(row.user_id).trim() !== '' &&
        !Number.isNaN(Number(row.user_id))
          ? Number(row.user_id)
          : null;

      return rowUserId === parsedUserId;
    });

    return res.json({ success: true, orders: filtered, data: filtered });
  });
};