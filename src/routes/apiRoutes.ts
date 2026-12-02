import { Router } from 'express';
import {
  loginUser,
  registerUser,
  forgotPassword,
  updateProfile,
} from '../controllers/authController.js';
import {
  getCategories,
  getProducts,
  addProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js';
import {
  createOrder,
  getOrders,
} from '../controllers/orderController.js';
import { upload } from '../middlewares/uploadMiddleware.js';

const router = Router();

// --- ROUTE AUTENTIKASI & PROFIL ---
router.post('/login', loginUser);
router.post('/register', registerUser);
router.post('/forgot-password', forgotPassword);
router.put('/profile', updateProfile);

// --- ROUTE KATEGORI & PRODUK ---
router.get('/categories', getCategories);
router.get('/products', getProducts);
router.post('/products', upload.single('image'), addProduct);
router.put('/products/:id', upload.single('image'), updateProduct);
router.delete('/products/:id', deleteProduct);

// --- ROUTE PESANAN ---
router.get('/orders', getOrders);
router.post('/orders', createOrder);

export default router;