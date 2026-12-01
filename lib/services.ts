// The two off-chain services the app uses, both hosted by the SMS bot at
// NEXT_PUBLIC_API_URL: the description store and phone hashing for
// onboarding. Screens use these interfaces, so tests and the mock build can
// swap in memory-backed versions.

import { type Description, DescriptionError, getDescription, putDescription } from "./descriptions";

export interface DescriptionStore {
  /** Stores a description and returns its sha256, the `description_hash`. */
  put(d: Description): Promise<string>;
  /** Fetches a description; throws `DescriptionError` (`mismatch` when the hash differs). */
  get(hash: string): Promise<Description>;
}

export interface PhoneHashResult {
  phoneHash: string;
  last4: string;
}

export type PhoneHashFailure = "unauthorized" | "invalid_phone" | "rate_limited" | "unavailable";

export class PhoneHashError extends Error {
  constructor(readonly reason: PhoneHashFailure) {
    super(reason);
  }
}

export interface PhoneHasher {
  /**
   * Asks the bot for the phone hash. `token` is the committee's onboarding
   * code; the caller keeps it in memory only.
   */
  hash(phone: string, token: string): Promise<PhoneHashResult>;
}

function noStore(): never {
  throw new DescriptionError("No description store is configured.", "unavailable");
}

export function httpDescriptionStore(apiUrl: string | undefined, fetchImpl: typeof fetch = fetch): DescriptionStore {
  return {
    put: async (d) => (apiUrl ? putDescription(apiUrl, d, fetchImpl) : noStore()),
    get: async (hash) => (apiUrl ? getDescription(apiUrl, hash, fetchImpl) : noStore()),
  };
}

export function httpPhoneHasher(apiUrl: string | undefined, fetchImpl: typeof fetch = fetch): PhoneHasher {
  return {
    async hash(phone, token) {
      if (!apiUrl) throw new PhoneHashError("unavailable");
      let res: Response;
      try {
        res = await fetchImpl(`${apiUrl.replace(/\/+$/, "")}/v1/phone-hash`, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
          body: JSON.stringify({ phone }),
        });
      } catch {
        throw new PhoneHashError("unavailable");
      }
      if (res.status === 401) throw new PhoneHashError("unauthorized");
      if (res.status === 429) throw new PhoneHashError("rate_limited");
      if (res.status === 400) {
        const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
        if (body?.error?.code === "INVALID_PHONE") throw new PhoneHashError("invalid_phone");
        throw new PhoneHashError("unavailable");
      }
      if (!res.ok) throw new PhoneHashError("unavailable");
      const body = (await res.json().catch(() => null)) as { phone_hash?: unknown; last4?: unknown } | null;
      if (
        typeof body?.phone_hash !== "string" ||
        !/^[0-9a-f]{64}$/.test(body.phone_hash) ||
        typeof body.last4 !== "string" ||
        !/^\d{4}$/.test(body.last4)
      ) {
        throw new PhoneHashError("unavailable");
      }
      return { phoneHash: body.phone_hash, last4: body.last4 };
    },
  };
}
