// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { descriptionHash } from "./descriptions";
import { MOCK_ONBOARDING_CODE, createMockDescriptionStore, createMockPhoneHasher } from "./mock-services";
import { MOCK_DESCRIPTIONS } from "./mock-treasury";
import { httpDescriptionStore, httpPhoneHasher } from "./services";

const API = "https://bot.example.org";

function respond(status: number, body?: unknown) {
  return vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status })) as unknown as typeof fetch;
}

describe("httpPhoneHasher", () => {
  const hash = "ab".repeat(32);

  it("posts the number with the onboarding code and returns hash and last 4", async () => {
    const f = respond(200, { phone_hash: hash, last4: "4567" });
    await expect(httpPhoneHasher(API, f).hash("+2348031234567", "secret-code")).resolves.toEqual({
      phoneHash: hash,
      last4: "4567",
    });
    expect(f).toHaveBeenCalledWith(`${API}/v1/phone-hash`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer secret-code" },
      body: JSON.stringify({ phone: "+2348031234567" }),
    });
  });

  it.each([
    [401, { error: { code: "UNAUTHORIZED" } }, "unauthorized"],
    [400, { error: { code: "INVALID_PHONE" } }, "invalid_phone"],
    [400, { error: { code: "VALIDATION_FAILED" } }, "unavailable"],
    [429, { error: { code: "RATE_LIMITED" } }, "rate_limited"],
    [500, {}, "unavailable"],
    [200, { phone_hash: "short", last4: "4567" }, "unavailable"],
  ])("maps HTTP %i %j to %s", async (status, body, reason) => {
    await expect(httpPhoneHasher(API, respond(status, body)).hash("+2348031234567", "c")).rejects.toMatchObject({
      reason,
    });
  });

  it("is unavailable without an API URL", async () => {
    await expect(httpPhoneHasher(undefined).hash("+2348031234567", "c")).rejects.toMatchObject({ reason: "unavailable" });
  });
});

describe("httpDescriptionStore", () => {
  it("refuses to work without an API URL", async () => {
    await expect(httpDescriptionStore(undefined).get("a".repeat(64))).rejects.toMatchObject({ reason: "unavailable" });
  });
});

describe("mock services", () => {
  it("seeded descriptions hash to the ids the mock proposals use", async () => {
    for (const d of MOCK_DESCRIPTIONS) {
      expect(await descriptionHash({ title: d.title, body: d.body })).toBe(d.hash);
    }
    const store = createMockDescriptionStore(MOCK_DESCRIPTIONS.map(({ title, body }) => ({ title, body })));
    await expect(store.get(MOCK_DESCRIPTIONS[1].hash)).resolves.toMatchObject({ title: "Hire a truck for the harvest" });
  });

  it("stores and returns new descriptions", async () => {
    const store = createMockDescriptionStore();
    const hash = await store.put({ title: " A ", body: "B" });
    await expect(store.get(hash)).resolves.toEqual({ title: "A", body: "B" });
    await expect(store.get("f".repeat(64))).rejects.toMatchObject({ reason: "not_found" });
  });

  it("phone hasher checks the code and the number", async () => {
    const h = createMockPhoneHasher();
    await expect(h.hash("+2348031234567", "wrong")).rejects.toMatchObject({ reason: "unauthorized" });
    await expect(h.hash("0803", MOCK_ONBOARDING_CODE)).rejects.toMatchObject({ reason: "invalid_phone" });
    const a = await h.hash("+234 803 123 4567", MOCK_ONBOARDING_CODE);
    expect(a.last4).toBe("4567");
    expect(a.phoneHash).toMatch(/^[0-9a-f]{64}$/);
  });
});
