import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Img } from "../components/ui/Img";
import { Accordion, PageHeader } from "../components/ui/Misc";
import { Reveal } from "../components/ui/Reveal";
import { useTitle } from "../hooks/useTitle";

type Manifest = { pools: Record<string, { file: string; credit: { photographer: string; url: string } }[]> };

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-line py-14">
      <h2 className="font-serif text-4xl">{title}</h2>
      <div className="mt-6 max-w-2xl space-y-4 leading-relaxed text-stone">{children}</div>
    </section>
  );
}

export function About() {
  useTitle("Our story");
  const credits = useQuery({
    queryKey: ["image-credits"],
    queryFn: () => fetch("/images/manifest.json").then((r) => (r.ok ? (r.json() as Promise<Manifest>) : Promise.reject(new Error("missing")))),
    staleTime: Infinity,
    retry: false,
  });
  const all = Object.values(credits.data?.pools ?? {}).flat();
  const photographers = [...new Map(all.map((c) => [c.credit.photographer, c.credit.url])).entries()];

  return (
    <>
      <PageHeader eyebrow="Our story" title={<>Quiet energy, <em>made to last.</em></>}>
        Ojas is the Sanskrit word for vitality: the steady strength that comes from moving well and resting well.
      </PageHeader>
      <div className="mx-auto max-w-[1100px] px-5 pb-24 lg:px-10">
        <Reveal className="aspect-[16/9] overflow-hidden bg-sand">
          <Img src="/images/editorial/editorial-02.jpg" tone="#c9bda9" alt="" />
        </Reveal>
        <Section id="story" title="Fewer things, done properly">
          <p>We make activewear in small, numbered runs. When a run is gone, it's gone. That keeps quality high, waste low, and every release worth waiting for.</p>
          <p>This storefront is also a showcase of how a limited drop can work online without overselling: a fair waiting room, reserved stock and idempotent payments.</p>
        </Section>
        <Section id="materials" title="Materials">
          <p>Seamless knits that move with you, brushed cottons that soften with every wash, and recycled technical fabrics for the long run. Each product page lists its fabric, fit and care.</p>
        </Section>
        <Section id="credits" title="Photo credits">
          <p>
            Photography is by the following creators on Unsplash, used under the Unsplash License. This is a portfolio project and not a real store.
          </p>
          <ul className="columns-2 gap-8 text-sm sm:columns-3">
            {photographers.map(([name, url]) => (
              <li key={name}>
                <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-ink">
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  );
}

export function Help() {
  useTitle("Help");
  return (
    <>
      <PageHeader eyebrow="Help" title="How can we help?" />
      <div className="mx-auto max-w-[900px] px-5 pb-24 lg:px-10">
        <Section id="shipping" title="Shipping">
          <p>Orders are dispatched within 2 working days and arrive in 3–6 days across India. Shipping is a flat ₹149, and free on orders over ₹4,999.</p>
        </Section>
        <Section id="returns" title="Returns">
          <p>Unworn items with tags can be returned within 14 days of delivery for a full refund. Drop pieces are final sale.</p>
        </Section>
        <Section id="sizing" title="Size guide">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-ink text-ink">
                  {["Size", "Bust (in)", "Waist (in)", "Hip (in)"].map((h) => (
                    <th key={h} className="label py-3 pr-4">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ["XS", "31–32", "24–25", "34–35"],
                  ["S", "33–34", "26–27", "36–37"],
                  ["M", "35–36", "28–29", "38–39"],
                  ["L", "37–39", "30–32", "40–42"],
                  ["XL", "40–42", "33–35", "43–45"],
                ].map((r) => (
                  <tr key={r[0]} className="border-b border-line">
                    {r.map((c, i) => (
                      <td key={i} className={i === 0 ? "py-3 pr-4 font-medium text-ink" : "py-3 pr-4"}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>Between sizes? Size up for a relaxed fit, down for a compressive one.</p>
        </Section>
        <section id="faq" className="scroll-mt-28 border-t border-line py-14">
          <h2 className="mb-8 font-serif text-4xl">FAQ</h2>
          <Accordion
            items={[
              { title: "How do limited drops work?", defaultOpen: true, body: <p>Drops open at a set time with a fixed number of units. While a drop is live, you join a waiting room and are admitted in order. Admitted shoppers get a time-boxed slot to check out, and each person can buy up to the drop's per-customer limit.</p> },
              { title: "Will my items be held at checkout?", body: <p>Yes. Once you place an order, your items are reserved for 10 minutes while you pay. If the window passes, they return to stock automatically.</p> },
              { title: "What if I'm charged twice?", body: <p>Each checkout carries an idempotency key, so a double-click or retry can never create a second order or charge.</p> },
              { title: "Is this a real store?", body: <p>No. Ojas is a portfolio project. Payments use a built-in test gateway unless Razorpay test keys are configured.</p> },
            ]}
          />
        </section>
        <Section id="privacy" title="Privacy">
          <p>We store only what's needed to run your account and orders. Sessions use httpOnly cookies, and passwords are hashed with bcrypt.</p>
        </Section>
        <Section id="terms" title="Terms">
          <p>This site is a demonstration. No real goods are sold and no real payments are taken.</p>
        </Section>
      </div>
    </>
  );
}
