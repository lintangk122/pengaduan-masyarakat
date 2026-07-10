import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { ComplaintState, Complaint } from '../types';
import { API_BASE_URL } from './authSlice';
import * as db from '../database/db';
import * as Network from 'expo-network';

// Helper untuk mengecek koneksi internet
const checkInternetConnection = async (): Promise<boolean> => {
  try {
    const state = await Network.getNetworkStateAsync();
    // Gunakan isConnected saja, karena isInternetReachable sering bernilai null pada emulator Android atau web
    return !!state.isConnected;
  } catch {
    return false;
  }
};

// Thunk untuk mengambil semua pengaduan
export const fetchComplaints = createAsyncThunk(
  'complaints/fetchAll',
  async (_, { getState, rejectWithValue }) => {
    const isOnline = await checkInternetConnection();
    const state: any = getState();
    const token = state.auth.token;

    if (!isOnline) {
      // Offline: Ambil dari SQLite cache lokal
      const cached = await db.getCachedComplaints();
      return { complaints: cached, source: 'offline' };
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/complaints`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (!response.ok) {
        return rejectWithValue(data.message || 'Gagal mengambil data pengaduan');
      }

      const serverComplaints = data.data as Complaint[];

      // Update SQLite cache: Simpan data dari server ke SQLite lokal bertanda synced = 1
      for (const comp of serverComplaints) {
        await db.saveOfflineComplaint({
          ...comp,
          id: comp._id, // gunakan id MongoDB sebagai local id
          synced: 1,
        });
      }

      // Ambil kembali semua data yang ada di database lokal agar gabungan offline & online rapi
      const merged = await db.getCachedComplaints();
      return { complaints: merged, source: 'online' };
    } catch (err: any) {
      // Jika request server gagal, fallback ke SQLite
      const cached = await db.getCachedComplaints();
      return { complaints: cached, source: 'offline' };
    }
  }
);

// Thunk untuk membuat pengaduan baru (Online / Offline First)
export const createComplaint = createAsyncThunk(
  'complaints/create',
  async (complaintData: Omit<Complaint, 'userId' | 'createdAt' | 'synced' | 'status'>, { getState, rejectWithValue }) => {
    const isOnline = await checkInternetConnection();
    const state: any = getState();
    const token = state.auth.token;
    const user = state.auth.user;

    if (!user) {
      return rejectWithValue('User tidak terautentikasi');
    }

    const localId = Date.now().toString();
    const newComplaint: Complaint = {
      ...complaintData,
      id: localId,
      status: 'pending',
      userId: user.id,
      createdAt: new Date().toISOString(),
      synced: isOnline ? 1 : 0,
    };

    if (!isOnline) {
      // MODE OFFLINE: Simpan di SQLite lokal
      await db.saveOfflineComplaint(newComplaint);
      return { complaint: newComplaint, status: 'offline_saved' };
    }

    // MODE ONLINE: Kirim ke API Gateway
    try {
      const response = await fetch(`${API_BASE_URL}/api/complaints`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: newComplaint.title,
          description: newComplaint.description,
          photo: newComplaint.photo,
          latitude: newComplaint.location.latitude,
          longitude: newComplaint.location.longitude,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        return rejectWithValue(data.message || 'Gagal mengirim pengaduan');
      }

      // Simpan respons server ke SQLite dengan synced = 1
      const savedServerComplaint: Complaint = {
        ...data.data,
        id: data.data._id,
        synced: 1,
      };
      await db.saveOfflineComplaint(savedServerComplaint);

      return { complaint: savedServerComplaint, status: 'online_sent' };
    } catch (err: any) {
      // Jika request gagal karena kendala jaringan mendadak, fallback simpan ke SQLite offline
      newComplaint.synced = 0;
      await db.saveOfflineComplaint(newComplaint);
      return { complaint: newComplaint, status: 'offline_saved' };
    }
  }
);

// Thunk untuk sinkronisasi data offline ke server
export const syncOfflineComplaints = createAsyncThunk(
  'complaints/syncOffline',
  async (_, { getState, dispatch, rejectWithValue }) => {
    const isOnline = await checkInternetConnection();
    if (!isOnline) {
      return rejectWithValue('Koneksi internet tidak tersedia untuk sinkronisasi');
    }

    const state: any = getState();
    const token = state.auth.token;
    if (!token) return;

    try {
      // Ambil pengaduan yang belum disinkronkan dari SQLite
      const unsynced = await db.getUnsyncedComplaints();
      if (unsynced.length === 0) {
        return { syncedCount: 0 };
      }

      let syncedCount = 0;

      for (const comp of unsynced) {
        try {
          const response = await fetch(`${API_BASE_URL}/api/complaints`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              title: comp.title,
              description: comp.description,
              photo: comp.photo,
              latitude: comp.location.latitude,
              longitude: comp.location.longitude,
            }),
          });

          if (response.ok) {
            const data = await response.json();
            // Hapus data offline lama, dan simpan data server baru ke SQLite
            await db.deleteComplaint(comp.id!);
            await db.saveOfflineComplaint({
              ...data.data,
              id: data.data._id,
              synced: 1,
            });
            syncedCount++;
          }
        } catch (singleErr) {
          console.error(`[SYNC] Gagal mensinkronkan id ${comp.id}:`, singleErr);
        }
      }

      // Muat ulang daftar pengaduan dari database lokal
      dispatch(fetchComplaints());
      return { syncedCount };
    } catch (err: any) {
      return rejectWithValue(err.message || 'Sinkronisasi gagal');
    }
  }
);

// Thunk untuk admin membalas pengaduan
export const replyComplaint = createAsyncThunk(
  'complaints/reply',
  async ({ id, reply }: { id: string; reply: string }, { getState, rejectWithValue }) => {
    const isOnline = await checkInternetConnection();
    if (!isOnline) {
      return rejectWithValue('Membalas laporan membutuhkan koneksi internet (Online).');
    }

    const state: any = getState();
    const token = state.auth.token;

    try {
      const response = await fetch(`${API_BASE_URL}/api/complaints/${id}/reply`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ reply }),
      });

      const data = await response.json();
      if (!response.ok) {
        return rejectWithValue(data.message || 'Gagal membalas pengaduan');
      }

      // Update SQLite cache jika diperlukan, tetapi biasanya kita bisa biarkan list update
      return data.data; // Mengembalikan updatedComplaint
    } catch (err: any) {
      return rejectWithValue(err.message || 'Gagal terhubung ke server');
    }
  }
);

// Thunk untuk admin menghapus pengaduan
export const deleteComplaint = createAsyncThunk(
  'complaints/delete',
  async (id: string, { getState, rejectWithValue }) => {
    const isOnline = await checkInternetConnection();
    if (!isOnline) {
      return rejectWithValue('Menghapus laporan membutuhkan koneksi internet (Online).');
    }

    const state: any = getState();
    const token = state.auth.token;

    try {
      const response = await fetch(`${API_BASE_URL}/api/complaints/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (!response.ok) {
        return rejectWithValue(data.message || 'Gagal menghapus pengaduan');
      }

      // Hapus dari SQLite cache lokal
      await db.deleteComplaint(id);

      return id;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Gagal terhubung ke server');
    }
  }
);

