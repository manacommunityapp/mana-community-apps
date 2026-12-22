import api from './apiClient';

// ─── DTOs & Interfaces ────────────────────────────────────────────────────────

export type ApprovalStatus = 'PENDING_MAKER' | 'PENDING_CHECKER' | 'PENDING_APPROVER' | 'APPROVED' | 'REJECTED' | 'PAID';
export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE' | 'CANCELLED';
export type TdsSection = '194C_CONTRACTOR' | '194J_PROFESSIONAL' | '194I_RENT' | '194H_COMMISSION' | 'NONE';

export interface SocietyDashboardSummaryDto {
  operatingBalance: number;
  sinkingFundBalance: number;
  fixedDepositsBalance: number;
  totalReserves: number;
  totalMonthlyDemand: number;
  totalCollected: number;
  collectionRate: number;
  outstandingReceivables: number;
  pendingPayables: number;
  pendingApprovalsCount: number;
  recentTransactionsCount: number;
}

export interface InvoiceLineItem {
  id?: string;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
  taxRate?: number;
}

export interface SocietyInvoiceDto {
  id: string;
  invoiceNumber: string;
  unitNumber: string;
  residentName: string;
  residentEmail?: string;
  residentPhone?: string;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: InvoiceStatus;
  notes?: string;
  lineItems: InvoiceLineItem[];
  paymentReference?: string;
  paidAt?: string;
}

export interface CreateSocietyInvoiceDto {
  unitNumber: string;
  residentName: string;
  residentEmail?: string;
  residentPhone?: string;
  issueDate: string;
  dueDate: string;
  lineItems: InvoiceLineItem[];
  notes?: string;
}

export interface SocietyVendorDto {
  id: string;
  vendorName: string;
  category: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  gstin?: string;
  panNumber?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  tdsSection: TdsSection;
  tdsRate: number;
  totalBilled: number;
  totalPaid: number;
  outstandingBalance: number;
  isActive: boolean;
  createdAt: string;
}

export interface CreateSocietyVendorDto {
  vendorName: string;
  category: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  gstin?: string;
  panNumber?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  tdsSection: TdsSection;
  tdsRate: number;
}

export interface SocietyVendorBillDto {
  id: string;
  vendorId: string;
  vendorName: string;
  billNumber: string;
  billDate: string;
  dueDate: string;
  grossAmount: number;
  gstAmount: number;
  tdsDeducted: number;
  netPayable: number;
  paidAmount: number;
  status: 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE';
  receiptUrl?: string;
  description: string;
}

export interface CreateVendorBillDto {
  vendorId: string;
  billNumber: string;
  billDate: string;
  dueDate: string;
  grossAmount: number;
  gstRate: number;
  tdsRate: number;
  description: string;
  receiptUrl?: string;
}

export interface SocietyExpenseDto {
  id: string;
  voucherNumber: string;
  category: string;
  title: string;
  description: string;
  amount: number;
  accountId: string;
  accountName: string;
  vendorId?: string;
  vendorName?: string;
  status: ApprovalStatus;
  makerName: string;
  makerDate: string;
  checkerName?: string;
  checkerDate?: string;
  checkerNotes?: string;
  approverName?: string;
  approverDate?: string;
  approverNotes?: string;
  receiptUrl?: string;
  paymentMethod?: string;
  utrReference?: string;
  createdAt: string;
}

export interface CreateSocietyExpenseDto {
  category: string;
  title: string;
  description: string;
  amount: number;
  accountId: string;
  vendorId?: string;
  receiptUrl?: string;
}

export interface ChartOfAccountDto {
  id: string;
  code: string;
  name: string;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY_RESERVE' | 'INCOME' | 'EXPENSE';
  balance: number;
  description: string;
  isReserveFund: boolean;
}

export interface GeneralLedgerEntryDto {
  id: string;
  entryDate: string;
  voucherNumber: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  description: string;
  referenceType?: string;
  referenceId?: string;
}

export interface IncomeExpenseStatementDto {
  financialYear: string;
  period: string;
  totalIncome: number;
  maintenanceCollections: number;
  amenityBookings: number;
  interestEarned: number;
  otherIncome: number;
  totalExpenditure: number;
  securityExpenses: number;
  housekeepingExpenses: number;
  electricityPowerExpenses: number;
  repairsMaintenanceExpenses: number;
  administrativeExpenses: number;
  netSurplusDeficit: number;
}

