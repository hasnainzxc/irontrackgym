import { offlineStorage } from './offline-storage';
import { api } from './api';
import { User } from '../types';

interface SyncResult {
  success: boolean;
  syncedCount: number;
  failedCount: number;
  error?: string;
}

class SyncService {
  private isOnline: boolean = navigator.onLine;
  private syncInProgress: boolean = false;

  constructor() {
    this.setupNetworkListeners();
  }

  private setupNetworkListeners() {
    window.addEventListener('online', () => {
      this.isOnline = true;
      console.log('Network: Online');
      // Automatically sync when coming back online
      this.syncData();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      console.log('Network: Offline');
    });
  }

  async syncData(): Promise<SyncResult> {
    if (this.syncInProgress) {
      console.log('Sync already in progress');
      return {
        success: false,
        syncedCount: 0,
        failedCount: 0,
        error: 'Sync already in progress'
      };
    }

    if (!this.isOnline) {
      console.log('Cannot sync while offline');
      return {
        success: false,
        syncedCount: 0,
        failedCount: 0,
        error: 'No internet connection'
      };
    }

    this.syncInProgress = true;
    console.log('Starting sync...');

    try {
      // First, download fresh data from server
      await this.downloadFromServer();

      // Then upload pending operations
      const uploadResult = await this.uploadPendingOperations();

      // Finally, clear synced operations
      if (uploadResult.success && uploadResult.syncedCount > 0) {
        await offlineStorage.clearPendingOperations();
      }

      console.log(`Sync completed: ${uploadResult.syncedCount} synced, ${uploadResult.failedCount} failed`);
      return uploadResult;
    } catch (error) {
      console.error('Sync error:', error);
      return {
        success: false,
        syncedCount: 0,
        failedCount: 0,
        error: error instanceof Error ? error.message : 'Unknown sync error'
      };
    } finally {
      this.syncInProgress = false;
    }
  }

  private async downloadFromServer(): Promise<void> {
    try {
      const serverUsers = await api.getUsers();
      
      // Update local database with server data
      for (const user of serverUsers) {
        await offlineStorage.saveUser(user);
      }

      // Save the last sync timestamp
      await offlineStorage.saveSetting('lastSyncTime', new Date().toISOString());
    } catch (error) {
      console.error('Error downloading data from server:', error);
      throw error;
    }
  }

  private async uploadPendingOperations(): Promise<SyncResult> {
    const pendingOps = await offlineStorage.getPendingOperations();
    let syncedCount = 0;
    let failedCount = 0;

    if (pendingOps.length === 0) {
      return { success: true, syncedCount: 0, failedCount: 0 };
    }

    for (const operation of pendingOps) {
      try {
        switch (operation.type) {
          case 'create':
            await this.executeCreate(operation);
            break;
          case 'update':
            await this.executeUpdate(operation);
            break;
          case 'delete':
            await this.executeDelete(operation);
            break;
          default:
            console.warn('Unknown operation type:', operation.type);
            failedCount++;
            continue;
        }
        syncedCount++;
      } catch (error) {
        console.error('Error executing operation:', operation, error);
        failedCount++;
      }
    }

    return {
      success: failedCount === 0,
      syncedCount,
      failedCount
    };
  }

  private async executeCreate(operation: any): Promise<void> {
    // Check if user already exists to prevent duplicates
    try {
      const existingUsers = await api.getUsers();
      const exists = existingUsers.some(u => u.id === operation.data.id || 
        (u.name === operation.data.name && u.phone === operation.data.phone));
      if (exists) {
        console.log('User already exists, skipping create:', operation.data.name);
        return;
      }
    } catch (e) {
      // If check fails, proceed with create anyway
    }
    await api.addUser(operation.data);
  }

  private async executeUpdate(operation: any): Promise<void> {
    // For update operations, we need to call the API to update the record
    const { id, ...updateData } = operation.data;
    await api.updateUser(id, updateData);
  }

  private async executeDelete(operation: any): Promise<void> {
    // For delete operations, we need to call the API to delete the record
    await api.deleteUser(operation.data.id);
  }

  async queueOperation(type: 'create' | 'update' | 'delete', data: any, tableName: string = 'users'): Promise<void> {
    await offlineStorage.queueOfflineOperation({
      type,
      tableName,
      data,
      timestamp: Date.now()
    });

    // If online, try to sync immediately
    if (this.isOnline) {
      setTimeout(() => {
        this.syncData(); // Sync in background
      }, 1000); // Delay slightly to allow UI to update
    }
  }

  async getSyncStatus(): Promise<{
    isOnline: boolean;
    lastSyncTime?: string;
    pendingOperations: number;
  }> {
    const pendingOps = await offlineStorage.getPendingOperations();
    const lastSyncTime = await offlineStorage.getSetting<string>('lastSyncTime');

    return {
      isOnline: this.isOnline,
      lastSyncTime,
      pendingOperations: pendingOps.length
    };
  }
}

export const syncService = new SyncService();