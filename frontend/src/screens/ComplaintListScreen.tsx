import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchComplaints, syncOfflineComplaints, replyComplaint, deleteComplaint } from '../store/complaintSlice';
import { logoutUserSync } from '../store/authSlice';
import { Complaint } from '../types';

export default function ComplaintListScreen() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const { complaints, isLoading, isSyncing } = useAppSelector((state) => state.complaints);
  const [refreshing, setRefreshing] = useState(false);
  
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width > 500;

  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  useEffect(() => {
    dispatch(fetchComplaints());
  }, [dispatch]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await dispatch(fetchComplaints());
    setRefreshing(false);
  };

  const handleSync = async () => {
    const result = await dispatch(syncOfflineComplaints());
    if (syncOfflineComplaints.fulfilled.match(result)) {
      const payload = result.payload as { syncedCount: number };
      const msg = `${payload.syncedCount} pengaduan offline berhasil diunggah ke server!`;
      if (Platform.OS === 'web') {
        alert(msg);
      } else {
        Alert.alert('Sinkronisasi Sukses', msg);
      }
    } else {
      const msg = 'Gagal menyinkronkan data. Periksa koneksi internet Anda.';
      if (Platform.OS === 'web') {
        alert(msg);
      } else {
        Alert.alert('Gagal', msg);
      }
    }
  };

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      const confirmLogout = window.confirm('Apakah Anda yakin ingin keluar?');
      if (confirmLogout) {
        dispatch(logoutUserSync());
      }
    } else {
      Alert.alert('Keluar', 'Apakah Anda yakin ingin keluar?', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Keluar', onPress: () => dispatch(logoutUserSync()) },
      ]);
    }
  };

  const handleReplySubmit = async (id: string) => {
    if (!replyText.trim()) {
      Alert.alert('Validasi', 'Balasan tidak boleh kosong.');
      return;
    }
    const result = await dispatch(replyComplaint({ id, reply: replyText }));
    if (replyComplaint.fulfilled.match(result)) {
      setReplyingId(null);
      setReplyText('');
      if (Platform.OS === 'web') {
        alert('Laporan berhasil dibalas dan status menjadi Diterima.');
      } else {
        Alert.alert('Sukses', 'Laporan berhasil dibalas dan status menjadi Diterima.');
      }
    } else {
      const errorMsg = (result.payload as string) || 'Gagal membalas laporan.';
      if (Platform.OS === 'web') {
        alert(errorMsg);
      } else {
        Alert.alert('Gagal', errorMsg);
      }
    }
  };

  const handleDeleteComplaint = (id: string) => {
    const performDelete = async () => {
      const result = await dispatch(deleteComplaint(id));
      if (deleteComplaint.fulfilled.match(result)) {
        if (Platform.OS === 'web') {
          alert('Laporan berhasil dihapus.');
        } else {
          Alert.alert('Sukses', 'Laporan berhasil dihapus.');
        }
      } else {
        const errorMsg = (result.payload as string) || 'Gagal menghapus laporan.';
        if (Platform.OS === 'web') {
          alert(errorMsg);
        } else {
          Alert.alert('Gagal', errorMsg);
        }
      }
    };

    if (Platform.OS === 'web') {
      const confirmDelete = window.confirm('Apakah Anda yakin ingin menghapus laporan ini?');
      if (confirmDelete) {
        performDelete();
      }
    } else {
      Alert.alert(
        'Hapus Laporan',
        'Apakah Anda yakin ingin menghapus laporan ini?',
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Hapus', style: 'destructive', onPress: performDelete },
        ]
      );
    }
  };

  // Hitung jumlah pengaduan offline yang belum disinkronkan
  const unsyncedCount = complaints.filter((c) => c.synced === 0).length;

  const getPhotoUri = (photo: string) => {
    if (photo.startsWith('data:image')) return photo;
    return `data:image/jpeg;base64,${photo}`;
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  const renderComplaintItem = ({ item }: { item: Complaint }) => {
    const isOffline = item.synced === 0;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
          <View style={[styles.statusBadge, (styles as any)[`statusBadge_${item.status}`]]}>
            <Text style={styles.statusBadgeText}>
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>

        <Text style={styles.cardDate}>{formatDate(item.createdAt)}</Text>
        <Text style={styles.cardDesc} numberOfLines={3}>{item.description}</Text>

        {item.photo && (
          <Image
            source={{ uri: getPhotoUri(item.photo) }}
            style={styles.cardImage}
            resizeMode="cover"
          />
        )}

        {item.adminReply && (
          <View style={styles.replyBox}>
            <Text style={styles.replyTitle}>🛡️ Balasan Admin:</Text>
            <Text style={styles.replyText}>{item.adminReply}</Text>
          </View>
        )}

        {user?.role === 'admin' && !isOffline && (
          <View style={styles.adminActionContainer}>
            {replyingId === (item.id || item._id) ? (
              <View>
                <TextInput
                  style={styles.replyInput}
                  placeholder="Ketik balasan untuk pelapor..."
                  placeholderTextColor="#64748B"
                  value={replyText}
                  onChangeText={setReplyText}
                  multiline
                />
                <View style={styles.replyButtons}>
                  <TouchableOpacity
                    style={styles.submitReplyBtn}
                    onPress={() => handleReplySubmit(item._id || item.id!)}
                  >
                    <Text style={styles.buttonText}>Kirim Balasan</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.cancelReplyBtn}
                    onPress={() => {
                      setReplyingId(null);
                      setReplyText('');
                    }}
                  >
                    <Text style={styles.buttonText}>Batal</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.adminRowButtons}>
                {item.status === 'pending' && (
                  <TouchableOpacity
                    style={styles.replyTriggerBtn}
                    onPress={() => setReplyingId(item._id || item.id!)}
                  >
                    <Text style={styles.buttonText}>Balas Laporan (Terima)</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.deleteBtn, item.status === 'pending' ? { marginLeft: 8 } : { marginLeft: 0 }]}
                  onPress={() => handleDeleteComplaint(item._id || item.id!)}
                >
                  <Text style={styles.buttonText}>Hapus Laporan</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        <View style={styles.cardFooter}>
          <Text style={styles.locationText}>
            📍 Lat: {item.location.latitude.toFixed(5)} | Lng: {item.location.longitude.toFixed(5)}
          </Text>
          <View style={[styles.syncBadge, isOffline ? styles.syncBadge_offline : styles.syncBadge_online]}>
            <Text style={styles.syncBadgeText}>
              {isOffline ? '🔴 Offline (Pending Sync)' : '🟢 Terkirim'}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.mainContent, isDesktop && styles.desktopContent]}>
        {/* Profile Header (Only on mobile) */}
        {!isDesktop && (
          <View style={styles.profileHeader}>
            <View>
              <Text style={styles.welcomeText}>Selamat Datang,</Text>
              <Text style={styles.nameText}>{user?.nama || 'Pengguna'}</Text>
              <Text style={styles.roleText}>Peran: {user?.role === 'admin' ? '🛡️ Admin' : '👥 Masyarakat'}</Text>
            </View>
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
              <Text style={styles.logoutButtonText}>Keluar 🚪</Text>
            </TouchableOpacity>
          </View>
        )}

      {/* Sync Banner if offline complaints exist */}
      {unsyncedCount > 0 && (
        <View style={styles.syncBanner}>
          <View style={styles.syncBannerLeft}>
            <Text style={styles.syncBannerText}>
              ⚠️ Ada {unsyncedCount} pengaduan yang belum disinkronkan.
            </Text>
          </View>
          <TouchableOpacity
            style={styles.syncButton}
            onPress={handleSync}
            disabled={isSyncing}
          >
            {isSyncing ? (
              <ActivityIndicator color="#000" size="small" />
            ) : (
              <Text style={styles.syncButtonText}>Sinkronkan</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {isLoading && complaints.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
          <Text style={styles.loadingText}>Memuat pengaduan...</Text>
        </View>
      ) : (
        <FlatList
          data={complaints}
          keyExtractor={(item) => item.id || item._id || Math.random().toString()}
          renderItem={renderComplaintItem}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📭</Text>
              <Text style={styles.emptyTitle}>Belum Ada Pengaduan</Text>
              <Text style={styles.emptyText}>
                Geser ke bawah untuk memperbarui daftar atau buat pengaduan baru melalui tab di atas.
              </Text>
            </View>
          }
        />
      )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  mainContent: {
    flex: 1,
    width: '100%',
  },
  desktopContent: {
    maxWidth: 800,
    alignSelf: 'center',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#1E293B',
    backgroundColor: '#0F172A',
  },
  profileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    padding: 20,
    borderBottomWidth: 1,
    borderColor: '#334155',
  },
  welcomeText: {
    color: '#94A3B8',
    fontSize: 12,
  },
  nameText: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: 'bold',
  },
  roleText: {
    color: '#818CF8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  logoutButton: {
    backgroundColor: '#EF444420',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  logoutButtonText: {
    color: '#FCA5A5',
    fontWeight: 'bold',
    fontSize: 13,
  },
  syncBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FEF08A', // Yellow-200
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderColor: '#EAB308',
  },
  syncBannerLeft: {
    flex: 1,
  },
  syncBannerText: {
    color: '#854D0E',
    fontWeight: '600',
    fontSize: 13,
  },
  syncButton: {
    backgroundColor: '#EAB308',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    marginLeft: 12,
  },
  syncButtonText: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 12,
  },
  listContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#94A3B8',
    marginTop: 12,
    fontSize: 15,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginRight: 8,
  },
  statusBadge: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 99,
  },
  statusBadge_pending: {
    backgroundColor: '#FEF3C720',
    borderWidth: 1,
    borderColor: '#D97706',
  },
  statusBadge_diterima: {
    backgroundColor: '#D9F99D20', // Light green for accepted
    borderWidth: 1,
    borderColor: '#84CC16',
  },
  statusBadge_proses: {
    backgroundColor: '#DBEAFE20',
    borderWidth: 1,
    borderColor: '#2563EB',
  },
  statusBadge_selesai: {
    backgroundColor: '#D1FAE520',
    borderWidth: 1,
    borderColor: '#059669',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#FFF',
  },
  cardDate: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 8,
  },
  cardDesc: {
    fontSize: 14,
    color: '#E2E8F0',
    lineHeight: 20,
    marginBottom: 12,
  },
  cardImage: {
    width: '100%',
    height: 180,
    borderRadius: 8,
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: '#334155',
    paddingTop: 10,
  },
  locationText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  syncBadge: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  syncBadge_online: {
    backgroundColor: '#05966920',
  },
  syncBadge_offline: {
    backgroundColor: '#DC262620',
  },
  syncBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFF',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    paddingHorizontal: 32,
    lineHeight: 20,
  },
  replyBox: {
    backgroundColor: '#334155',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#8B5CF6',
  },
  replyTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#E2E8F0',
    marginBottom: 4,
  },
  replyText: {
    fontSize: 14,
    color: '#CBD5E1',
    lineHeight: 20,
  },
  adminActionContainer: {
    marginBottom: 12,
  },
  replyInput: {
    backgroundColor: '#0F172A',
    color: '#FFF',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 8,
  },
  replyButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  submitReplyBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    marginLeft: 8,
  },
  cancelReplyBtn: {
    backgroundColor: '#EF4444',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    marginLeft: 8,
  },
  replyTriggerBtn: {
    backgroundColor: '#3B82F6',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  adminRowButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deleteBtn: {
    backgroundColor: '#EF4444',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 13,
  },
});
