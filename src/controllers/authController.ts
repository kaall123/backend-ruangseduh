import { Request, Response } from 'express';
import { db } from '../config/database.js';

export const loginUser = (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email dan password wajib diisi!' });
  }

  const cleanEmail = email.trim().toLowerCase();

  const query = 'SELECT * FROM users WHERE LOWER(TRIM(email)) = ?';
  db.query(query, [cleanEmail], (err, results: any) => {
    if (err) {
      return res.status(500).json({ success: false, message: err.message });
    }

    if (results.length > 0) {
      const user = results[0];

      if (user.password !== password) {
        return res.status(401).json({ success: false, message: 'Password salah!' });
      }

      const assignedRole = user.email.trim().toLowerCase() === 'dhika@gmail.com' ? 'admin' : 'customer';

      res.json({
        success: true,
        message: 'Login berhasil!',
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: assignedRole,
        },
      });
    } else {
      res.status(401).json({
        success: false,
        message: 'Email tidak terdaftar di database!',
      });
    }
  });
};

export const registerUser = (req: Request, res: Response) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: 'Semua kolom wajib diisi!' });
  }

  const cleanEmail = email.trim().toLowerCase();

  const checkQuery = 'SELECT * FROM users WHERE LOWER(TRIM(email)) = ?';
  db.query(checkQuery, [cleanEmail], (err, existingUsers: any) => {
    if (err) {
      return res.status(500).json({ success: false, message: err.message });
    }

    if (existingUsers.length > 0) {
      return res.status(400).json({ success: false, message: 'Email sudah terdaftar!' });
    }

    const assignedRole = cleanEmail === 'dhika@gmail.com' ? 'admin' : 'customer';
    const cleanName = name.toString().trim();

    const insertQuery = 'INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)';
    db.query(insertQuery, [cleanName, cleanEmail, password, assignedRole], (err, result: any) => {
      if (err) {
        return res.status(500).json({ success: false, message: err.message });
      }

      res.status(201).json({
        success: true,
        message: 'Registrasi berhasil!',
        user: {
          id: result.insertId,
          username: cleanName,
          email: cleanEmail,
          role: assignedRole,
        },
      });
    });
  });
};

export const forgotPassword = (req: Request, res: Response) => {
  const { email, newPassword } = req.body;

  if (!email || !newPassword) {
    return res.status(400).json({
      success: false,
      message: 'Email dan password baru wajib diisi!',
    });
  }

  const cleanEmail = email.trim().toLowerCase();

  const checkQuery = 'SELECT id FROM users WHERE LOWER(TRIM(email)) = ?';
  db.query(checkQuery, [cleanEmail], (err, results: any) => {
    if (err) {
      return res.status(500).json({ success: false, message: err.message });
    }

    if (!results || results.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Email tidak terdaftar di database!',
      });
    }

    const updateQuery = 'UPDATE users SET password = ? WHERE id = ?';
    db.query(updateQuery, [newPassword, results[0].id], (updateErr) => {
      if (updateErr) {
        return res.status(500).json({ success: false, message: updateErr.message });
      }

      return res.json({
        success: true,
        message: 'Password berhasil diperbarui! Silakan login dengan password baru.',
      });
    });
  });
};

export const updateProfile = (req: Request, res: Response) => {
  const { email, username, name, phone, newPassword } = req.body;
  const finalUsername = (username ?? name ?? '').toString().trim();

  if (!email || !finalUsername) {
    return res.status(400).json({
      success: false,
      message: 'Email dan nama/username wajib diisi!',
    });
  }

  const cleanEmail = email.trim().toLowerCase();
  const checkQuery = 'SELECT * FROM users WHERE LOWER(TRIM(email)) = ?';

  db.query(checkQuery, [cleanEmail], (err, results: any) => {
    if (err) {
      return res.status(500).json({ success: false, message: err.message });
    }

    if (!results || results.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Akun tidak ditemukan di database!',
      });
    }

    const existingUser = results[0];
    const updates: string[] = ['username = ?'];
    const params: any[] = [finalUsername];

    if (phone !== undefined && Object.prototype.hasOwnProperty.call(existingUser, 'phone')) {
      updates.push('phone = ?');
      params.push(phone.toString().trim());
    } else if (phone !== undefined && Object.prototype.hasOwnProperty.call(existingUser, 'no_hp')) {
      updates.push('no_hp = ?');
      params.push(phone.toString().trim());
    }

    if (newPassword && newPassword.toString().trim().length > 0) {
      updates.push('password = ?');
      params.push(newPassword.toString().trim());
    }

    params.push(existingUser.id);
    const updateQuery = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;

    db.query(updateQuery, params, (updateErr) => {
      if (updateErr) {
        return res.status(500).json({ success: false, message: updateErr.message });
      }

      const assignedRole =
        cleanEmail === 'dhika@gmail.com' ? 'admin' : (existingUser.role || 'customer');

      return res.json({
        success: true,
        message: 'Profil berhasil diperbarui!',
        user: {
          id: existingUser.id,
          username: finalUsername,
          email: existingUser.email,
          role: assignedRole,
        },
      });
    });
  });
};