import { describe, expect, it } from "vitest";
import messages from "@/messages/en.json";
import { TREASURY_ERRORS, contractErrorCode, errorMessage, errorName } from "./contract-errors";

describe("treasury error messages", () => {
  it("covers codes 1 to 24 with no gaps", () => {
    const codes = Object.keys(TREASURY_ERRORS).map(Number).sort((a, b) => a - b);
    expect(codes).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
  });

  it("has a plain-language message for every named error", () => {
    for (const name of Object.values(TREASURY_ERRORS)) {
      expect(messages.errors[name], name).toMatch(/\S/);
    }
  });

  it("maps known codes to their messages", () => {
    expect(errorName(7)).toBe("AlreadyVoted");
    expect(errorMessage(7)).toBe("You have already voted on this proposal.");
    expect(errorMessage(14)).toBe("The treasury does not have enough funds for this payment yet.");
  });

  it("falls back to the unknown message with the code", () => {
    expect(errorName(99)).toBeUndefined();
    expect(errorMessage(99)).toContain("code 99");
  });
});

describe("contractErrorCode", () => {
  it("extracts the code from a host error", () => {
    expect(contractErrorCode(new Error("HostError: Error(Contract, #12)\nEvent log ..."))).toBe(12);
    expect(contractErrorCode("simulation failed: Error(Contract, #3)")).toBe(3);
  });

  it("returns undefined for non-contract errors", () => {
    expect(contractErrorCode(new Error("Error(Budget, ExceededLimit)"))).toBeUndefined();
    expect(contractErrorCode(undefined)).toBeUndefined();
  });
});
