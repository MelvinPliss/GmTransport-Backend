import { SubscriptionQueryUseCase } from '../../../src/layers/application/SubscriptionQueryUseCase';
import { ISubscriptionRepository } from '../../../src/layers/domain/ISubscriptionRepository';
import { SubscriptionStatus } from '../../../src/layers/domain/Subscription';
import { NotFoundError, InvalidOperationError } from '../../../src/shared/errors/AppErrors';

const mockRepo = (): jest.Mocked<ISubscriptionRepository> => ({
  save: jest.fn(),
  findById: jest.fn(),
  findByUserId: jest.fn(),
  updateStatus: jest.fn(),
});

const activeSub = {
  id: 'sub-1',
  userId: 'user-1',
  status: SubscriptionStatus.ACTIVE,
} as any;

describe('SubscriptionQueryUseCase', () => {
  let repo: jest.Mocked<ISubscriptionRepository>;
  let useCase: SubscriptionQueryUseCase;

  beforeEach(() => {
    repo = mockRepo();
    useCase = new SubscriptionQueryUseCase(repo);
  });

  describe('getById', () => {
    it('returns subscription when found', async () => {
      repo.findById.mockResolvedValue(activeSub);
      const result = await useCase.getById('sub-1');
      expect(result).toEqual(activeSub);
    });

    it('throws NotFoundError when not found', async () => {
      repo.findById.mockResolvedValue(null);
      await expect(useCase.getById('missing')).rejects.toThrow(NotFoundError);
    });
  });

  describe('cancel', () => {
    it('cancels an active subscription', async () => {
      repo.findById.mockResolvedValue(activeSub);
      repo.updateStatus.mockResolvedValue();
      await useCase.cancel('sub-1');
      expect(repo.updateStatus).toHaveBeenCalledWith('sub-1', SubscriptionStatus.CANCELLED);
    });

    it('throws NotFoundError if subscription does not exist', async () => {
      repo.findById.mockResolvedValue(null);
      await expect(useCase.cancel('missing')).rejects.toThrow(NotFoundError);
    });

    it('throws InvalidOperationError when cancelling a non-active subscription', async () => {
      repo.findById.mockResolvedValue({ ...activeSub, status: SubscriptionStatus.CANCELLED });
      await expect(useCase.cancel('sub-1')).rejects.toThrow(InvalidOperationError);
    });
  });
});
