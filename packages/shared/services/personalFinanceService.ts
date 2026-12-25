
import api from './apiClient';
import { requestQueue, QueueIdentity } from './requestQueue';

export interface PersonalReceiptDto {
  id: string;
  merchantName: string;
  amount: number;
  date: string;
  category: string;
  imageUrl: string;
  ocrExtracted: boolean;
  taxAmount?: number;
  itemsCount?: number;
  transactionId?: string;
  notes?: string;
  createdAt: string;
}

/**
 * Thrown when a write could not reach the server but was persisted to the offline retry
 * queue. The operation is NOT confirmed — callers must render a "pending confirmation"
 * state, never a success state.
 */
export class OfflineQueuedError extends Error {
  readonly code = 'OFFLINE_QUEUED';
  constructor(message = 'OFFLINE_QUEUED') {
    super(message);
    this.name = 'OfflineQueuedError';
  }
}

export function isOfflineQueuedError(err: unknown): err is OfflineQueuedError {
  return err instanceof OfflineQueuedError || (err as { code?: string })?.code === 'OFFLINE_QUEUED';
}


// ─── DTOs ────────────────────────────────────────────────────────────────────

export type AccountType = 'SAVINGS' | 'CURRENT' | 'CREDIT_CARD' | 'WALLET' | 'CASH' | 'INVESTMENT' | 'LOAN';
export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';
export type BudgetPeriod = 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

export interface PersonalAccountDto {
  id: string;
  name: string;
  type: AccountType;
  balance: number;
  creditLimit?: number;
  currency: string;
  bankName?: string;
  accountNumber?: string;
  billingDay?: number;
  paymentDueDay?: number;
  color: string;
  icon: string;
  isActive: boolean;
  createdAt: string;
}

export interface PersonalCategoryDto {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: 'INCOME' | 'EXPENSE';
  subcategories: PersonalSubcategoryDto[];
}

export interface PersonalSubcategoryDto {
  id: string;
  name: string;
  icon: string;
  parentId: string;
}

export interface CreateCategoryDto {
  name: string;
  icon?: string;
  color?: string;
  type: 'INCOME' | 'EXPENSE';
  parentId?: string;
}


export interface PersonalSpendingCategoryDto {
  key: string;
  label: string;
  icon: string;
  color: string;
  amount: number;
  percentage: number;
  transactionCount: number;
}

export interface PersonalTransactionDto {
  id: string;
  type: TransactionType;
  amount: number;
  currency: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  subcategoryName?: string;
  accountId: string;
  accountName: string;
  toAccountId?: string;
  toAccountName?: string;
  description: string;
  notes?: string;
  receiptUrl?: string;
  receiptUrls?: string[];
  tags?: string;
  splitDetails?: string;
  date: string;
  isManaProjection: boolean;
  sourceModule?: string;
  sourceType?: string;
  sourceId?: string;
  sourceLabel?: string;
  createdAt: string;
}

export interface CreatePersonalTransactionDto {
  type: TransactionType;
  amount: number;
  categoryId?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  accountId: string;
  toAccountId?: string;
  description: string;
  notes?: string;
  receiptUrl?: string;
  receiptUrls?: string[];
  tags?: string;
  splitDetails?: string;
  date?: string;
}

export interface PersonalBudgetDto {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  period: BudgetPeriod;
  limitAmount: number;
  spentAmount: number;
  remainingAmount: number;
  percentUsed: number;
  alertThreshold: number;
  month: string;
  isOverspent: boolean;
  expectedPacePercent?: number;
}

export type CreateBudgetDto = Partial<PersonalBudgetDto>;
export type CreateRecurringDto = CreatePersonalRecurringDto;

export interface PersonalRecurringDto {
  categoryName?: string;
  categoryIcon?: string;
  categoryColor?: string;
  id: string;
  name: string;
  type: TransactionType;
  amount: number;
  categoryId?: string;
  accountId: string;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  nextDueDate: string;
  isActive: boolean;
}

export interface CreatePersonalRecurringDto {
  name: string;
  type: TransactionType;
  amount: number;
  categoryId?: string;
  accountId: string;
  frequency?: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  nextDueDate?: string;
}

export interface PersonalBillDto {
  id: string;
  name: string;
  amount: number;
  dueDate: string;
  categoryId?: string;
  categoryName?: string;
  categoryIcon?: string;
  categoryColor?: string;
  isPaid: boolean;
  isAutoPay?: boolean;
  reminderDaysBefore: number;
  isManaInvoice?: boolean;
  invoiceId?: string;
}

