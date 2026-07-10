export interface User {
  id: string;
  nama: string;
  email: string;
  role: 'masyarakat' | 'admin';
}

export interface Location {
  latitude: number;
  longitude: number;
}

export interface Complaint {
  id?: string; // used for local SQLite DB identification
  _id?: string; // MongoDB ObjectId
  title: string;
  description: string;
  photo?: string | null; // Base64
  location: Location;
  status: 'pending' | 'diterima' | 'proses' | 'selesai';
  userId: string;
  createdAt: string;
  synced: number; // 0 = False (stored in local SQLite), 1 = True (persisted in MongoDB)
  adminReply?: string;
}

export interface AuthState {
  token: string | null;
  user: User | null;
  isLoading: boolean;
  error: string | null;
}

export interface ComplaintState {
  complaints: Complaint[];
  isLoading: boolean;
  isSyncing: boolean;
  error: string | null;
}
