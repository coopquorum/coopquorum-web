// Plain-language text for treasury values, built from messages/en.json. Pure
// functions, so the screens stay thin and the wording is tested in one place.

import messages from "@/messages/en.json";
import { errorMessage } from "./contract-errors";
import { formatBps, formatDuration, formatMoney, shortAddress } from "./format";
import type { ProposalKind, ProposalStatus, TreasuryConfig } from "./treasury";

export interface Asset {
  code: string;
  decimals: number;
}

/** Replaces `{name}` placeholders. Unknown placeholders are left as they are. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in values ? String(values[key]) : whole,
  );
}

/** One line saying what a proposal does, for lists and headings. */
export function kindSummary(kind: ProposalKind, asset: Asset): string {
  const t = messages.kind;
  switch (kind.type) {
    case "Payment":
      return fill(t.payment, {
        amount: formatMoney(kind.amount, asset.decimals, asset.code),
        to: shortAddress(kind.to),
      });
    case "AddMember":
      return fill(t.addMember, { member: shortAddress(kind.member) });
    case "RemoveMember":
      return fill(t.removeMember, { member: shortAddress(kind.member) });
    case "ChangeConfig":
      return t.changeConfig;
  }
}

/** What happens if the proposal passes and is carried out. */
export function kindEffect(kind: ProposalKind, asset: Asset): string {
  const t = messages.kind;
  switch (kind.type) {
    case "Payment":
      return fill(t.paymentEffect, {
        amount: formatMoney(kind.amount, asset.decimals, asset.code),
        to: shortAddress(kind.to),
      });
    case "AddMember":
      return fill(t.addMemberEffect, { member: shortAddress(kind.member) });
    case "RemoveMember":
      return fill(t.removeMemberEffect, { member: shortAddress(kind.member) });
    case "ChangeConfig":
      return fill(t.changeConfigEffect, { rules: rulesSentence(kind.config) });
  }
}

/** "Proposals need 50% of members to vote and 60% of votes to be yes. …" */
export function rulesSentence(c: TreasuryConfig): string {
  const t = messages.rules;
  const delay = c.delaySecs === 0n ? t.noDelay : fill(t.delay, { delay: formatDuration(Number(c.delaySecs)) });
  const relay = c.relay ? t.smsOn : t.smsOff;
  return [
    fill(t.thresholds, { quorum: formatBps(c.quorumBps), approval: formatBps(c.approvalBps) }),
    fill(t.voting, { voting: formatDuration(Number(c.votingSecs)) }),
    delay,
    relay,
  ].join(" ");
}

export type Tone = "harvest" | "field" | "clay" | "furrow";

export function statusTone(s: ProposalStatus): Tone {
  switch (s) {
    case "Voting":
      return "harvest";
    case "Passed":
      return "field";
    case "Rejected":
      return "clay";
    default:
      return "furrow";
  }
}

export function statusLabel(s: ProposalStatus): string {
  return messages.status[s];
}

export type StatusTab = "voting" | "passed" | "closed";

export function statusTab(s: ProposalStatus): StatusTab {
  if (s === "Voting") return "voting";
  if (s === "Passed") return "passed";
  return "closed";
}

/** "Voting ends in 2 days 3 hours", "Can be carried out for 13 days", or null. */
export function timeLine(
  s: ProposalStatus,
  p: { votingEndsAt: bigint; executableAt: bigint },
  now: bigint,
  expiresAt: bigint,
): string | null {
  const t = messages.time;
  if (s === "Voting") {
    return fill(t.votingEnds, { left: formatDuration(Number(p.votingEndsAt - now)) });
  }
  if (s === "Passed") {
    if (now < p.executableAt) {
      return fill(t.executableIn, { left: formatDuration(Number(p.executableAt - now)) });
    }
    return fill(t.executableFor, { left: formatDuration(Number(expiresAt - now)) });
  }
  return null;
}

/** A ledger timestamp (seconds) as a local date and time. */
export function formatTimestamp(secs: bigint, locale?: string): string {
  return new Date(Number(secs) * 1000).toLocaleString(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** The message to show for a failed read or write. */
export function errorText(error: unknown): string {
  const e = error as { contractCode?: unknown; walletRejected?: unknown } | null;
  if (typeof e?.contractCode === "number") return errorMessage(e.contractCode);
  if (e?.walletRejected === true) return messages.tx.rejected;
  return messages.common.networkError;
}
