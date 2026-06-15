import { Subscription } from './Subscription';

export interface PaymentSuccessPayload {
  subscriptionId: string;
  userId: string;
  email: string;
  plan: string;
  amount: number;
  currency: string;
  timestamp: string;
}

export interface INotificationService {
  notifyPaymentSuccess(subscription: Subscription, amount: number): Promise<void>;
}