export interface DashboardSummaryDto {
  month: string;
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRate: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  totalCommunitySpending?: number;
  communitySpendingBreakdown?: PersonalSpendingCategoryDto[];
  totalOtherSpending?: number;
  otherSpendingBreakdown?: PersonalSpendingCategoryDto[];
  recentTransactions: PersonalTransactionDto[];
  manaProjections: PersonalTransactionDto[];
  budgetAlerts: PersonalBudgetDto[];
}

export interface TopCategoryDto {
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  amount: number;
  percentage: number;
}

export interface MonthlyBreakdownDto {
  month: string;
  label: string;
  income: number;
  expenses: number;
}

export interface ReportPeriodDto {
  topIncomeSources?: TopCategoryDto[];
  period: string;
  label: string;
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRate?: number;
  previousPeriodExpenses?: number;
  expenseChangePercentage?: number;
  trendInsightText?: string;
  topCategories: TopCategoryDto[];
  monthlyBreakdown: MonthlyBreakdownDto[];
}


export interface FinancialInsightDto {
  id: string;
  type: string;
  title: string;
  description: string;
  severity: 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL';
  potentialSavings?: number;
  category?: string;
  actionLabel?: string;
  actionRoute?: string;
}

export interface FinancialInsightsSummaryDto {
  healthScore: number;
  healthGrade: string;
  summaryMessage: string;
  monthlyProjectedSavings: number;
  insights: FinancialInsightDto[];
  metrics?: Record<string, any>;
}

// ─── P3 DTOs ─────────────────────────────────────────────────────────────────

export interface PersonalInstallmentDto {
  id: string;
  name: string;
  totalAmount: number;
  monthlyEmi: number;
  interestRate?: number;
  totalTenorMonths: number;
  remainingTenorMonths: number;
  paidAmount: number;
  remainingAmount: number;
  percentPaid: number;
  startDate: string;
  nextDueDate?: string;
  accountId?: string;
  accountName?: string;
  categoryId?: string;
  categoryName?: string;
  isAutoDeduct?: boolean;
  status: string;
}

export interface CreatePersonalInstallmentDto {
  name: string;
  totalAmount: number;
  monthlyEmi: number;
  interestRate?: number;
  totalTenorMonths: number;
  remainingTenorMonths?: number;
  startDate: string;
  nextDueDate?: string;
  accountId?: string;
  categoryId?: string;
  isAutoDeduct?: boolean;
}

export interface PersonalGoalDto {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  remainingAmount: number;
  percentAchieved: number;
  requiredMonthlySavings: number;
  monthsRemaining: number;
  targetDate?: string;
  icon?: string;
  color?: string;
  categoryId?: string;
  notes?: string;
  isCompleted: boolean;
}

export interface CreatePersonalGoalDto {
  name: string;
  targetAmount: number;
  currentAmount?: number;
  targetDate?: string;
  icon?: string;
  color?: string;
  categoryId?: string;
  notes?: string;
}

export interface GoalContributionDto {
  amount: number;
  accountId?: string;
  notes?: string;
}

export interface BatchImportResultDto {
  importedCount: number;
  failedCount: number;
  importedTransactions: PersonalTransactionDto[];
}

// ─── Service Implementation ──────────────────────────────────────────────────

