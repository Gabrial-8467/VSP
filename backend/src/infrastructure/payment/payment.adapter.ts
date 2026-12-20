import crypto from 'node:crypto';

export interface CreateCheckoutInput {
  transactionId: string;
  amountCents: number;
  currency: string;
  idempotencyKey: string;
}

export interface CreateCheckoutResult {
  providerRef: string;
  checkoutUrl: string;
}

export interface PaymentProviderAdapter {
  readonly providerName: string;
  createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult>;
  verifyWebhookSignature(payload: string, signature: string, secret: string): boolean;
}

export class HmacPaymentAdapter implements PaymentProviderAdapter {
  readonly providerName = 'stripe_compatible';

  async createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    const providerRef = `pay_${crypto.randomUUID()}`;
    return {
      providerRef,
      checkoutUrl: `https://checkout.example.com/session/${providerRef}?tx=${input.transactionId}`,
    };
  }

  verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
    if (!signature || !secret) return false;
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }
}

export const paymentAdapter = new HmacPaymentAdapter();
