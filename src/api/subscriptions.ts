import { config } from '../config';
import { apiRequest } from './client';

export interface SubscriptionPlan {
  id: string;
  name: string;
  description: string | null;
  type: number;
  price: number;
  durationDays: number;
}

export type SubscriptionStatus = 0 | 1 | 2 | 3;

export interface Subscription {
  id: string;
  planId: string;
  status: SubscriptionStatus;
  price: number;
  currency: string;
  createdAt: string;
  startedAt: string | null;
  expiresAt: string | null;
  confirmationUrl: string | null;
}

export interface TenantSubscriptionStatus {
  hasActive: boolean;
  planType: number | null;
  expiresAt: string | null;
  subscriptionId: string | null;
}

interface PurchaseResult {
  subscriptionId: string;
  confirmationUrl: string | null;
}

export const subscriptionsApi = {
  listPlans() {
    return apiRequest<SubscriptionPlan[]>(config.subscriptionsApiUrl, '/api/plans', {
      anonymous: true,
    });
  },

  listMine() {
    return apiRequest<Subscription[]>(config.subscriptionsApiUrl, '/api/subscriptions/my', {
      retryOnUnauthorized: false,
    });
  },

  getStatus() {
    return apiRequest<TenantSubscriptionStatus>(
      config.subscriptionsApiUrl,
      '/api/subscriptions/my/status',
    );
  },

  buy(planId: string, idempotencyKey: string) {
    return apiRequest<PurchaseResult>(config.subscriptionsApiUrl, '/api/subscriptions', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: { planId },
      retryOnUnauthorized: false,
    });
  },
};
