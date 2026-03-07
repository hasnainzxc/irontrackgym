import { User, Stats } from '../types';
import { offlineStorage } from './offline-storage';
import { syncService } from './sync-service';

export const api = {
  async login(username: string, password: string): Promise<{ success: boolean; token: string }> {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) throw new Error('Invalid credentials');
    return res.json();
  },
  async updateAdmin(username: string, password: string): Promise<{ success: boolean }> {
    const res = await fetch('/api/admin/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) throw new Error('Failed to update admin credentials');
    return res.json();
  },
  async resetPassword(resetCode: string, newPassword: string): Promise<{ success: boolean }> {
    const res = await fetch('/api/admin/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resetCode, newPassword }),
    });
    if (!res.ok) throw new Error('Invalid reset code');
    return res.json();
  },
  async getUsers(): Promise<User[]> {
    // If online, get from server and update local storage
    if (navigator.onLine) {
      try {
        const res = await fetch('/api/users');
        if (res.ok) {
          const users = await res.json();
          // Update local storage with fresh data
          for (const user of users) {
            await offlineStorage.saveUser(user);
          }
          return users;
        }
      } catch (error) {
        console.error('Error fetching users from server:', error);
      }
    }
    
    // If offline or server error, get from local storage
    return await offlineStorage.getAllUsers();
  },
  async addUser(user: Partial<User>): Promise<User> {
    if (navigator.onLine) {
      try {
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(user),
        });
        const newUser = await res.json();
        // Update local storage
        await offlineStorage.saveUser(newUser);
        return newUser;
      } catch (error) {
        console.error('Error adding user to server:', error);
        // Fall back to offline operation
        const createdUser = {
          ...user,
          id: Date.now().toString(),
          createdAt: new Date().toISOString(),
        } as User;
        await offlineStorage.saveUser(createdUser);
        await syncService.queueOperation('create', createdUser);
        return createdUser;
      }
    } else {
      // If offline, create locally and queue sync
      const createdUser = {
        ...user,
        id: Date.now().toString(),
        createdAt: new Date().toISOString(),
      } as User;
      await offlineStorage.saveUser(createdUser);
      await syncService.queueOperation('create', createdUser);
      return createdUser;
    }
  },
  async updateUser(id: string, user: Partial<User>): Promise<User> {
    if (navigator.onLine) {
      try {
        const res = await fetch(`/api/users/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(user),
        });
        const updatedUser = await res.json();
        // Update local storage
        await offlineStorage.saveUser(updatedUser);
        return updatedUser;
      } catch (error) {
        console.error('Error updating user on server:', error);
        // Fall back to offline operation
        const updatedUser = { ...user, id } as User;
        await offlineStorage.saveUser(updatedUser);
        await syncService.queueOperation('update', updatedUser);
        return updatedUser;
      }
    } else {
      // If offline, update locally and queue sync
      const updatedUser = { ...user, id } as User;
      await offlineStorage.saveUser(updatedUser);
      await syncService.queueOperation('update', updatedUser);
      return updatedUser;
    }
  },
  async deleteUser(id: string): Promise<void> {
    if (navigator.onLine) {
      try {
        await fetch(`/api/users/${id}`, { method: 'DELETE' });
        // Remove from local storage
        await offlineStorage.deleteUser(id);
      } catch (error) {
        console.error('Error deleting user from server:', error);
        // Fall back to offline operation
        await offlineStorage.deleteUser(id);
        await syncService.queueOperation('delete', { id });
      }
    } else {
      // If offline, delete locally and queue sync
      await offlineStorage.deleteUser(id);
      await syncService.queueOperation('delete', { id });
    }
  },
  async searchUser(name: string, phone: string): Promise<User> {
    if (navigator.onLine) {
      try {
        const res = await fetch(`/api/search?name=${encodeURIComponent(name)}&phone=${encodeURIComponent(phone)}`);
        if (res.ok) {
          const user = await res.json();
          // Update local storage
          await offlineStorage.saveUser(user);
          return user;
        } else {
          throw new Error('User not found');
        }
      } catch (error) {
        console.error('Error searching user on server:', error);
        // Fall back to local storage search
        const users = await offlineStorage.getAllUsers();
        const user = users.find(u => 
          u.name.toLowerCase().includes(name.toLowerCase()) && u.phone === phone
        );
        if (user) return user;
        throw new Error('User not found');
      }
    } else {
      // If offline, search in local storage
      const users = await offlineStorage.getAllUsers();
      const user = users.find(u => 
        u.name.toLowerCase().includes(name.toLowerCase()) && u.phone === phone
      );
      if (user) return user;
      throw new Error('User not found');
    }
  },
  async getStats(): Promise<Stats> {
    if (navigator.onLine) {
      try {
        const res = await fetch('/api/stats');
        if (res.ok) {
          return await res.json();
        }
      } catch (error) {
        console.error('Error fetching stats from server:', error);
      }
    }
    
    // Calculate stats from local data when offline
    const users = await offlineStorage.getAllUsers();
    const now = new Date();
    let monthlyRevenue = 0, yearlyRevenue = 0, outstanding = 0;

    users.forEach((user) => {
      const fee = parseFloat(user.monthlyFee.toString() || '0');
      const lastPaid = new Date(user.lastPaymentDate || '1970-01-01');
      const expiry = new Date(user.subscriptionExpiry || '1970-01-01');
      
      if (expiry > now) monthlyRevenue += fee;
      else outstanding += fee;
      
      if (lastPaid.getFullYear() === now.getFullYear()) {
        yearlyRevenue += parseFloat(user.totalPaid.toString() || '0');
      }
    });

    return { monthlyRevenue, yearlyRevenue, outstanding };
  }
};
