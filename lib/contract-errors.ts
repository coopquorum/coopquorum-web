// Treasury contract error codes, as numbered in coopquorum-contracts/SPEC.md,
// and the plain-language message for each one (messages/en.json). Never shows
// a raw code to a user.
import messages from "@/messages/en.json";

export const TREASURY_ERRORS = {
  1: "InvalidConfig",
  2: "NotMember",
  3: "InvalidAmount",
  4: "TooManyOpenProposals",
  5: "ProposalNotFound",
  6: "VotingClosed",
  7: "AlreadyVoted",
  8: "NotRelay",
  9: "NotRegisteredForSms",
  10: "ReplayedNonce",
  11: "NotPassed",
  12: "DelayNotElapsed",
  13: "AlreadyExecuted",
  14: "InsufficientFunds",
  15: "NotProposer",
  16: "AlreadyMember",
  17: "TargetNotMember",
  18: "MemberLimitReached",
  19: "LastMember",
  20: "NotEligible",
  21: "VotingNotEnded",
  22: "ProposalExpired",
  23: "ProposalCancelled",
  24: "PhoneAlreadyRegistered",
} as const satisfies Record<number, keyof typeof messages.errors>;

export type TreasuryErrorName = (typeof TREASURY_ERRORS)[keyof typeof TREASURY_ERRORS];

/** The error name for a contract code, or `undefined` for an unknown code. */
export function errorName(code: number): TreasuryErrorName | undefined {
  return (TREASURY_ERRORS as Record<number, TreasuryErrorName>)[code];
}

/** The message a user sees for a contract error code. */
export function errorMessage(code: number): string {
  const name = errorName(code);
  return name ? messages.errors[name] : messages.errors.Unknown.replace("{code}", String(code));
}

/**
 * Pulls the contract error code out of a failed simulation or submission.
 * Soroban reports contract errors as `Error(Contract, #<code>)`.
 */
export function contractErrorCode(error: unknown): number | undefined {
  const text = error instanceof Error ? error.message : String(error);
  const match = /Error\(Contract, #(\d+)\)/.exec(text);
  return match ? Number(match[1]) : undefined;
}
