import {
  buildSubscription,
  maskPaymentIdentifier,
  SubscriptionStatus,
  PaymentMethod,
  CreateSubscriptionInput,
} from '../../../src/layers/domain/Subscription';

describe('maskPaymentIdentifier', () => {
  it('masks card number keeping last 4 digits', () => {
    const result = maskPaymentIdentifier({ method: PaymentMethod.CREDIT_CARD, cardNumber: '4111111111111234' });
    expect(result).toBe('**** **** **** 1234');
  });

  it('masks paypal token', () => {
    const result = maskPaymentIdentifier({ method: PaymentMethod.PAYPAL, token: 'abcdef123456' });
    expect(result).toContain('abcdef');
    expect(result).toContain('***');
  });

  it('returns unknown when no card or token', () => {
    const result = maskPaymentIdentifier({ method: PaymentMethod.CREDIT_CARD });
    expect(result).toBe('unknown');
  });
});

describe('buildSubscription', () => {
  const input: CreateSubscriptionInput = {
    userId: 'user-1',
    email: 'user@test.com',
    plan: 'monthly',
    payment: { method: PaymentMethod.CREDIT_CARD, cardNumber: '4111111111114242' },
  };

  it('creates subscription with ACTIVE status', () => {
    const sub = buildSubscription('sub-1', input, 30);
    expect(sub.status).toBe(SubscriptionStatus.ACTIVE);
  });

  it('sets expiresAt 30 days from now', () => {
    const before = new Date();
    const sub = buildSubscription('sub-1', input, 30);
    const after = new Date();

    const expectedMs = 30 * 24 * 60 * 60 * 1000;
    const diff = sub.expiresAt.getTime() - before.getTime();
    expect(diff).toBeGreaterThanOrEqual(expectedMs - 1000);
    expect(diff).toBeLessThanOrEqual(expectedMs + (after.getTime() - before.getTime()) + 1000);
  });

  it('masks the card number', () => {
    const sub = buildSubscription('sub-1', input, 30);
    expect(sub.payment.maskedIdentifier).toBe('**** **** **** 4242');
  });

  it('assigns correct userId and email', () => {
    const sub = buildSubscription('sub-1', input, 30);
    expect(sub.userId).toBe('user-1');
    expect(sub.email).toBe('user@test.com');
  });
});
