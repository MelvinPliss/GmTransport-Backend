import axios from 'axios';
import { WebhookNotificationService } from '../../../src/layers/infrastructure/WebhookNotificationService';
import { SubscriptionStatus, PaymentMethod } from '../../../src/layers/domain/Subscription';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const mockSub = {
  id: 'sub-1',
  userId: 'user-1',
  email: 'user@test.com',
  plan: 'monthly',
  status: SubscriptionStatus.ACTIVE,
  payment: { method: PaymentMethod.CREDIT_CARD, maskedIdentifier: '**** 4242' },
  createdAt: new Date(),
  expiresAt: new Date(),
  updatedAt: new Date(),
};

describe('WebhookNotificationService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('posts to webhook URL on success', async () => {
    mockedAxios.post = jest.fn().mockResolvedValue({ status: 200 });
    const service = new WebhookNotificationService('https://example.com/webhook');
    await service.notifyPaymentSuccess(mockSub, 9.99);
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    expect(mockedAxios.post).toHaveBeenCalledWith(
      'https://example.com/webhook',
      expect.objectContaining({ subscriptionId: 'sub-1' }),
      expect.any(Object),
    );
  });

  it('retries on 5xx error and eventually succeeds', async () => {
    const axiosError = Object.assign(new Error('server error'), { response: { status: 500 } });
    mockedAxios.post = jest
      .fn()
      .mockRejectedValueOnce(axiosError)
      .mockResolvedValue({ status: 200 });

    const service = new WebhookNotificationService('https://example.com/webhook');
    await expect(service.notifyPaymentSuccess(mockSub, 9.99)).resolves.not.toThrow();
    expect(mockedAxios.post).toHaveBeenCalledTimes(2);
  }, 10000);

  it('logs to console when no webhook URL is configured', async () => {
    const service = new WebhookNotificationService('');
    const logSpy = jest.spyOn(console, 'log').mockImplementation();
    await service.notifyPaymentSuccess(mockSub, 9.99);
    expect(mockedAxios.post).not.toHaveBeenCalled();
    logSpy.mockRestore();
  });
});
