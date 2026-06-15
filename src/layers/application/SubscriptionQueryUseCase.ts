import { ISubscriptionRepository } from '../domain/ISubscriptionRepository';
import { Subscription, SubscriptionStatus } from '../domain/Subscription';
import { NotFoundError, InvalidOperationError } from '../../shared/errors/AppErrors';
import logger from '../../config/logger';

export class SubscriptionQueryUseCase {
  constructor(private readonly subscriptionRepo: ISubscriptionRepository) {}

  async getAll(): Promise<Subscription[]> {
    const sub = await this.subscriptionRepo.findAll();
    if (!sub) throw new NotFoundError(`Subscriptions not found`);
    return sub;
  }

  async getById(subscriptionId: string): Promise<Subscription> {
    const sub = await this.subscriptionRepo.findById(subscriptionId);
    if (!sub) throw new NotFoundError(`Subscription ${subscriptionId} not found`);
    return sub;
  }

  async getByUserId(userId: string): Promise<Subscription[]> {
    return this.subscriptionRepo.findByUserId(userId);
  }

  async cancel(subscriptionId: string): Promise<void> {
    const sub = await this.subscriptionRepo.findById(subscriptionId);
    if (!sub) throw new NotFoundError(`Subscription ${subscriptionId} not found`);
    if (sub.status !== SubscriptionStatus.ACTIVE) {
      throw new InvalidOperationError(`Cannot cancel a subscription in status '${sub.status}'`);
    }
    await this.subscriptionRepo.updateStatus(subscriptionId, SubscriptionStatus.CANCELLED);
    logger.info(`Subscription ${subscriptionId} cancelled`);
  }
}
