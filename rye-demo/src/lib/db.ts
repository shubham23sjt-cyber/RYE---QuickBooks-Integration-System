import Dexie, { type Table } from 'dexie';

export interface LocalInvoice {
  id: string; // server uuid or local tempId
  qboId?: string;
  tempId?: string;
  customerId: string;
  customerName?: string;
  docNumber?: string;
  txnDate: string;
  dueDate?: string;
  totalAmount: number;
  balance: number;
  status: string;
  syncStatus: 'PENDING' | 'SYNCED' | 'FAILED';
  memo?: string;
  privateNote?: string;
}

export interface LocalBill {
  id: string;
  qboId?: string;
  tempId?: string;
  vendorId: string;
  vendorName?: string;
  docNumber?: string;
  txnDate: string;
  dueDate?: string;
  totalAmount: number;
  balance: number;
  status: string;
  syncStatus: 'PENDING' | 'SYNCED' | 'FAILED';
  memo?: string;
  privateNote?: string;
}

export interface LocalCustomer {
  id: string;
  qboId?: string;
  tempId?: string;
  displayName: string;
  email?: string;
  phone?: string;
  companyName?: string;
  balance: number;
  active: boolean;
  syncStatus: 'PENDING' | 'SYNCED' | 'FAILED';
}

export interface LocalVendor {
  id: string;
  qboId?: string;
  tempId?: string;
  displayName: string;
  email?: string;
  phone?: string;
  companyName?: string;
  balance: number;
  active: boolean;
  syncStatus: 'PENDING' | 'SYNCED' | 'FAILED';
}

export interface LocalAccount {
  id: string;
  qboId?: string;
  name: string;
  accountType: string;
  currentBalance: number;
}

export interface SyncQueueEntry {
  id?: number; // auto-increment
  action: 'CREATE_INVOICE' | 'CREATE_BILL' | 'CREATE_CUSTOMER';
  payload: any;
  tempId: string;
  timestamp: number;
}

class RyeOfflineDatabase extends Dexie {
  invoices!: Table<LocalInvoice, string>;
  bills!: Table<LocalBill, string>;
  customers!: Table<LocalCustomer, string>;
  vendors!: Table<LocalVendor, string>;
  accounts!: Table<LocalAccount, string>;
  syncQueue!: Table<SyncQueueEntry, number>;

  constructor() {
    super('RyeOfflineDatabase');
    this.version(1).stores({
      invoices: 'id, customerId, status, syncStatus',
      bills: 'id, vendorId, status, syncStatus',
      customers: 'id, displayName, syncStatus',
      vendors: 'id, displayName, syncStatus',
      accounts: 'id, name, accountType',
      syncQueue: '++id, action, tempId, timestamp',
    });
  }
}

export const db = new RyeOfflineDatabase();
