import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import Complaint from './models/Complaint.js';
import activeMqPublisher from './config/activemq.js';

dotenv.config();

const app = express();
// Meningkatkan limit JSON body karena ada foto base64
app.use(express.json({ limit: '50mb' }));
app.use(cors());

// Koneksi ke MongoDB
if (process.env.NODE_ENV !== 'test') {
  mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('[COMPLAINT SERVICE] Connected to MongoDB'))
    .catch(err => console.error('[COMPLAINT SERVICE] MongoDB connection error:', err));
}

// Endpoint Membuat Pengaduan Baru
app.post('/api/complaints', async (req, res) => {
  try {
    const { title, description, photo, latitude, longitude } = req.body;
    
    // x-user-id diekstrak dari JWT oleh API Gateway
    const userId = req.headers['x-user-id'];

    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized: User ID missing from gateway' });
    }

    if (!title || !description || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ message: 'Data pengaduan tidak lengkap' });
    }

    // Simpan ke MongoDB
    const newComplaint = new Complaint({
      title,
      description,
      photo, // Base64
      location: { latitude, longitude },
      userId
    });

    const savedComplaint = await newComplaint.save();

    // Publish pesan ke ActiveMQ secara asinkron tanpa nge-blok response
    activeMqPublisher.publish('queue://complaints.new', savedComplaint)
      .then(() => console.log(`[COMPLAINT SERVICE] Message published for complaint ${savedComplaint._id}`))
      .catch((err) => console.error('[COMPLAINT SERVICE] Failed to publish message:', err.message));

    res.status(201).json({
      message: 'Pengaduan berhasil dibuat',
      data: savedComplaint
    });
  } catch (error) {
    console.error('[COMPLAINT SERVICE] Create complaint error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Endpoint Mengambil Semua Pengaduan
app.get('/api/complaints', async (req, res) => {
  try {
    const complaints = await Complaint.find().sort({ createdAt: -1 });
    res.json({ data: complaints });
  } catch (error) {
    console.error('[COMPLAINT SERVICE] Get complaints error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Endpoint untuk Admin membalas laporan
app.put('/api/complaints/:id/reply', async (req, res) => {
  try {
    const { id } = req.params;
    const { reply } = req.body;
    
    // x-user-role diekstrak oleh API Gateway
    const role = req.headers['x-user-role'];
    
    if (role !== 'admin') {
      return res.status(403).json({ message: 'Hanya admin yang dapat membalas laporan' });
    }

    if (!reply) {
      return res.status(400).json({ message: 'Balasan tidak boleh kosong' });
    }

    const updatedComplaint = await Complaint.findByIdAndUpdate(
      id,
      { 
        adminReply: reply,
        status: 'diterima'
      },
      { new: true }
    );

    if (!updatedComplaint) {
      return res.status(404).json({ message: 'Pengaduan tidak ditemukan' });
    }

    res.json({
      message: 'Berhasil membalas pengaduan',
      data: updatedComplaint
    });
  } catch (error) {
    console.error('[COMPLAINT SERVICE] Reply complaint error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Endpoint untuk Admin menghapus pengaduan
app.delete('/api/complaints/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // x-user-role diekstrak oleh API Gateway
    const role = req.headers['x-user-role'];
    
    if (role !== 'admin') {
      return res.status(403).json({ message: 'Hanya admin yang dapat menghapus pengaduan' });
    }

    const deletedComplaint = await Complaint.findByIdAndDelete(id);

    if (!deletedComplaint) {
      return res.status(404).json({ message: 'Pengaduan tidak ditemukan' });
    }

    res.json({
      message: 'Berhasil menghapus pengaduan',
      data: { id }
    });
  } catch (error) {
    console.error('[COMPLAINT SERVICE] Delete complaint error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

const PORT = process.env.PORT || 3002;
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`[COMPLAINT SERVICE] Server is running on port ${PORT}`);
  });
}

export default app;
