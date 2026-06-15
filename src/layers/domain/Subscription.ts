export enum SubscriptionStatus {
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}

export enum PaymentMethod {
  CREDIT_CARD = 'CREDIT_CARD',
  DEBIT_CARD = 'DEBIT_CARD',
  PAYPAL = 'PAYPAL',
}

export interface PaymentDetails {
  method: PaymentMethod;
  /** Masked card number e.g. **** **** **** 4242 */
  maskedIdentifier: string;
}

export interface Subscription {
  id: string;
  userId: string;
  email: string;
  plan: string;
  status: SubscriptionStatus;
  payment: PaymentDetails;
  createdAt: Date;
  expiresAt: Date;
  updatedAt: Date;
}

export interface CreateSubscriptionInput {
  userId: string;
  email: string;
  plan: string;
  payment: {
    method: PaymentMethod;
    cardNumber?: string;   // raw — will be masked by domain
    token?: string;        // e.g. PayPal token
  };
}

/** Pure domain helper — no side effects */
export function maskPaymentIdentifier(input: CreateSubscriptionInput['payment']): string {
  if (input.cardNumber) {
    const last4 = input.cardNumber.replace(/\s/g, '').slice(-4);
    return `**** **** **** ${last4}`;
  }
  if (input.token) {
    return `token:${input.token.slice(0, 6)}***`;
  }
  return 'unknown';
}

export function buildSubscription(
  id: string,
  input: CreateSubscriptionInput,
  planDurationDays: number,
): Subscription {
  const now = new Date();
  const expiresAt = new Date(now);
  expiresAt.setDate(expiresAt.getDate() + planDurationDays);

  return {
    id,
    userId: input.userId,
    email: input.email,
    plan: input.plan,
    status: SubscriptionStatus.ACTIVE,
    payment: {
      method: input.payment.method,
      maskedIdentifier: maskPaymentIdentifier(input.payment),
    },
    createdAt: now,
    expiresAt,
    updatedAt: now,
  };
}