async function tryPaths<T>(paths: string[]): Promise<T> {
  let lastError: unknown;
  for (const path of paths) {
    try {
      const { data } = await api.get<T>(path);
      return data;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error('Personal finance API is unavailable.');
}

export const personalFinanceService = {
  getReceipts: async (): Promise<PersonalReceiptDto[]> => {
    const { data } = await api.get<PersonalReceiptDto[]>('/api/v1/personal-finance/receipts');
    return data;
  },
  uploadReceipt: async (receipt: Omit<PersonalReceiptDto, 'id' | 'createdAt'>): Promise<PersonalReceiptDto> => {
    const { data } = await api.post<PersonalReceiptDto>('/api/v1/personal-finance/receipts', receipt);
    return data;
  },
  deleteReceipt: async (receiptId: string): Promise<{ success: boolean }> => {
    const { data } = await api.delete<{ success: boolean }>('/api/v1/personal-finance/receipts/' + encodeURIComponent(receiptId));
    return data;
  },
  getDashboardSummary: async (month?: string): Promise<DashboardSummaryDto> => {
    const q = month ? '?month=' + month : '';
    return tryPaths<DashboardSummaryDto>(['/api/v1/personal-finance/dashboard' + q, '/personal-finance/dashboard' + q]);
  },
  getAccounts: async (): Promise<PersonalAccountDto[]> => {
    return tryPaths<PersonalAccountDto[]>(['/api/v1/personal-finance/accounts', '/personal-finance/accounts']);
  },
  createAccount: async (dto: Partial<PersonalAccountDto>): Promise<PersonalAccountDto> => {
    const { data } = await api.post<PersonalAccountDto>('/api/v1/personal-finance/accounts', dto);
    return data;
  },
  getCategories: async (): Promise<PersonalCategoryDto[]> => {
    return tryPaths<PersonalCategoryDto[]>(['/api/v1/personal-finance/categories', '/personal-finance/categories']);
  },
  createCategory: async (dto: CreateCategoryDto): Promise<PersonalCategoryDto> => {
    const { data } = await api.post<PersonalCategoryDto>('/api/v1/personal-finance/categories', dto);
    return data;
  },
  getTransactions: async (params?: { type?: TransactionType; categoryId?: string; accountId?: string; from?: string; to?: string; tag?: string; page?: number; limit?: number; }): Promise<PersonalTransactionDto[]> => {
    const query = new URLSearchParams();
    if (params?.type) query.set('type', params.type);
    if (params?.categoryId) query.set('categoryId', params.categoryId);
    if (params?.accountId) query.set('accountId', params.accountId);
    if (params?.from) query.set('from', params.from);
    if (params?.to) query.set('to', params.to);
    if (params?.tag) query.set('tag', params.tag);
    if (params?.page !== undefined) query.set('page', String(params.page));
    if (params?.limit !== undefined) query.set('limit', String(params.limit));
    const qs = query.toString() ? '?' + query.toString() : '';
    return tryPaths<PersonalTransactionDto[]>(['/api/v1/personal-finance/transactions' + qs, '/personal-finance/transactions' + qs]);
  },
  createTransaction: async (dto: CreatePersonalTransactionDto): Promise<PersonalTransactionDto> => {
    const { data } = await api.post<PersonalTransactionDto>('/api/v1/personal-finance/transactions', dto);
    return data;
  },
  parseNaturalLanguageText: async (text: string): Promise<CreatePersonalTransactionDto> => {
    const { data } = await api.post<CreatePersonalTransactionDto>('/api/v1/personal-finance/transactions/parse-text', { text });
    return data;
  },
  batchImportTransactions: async (transactions: CreatePersonalTransactionDto[]): Promise<BatchImportResultDto> => {
    const { data } = await api.post<BatchImportResultDto>('/api/v1/personal-finance/transactions/batch-import', { transactions });
    return data;
  },
  deleteTransaction: async (id: string): Promise<void> => {
    await api.delete('/api/v1/personal-finance/transactions/' + id);
  },
  getBudgets: async (month?: string): Promise<PersonalBudgetDto[]> => {
    const q = month ? '?month=' + month : '';
    return tryPaths<PersonalBudgetDto[]>(['/api/v1/personal-finance/budgets' + q, '/personal-finance/budgets' + q]);
  },
  createBudget: async (dto: Partial<PersonalBudgetDto>): Promise<PersonalBudgetDto> => {
    const { data } = await api.post<PersonalBudgetDto>('/api/v1/personal-finance/budgets', dto);
    return data;
  },
  getRecurringTransactions: async (): Promise<PersonalRecurringDto[]> => {
    return personalFinanceService.getRecurring();
  },
  getRecurring: async (): Promise<PersonalRecurringDto[]> => {
    return tryPaths<PersonalRecurringDto[]>(['/api/v1/personal-finance/recurring', '/personal-finance/recurring']);
  },
  createRecurring: async (dto: CreatePersonalRecurringDto): Promise<PersonalRecurringDto> => {
    const { data } = await api.post<PersonalRecurringDto>('/api/v1/personal-finance/recurring', dto);
    return data;
  },
  toggleRecurring: async (id: string): Promise<PersonalRecurringDto | void> => {
    const { data } = await api.post<PersonalRecurringDto>('/api/v1/personal-finance/recurring/' + id + '/toggle', {});
    return data;
  },
  processDueRecurring: async (): Promise<{ processedCount: number }> => {
    const { data } = await api.post<{ processedCount: number }>('/api/v1/personal-finance/recurring/process-due', {});
    return data;
  },
  createBill: async (bill: any): Promise<PersonalBillDto> => {
    const { data } = await api.post<PersonalBillDto>('/api/v1/personal-finance/bills', bill);
    return data;
  },
  getBills: async (): Promise<PersonalBillDto[]> => {
    return tryPaths<PersonalBillDto[]>(['/api/v1/personal-finance/bills', '/personal-finance/bills']);
  },
  markBillPaid: async (id: string, identity: QueueIdentity): Promise<void> => {
    try {
      await api.post('/api/v1/personal-finance/bills/' + encodeURIComponent(id) + '/mark-paid', {});
    } catch (error) {
      const networkError = error as { response?: unknown; code?: string; message?: string };
      const isNetworkFailure = !networkError.response && (
        networkError.code === 'ECONNABORTED' ||
        networkError.code === 'ERR_NETWORK' ||
        networkError.message === 'Network Error'
      );
      if (!isNetworkFailure) throw error;
      await requestQueue.enqueueMarkBillPaid(id, identity);
      throw new OfflineQueuedError('Bill change queued locally. It has not been confirmed by the server.');
    }
  },
  getInstallments: async (): Promise<PersonalInstallmentDto[]> => {
    return tryPaths<PersonalInstallmentDto[]>(['/api/v1/personal-finance/installments', '/personal-finance/installments']);
  },
  createInstallment: async (dto: CreatePersonalInstallmentDto): Promise<PersonalInstallmentDto> => {
    const { data } = await api.post<PersonalInstallmentDto>('/api/v1/personal-finance/installments', dto);
    return data;
  },
  payInstallment: async (id: string, amount?: number, accountId?: string): Promise<PersonalInstallmentDto> => {
    const { data } = await api.post<PersonalInstallmentDto>('/api/v1/personal-finance/installments/' + id + '/pay', { amount, accountId });
    return data;
  },
  deleteInstallment: async (id: string): Promise<void> => {
    await api.delete('/api/v1/personal-finance/installments/' + id);
  },
  getGoals: async (): Promise<PersonalGoalDto[]> => {
    return tryPaths<PersonalGoalDto[]>(['/api/v1/personal-finance/goals', '/personal-finance/goals']);
  },
  createGoal: async (dto: CreatePersonalGoalDto): Promise<PersonalGoalDto> => {
    const { data } = await api.post<PersonalGoalDto>('/api/v1/personal-finance/goals', dto);
    return data;
  },
  contributeToGoal: async (id: string, dto: GoalContributionDto): Promise<PersonalGoalDto> => {
    const { data } = await api.post<PersonalGoalDto>('/api/v1/personal-finance/goals/' + id + '/contribute', dto);
    return data;
  },
  deleteGoal: async (id: string): Promise<void> => {
    await api.delete('/api/v1/personal-finance/goals/' + id);
  },
  getReport: async (period: string): Promise<ReportPeriodDto> => {
    return tryPaths<ReportPeriodDto>(['/api/v1/personal-finance/reports?period=' + period, '/personal-finance/reports?period=' + period]);
  },
  linkCommunityFinanceTransaction: async (params: { communityInvoiceId: string; amount: number; description?: string; paidDate?: string; accountId?: string; }): Promise<PersonalTransactionDto> => {
    let accountId = params.accountId;
    if (!accountId) {
      const accounts = await personalFinanceService.getAccounts();
      const first = accounts[0];
      if (first) {
        accountId = first.id;
      } else {
        const created = await personalFinanceService.createAccount({
          name: 'Primary Account',
          type: 'SAVINGS',
          balance: 0,
          currency: 'INR',
          color: '#0D9488',
          icon: 'wallet',
          isActive: true,
        });
        accountId = created.id;
      }
    }
    return personalFinanceService.createTransaction({
      type: 'EXPENSE',
      amount: params.amount,
      accountId,
      description: params.description || `Community Invoice #${params.communityInvoiceId}`,
      notes: `Linked Community Invoice: ${params.communityInvoiceId}`,
      tags: 'community-finance',
      date: params.paidDate,
    });
  },
  getManaProjections: async (): Promise<PersonalTransactionDto[]> => {
    return tryPaths<PersonalTransactionDto[]>(['/api/v1/personal-finance/mana-projections', '/personal-finance/mana-projections']);
  },
  getFinancialInsights: async (): Promise<FinancialInsightsSummaryDto> => {
    return tryPaths<FinancialInsightsSummaryDto>(['/api/v1/personal-finance/insights', '/personal-finance/insights']);
  },
};
