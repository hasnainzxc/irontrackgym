// Offline storage service for IronTrack Gym
interface User {
  id: string;
  name: string;
  phone: string;
  monthlyFee: number;
  admissionFee?: number;
  lastPaymentDate: string | null;
  subscriptionExpiry: string | null;
  subscriptionDurationDays: number;
  status: 'paid' | 'unpaid';
  totalPaid: number;
  createdAt: string;
  updatedAt?: string;
}

interface OfflineOperation {
  id: string;
  type: 'create' | 'update' | 'delete';
  tableName: string;
  data: any;
  timestamp: number;
}

class OfflineStorage {
  private dbName = 'IronTrackDB';
  private version = 1;
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => {
        console.error('Database error:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        console.log('Database opened successfully');
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        // Create users store
        if (!db.objectStoreNames.contains('users')) {
          const userStore = db.createObjectStore('users', { keyPath: 'id' });
          userStore.createIndex('name', 'name', { unique: false });
          userStore.createIndex('phone', 'phone', { unique: false });
          userStore.createIndex('subscriptionExpiry', 'subscriptionExpiry', { unique: false });
        }

        // Create offline operations store
        if (!db.objectStoreNames.contains('offlineOperations')) {
          const opStore = db.createObjectStore('offlineOperations', { autoIncrement: true });
          opStore.createIndex('timestamp', 'timestamp', { unique: false });
          opStore.createIndex('tableName', 'tableName', { unique: false });
        }

        // Create settings store
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };
    });
  }

  async getAllUsers(): Promise<User[]> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction(['users'], 'readonly');
    const store = transaction.objectStore('users');
    
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      
      request.onsuccess = () => {
        resolve(request.result);
      };
      
      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  async getUserById(id: string): Promise<User | undefined> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction(['users'], 'readonly');
    const store = transaction.objectStore('users');
    
    return new Promise((resolve, reject) => {
      const request = store.get(id);
      
      request.onsuccess = () => {
        resolve(request.result || undefined);
      };
      
      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  async saveUser(user: User): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction(['users'], 'readwrite');
    const store = transaction.objectStore('users');
    
    return new Promise((resolve, reject) => {
      const request = store.put(user);
      
      request.onsuccess = () => {
        resolve();
      };
      
      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  async deleteUser(id: string): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction(['users'], 'readwrite');
    const store = transaction.objectStore('users');
    
    return new Promise((resolve, reject) => {
      const request = store.delete(id);
      
      request.onsuccess = () => {
        resolve();
      };
      
      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  async queueOfflineOperation(operation: Omit<OfflineOperation, 'id'>): Promise<string> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction(['offlineOperations'], 'readwrite');
    const store = transaction.objectStore('offlineOperations');
    
    const opWithId: OfflineOperation = {
      ...operation,
      id: Date.now().toString() + '-' + Math.random().toString(36).substr(2, 9)
    };
    
    return new Promise((resolve, reject) => {
      const request = store.add(opWithId);
      
      request.onsuccess = () => {
        resolve(opWithId.id);
      };
      
      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  async getPendingOperations(): Promise<OfflineOperation[]> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction(['offlineOperations'], 'readonly');
    const store = transaction.objectStore('offlineOperations');
    
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      
      request.onsuccess = () => {
        resolve(request.result);
      };
      
      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  async removeOperation(id: string): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction(['offlineOperations'], 'readwrite');
    const store = transaction.objectStore('offlineOperations');
    
    return new Promise((resolve, reject) => {
      const request = store.delete(id);
      
      request.onsuccess = () => {
        resolve();
      };
      
      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  async clearPendingOperations(): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction(['offlineOperations'], 'readwrite');
    const store = transaction.objectStore('offlineOperations');
    
    return new Promise((resolve, reject) => {
      const request = store.clear();
      
      request.onsuccess = () => {
        resolve();
      };
      
      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  async saveSetting(key: string, value: any): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction(['settings'], 'readwrite');
    const store = transaction.objectStore('settings');
    
    return new Promise((resolve, reject) => {
      const request = store.put({ key, value });
      
      request.onsuccess = () => {
        resolve();
      };
      
      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  async getSetting<T>(key: string): Promise<T | null> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction(['settings'], 'readonly');
    const store = transaction.objectStore('settings');
    
    return new Promise((resolve, reject) => {
      const request = store.get(key);
      
      request.onsuccess = () => {
        const result = request.result;
        resolve(result ? result.value as T : null);
      };
      
      request.onerror = () => {
        reject(request.error);
      };
    });
  }
}

export const offlineStorage = new OfflineStorage();