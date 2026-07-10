import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
  Alert,
} from 'react-native';
import { Provider } from 'react-redux';
import { store, useAppDispatch, useAppSelector } from './src/store';
import { loadStoredAuth, logoutUserSync } from './src/store/authSlice';
import { initDB } from './src/database/db';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import CreateComplaintScreen from './src/screens/CreateComplaintScreen';
import ComplaintListScreen from './src/screens/ComplaintListScreen';

// Untuk web: pastikan body/html mengisi seluruh tinggi layar
if (Platform.OS === 'web') {
  const style = document.createElement('style');
  style.textContent = `
    html, body, #root { height: 100%; margin: 0; padding: 0; overflow: hidden; }
  `;
  document.head.appendChild(style);
}

function AppContent() {
  const dispatch = useAppDispatch();
  const { token, user, isLoading: authLoading } = useAppSelector((state) => state.auth);

  const [authScreen, setAuthScreen] = useState<'login' | 'register'>('login');
  const [activeTab, setActiveTab] = useState<'list' | 'create'>('list');
  const [dbInitialized, setDbInitialized] = useState(false);

  const { width } = useWindowDimensions();
  // Mode wide: lebar > 500px di web
  const isWide = Platform.OS === 'web' && width > 500;

  useEffect(() => {
    async function initialize() {
      await initDB();
      setDbInitialized(true);
      dispatch(loadStoredAuth());
    }
    initialize();
  }, [dispatch]);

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

  if (!dbInitialized || authLoading) {
    return (
      <View style={styles.fullScreen}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>Menyiapkan aplikasi...</Text>
      </View>
    );
  }

  // BELUM LOGIN
  if (!token) {
    return authScreen === 'login' ? (
      <LoginScreen onNavigateToRegister={() => setAuthScreen('register')} />
    ) : (
      <RegisterScreen onNavigateToLogin={() => setAuthScreen('login')} />
    );
  }

  // SUDAH LOGIN
  const isAdmin = user?.role === 'admin';

  return (
    <View style={styles.appContainer}>
      {/* Top Navbar untuk Tampilan Desktop/Web (Lebar > 500px) */}
      {isWide && (
        <View style={styles.topNavbar}>
          <View style={styles.navbarBrand}>
            <Text style={styles.navbarLogo}>📣</Text>
            <Text style={styles.navbarTitle}>E-Pengaduan</Text>
            <Text style={styles.navbarDivider}>|</Text>
            <Text style={styles.navbarRole}>
              {user?.role === 'admin' ? '🛡️ Admin Portal' : '👥 Masyarakat Portal'}
            </Text>
          </View>

          {!isAdmin && (
            <View style={styles.navbarLinks}>
              <TouchableOpacity
                style={[styles.navbarLink, activeTab === 'list' && styles.navbarLinkActive]}
                onPress={() => setActiveTab('list')}
              >
                <Text style={[styles.navbarLinkLabel, activeTab === 'list' && styles.navbarLinkLabelActive]}>
                  📋 Daftar Laporan
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.navbarLink, activeTab === 'create' && styles.navbarLinkActive]}
                onPress={() => setActiveTab('create')}
              >
                <Text style={[styles.navbarLinkLabel, activeTab === 'create' && styles.navbarLinkLabelActive]}>
                  ✍️ Buat Laporan
                </Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.navbarUser}>
            <Text style={styles.navbarUserText}>Halo, {user?.nama || 'User'}</Text>
            <TouchableOpacity style={styles.navbarLogoutButton} onPress={handleLogout}>
              <Text style={styles.navbarLogoutText}>Keluar 🚪</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View style={styles.mainContent}>
        {isAdmin ? (
          <ComplaintListScreen />
        ) : activeTab === 'list' ? (
          <ComplaintListScreen />
        ) : (
          <CreateComplaintScreen onSuccess={() => setActiveTab('list')} />
        )}
      </View>

      {/* Bottom Tab Bar hanya tampil di Mobile (Lebar <= 500px) */}
      {!isAdmin && !isWide && (
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'list' && styles.tabItemActive]}
            onPress={() => setActiveTab('list')}
          >
            <Text style={styles.tabIcon}>📋</Text>
            <Text style={[styles.tabLabel, activeTab === 'list' && styles.tabLabelActive]}>
              Daftar Laporan
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'create' && styles.tabItemActive]}
            onPress={() => setActiveTab('create')}
          >
            <Text style={styles.tabIcon}>✍️</Text>
            <Text style={[styles.tabLabel, activeTab === 'create' && styles.tabLabelActive]}>
              Buat Laporan
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <View style={styles.rootContainer}>
        <AppContent />
      </View>
    </Provider>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
    ...(Platform.OS === 'web'
      ? {
          position: 'fixed' as any,
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
        }
      : {}),
  },
  fullScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0F172A',
  },
  loadingText: {
    color: '#94A3B8',
    marginTop: 12,
    fontSize: 16,
  },
  appContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  mainContent: {
    flex: 1,
  },

  // ─── TOP NAVBAR STYLE (DESKTOP) ───
  topNavbar: {
    flexDirection: 'row',
    height: 64,
    backgroundColor: '#1E293B',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    zIndex: 10,
  },
  navbarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navbarLogo: {
    fontSize: 22,
    marginRight: 8,
  },
  navbarTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  navbarDivider: {
    color: '#475569',
    fontSize: 16,
    marginHorizontal: 12,
  },
  navbarRole: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '600',
  },
  navbarLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  navbarLink: {
    paddingHorizontal: 16,
    height: '100%',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  navbarLinkActive: {
    borderBottomColor: '#6366F1',
  },
  navbarLinkLabel: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '600',
  },
  navbarLinkLabelActive: {
    color: '#818CF8',
  },
  navbarUser: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navbarUserText: {
    color: '#E2E8F0',
    fontSize: 14,
    marginRight: 16,
    fontWeight: '500',
  },
  navbarLogoutButton: {
    backgroundColor: '#EF444420',
    borderWidth: 1,
    borderColor: '#EF4444',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  navbarLogoutText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: 'bold',
  },

  // ─── BOTTOM TAB BAR STYLE (MOBILE) ───
  tabBar: {
    flexDirection: 'row',
    height: 64,
    backgroundColor: '#1E293B',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    width: '100%',
  },
  tabItem: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.5,
  },
  tabItemActive: {
    opacity: 1,
    borderTopWidth: 2,
    borderTopColor: '#6366F1',
  },
  tabIcon: {
    fontSize: 18,
    marginBottom: 2,
  },
  tabLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: '#818CF8',
  },
});
