/**
 * Integration test — uses real Express app with mocked infrastructure.
 * No real DB or webhook is needed: we mock at the repository/notifier boundary.
 */
import request from 'supertest';
import { createApp } from '../../src/app';
import { CreateSubscriptionUseCase } from '../../src/layers/application/CreateSubscriptionUseCase';
import { SubscriptionQueryUseCase } from '../../src/layers/application/SubscriptionQueryUseCase';
import { ISubscriptionRepository } from '../../src/layers/domain/ISubscriptionRepository';
import { INotificationService } from '../../src/layers/domain/INotificationService';
import { SubscriptionStatus, PaymentMethod } from '../../src/layers/domain/Subscription';

const storedSubs: Record<string, any> = {};

const repo: ISubscriptionRepository = {
  save: jest.fn(async (sub) => { storedSubs[sub.id] = sub; }),
  findById: jest.fn(async (id) => storedSubs[id] ?? null),
  findByUserId: jest.fn(async (userId) =>
    Object.values(storedSubs).filter((s: any) => s.userId === userId),
  ),
  updateStatus: jest.fn(async (id, status) => {
    if (storedSubs[id]) storedSubs[id].status = status;
  }),
};

const notifier: INotificationService = {
  notifyPaymentSuccess: jest.fn().mockResolvedValue(undefined),
};

const createUseCase = new CreateSubscriptionUseCase(repo as any, notifier);
const queryUseCase = new SubscriptionQueryUseCase(repo as any);
const app = createApp(createUseCase, queryUseCase);

describe('POST /api/subscriptions', () => {
  beforeEach(() => {
    Object.keys(storedSubs).forEach((k) => delete storedSubs[k]);
    jest.spyOn(Math, 'random').mockReturnValue(0.5); // ensure payment succeeds
  });
  afterEach(() => jest.restoreAllMocks());

  it('201 — creates subscription with valid payload', async () => {
    const res = await request(app).post('/api/subscriptions').send({
      userId: 'user-integration-1',
      email: 'int@test.com',
      plan: 'monthly',
      paymentMethod: 'CREDIT_CARD',
      cardNumber: '4111111111114242',
    });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ACTIVE');
  });

  it('400 — invalid plan', async () => {
    const res = await request(app).post('/api/subscriptions').send({
      userId: 'u1',
      email: 'a@b.com',
      plan: 'fake-plan',
      paymentMethod: 'CREDIT_CARD',
      cardNumber: '4111111111114242',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('400 — missing required fields', async () => {
    const res = await request(app).post('/api/subscriptions').send({ plan: 'monthly' });
    expect(res.status).toBe(400);
  });

  it('409 — duplicate active subscription', async () => {
    // seed an existing active sub
    storedSubs['existing-sub'] = {
      id: 'existing-sub',
      userId: 'user-dup',
      status: SubscriptionStatus.ACTIVE,
    };

    const res = await request(app).post('/api/subscriptions').send({
      userId: 'user-dup',
      email: 'dup@test.com',
      plan: 'monthly',
      paymentMethod: 'CREDIT_CARD',
      cardNumber: '4111111111114242',
    });
    expect(res.status).toBe(409);
  });
});

describe('GET /api/subscriptions/:id', () => {
  it('200 — returns existing subscription', async () => {
    const subId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
    storedSubs[subId] = {
      id: subId,
      userId: 'user-g',
      email: 'g@test.com',
      plan: 'annual',
      status: SubscriptionStatus.ACTIVE,
      payment: { method: PaymentMethod.CREDIT_CARD, maskedIdentifier: '**** 4242' },
      createdAt: new Date(),
      expiresAt: new Date(),
      updatedAt: new Date(),
    };
    const res = await request(app).get(`/api/subscriptions/${subId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11');
  });

  it('400 — invalid UUID', async () => {
    const res = await request(app).get('/api/subscriptions/not-a-uuid');
    expect(res.status).toBe(400);
  });
});

describe('PATCH /api/subscriptions/:id/cancel', () => {
  it('200 — cancels an active subscription', async () => {
    const subId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12';
    storedSubs[subId] = { id: subId, userId: 'u', status: SubscriptionStatus.ACTIVE };
    const res = await request(app).patch(`/api/subscriptions/${subId}/cancel`);
    expect(res.status).toBe(200);
    expect(storedSubs[subId].status).toBe(SubscriptionStatus.CANCELLED);
  });
});

describe('GET /health', () => {
  it('returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
