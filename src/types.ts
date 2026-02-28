export interface User {
  id: string;
  name: string;
  phone: string;
  monthlyFee: number;
  admissionFee?: number;
  lastPaymentDate: string;
  subscriptionExpiry: string;
  subscriptionDurationDays: number;
  status: 'paid' | 'unpaid';
  totalPaid: number;
  createdAt: string;
  updatedAt?: string;
}

export interface Stats {
  monthlyRevenue: number;
  yearlyRevenue: number;
  outstanding: number;
}
