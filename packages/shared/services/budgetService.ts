import api from './apiClient';
import { secureLog } from '@/security';

export interface BudgetAllocation {
  id: number;
  financialYear: string;
  category: string;
  allocatedAmount: number;
  spentAmount: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const budgetService = {
  async getBudgets(financialYear?: string): Promise<BudgetAllocation[]> {
    const res = await api.get('/finance/budget', {
      params: financialYear ? { financialYear } : undefined,
    });
    return Array.isArray(res.data) ? res.data : (res.data?.content ?? []);
  },

  async getBudgetSummary(financialYear?: string): Promise<{
    totalBudget: number;
    totalExpenses: number;
    categoriesCount: number;
  }> {
    const budgets = await budgetService.getBudgets(financialYear);
    const totalBudget = budgets.reduce((sum, b) => sum + (b.allocatedAmount || 0), 0);
    const totalExpenses = budgets.reduce((sum, b) => sum + (b.spentAmount || 0), 0);
    return {
      totalBudget,
      totalExpenses,
      categoriesCount: budgets.length,
    };
  },

  async allocateBudget(data: {
    financialYear: string;
    category: string;
    amount: number;
    notes?: string;
  }): Promise<BudgetAllocation> {
    const res = await api.post('/finance/budget', null, {
      params: {
        financialYear: data.financialYear,
        category: data.category,
        amount: data.amount,
        notes: data.notes,
      },
    });
    return res.data;
  },

  async deleteAllocation(id: number): Promise<void> {
    await api.delete(`/finance/budget/${id}`);
  },
};
