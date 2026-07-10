import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  nama: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ['masyarakat', 'admin'],
    default: 'masyarakat',
  },
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
export default User;
