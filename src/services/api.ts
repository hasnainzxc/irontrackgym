import { User, Stats } from '../types';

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
    const res = await fetch('/api/users');
    return res.json();
  },
  async addUser(user: Partial<User>): Promise<User> {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    });
    return res.json();
  },
  async updateUser(id: string, user: Partial<User>): Promise<User> {
    const res = await fetch(`/api/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    });
    return res.json();
  },
  async deleteUser(id: string): Promise<void> {
    await fetch(`/api/users/${id}`, { method: 'DELETE' });
  },
  async searchUser(name: string, phone: string): Promise<User> {
    const res = await fetch(`/api/search?name=${encodeURIComponent(name)}&phone=${encodeURIComponent(phone)}`);
    if (!res.ok) throw new Error('User not found');
    return res.json();
  },
  async getStats(): Promise<Stats> {
    const res = await fetch('/api/stats');
    return res.json();
  }
};
