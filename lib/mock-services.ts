// Memory-backed description store and phone hasher for the mock build and
// tests (NEXT_PUBLIC_TREASURY_MOCK=1). The phone hash here is a plain sha256
// of the digits, NOT the bot's HMAC; it only has to be stable and 32 bytes.

import { type Description, DescriptionError, descriptionHash, sha256Hex, validateDescription } from "./descriptions";
import { type DescriptionStore, PhoneHashError, type PhoneHasher } from "./services";

/** The onboarding code the mock phone hasher accepts. */
export const MOCK_ONBOARDING_CODE = "mock-onboarding-code";

export function createMockDescriptionStore(seed: Description[] = []): DescriptionStore & { ready: Promise<void> } {
  const docs = new Map<string, Description>();
  const ready = Promise.all(seed.map(async (d) => docs.set(await descriptionHash(d), d))).then(() => undefined);
  return {
    ready,
    async put(d) {
      const clean = validateDescription(d);
      const hash = await descriptionHash(clean);
      docs.set(hash, clean);
      return hash;
    },
    async get(hash) {
      await ready;
      const d = docs.get(hash);
      if (!d) throw new DescriptionError("No description stored for this proposal.", "not_found");
      return d;
    },
  };
}

export function createMockPhoneHasher(): PhoneHasher {
  return {
    async hash(phone, token) {
      if (token !== MOCK_ONBOARDING_CODE) throw new PhoneHashError("unauthorized");
      const digits = phone.replace(/[\s()-]/g, "");
      if (!/^\+[1-9]\d{7,14}$/.test(digits)) throw new PhoneHashError("invalid_phone");
      return { phoneHash: await sha256Hex(`mock:${digits}`), last4: digits.slice(-4) };
    },
  };
}