const initialState: ComplaintState = {
  complaints: [],
  isLoading: false,
  isSyncing: false,
  error: null,
};

const complaintSlice = createSlice({
  name: 'complaints',
  initialState,
  reducers: {
    clearComplaintError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Fetch Complaints
    builder.addCase(fetchComplaints.pending, (state) => {
      state.isLoading = true;
      state.error = null;
    });
    builder.addCase(fetchComplaints.fulfilled, (state, action) => {
      state.isLoading = false;
      state.complaints = action.payload.complaints;
    });
    builder.addCase(fetchComplaints.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.payload as string;
    });

    // Create Complaint
    builder.addCase(createComplaint.pending, (state) => {
      state.isLoading = true;
      state.error = null;
    });
    builder.addCase(createComplaint.fulfilled, (state, action) => {
      state.isLoading = false;
      
      // Jika pengaduan offline, kita tambahkan ke daftar teratas
      // Jika online, fetchComplaints dipicu secara terpisah atau kita masukkan ke list
      const existingIndex = state.complaints.findIndex(c => c.id === action.payload.complaint.id);
      if (existingIndex >= 0) {
        state.complaints[existingIndex] = action.payload.complaint;
      } else {
        state.complaints.unshift(action.payload.complaint);
      }
    });
    builder.addCase(createComplaint.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.payload as string;
    });

    // Sync Offline
    builder.addCase(syncOfflineComplaints.pending, (state) => {
      state.isSyncing = true;
    });
    builder.addCase(syncOfflineComplaints.fulfilled, (state) => {
      state.isSyncing = false;
    });
    builder.addCase(syncOfflineComplaints.rejected, (state) => {
      state.isSyncing = false;
    });

    // Reply Complaint
    builder.addCase(replyComplaint.fulfilled, (state, action) => {
      const updated = action.payload;
      const index = state.complaints.findIndex(c => c._id === updated._id || c.id === updated.id);
      if (index >= 0) {
        state.complaints[index] = updated;
      }
    });

    // Delete Complaint
    builder.addCase(deleteComplaint.fulfilled, (state, action) => {
      const id = action.payload;
      state.complaints = state.complaints.filter(c => c._id !== id && c.id !== id);
    });
  },
});

export const { clearComplaintError } = complaintSlice.actions;
export default complaintSlice.reducer;
