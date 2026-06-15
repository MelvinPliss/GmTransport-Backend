import { CreateSubscriptionUseCase } from '../../../src/layers/application/CreateSubscriptionUseCase';
import { ISubscriptionRepository } from '../../../src/layers/domain/ISubscriptionRepository';
import { INotificationService } from '../../../src/layers/domain/INotificationService';
import { SubscriptionStatus } from '../../../src/layers/domain/Subscription';
import {
  InvalidPlanError,
  SubscriptionAlreadyActiveError,
} from '../../../src/shared/errors/AppErrors';

const mockRepo = (): jest.Mocked<ISubscriptionRepository> => ({
  save: jest.fn(),
  findById: jest.fn(),
  findByUserId: jest.fn(),
  updateStatus: jest.fn(),
});

const mockNotifier = (): jest.Mocked<INotificationService> => ({
  notifyPaymentSuccess: jest.fn(),
});

const validDTO = {
  userId: 'user-abc',
  email: 'test@example.com',
  plan: 'monthly',
  paymentMethod: 'CREDIT_CARD',
  cardNumber: '4111111111114242',
};

describe('CreateSubscriptionUseCase', () => {
  let repo: jest.Mocked<ISubscriptionRepository>;
  let notifier: jest.Mocked<INotificationService>;
  let useCase: CreateSubscriptionUseCase;

  beforeEach(() => {
    repo = mockRepo();
    notifier = mockNotifier();
    useCase = new CreateSubscriptionUseCase(repo, notifier);
    repo.findByUserId.mockResolvedValue([]);
    repo.save.mockResolvedValue();
    notifier.notifyPaymentSuccess.mockResolvedValue();
    jest.spyOn(Math, 'random').mockReturnValue(0.5); // ensure payment succeeds
  });

  afterEach(() => jest.restoreAllMocks());

  it('returns a subscription result on success', async () => {
    const result = await useCase.execute(validDTO);
    expect(result.status).toBe(SubscriptionStatus.ACTIVE);
    expect(result.plan).toBe('monthly');
    expect(result.subscriptionId).toBeDefined();
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('throws InvalidPlanError for unknown plan', async () => {
    await expect(useCase.execute({ ...validDTO, plan: 'nonexistent' })).rejects.toThrow(
      InvalidPlanError,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('throws SubscriptionAlreadyActiveError if user has active subscription', async () => {
    repo.findByUserId.mockResolvedValue([
      { id: 'existing', status: SubscriptionStatus.ACTIVE } as any,
    ]);
    await expect(useCase.execute(validDTO)).rejects.toThrow(SubscriptionAlreadyActiveError);
  });

  it('does NOT throw if notification fails — subscription is still created', async () => {
    notifier.notifyPaymentSuccess.mockRejectedValue(new Error('webhook down'));
    const result = await useCase.execute(validDTO);
    expect(result.subscriptionId).toBeDefined();
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('throws PaymentProcessingError when payment is declined', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.05); // < 0.1 => fail
    const { PaymentProcessingError } = await import('../../../src/shared/errors/AppErrors');
    await expect(useCase.execute(validDTO)).rejects.toThrow(PaymentProcessingError);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