export interface SocietyBalanceSheetDto {
  asOfDate: string;
  totalAssets: number;
  operatingBankAccounts: number;
  sinkingFundFixedDeposits: number;
  memberMaintenanceReceivables: number;
  securityDepositsWithUtilities: number;
  totalLiabilitiesAndReserves: number;
  sinkingFundReserve: number;
  buildingRepairReserve: number;
  generalReserveSurplus: number;
  vendorPayables: number;
  memberAdvanceCollections: number;
}

export interface GstTaxSummaryDto {
  month: string;
  outwardTaxableSupplies: number;
  cgstCollected: number;
  sgstCollected: number;
  totalGstCollected: number;
  inwardEligibleItc: number;
  cgstItc: number;
  sgstItc: number;
  netGstPayable: number;
  tdsDeductedTotal: number;
}

export interface RecordPaymentDto {
  invoiceId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: 'UPI' | 'NEFT_RTGS' | 'CHEQUE' | 'CASH' | 'BANK_TRANSFER';
  referenceNumber?: string;
  bankAccountId?: string;
  notes?: string;
}

export interface RecordPaymentResponseDto {
  invoice: SocietyInvoiceDto;
  glEntry: GeneralLedgerEntryDto;
}

export type VendorBillStatus = 'DRAFT' | 'RECEIVED' | 'APPROVED' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'DISPUTED';

export interface SocietyVendorBillFullDto {
  id: string;
  billNumber: string;
  vendorId: string;
  vendorName: string;
  vendorGstin?: string;
  billDate: string;
  dueDate: string;
  invoiceReference?: string;
  description: string;
  lineItems: Array<{ description: string; amount: number; gstRate: number }>;
  grossAmount: number;
  gstAmount: number;
  tdsDeducted: number;
  netPayable: number;
  paidAmount: number;
  balanceDue: number;
  status: VendorBillStatus;
  approvedBy?: string;
  approvedAt?: string;
  paymentUtr?: string;
  paymentDate?: string;
  paymentMethod?: string;
  receiptUrl?: string;
  agingDays: number;
  createdAt: string;
}

export interface CreateVendorBillFullDto {
  vendorId: string;
  billNumber: string;
  billDate: string;
  dueDate: string;
  description: string;
  lineItems: Array<{ description: string; amount: number; gstRate: number }>;
  tdsRate: number;
  receiptUrl?: string;
}

export interface PayVendorBillDto {
  billId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: 'NEFT_RTGS' | 'CHEQUE' | 'UPI' | 'CASH';
  utrReference: string;
  bankAccountId?: string;
}

// ─── Local Mock Fallbacks ─────────────────────────────────────────────────────

const FALLBACK_SUMMARY: SocietyDashboardSummaryDto = {
  operatingBalance: 0,
  sinkingFundBalance: 0,
  fixedDepositsBalance: 0,
  totalReserves: 0,
  totalMonthlyDemand: 0,
  totalCollected: 0,
  collectionRate: 0,
  outstandingReceivables: 0,
  pendingPayables: 0,
  pendingApprovalsCount: 0,
  recentTransactionsCount: 0,
};

const FALLBACK_INVOICES: SocietyInvoiceDto[] = [];
const FALLBACK_VENDORS: SocietyVendorDto[] = [];
const FALLBACK_EXPENSES: SocietyExpenseDto[] = [];
const FALLBACK_CHART_OF_ACCOUNTS: ChartOfAccountDto[] = [];
const FALLBACK_LEDGER_ENTRIES: GeneralLedgerEntryDto[] = [];
const FALLBACK_VENDOR_BILLS: SocietyVendorBillFullDto[] = [];

const statusOf = (err: unknown) => (err as { response?: { status?: number } })?.response?.status;
const serverMessage = (err: unknown) => (err as { response?: { data?: { message?: string } } })?.response?.data?.message;

/**
 * Reads from the first path that exists. Only a 404 moves on to the next path; any other
 * failure (no permission, server error, offline) is reported instead of looking like an
 * empty list. The fallback is used only when no path exists on this server.
 */
async function tryPaths<T>(paths: string[], fallback: () => T): Promise<T> {
  for (const p of paths) {
    try {
      const { data } = await api.get<T>(p);
      return data;
    } catch (err) {
      if (statusOf(err) !== 404) throw err;
    }
  }
  return fallback();
}

/**
 * Sends a change to the first path that exists. Only a 404 tries the next path, so a refused
 * or failed request is never sent twice, and the server's own reason reaches the user.
 */
