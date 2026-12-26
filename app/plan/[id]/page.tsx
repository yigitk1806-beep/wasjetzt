import type { Metadata } from 'next';
import { oeffentlich } from '@/lib/planOeffentlich';
import Link from 'next/link';
import { getPlanStore } from '@/db/planStore';
import { PlanView } from '@/components/plan/PlanView';
import { TourView } from '@/components/tour/TourView';
import { requestDictionary } from '@/lib/i18n/server';
import { planSummary, planTitle } from '@/lib/i18n/format';

export const dynamic = 'force-dynamic';

/** Titel und Satz für die Link-Vorschau; das Bild liefert opengraph-image.tsx. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const plan = await getPlanStore().get(id);
  if (!plan) return { title: 'WasJetzt', robots: { index: false } };
  const t = await requestDictionary();
  const title = `${planTitle(t, plan)} – WasJetzt`;
  const description = planSummary(t, plan);
  return {
    title,
    description,
    // Pläne sind privat geteilte Links, keine Suchmaschinen-Seiten.
    robots: { index: false, follow: false },
    openGraph: { title, description, type: 'website', siteName: 'WasJetzt' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function PlanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const plan = await getPlanStore().get(id);

  if (!plan) return <PlanNotFound t={await requestDictionary()} />;

  // Touren haben eine eigene Ansicht: Stationen mit Bild statt Zeitstrahl.
  return plan.mode === 'tour' ? <TourView initialPlan={oeffentlich(plan)} /> : <PlanView initialPlan={oeffentlich(plan)} />;
}

/** Abgelaufene oder unbekannte Links landen hier – ohne Sackgasse. */
function PlanNotFound({ t }: { t: Awaited<ReturnType<typeof requestDictionary>> }) {
  return (
    <main className="shell flex min-h-[70dvh] flex-col items-center justify-center gap-4 text-center">
      <span className="text-4xl" aria-hidden>
        🕗
      </span>
      <h1 className="text-[1.5rem] font-bold tracking-tight">{t.notFound.title}</h1>
      <p className="max-w-[24rem] text-[0.92rem] text-ink-muted">
        {t.notFound.text}
      </p>
      <Link
        href="/"
        className="tap mt-2 inline-flex h-12 items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 px-6 font-semibold text-white shadow-lift"
      >
        {t.notFound.cta}
      </Link>
    </main>
  );
}
