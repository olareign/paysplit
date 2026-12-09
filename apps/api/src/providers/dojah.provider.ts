import { callJson } from './http';
import { IdentityRecord, ProviderError, VerificationProvider } from './ports';

interface DojahResponse<T> {
  entity?: T;
  error?: string;
}

/** Dojah adapter: BVN/NIN lookup, liveness and selfie match. */
export class DojahVerificationProvider implements VerificationProvider {
  readonly name = 'dojah';

  constructor(
    private readonly appId: string | undefined,
    private readonly secretKey: string | undefined,
    private readonly baseUrl: string,
  ) {}

  get configured() {
    return Boolean(this.appId && this.secretKey);
  }

  private async req<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (!this.configured)
      throw new ProviderError(this.name, 'not configured', false, 'Identity verification is not switched on yet. Please try again later.');
    const r = await callJson<DojahResponse<T>>(this.name, this.baseUrl + path, {
      method,
      timeoutMs: 30_000,
      headers: { AppId: this.appId!, Authorization: this.secretKey!, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status >= 400 || !r.body?.entity) {
      const msg = r.body?.error ?? `HTTP ${r.status}`;
      throw new ProviderError(this.name, msg, false, r.status === 404 ? 'We could not find a record for that number.' : 'We could not verify that number. Check it and try again.');
    }
    return r.body.entity;
  }

  async lookupIdentity(idType: 'BVN' | 'NIN', idNumber: string): Promise<IdentityRecord> {
    const e =
      idType === 'BVN'
        ? await this.req<{ first_name: string; last_name: string; date_of_birth?: string }>('GET', `/api/v1/kyc/bvn/full?bvn=${idNumber}`)
        : await this.req<{ first_name: string; last_name: string; date_of_birth?: string }>('GET', `/api/v1/kyc/nin?nin=${idNumber}`);
    return { firstName: e.first_name ?? '', lastName: e.last_name ?? '', dateOfBirth: e.date_of_birth ?? null, providerRef: null };
  }

  async verifySelfie(idType: 'BVN' | 'NIN', idNumber: string, selfieBase64: string) {
    const liveness = await this.req<{ liveness?: { liveness_check?: boolean; liveness_probability?: number } }>('POST', '/api/v1/ml/liveness', { image: selfieBase64 });
    const live = liveness.liveness?.liveness_check === true;
    if (!live) return { live: false, match: false, confidence: 0, providerRef: null };
    const path = idType === 'BVN' ? '/api/v1/kyc/bvn/verify' : '/api/v1/kyc/nin/verify';
    const e = await this.req<{ selfie_verification?: { match?: boolean; confidence_value?: number } }>('POST', path, {
      [idType === 'BVN' ? 'bvn' : 'nin']: idNumber,
      selfie_image: selfieBase64,
    });
    const confidence = Number(e.selfie_verification?.confidence_value ?? 0);
    return { live, match: e.selfie_verification?.match === true, confidence, providerRef: null };
  }
}

/** Local/test verification: approves any well-formed input. Production refuses it at start-up. */
export class NoopVerificationProvider implements VerificationProvider {
  readonly name = 'noop';
  readonly configured = true;
  async lookupIdentity(): Promise<IdentityRecord> {
    return { firstName: '', lastName: '', dateOfBirth: null, providerRef: 'noop' };
  }
  async verifySelfie() {
    return { live: true, match: true, confidence: 99, providerRef: 'noop' };
  }
}
