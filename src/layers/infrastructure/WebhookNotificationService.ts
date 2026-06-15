import axios, { AxiosError } from 'axios';
import { INotificationService, PaymentSuccessPayload } from '../domain/INotificationService';
import { Subscription } from '../domain/Subscription';
import { withRetry, DEFAULT_RETRY_OPTIONS } from '../../shared/utils/retry';
import logger from '../../config/logger';

export class WebhookNotificationService implements INotificationService {
  private readonly webhookUrl: string;
  private readonly timeoutMs: number;

  constructor(
    webhookUrl?: string,
    timeoutMs = 5000,
  ) {
    this.webhookUrl = webhookUrl || process.env.WEBHOOK_URL || '';
    this.timeoutMs = timeoutMs;
  }

  async notifyPaymentSuccess(subscription: Subscription, amount: number): Promise<void> {
    const payload: PaymentSuccessPayload = {
      subscriptionId: subscription.id,
      userId: subscription.userId,
      email: subscription.email,
      plan: subscription.plan,
      amount,
      currency: 'USD',
      timestamp: new Date().toISOString(),
    };

    if (!this.webhookUrl) {
      // Fallback: log to console when no URL is configured
      logger.info('[WebhookNotification] Payment success event (console fallback):', payload);
      return;
    }

    await withRetry(
      () => this.sendWebhook(payload),
      {
        ...DEFAULT_RETRY_OPTIONS,
        retryIf: (err) => this.isRetryableError(err),
      },
      'WebhookNotification',
    );

    logger.info(`[WebhookNotification] Successfully notified for subscription ${subscription.id}`);
  }

  private async sendWebhook(payload: PaymentSuccessPayload): Promise<void> {
    
    const response = await axios.post(this.webhookUrl, payload, {
      timeout: this.timeoutMs,
      headers: { 'Content-Type': 'application/json' },
    });

    if (response.status >= 500) {
      throw new Error(`Webhook returned ${response.status} — server error`);
    }
  }

  /**
   * Retry on network errors and 5xx responses.
   * Do NOT retry on 4xx (bad request, auth issues) — they won't fix themselves.
   */
  private isRetryableError(err: unknown): boolean {
    if (err instanceof AxiosError) {
      if (!err.response) return true;              // network / timeout
      return err.response.status >= 500;           // 5xx server errors
    }
    return err instanceof Error && err.message.includes('server error');
  }
}
