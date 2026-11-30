// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  BODY_MAX,
  DescriptionError,
  TITLE_MAX,
  canonicalJson,
  descriptionHash,
  getDescription,
  putDescription,
  validateDescription,
} from "./descriptions";

// Proposal 0 on the testnet treasury (coopquorum-contracts/docs/TESTNET.md).
const testnet = {
  title: "Turn on SMS voting",
  body: "Let members without smartphones vote by SMS through the CoopQuorum relay.",
};
const testnetHash = "e1c4166fdf58c9796f4d39dd97706bd85fc517f122043ebb1242978f83c27b58";
const API = "https://bot.example.org/";

function respond(status: number, body?: unknown): typeof fetch {
  return vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status })) as unknown as typeof fetch;
}

describe("canonical form", () => {
  it("sorts keys and has no whitespace", () => {
    expect(canonicalJson(testnet)).toBe(
      '{"body":"Let members without smartphones vote by SMS through the CoopQuorum relay.","title":"Turn on SMS voting"}',
    );
  });

  it("hashes to the value recorded on testnet", async () => {
    expect(await descriptionHash(testnet)).toBe(testnetHash);
  });
});

describe("validateDescription", () => {
  it("trims and accepts limits", () => {
    expect(validateDescription({ title: "  a  ", body: " b " })).toEqual({ title: "a", body: "b" });
    expect(() => validateDescription({ title: "t".repeat(TITLE_MAX), body: "b".repeat(BODY_MAX) })).not.toThrow();
  });

  it("counts code points, not UTF-16 units", () => {
    expect(() => validateDescription({ title: "🌾".repeat(TITLE_MAX), body: "b" })).not.toThrow();
  });

  it.each([
    ["empty title", { title: " ", body: "b" }],
    ["long title", { title: "t".repeat(TITLE_MAX + 1), body: "b" }],
    ["empty body", { title: "t", body: "" }],
    ["long body", { title: "t", body: "b".repeat(BODY_MAX + 1) }],
  ])("rejects %s", (_name, d) => {
    expect(() => validateDescription(d)).toThrow(DescriptionError);
  });
});

describe("putDescription", () => {
  it("PUTs the canonical JSON to the hash's URL and returns the hash", async () => {
    const f = respond(201);
    expect(await putDescription(API, testnet, f)).toBe(testnetHash);
    expect(f).toHaveBeenCalledWith(`https://bot.example.org/descriptions/${testnetHash}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: canonicalJson(testnet),
    });
  });

  it("accepts 200 for an existing description and refuses other statuses", async () => {
    await expect(putDescription(API, testnet, respond(200))).resolves.toBe(testnetHash);
    await expect(putDescription(API, testnet, respond(400))).rejects.toMatchObject({ reason: "unavailable" });
  });

  it("reports a network failure as unavailable", async () => {
    const f = vi.fn(async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    await expect(putDescription(API, testnet, f)).rejects.toMatchObject({ reason: "unavailable" });
  });
});

describe("getDescription", () => {
  it("returns text whose hash matches", async () => {
    await expect(getDescription(API, testnetHash, respond(200, testnet))).resolves.toEqual(testnet);
  });

  it("refuses text whose hash differs", async () => {
    const f = respond(200, { ...testnet, body: testnet.body + " And pay me." });
    await expect(getDescription(API, testnetHash, f)).rejects.toMatchObject({ reason: "mismatch" });
  });

  it("refuses malformed documents", async () => {
    await expect(getDescription(API, testnetHash, respond(200, { title: 1, body: "x" }))).rejects.toMatchObject({
      reason: "mismatch",
    });
  });

  it("reports 404 as not_found", async () => {
    await expect(getDescription(API, testnetHash, respond(404))).rejects.toMatchObject({ reason: "not_found" });
  });

  it("refuses a hash that is not 64 lowercase hex characters", async () => {
    await expect(getDescription(API, "../admin", respond(200, testnet))).rejects.toMatchObject({ reason: "invalid" });
  });
});
