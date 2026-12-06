"use client";

import { StrKey } from "@stellar/stellar-sdk";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoadState } from "@/components/LoadState";
import { TxStatus } from "@/components/TxStatus";
import { appConfig } from "@/lib/config";
import { BODY_MAX, TITLE_MAX } from "@/lib/descriptions";
import { AmountInputError, formatAmount, parseAmount } from "@/lib/format";
import { fill, kindEffect } from "@/lib/present";
import { proposalHref } from "@/lib/routes";
import { useServices } from "@/lib/treasury-context";
import type { ProposalKind, TreasuryConfig } from "@/lib/treasury";
import { useAsync } from "@/lib/use-async";
import { useTx } from "@/lib/use-tx";
import { useWallet } from "@/lib/wallet";
import messages from "@/messages/en.json";

const t = messages.create;

type KindType = ProposalKind["type"];

interface Fields {
  recipient: string;
  amount: string;
  member: string;
  quorum: string;
  approval: string;
  votingHours: string;
  delayHours: string;
  relay: string;
  title: string;
  body: string;
}

export function isStellarAddress(a: string): boolean {
  return StrKey.isValidEd25519PublicKey(a) || StrKey.isValidContract(a);
}

function percentToBps(input: string): bigint {
  return parseAmount(input, 2);
}

function bpsToPercent(bps: number): string {
  return formatAmount(BigInt(bps), 2).replace(/,/g, "");
}

/**
 * Turns the form into a proposal kind, or returns the message for the first
 * field that is wrong. Ranges the contract enforces are left to the contract
 * (InvalidConfig), except the ones that would be confusing to fail on chain.
 */
export function buildKind(kind: KindType, f: Fields, decimals: number): ProposalKind | string {
  const address = (v: string) => v.trim();
  switch (kind) {
    case "Payment": {
      if (!isStellarAddress(address(f.recipient))) return t.badAddress;
      let amount: bigint;
      try {
        amount = parseAmount(f.amount, decimals);
      } catch (e) {
        if (e instanceof AmountInputError) return fill(messages.dues.invalid, { decimals });
        throw e;
      }
      if (amount <= 0n) return messages.errors.InvalidAmount;
      return { type: "Payment", to: address(f.recipient), amount };
    }
    case "AddMember":
    case "RemoveMember":
      if (!StrKey.isValidEd25519PublicKey(address(f.member)) && !StrKey.isValidContract(address(f.member))) {
        return t.badAddress;
      }
      return { type: kind, member: address(f.member) };
    case "ChangeConfig": {
      let quorum: bigint;
      let approval: bigint;
      try {
        quorum = percentToBps(f.quorum);
        approval = percentToBps(f.approval);
      } catch (e) {
        if (e instanceof AmountInputError) return t.badPercent;
        throw e;
      }
      if (quorum < 1n || quorum > 10_000n || approval > 10_000n) return t.badPercent;
      if (approval <= 5_000n) return t.badApproval;
      if (!/^\d{1,4}$/.test(f.votingHours.trim()) || !/^\d{1,4}$/.test(f.delayHours.trim())) return t.badHours;
      const relay = address(f.relay);
      if (relay && !StrKey.isValidEd25519PublicKey(relay)) return t.badAddress;
      const config: TreasuryConfig = {
        quorumBps: Number(quorum),
        approvalBps: Number(approval),
        votingSecs: BigInt(f.votingHours.trim()) * 3_600n,
        delaySecs: BigInt(f.delayHours.trim()) * 3_600n,
        relay: relay || null,
      };
      return { type: "ChangeConfig", config };
    }
  }
}

const KINDS: { id: KindType; label: string }[] = [
  { id: "Payment", label: t.kindPayment },
  { id: "AddMember", label: t.kindAdd },
  { id: "RemoveMember", label: t.kindRemove },
  { id: "ChangeConfig", label: t.kindRules },
];

const input = "block min-h-11 w-full rounded-sm border border-furrow bg-millet px-3";