async function postFirst<T>(paths: string[], body: unknown, failMessage: string): Promise<T> {
  let lastErr: unknown;
  for (const p of paths) {
    try {
      const { data } = await api.post<T>(p, body);
      return data;
    } catch (err) {
      lastErr = err;
      if (statusOf(err) !== 404) break;
    }
  }
  throw new Error(serverMessage(lastErr) ?? failMessage);
}

async function tryPathsStrict<T>(paths: string[], errorMessage: string): Promise<T> {
  let lastErr: unknown;
  for (const p of paths) {
    try {
      const { data } = await api.get<T>(p);
      return data;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(errorMessage);
}

// ─── Exported Society Finance Service ─────────────────────────────────────────

export const societyFinanceService = {
  // Summary Hub
  getDashboardSummary: async (): Promise<SocietyDashboardSummaryDto> => {
    return tryPathsStrict<SocietyDashboardSummaryDto>(
      ['/api/finance/dashboard-summary', '/api/v1/finance/dashboard-summary', '/finance/dashboard-summary'],
      'Failed to load society finance dashboard summary.',
    );
  },

  // Invoices & Receivables
  getInvoices: async (status?: string): Promise<SocietyInvoiceDto[]> => {
    const qs = status && status !== 'ALL' ? `?status=${status}` : '';
    return tryPaths<SocietyInvoiceDto[]>(
      [`/api/finance/invoices${qs}`, `/api/v1/finance/invoices${qs}`, `/finance/invoices${qs}`],
      () => {
        if (!status || status === 'ALL') return FALLBACK_INVOICES;
        return FALLBACK_INVOICES.filter(i => i.status === status);
      },
    );
  },

  createInvoice: async (dto: CreateSocietyInvoiceDto): Promise<SocietyInvoiceDto> => {
    return postFirst<SocietyInvoiceDto>(['/api/finance/invoices', '/api/v1/finance/invoices'], dto, 'Invoice creation failed: backend unavailable. The invoice was not recorded.');
  },

  // Vendors & TDS
  getVendors: async (): Promise<SocietyVendorDto[]> => {
    return tryPaths<SocietyVendorDto[]>(
      ['/api/finance/vendors', '/api/v1/finance/vendors', '/finance/vendors'],
      () => FALLBACK_VENDORS,
    );
  },

  createVendor: async (dto: CreateSocietyVendorDto): Promise<SocietyVendorDto> => {
    return postFirst<SocietyVendorDto>(['/api/finance/vendors', '/api/v1/finance/vendors'], dto, 'Vendor creation failed: backend unavailable. The vendor was not saved.');
  },

  // Expenses & 3-Tier Approvals
  getExpenses: async (status?: ApprovalStatus | 'ALL'): Promise<SocietyExpenseDto[]> => {
    const qs = status && status !== 'ALL' ? `?status=${status}` : '';
    return tryPaths<SocietyExpenseDto[]>(
      [`/api/finance/expenses${qs}`, `/api/v1/finance/expenses${qs}`, `/finance/expenses${qs}`],
      () => {
        if (!status || status === 'ALL') return FALLBACK_EXPENSES;
        return FALLBACK_EXPENSES.filter(e => e.status === status);
      },
    );
  },

  createExpenseVoucher: async (dto: CreateSocietyExpenseDto, _userName: string): Promise<SocietyExpenseDto> => {
    return postFirst<SocietyExpenseDto>(['/api/finance/expenses', '/api/v1/finance/expenses'], dto, 'Expense voucher creation failed: backend unavailable. The voucher was not recorded.');
  },

  checkerVerifyExpense: async (expenseId: string, _checkerName: string, notes: string): Promise<SocietyExpenseDto> => {
    return postFirst<SocietyExpenseDto>([`/api/finance/expenses/${expenseId}/verify`, `/api/v1/finance/expenses/${expenseId}/verify`], { notes }, 'Expense verification failed: backend unavailable. The approval was not recorded.');
  },

  approverSignOffExpense: async (expenseId: string, _approverName: string, notes: string): Promise<SocietyExpenseDto> => {
    return postFirst<SocietyExpenseDto>([`/api/finance/expenses/${expenseId}/approve`, `/api/v1/finance/expenses/${expenseId}/approve`], { notes }, 'Expense sign-off failed: backend unavailable. The approval was not recorded.');
  },

  disburseExpense: async (expenseId: string, utr: string, method: string): Promise<SocietyExpenseDto> => {
    return postFirst<SocietyExpenseDto>([`/api/finance/expenses/${expenseId}/disburse`, `/api/v1/finance/expenses/${expenseId}/disburse`], { utrReference: utr, paymentMethod: method }, 'Expense disbursement failed: backend unavailable. The payment was not recorded.');
  },

  // Chart of Accounts & General Ledger
  getChartOfAccounts: async (): Promise<ChartOfAccountDto[]> => {
    return tryPaths<ChartOfAccountDto[]>(
      ['/api/finance/chart-of-accounts', '/api/v1/finance/chart-of-accounts'],
      () => FALLBACK_CHART_OF_ACCOUNTS,
    );
  },

  getGeneralLedger: async (): Promise<GeneralLedgerEntryDto[]> => {
    return tryPaths<GeneralLedgerEntryDto[]>(
      ['/api/finance/ledger-entries', '/api/v1/finance/ledger-entries'],
      () => FALLBACK_LEDGER_ENTRIES,
    );
  },

  // AGM Statements & Reports
  getIncomeExpenseStatement: async (year = '2026-2027'): Promise<IncomeExpenseStatementDto> => {
    return tryPathsStrict<IncomeExpenseStatementDto>(
      [`/api/finance/reports/income-expenditure?year=${encodeURIComponent(year)}`, `/api/v1/finance/reports/income-expenditure?year=${encodeURIComponent(year)}`],
      'Failed to load income and expenditure statement.',
    );
  },

  getBalanceSheet: async (): Promise<SocietyBalanceSheetDto> => {
    return tryPathsStrict<SocietyBalanceSheetDto>(
      ['/api/finance/reports/balance-sheet', '/api/v1/finance/reports/balance-sheet'],
      'Failed to load society balance sheet.',
    );
  },

  getGstTaxSummary: async (month = '2026-09'): Promise<GstTaxSummaryDto> => {
    return tryPathsStrict<GstTaxSummaryDto>(
      [`/api/finance/reports/gst-summary?month=${encodeURIComponent(month)}`, `/api/v1/finance/reports/gst-summary?month=${encodeURIComponent(month)}`],
      'Failed to load GST tax summary.',
    );
  },

  // ── Record Payment on Invoice (Vyapar-style: auto-posts GL Dr Bank / Cr Receivables) ──
  recordInvoicePayment: async (dto: RecordPaymentDto): Promise<RecordPaymentResponseDto> => {
    return postFirst<RecordPaymentResponseDto>(['/api/finance/invoices/record-payment', '/api/v1/finance/invoices/record-payment'], dto, 'Payment recording failed: backend unavailable. The payment was not posted to the ledger.');
  },

  // ── Vendor Bills (Payables lifecycle — Vyapar Bills module) ──
  getVendorBills: async (status?: string): Promise<SocietyVendorBillFullDto[]> => {
    const qs = status && status !== 'ALL' ? `?status=${status}` : '';
    return tryPaths<SocietyVendorBillFullDto[]>(
      [`/api/finance/vendor-bills${qs}`, `/api/v1/finance/vendor-bills${qs}`],
      () => {
        if (!status || status === 'ALL') return FALLBACK_VENDOR_BILLS;
        return FALLBACK_VENDOR_BILLS.filter(b => b.status === status);
      },
    );
  },

  createVendorBill: async (dto: CreateVendorBillFullDto): Promise<SocietyVendorBillFullDto> => {
    return postFirst<SocietyVendorBillFullDto>(['/api/finance/vendor-bills', '/api/v1/finance/vendor-bills'], dto, 'Vendor bill creation failed: backend unavailable. The bill was not recorded.');
  },

  approveVendorBill: async (billId: string, approverName: string): Promise<SocietyVendorBillFullDto> => {
    return postFirst<SocietyVendorBillFullDto>([`/api/finance/vendor-bills/${billId}/approve`, `/api/v1/finance/vendor-bills/${billId}/approve`], { approverName }, 'Vendor bill approval failed: backend unavailable. The approval was not recorded.');
  },

  payVendorBill: async (dto: PayVendorBillDto): Promise<SocietyVendorBillFullDto> => {
    return postFirst<SocietyVendorBillFullDto>([`/api/finance/vendor-bills/${dto.billId}/pay`, `/api/v1/finance/vendor-bills/${dto.billId}/pay`], dto, 'Vendor bill payment failed: backend unavailable. The payment was not posted to the ledger.');
  },
};
