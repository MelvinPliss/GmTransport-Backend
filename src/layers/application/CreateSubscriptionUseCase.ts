import { v4 as uuidv4 } from 'uuid';
import { ISubscriptionRepository } from '../domain/ISubscriptionRepository';
import { INotificationService } from '../domain/INotificationService';
import { CreateSubscriptionInput, buildSubscription } from '../domain/Subscription';
import { getPlan } from '../domain/Plan';
import {
  InvalidPlanError,
  PaymentProcessingError,
  SubscriptionAlreadyActiveError,
} from '../../shared/errors/AppErrors';
import logger from '../../config/logger';

export interface CreateSubscriptionDTO {
  userId: string;
  email: string;
  plan: string;
  paymentMethod: string;
  cardNumber?: string;
  paymentToken?: string;
}

export interface CreateSubscriptionResult {
  subscriptionId: string;
  status: string;
  plan: string;
  expiresAt: Date;
}

export class CreateSubscriptionUseCase {
  constructor(
    private readonly subscriptionRepo: ISubscriptionRepository,
    private readonly notificationService: INotificationService,
  ) {}

  async execute(dto: CreateSubscriptionDTO): Promise<CreateSubscriptionResult> {
    // 1. Validate plan
    const plan = getPlan(dto.plan);
    if (!plan) {
      throw new InvalidPlanError(dto.plan);
    }

    // 2. Check if user already has an active subscription
    const existing = await this.subscriptionRepo.findByUserId(dto.userId);
    const hasActive = existing.some((s) => s.status === 'ACTIVE');
    if (hasActive) {
      throw new SubscriptionAlreadyActiveError(dto.userId);
    }

    // 3. Simulate payment processing
    const paymentSuccess = await this.simulatePayment(dto);
    if (!paymentSuccess) {
      throw new PaymentProcessingError('Payment declined by simulated gateway');
    }

    // 4. Build and persist subscription
    const subscriptionId = uuidv4();
    const input: CreateSubscriptionInput = {
      userId: dto.userId,
      email: dto.email,
      plan: dto.plan,
      payment: {
        method: dto.paymentMethod as any,
        cardNumber: dto.cardNumber,
        token: dto.paymentToken,
      },
    };

    const subscription = buildSubscription(subscriptionId, input, plan.durationDays);
    await this.subscriptionRepo.save(subscription);

    logger.info(`Subscription created: ${subscriptionId} for user ${dto.userId}`);

    // 5. Notify external service (with retry handled inside the service)
    try {
      await this.notificationService.notifyPaymentSuccess(subscription, plan.price);
    } catch (err) {
      // Notification failure must NOT roll back the subscription
      // In production, push to a dead-letter queue for later retry
      logger.error(`Notification failed for subscription ${subscriptionId}:`, err);
    }

    return {
      subscriptionId: subscription.id,
      status: subscription.status,
      plan: subscription.plan,
      expiresAt: subscription.expiresAt,
    };
  }

  /** Simulated payment: fails ~10% of the time to allow testing */
  private async simulatePayment(_dto: CreateSubscriptionDTO): Promise<boolean> {
    await new Promise((r) => setTimeout(r, 50)); // simulate network latency
    return Math.random() > 0.1;
  }
}
