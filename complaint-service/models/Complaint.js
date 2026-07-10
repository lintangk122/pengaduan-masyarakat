import mongoose from 'mongoose';

const complaintSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  photo: {
    type: String, // Base64 Data URI
  },
  location: {
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
  },
  status: {
    type: String,
    enum: ['pending', 'diterima', 'proses', 'selesai'],
    default: 'pending',
  },
  adminReply: {
    type: String,
  },
  userId: {
    type: String,
    required: true, // Diekstrak dari JWT via API Gateway
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Complaint = mongoose.model('Complaint', complaintSchema);
export default Complaint;
