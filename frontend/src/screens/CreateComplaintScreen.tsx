import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Alert,
  Platform,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  useWindowDimensions,
} from 'react-native';
import { Camera, CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { useAppDispatch, useAppSelector } from '../store';
import { createComplaint } from '../store/complaintSlice';

interface CreateComplaintScreenProps {
  onSuccess: () => void;
}

export default function CreateComplaintScreen({ onSuccess }: CreateComplaintScreenProps) {
  const dispatch = useAppDispatch();
  const { isLoading, error: submitError } = useAppSelector((state) => state.complaints);
  
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width > 500;

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [hasLocationPermission, setHasLocationPermission] = useState<boolean | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [location, setLocation] = useState<{ latitude: number; longitude: number }>({
    latitude: 0,
    longitude: 0,
  });

  const [isLocating, setIsLocating] = useState(false);
  const cameraRef = useRef<any>(null);

  // Minta izin kamera dan lokasi
  useEffect(() => {
    (async () => {
      if (Platform.OS === 'web') {
        // Fallback untuk web browser
        setHasLocationPermission(true);
        // Default Jakarta Koordinat
        setLocation({ latitude: -6.20876, longitude: 106.8456 });
        return;
      }

      // Minta izin Lokasi (kamera izin ditangani oleh useCameraPermissions dan handler terpisah)

      // Minta izin Lokasi
      const locationStatus = await Location.requestForegroundPermissionsAsync();
      setHasLocationPermission(locationStatus.status === 'granted');

      if (locationStatus.status === 'granted') {
        await fetchLocation();
      }
    })();
  }, []);

  const fetchLocation = async () => {
    if (Platform.OS === 'web') return;
    
    setIsLocating(true);
    try {
      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      });
    } catch (err) {
      console.warn('Gagal mendapatkan lokasi GPS:', err);
      // Default fallback
      setLocation({ latitude: -6.20876, longitude: 106.8456 });
    } finally {
      setIsLocating(false);
    }
  };

  const takePicture = async () => {
    if (cameraRef.current) {
      try {
        const photo = await cameraRef.current.takePictureAsync({
          base64: true,
          quality: 0.3, // Kompresi rendah agar ukuran data base64 bersahabat
        });
        setPhotoBase64(`data:image/jpeg;base64,${photo.base64}`);
        setIsCameraActive(false);
      } catch (error) {
        Alert.alert('Error', 'Gagal mengambil gambar');
      }
    }
  };

  const selectMockPhoto = () => {
    // Foto mock untuk pengujian di web/simulator tanpa kamera
    const mockBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    setPhotoBase64(mockBase64);
    if (Platform.OS === 'web') {
      alert('Foto mock berhasil dilampirkan.');
    } else {
      Alert.alert('Sukses', 'Foto mock berhasil dilampirkan.');
    }
  };

  const handleOpenCamera = async () => {
    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) {
        Alert.alert('Izin Ditolak', 'Akses kamera dibutuhkan untuk mengambil foto pengaduan.');
        return;
      }
    }
    setIsCameraActive(true);
  };

  const handleSubmit = async () => {
    if (!title || !description) {
      Alert.alert('Validasi Gagal', 'Harap isi judul dan deskripsi pengaduan.');
      return;
    }

    if (location.latitude === 0 && location.longitude === 0) {
      Alert.alert('Validasi Gagal', 'Koordinat GPS belum didapatkan.');
      return;
    }

    const payload = {
      title,
      description,
      photo: photoBase64,
      location,
    };

    const result = await dispatch(createComplaint(payload));
    if (createComplaint.fulfilled.match(result)) {
      const { status } = result.payload as { status: string };
      if (status === 'offline_saved') {
        const msg = 'Aplikasi sedang offline atau server tujuan tidak dapat dijangkau. Pengaduan Anda telah disimpan di penyimpanan lokal dan akan disinkronkan otomatis saat koneksi/server kembali normal.';
        if (Platform.OS === 'web') {
          alert(msg);
          onSuccess();
        } else {
          Alert.alert('Mode Offline Aktif', msg, [{ text: 'OK', onPress: onSuccess }]);
        }
      } else {
        const msg = 'Pengaduan berhasil dikirim ke server!';
        if (Platform.OS === 'web') {
          alert(msg);
          onSuccess();
        } else {
          Alert.alert('Sukses', msg, [{ text: 'OK', onPress: onSuccess }]);
        }
      }
      resetForm();
    } else {
      const msg = submitError || 'Terjadi kesalahan saat memproses pengaduan.';
      if (Platform.OS === 'web') {
        alert(msg);
      } else {
        Alert.alert('Gagal', msg);
      }
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setPhotoBase64(null);
  };

  if (hasLocationPermission === null || (Platform.OS !== 'web' && !cameraPermission)) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.permissionText}>Memuat izin...</Text>
      </View>
    );
  }

  if (isCameraActive && Platform.OS !== 'web') {
    return (
      <View style={styles.fullScreenCamera}>
        <CameraView style={styles.camera} ref={cameraRef} facing="back" />
        <View style={styles.cameraControls}>
          <TouchableOpacity style={styles.captureButton} onPress={takePicture}>
            <Text style={styles.buttonText}>Ambil Foto 📸</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelButton} onPress={() => setIsCameraActive(false)}>
            <Text style={styles.buttonText}>Batal ❌</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={[styles.scrollContainer, isDesktop && styles.desktopScrollContainer]} keyboardShouldPersistTaps="handled">
        <View style={styles.formContainer}>
          <Text style={styles.formTitle}>Buat Pengaduan Baru</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Judul Laporan</Text>
            <TextInput
              style={styles.input}
              placeholder="Tuliskan judul laporan"
              placeholderTextColor="#64748B"
              value={title}
              onChangeText={setTitle}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Deskripsi Laporan</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Tulis detail laporan secara terperinci..."
              placeholderTextColor="#64748B"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
            />
          </View>

          <View style={styles.locationContainer}>
            <View style={styles.locationHeader}>
              <Text style={styles.locationLabel}>Koordinat Lokasi (GPS)</Text>
              {Platform.OS !== 'web' && (
                <TouchableOpacity onPress={fetchLocation} disabled={isLocating}>
                  <Text style={styles.refreshLocText}>
                    {isLocating ? 'Memperbarui...' : '🔄 Perbarui'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            <Text style={styles.locationValue}>
              Lat: {location.latitude ? location.latitude.toFixed(6) : '-'} | 
              Lng: {location.longitude ? location.longitude.toFixed(6) : '-'}
            </Text>
          </View>

          <View style={styles.photoSection}>
            <Text style={styles.label}>Lampiran Foto</Text>
            
            {photoBase64 ? (
              <View style={styles.previewContainer}>
                <Text style={styles.successText}>✓ Foto berhasil dilampirkan</Text>
                <View style={styles.photoActions}>
                  <TouchableOpacity
                    style={styles.retakeButton}
                    onPress={() => (Platform.OS === 'web' ? selectMockPhoto() : handleOpenCamera())}
                  >
                    <Text style={styles.buttonText}>Ganti Foto 📸</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.removeButton} onPress={() => setPhotoBase64(null)}>
                    <Text style={styles.buttonText}>Hapus 🗑️</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.photoButtonContainer}>
                {Platform.OS === 'web' ? (
                  <TouchableOpacity style={styles.cameraTriggerButton} onPress={selectMockPhoto}>
                    <Text style={styles.buttonText}>Pasang Foto Uji Web 🖼️</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity style={styles.cameraTriggerButton} onPress={handleOpenCamera}>
                    <Text style={styles.buttonText}>Buka Kamera 📸</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>

          <TouchableOpacity
            style={[styles.submitButton, isLoading && styles.disabledButton]}
            onPress={handleSubmit}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.submitButtonText}>Kirim Pengaduan 📣</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fullScreenCamera: {
    flex: 1,
    backgroundColor: '#000',
  },
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  scrollContainer: {
    flexGrow: 1,
    padding: 16,
  },
  desktopScrollContainer: {
    maxWidth: 800,
    width: '100%',
    alignSelf: 'center',
    paddingVertical: 32,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0F172A',
  },
  permissionText: {
    color: '#94A3B8',
    marginTop: 12,
    fontSize: 15,
  },
  formContainer: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
    elevation: 4,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 20,
    textAlign: 'center',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#E2E8F0',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#475569',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  locationContainer: {
    backgroundColor: '#1E1B4B', // Indigo-950
    padding: 14,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#312E81',
  },
  locationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  locationLabel: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: 'bold',
  },
  refreshLocText: {
    fontSize: 12,
    color: '#818CF8',
    fontWeight: 'bold',
  },
  locationValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#818CF8',
    marginTop: 6,
  },
  photoSection: {
    marginBottom: 24,
  },
  photoButtonContainer: {
    marginTop: 4,
  },
  cameraTriggerButton: {
    backgroundColor: '#475569',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  previewContainer: {
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#05966920',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#059669',
  },
  successText: {
    color: '#34D399',
    fontWeight: 'bold',
    marginBottom: 12,
  },
  photoActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  retakeButton: {
    flex: 1,
    backgroundColor: '#475569',
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
    marginRight: 6,
  },
  removeButton: {
    flex: 1,
    backgroundColor: '#EF444420',
    borderWidth: 1,
    borderColor: '#EF4444',
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
    marginLeft: 6,
  },
  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 13,
  },
  submitButton: {
    backgroundColor: '#6366F1',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  disabledButton: {
    backgroundColor: '#818CF880',
  },
  submitButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  camera: {
    flex: 1,
  },
  cameraControls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    padding: 16,
  },
  captureButton: {
    backgroundColor: '#10B981',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  cancelButton: {
    backgroundColor: '#EF4444',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
});