export function CreateProposal() {
  const { api, store } = useServices();
  const { address, signer } = useWallet();
  const router = useRouter();
  const { assetCode: code, assetDecimals: decimals } = appConfig();
  const tx = useTx();

  const [kind, setKind] = useState<KindType>("Payment");
  const [fields, setFields] = useState<Fields | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [review, setReview] = useState<ProposalKind | null>(null);
  const [saving, setSaving] = useState(false);

  const me = useAsync(
    async () => {
      const [member, config] = await Promise.all([api.isMember(address!), api.config()]);
      return { member, config };
    },
    [api, address],
    address !== null,
  );

  if (!address || !signer) return <p>{messages.wallet.needed}</p>;

  return (
    <LoadState loading={me.loading && !me.data} error={me.error} reload={me.reload}>
      {me.data && !me.data.member ? <p role="alert">{messages.wallet.notMember}</p> : null}
      {me.data?.member
        ? (() => {
            const c = me.data.config;
            const f: Fields = fields ?? {
              recipient: "",
              amount: "",
              member: "",
              quorum: bpsToPercent(c.quorumBps),
              approval: bpsToPercent(c.approvalBps),
              votingHours: `${c.votingSecs / 3_600n}`,
              delayHours: `${c.delaySecs / 3_600n}`,
              relay: c.relay ?? "",
              title: "",
              body: "",
            };
            const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
              setFields({ ...f, [k]: e.target.value });
              setProblem(null);
            };
            const field = (k: keyof Fields, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
              <label className="block space-y-1">
                <span className="block font-bold">{label}</span>
                <input value={f[k]} onChange={set(k)} autoComplete="off" spellCheck={false} className={input} {...props} />
              </label>
            );

            if (review) {
              return (
                <div className="space-y-4">
                  <h2 className="figures text-h2 font-semibold">{t.reviewTitle}</h2>
                  <div className="space-y-2 rounded bg-husk p-4">
                    <p className="font-bold">{f.title.trim()}</p>
                    <p className="whitespace-pre-line">{f.body.trim()}</p>
                    <p className="font-bold" data-testid="review-effect">
                      {kindEffect(review, { code, decimals })}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={tx.pending || saving}
                      className="min-h-11 rounded bg-field px-4 font-bold text-on-field disabled:opacity-50"
                      onClick={async () => {
                        setSaving(true);
                        let hash: string;
                        try {
                          hash = await store.put({ title: f.title, body: f.body });
                        } catch {
                          setSaving(false);
                          setProblem(t.storeFailed);
                          return;
                        }
                        setSaving(false);
                        const id = await tx.run(() => api.propose(signer, review, hash));
                        if (id !== undefined) router.push(proposalHref(id));
                      }}
                    >
                      {saving ? t.saving : t.submit}
                    </button>
                    <button
                      type="button"
                      disabled={tx.pending || saving}
                      onClick={() => {
                        setReview(null);
                        tx.reset();
                      }}
                      className="min-h-11 rounded border border-furrow px-4"
                    >
                      {t.edit}
                    </button>
                  </div>
                  {problem ? (
                    <p role="alert" className="text-clay">
                      {problem}
                    </p>
                  ) : null}
                  <TxStatus state={tx.state} />
                </div>
              );
            }

            return (
              <form
                className="space-y-5"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  const built = buildKind(kind, f, decimals);
                  if (typeof built === "string") return setProblem(built);
                  const title = [...f.title.trim()].length;
                  const body = [...f.body.trim()].length;
                  if (title < 1 || title > TITLE_MAX || body < 1 || body > BODY_MAX) {
                    return setProblem(`${t.titleLabel}: 1–${TITLE_MAX}. ${t.body}: 1–${BODY_MAX.toLocaleString("en")}.`);
                  }
                  setReview(built);
                }}
              >
                <fieldset className="space-y-2">
                  <legend className="font-bold">{t.kind}</legend>
                  <div className="flex flex-wrap gap-2">
                    {KINDS.map((k) => (
                      <label
                        key={k.id}
                        className={`flex min-h-11 cursor-pointer items-center gap-2 rounded border px-3 ${kind === k.id ? "border-soil bg-husk" : "border-furrow/50"}`}
                      >
                        <input
                          type="radio"
                          name="kind"
                          value={k.id}
                          checked={kind === k.id}
                          onChange={() => {
                            setKind(k.id);
                            setProblem(null);
                          }}
                        />
                        {k.label}
                      </label>
                    ))}
                  </div>
                </fieldset>

                {kind === "Payment" ? (
                  <>
                    {field("recipient", t.recipient)}
                    {field("amount", fill(t.amount, { code }), { inputMode: "decimal" })}
                  </>
                ) : null}
                {kind === "AddMember" || kind === "RemoveMember" ? field("member", t.member) : null}
                {kind === "ChangeConfig" ? (
                  <>
                    {field("quorum", t.quorum, { inputMode: "decimal" })}
                    {field("approval", t.approval, { inputMode: "decimal" })}
                    {field("votingHours", t.votingHours, { inputMode: "numeric" })}
                    {field("delayHours", t.delayHours, { inputMode: "numeric" })}
                    {field("relay", t.relay)}
                  </>
                ) : null}

                {field("title", t.titleLabel, { maxLength: TITLE_MAX * 2 })}
                <label className="block space-y-1">
                  <span className="block font-bold">{t.body}</span>
                  <textarea value={f.body} onChange={set("body")} rows={6} className={`${input} py-2`} />
                </label>

                {problem ? (
                  <p role="alert" className="text-clay">
                    {problem}
                  </p>
                ) : null}
                <button type="submit" className="min-h-11 rounded bg-field px-4 font-bold text-on-field">
                  {t.review}
                </button>
              </form>
            );
          })()
        : null}
    </LoadState>
  );
}
