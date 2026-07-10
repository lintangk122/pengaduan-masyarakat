import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import cors from 'cors';
import User from './models/User.js';

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());

// Koneksi ke MongoDB
if (process.env.NODE_ENV !== 'test') {
  mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('[AUTH SERVICE] Connected to MongoDB'))
    .catch(err => console.error('[AUTH SERVICE] MongoDB connection error:', err));
}

// Register Endpoint
app.post('/api/auth/register', async (req, res) => {
  try {
    const { nama, email, password, role } = req.body;

    // Cek apakah user sudah ada
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'Email sudah terdaftar' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Buat user baru
    const newUser = new User({
      nama,
      email,
      password: hashedPassword,
      role: role || 'masyarakat',
    });

    await newUser.save();
    res.status(201).json({ message: 'User berhasil didaftarkan' });
  } catch (error) {
    console.error('[AUTH SERVICE] Register error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Login Endpoint
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Cari user
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Kredensial tidak valid' });
    }

    // Cek password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Kredensial tidak valid' });
    }

    // Buat JWT Token (Payload: id, nama, email, role)
    const payload = {
      id: user._id,
      nama: user.nama,
      email: user.email,
      role: user.role,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

    res.json({
      message: 'Login berhasil',
      token,
      user: payload
    });
  } catch (error) {
    console.error('[AUTH SERVICE] Login error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

const PORT = process.env.PORT || 3001;
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`[AUTH SERVICE] Server is running on port ${PORT}`);
  });
}

export default app;
