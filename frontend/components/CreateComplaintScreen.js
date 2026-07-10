import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, Text, View, TextInput, TouchableOpacity, 
  Alert, Platform, ActivityIndicator 
} from 'react-native';
import { Camera, CameraView } from 'expo-camera';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import AsyncStorage from '@react-native-async-storage/async-storage';


// API Gateway URL - Sesuaikan dengan alamat server
const API_URL = 'http://192.168.1.100:3000/api/complaints'; // Gunakan IP Address lokal untuk expo mobile test

export default function CreateComplaintScreen() {
  const [hasCameraPermission, setHasCameraPermission] = useState(null);
  const [hasLocationPermission, setHasLocationPermission] = useState(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoBase64, setPhotoBase64] = useState(null);
  const [location, setLocation] = useState({ latitude: null, longitude: null });
  
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  
  const cameraRef = useRef(null);

  useEffect(() => {
    (async () => {
      // 1. Minta izin Kamera
      const cameraStatus = await Camera.requestCameraPermissionsAsync();
      setHasCameraPermission(cameraStatus.status === 'granted');

      // 2. Minta izin Lokasi
      const locationStatus = await Location.requestForegroundPermissionsAsync();
      setHasLocationPermission(locationStatus.status === 'granted');

      if (locationStatus.status === 'granted') {
        const currentLocation = await Location.getCurrentPositionAsync({});
        setLocation({
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude
        });
      }
    })();
  }, []);

  // Background Sync Listener
  useEffect(() => {
    let syncInterval;

    const checkAndSync = async () => {
      try {
        const networkState = await Network.getNetworkStateAsync();
        if (networkState.isConnected && networkState.isInternetReachable) {
          const offlineData = await AsyncStorage.getItem('@offline_complaints');
          if (offlineData) {
            const complaints = JSON.parse(offlineData);
            if (complaints.length > 0) {
              setIsSyncing(true);
              
              // Proses sinkronisasi satu per satu
              let remainingComplaints = [...complaints];
              let syncedCount = 0;

              for (const complaint of complaints) {
                try {
                  // Kirim ke server
                  // Catatan: Gunakan Bearer Token jika API Gateway memerlukannya
                  const response = await fetch(API_URL, {
                    method: 'POST',
                    headers: {
                      'Authorization': 'Bearer DUMMY_TOKEN_OR_REAL_TOKEN_HERE',
                      'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(complaint.payload)
                  });

                  if (response.status === 201 || response.status === 200) {
                    remainingComplaints = remainingComplaints.filter(c => c.id !== complaint.id);
                    syncedCount++;
                  }
                } catch (err) {
                  console.error('[SYNC ERROR]', err);
                }
              }

              // Update storage lokal
              if (remainingComplaints.length === 0) {
                await AsyncStorage.removeItem('@offline_complaints');
              } else {
                await AsyncStorage.setItem('@offline_complaints', JSON.stringify(remainingComplaints));
              }

              if (syncedCount > 0) {
                Alert.alert("Sinkronisasi Selesai", `${syncedCount} pengaduan offline berhasil dikirim ke server.`);
              }
            }
          }
        }
      } catch (error) {
        console.error('[SYNC LISTENER ERROR]', error);
      } finally {
        setIsSyncing(false);
      }
    };

    // Jalankan pengecekan setiap 10 detik
    syncInterval = setInterval(checkAndSync, 10000);
    // Jalankan sekali saat komponen dimuat
    checkAndSync();

    return () => clearInterval(syncInterval);
  }, []);

  const takePicture = async () => {
    if (cameraRef.current) {
      try {
        const photo = await cameraRef.current.takePictureAsync({
          base64: true,
          quality: 0.5, // Kompresi agar tidak terlalu besar
        });
        setPhotoBase64(`data:image/jpeg;base64,${photo.base64}`);
        setIsCameraActive(false);
      } catch (error) {
        Alert.alert('Error', 'Gagal mengambil gambar');
      }
    }
  };

  const handleSubmit = async () => {
    if (!title || !description || !location.latitude || !location.longitude) {
      Alert.alert('Validasi Gagal', 'Harap isi judul, deskripsi, dan tunggu koordinat GPS.');
      return;
    }

    setIsLoading(true);

    const payload = {
      title,
      description,
      photo: photoBase64,
      latitude: location.latitude,
      longitude: location.longitude,
      timestamp: new Date().toISOString()
    };

    try {
      const networkState = await Network.getNetworkStateAsync();

      if (networkState.isConnected && networkState.isInternetReachable) {
        // ONLINE MODE
        const response = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer DUMMY_TOKEN_OR_REAL_TOKEN_HERE',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        });

        if (response.status === 201 || response.status === 200) {
          Alert.alert('Sukses', 'Pengaduan berhasil dikirim.');
          resetForm();
        }
      } else {
        // OFFLINE MODE
        const offlineData = await AsyncStorage.getItem('@offline_complaints');
        const complaints = offlineData ? JSON.parse(offlineData) : [];
        
        complaints.push({
          id: Date.now().toString(),
          payload
        });

        await AsyncStorage.setItem('@offline_complaints', JSON.stringify(complaints));
        
        Alert.alert(
          'Mode Offline', 
          'Aplikasi Offline. Pengaduan Anda disimpan sementara di perangkat dan akan otomatis dikirim saat koneksi pulih.'
        );
        resetForm();
      }
    } catch (error) {
      console.error('[SUBMIT ERROR]', error);
      Alert.alert('Gagal', 'Terjadi kesalahan saat menyimpan pengaduan.');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setPhotoBase64(null);
  };

  if (hasCameraPermission === null || hasLocationPermission === null) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#0000ff" /></View>;
  }

  if (hasCameraPermission === false) {
    return <Text style={styles.errorText}>Tidak ada akses kamera.</Text>;
  }
  if (hasLocationPermission === false) {
    return <Text style={styles.errorText}>Tidak ada akses lokasi.</Text>;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Form Pengaduan</Text>

      {isSyncing && (
        <View style={styles.syncBanner}>
          <Text style={styles.syncText}>Menyinkronkan data offline...</Text>
        </View>
      )}

      <TextInput
        style={styles.input}
        placeholder="Judul Pengaduan"
        value={title}
        onChangeText={setTitle}
      />

      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Deskripsi Masalah"
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={4}
      />

      <View style={styles.locationContainer}>
        <Text style={styles.locationLabel}>Koordinat Anda saat ini:</Text>
        <Text style={styles.locationValue}>
          Lat: {location.latitude ? location.latitude.toFixed(6) : 'Menunggu...'} | 
          Lng: {location.longitude ? location.longitude.toFixed(6) : 'Menunggu...'}
        </Text>
      </View>

      <View style={styles.photoContainer}>
        {isCameraActive ? (
          <View style={styles.cameraWrapper}>
            <CameraView style={styles.camera} ref={cameraRef} facing="back" />
            <TouchableOpacity style={styles.captureButton} onPress={takePicture}>
              <Text style={styles.buttonText}>Ambil Foto</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelButton} onPress={() => setIsCameraActive(false)}>
              <Text style={styles.buttonText}>Batal</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View>
            {photoBase64 ? (
              <View style={styles.previewContainer}>
                <Text style={styles.successText}>✓ Foto berhasil dilampirkan</Text>
                <TouchableOpacity style={styles.retakeButton} onPress={() => setIsCameraActive(true)}>
                  <Text style={styles.buttonText}>Foto Ulang</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.cameraTriggerButton} onPress={() => setIsCameraActive(true)}>
                <Text style={styles.buttonText}>Buka Kamera (Wajib/Opsional)</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      <TouchableOpacity 
        style={[styles.submitButton, isLoading ? styles.disabledButton : null]} 
        onPress={handleSubmit}
        disabled={isLoading || isCameraActive}
      >
        <Text style={styles.submitButtonText}>
          {isLoading ? 'Memproses...' : 'Kirim Pengaduan'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#F5F5F5',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
    color: '#333'
  },
  syncBanner: {
    backgroundColor: '#FFD700',
    padding: 10,
    borderRadius: 8,
    marginBottom: 15,
  },
  syncText: {
    textAlign: 'center',
    color: '#000',
    fontWeight: 'bold',
  },
  input: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 8,
    padding: 12,
    marginBottom: 15,
    fontSize: 16,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  locationContainer: {
    backgroundColor: '#E8F4F8',
    padding: 12,
    borderRadius: 8,
    marginBottom: 15,
  },
  locationLabel: {
    fontSize: 12,
    color: '#666',
  },
  locationValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#007BFF',
    marginTop: 4,
  },
  photoContainer: {
    marginBottom: 20,
  },
  cameraWrapper: {
    height: 300,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative'
  },
  camera: {
    flex: 1,
  },
  captureButton: {
    position: 'absolute',
    bottom: 20,
    left: '20%',
    right: '50%',
    marginRight: 10,
    backgroundColor: '#28A745',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    position: 'absolute',
    bottom: 20,
    left: '50%',
    right: '20%',
    marginLeft: 10,
    backgroundColor: '#DC3545',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cameraTriggerButton: {
    backgroundColor: '#17A2B8',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  previewContainer: {
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#D4EDDA',
    borderRadius: 8,
  },
  successText: {
    color: '#155724',
    fontWeight: 'bold',
    marginBottom: 10,
  },
  retakeButton: {
    backgroundColor: '#6C757D',
    padding: 10,
    borderRadius: 8,
  },
  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
  },
  submitButton: {
    backgroundColor: '#007BFF',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 'auto',
  },
  disabledButton: {
    backgroundColor: '#A0C4FF',
  },
  submitButtonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
    marginTop: 20,
    fontSize: 16,
  }
});
