import { Inject, Injectable } from '@nestjs/common';
import {
  PAYMENT_PROVIDER,
  PaymentProvider,
  VERIFICATION_PROVIDER,
  VerificationProvider,
} from '../providers/ports';

/** Region router for providers. Today: Nigeria only, so every user gets the configured adapters. */
@Injectable()
export class ProvidersService {
  constructor(
    @Inject(PAYMENT_PROVIDER) private readonly payments: PaymentProvider,
    @Inject(VERIFICATION_PROVIDER) private readonly verification: VerificationProvider,
  ) {}

  paymentFor(_user: { country?: string | null }): PaymentProvider {
    return this.payments;
  }

  verificationFor(_user: object): VerificationProvider {
    return this.verification;
  }

  /** The provider that signs incoming webhooks for a given path segment. */
  paymentByName(name: string): PaymentProvider | null {
    return this.payments.name === name ? this.payments : null;
  }
}
