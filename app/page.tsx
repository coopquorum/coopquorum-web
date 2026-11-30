import { appConfig } from "@/lib/config";
import messages from "@/messages/en.json";

const steps = [messages.home.step1, messages.home.step2, messages.home.step3, messages.home.step4];

export default function Home() {
  const { network } = appConfig();
  return (
    <article className="space-y-8">
      <section className="space-y-3">
        <h1 className="figures text-h1 font-semibold">{messages.home.title}</h1>
        <p className="max-w-prose">{messages.home.lead}</p>
      </section>

      <section className="rounded border border-furrow/40 p-4 md:p-6">
        <h2 className="figures text-h2 font-semibold">{messages.home.how}</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-6">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <footer className="space-y-1 text-small text-furrow">
        <p>{messages.home.status}</p>
        <p>{messages.home.network.replace("{network}", network)}</p>
      </footer>
    </article>
  );
}
