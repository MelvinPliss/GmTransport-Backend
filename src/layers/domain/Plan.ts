export interface Plan {
  id: string;
  name: string;
  durationDays: number;
  price: number;
  currency: string;
}

export const PLANS: Record<string, Plan> = {
  monthly: { id: 'monthly', name: 'Monthly Premium', durationDays: 30, price: 9.99, currency: 'USD' },
  quarterly: { id: 'quarterly', name: 'Quarterly Premium', durationDays: 90, price: 24.99, currency: 'USD' },
  annual: { id: 'annual', name: 'Annual Premium', durationDays: 365, price: 89.99, currency: 'USD' },
};

export function getPlan(planId: string): Plan | undefined {
  return PLANS[planId];
}
