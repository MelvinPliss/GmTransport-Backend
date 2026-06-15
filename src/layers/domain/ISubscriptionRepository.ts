import { Subscription, SubscriptionStatus } from './Subscription';

export interface ISubscriptionRepository {
  save(subscription: Subscription): Promise<void>;
  findById(id: string): Promise<Subscription | null>;
  findByUserId(userId: string): Promise<Subscription[]>;
  findAll(): Promise<Subscription[]>;
  updateStatus(id: string, status: SubscriptionStatus): Promise<void>;
}
