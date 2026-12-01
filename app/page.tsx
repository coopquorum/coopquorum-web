import { Overview } from "@/components/Overview";
import { TreasuryGate } from "@/components/TreasuryGate";
import { appConfig } from "@/lib/config";
import messages from "@/messages/en.json";

const steps = [messages.home.step1, messages.home.step2, messages.home.step3, messages.home.step4];

export default function Home() {
  const { network } = appConfig();
  return (
    <article className="space-y-10">
      <TreasuryGate placeholder={<Overview />}>
        <Overview />
      </TreasuryGate>

      <section className="rounded border border-furrow/40 p-4 md:p-6">
        <h2 className="figures text-h2 font-semibold">{messages.home.how}</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-6">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <footer className="text-small text-furrow">
        <p>{messages.home.network.replace("{network}", network)}</p>
      </footer>
    </article>
  );
}
