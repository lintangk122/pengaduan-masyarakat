import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Complaint } from '../types';

let dbInstance: SQLite.SQLiteDatabase | null = null;
const isWeb = Platform.OS === 'web';

export const getDB = async (): Promise<SQLite.SQLiteDatabase | null> => {
  if (isWeb) return null;
  if (!dbInstance) {
    dbInstance = await SQLite.openDatabaseAsync('complaints_db.db');
  }
  return dbInstance;
};

export const initDB = async (): Promise<void> => {
  if (isWeb) {
    console.log('[SQLite] Web platform detected, using AsyncStorage fallback.');
    return;
  }
  try {
    const db = await getDB();
    if (db) {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS complaints (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          photo TEXT,
          latitude REAL NOT NULL,
          longitude REAL NOT NULL,
          status TEXT NOT NULL,
          userId TEXT NOT NULL,
          createdAt TEXT NOT NULL,
          synced INTEGER NOT NULL DEFAULT 0,
          adminReply TEXT
        );
      `);
      try {
        await db.execAsync(`ALTER TABLE complaints ADD COLUMN adminReply TEXT;`);
      } catch (e) {
        // Abaikan error jika kolom sudah ada
      }
      console.log('[SQLite] Database initialized successfully');
    }
  } catch (error) {
    console.error('[SQLite] Database initialization error:', error);
  }
};

export const saveOfflineComplaint = async (complaint: Complaint): Promise<void> => {
  const id = complaint.id || Date.now().toString();
  const updatedComplaint = { ...complaint, id };
  
  if (isWeb) {
    const existingData = await AsyncStorage.getItem('@web_complaints');
    const complaints: Complaint[] = existingData ? JSON.parse(existingData) : [];
    const index = complaints.findIndex(c => c.id === id);
    if (index >= 0) {
      complaints[index] = updatedComplaint;
    } else {
      complaints.push(updatedComplaint);
    }
    await AsyncStorage.setItem('@web_complaints', JSON.stringify(complaints));
    return;
  }

  const db = await getDB();
  if (db) {
    await db.runAsync(
      `INSERT OR REPLACE INTO complaints (id, title, description, photo, latitude, longitude, status, userId, createdAt, synced, adminReply)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        complaint.title,
        complaint.description,
        complaint.photo || null,
        complaint.location.latitude,
        complaint.location.longitude,
        complaint.status,
        complaint.userId,
        complaint.createdAt,
        complaint.synced,
        complaint.adminReply || null
      ]
    );
  }
};

export const getUnsyncedComplaints = async (): Promise<Complaint[]> => {
  if (isWeb) {
    const existingData = await AsyncStorage.getItem('@web_complaints');
    const complaints: Complaint[] = existingData ? JSON.parse(existingData) : [];
    return complaints.filter(c => c.synced === 0);
  }

  const db = await getDB();
  if (!db) return [];
  const rows = await db.getAllAsync<any>(
    'SELECT * FROM complaints WHERE synced = 0;'
  );
  return rows.map(row => ({
    id: row.id,
    title: row.title,
    description: row.description,
    photo: row.photo,
    location: {
      latitude: row.latitude,
      longitude: row.longitude
    },
    status: row.status as any,
    userId: row.userId,
    createdAt: row.createdAt,
    synced: row.synced,
    adminReply: row.adminReply || undefined
  }));
};

export const getCachedComplaints = async (): Promise<Complaint[]> => {
  if (isWeb) {
    const existingData = await AsyncStorage.getItem('@web_complaints');
    const complaints: Complaint[] = existingData ? JSON.parse(existingData) : [];
    return complaints.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  const db = await getDB();
  if (!db) return [];
  const rows = await db.getAllAsync<any>(
    'SELECT * FROM complaints ORDER BY createdAt DESC;'
  );
  return rows.map(row => ({
    id: row.id,
    title: row.title,
    description: row.description,
    photo: row.photo,
    location: {
      latitude: row.latitude,
      longitude: row.longitude
    },
    status: row.status as any,
    userId: row.userId,
    createdAt: row.createdAt,
    synced: row.synced,
    adminReply: row.adminReply || undefined
  }));
};

export const markComplaintAsSynced = async (id: string): Promise<void> => {
  if (isWeb) {
    const existingData = await AsyncStorage.getItem('@web_complaints');
    if (existingData) {
      const complaints: Complaint[] = JSON.parse(existingData);
      const updated = complaints.map(c => c.id === id ? { ...c, synced: 1 } : c);
      await AsyncStorage.setItem('@web_complaints', JSON.stringify(updated));
    }
    return;
  }

  const db = await getDB();
  if (db) {
    await db.runAsync('UPDATE complaints SET synced = 1 WHERE id = ?;', [id]);
  }
};

export const deleteComplaint = async (id: string): Promise<void> => {
  if (isWeb) {
    const existingData = await AsyncStorage.getItem('@web_complaints');
    if (existingData) {
      const complaints: Complaint[] = JSON.parse(existingData);
      const filtered = complaints.filter(c => c.id !== id);
      await AsyncStorage.setItem('@web_complaints', JSON.stringify(filtered));
    }
    return;
  }

  const db = await getDB();
  if (db) {
    await db.runAsync('DELETE FROM complaints WHERE id = ?;', [id]);
  }
};

export const clearAllComplaints = async (): Promise<void> => {
  if (isWeb) {
    await AsyncStorage.removeItem('@web_complaints');
    return;
  }

  const db = await getDB();
  if (db) {
    await db.runAsync('DELETE FROM complaints;');
  }
};
