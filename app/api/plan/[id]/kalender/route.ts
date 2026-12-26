import { getPlanStore } from '@/db/planStore';
import { planTitle } from '@/lib/i18n/format';
import { requestDictionary } from '@/lib/i18n/server';
import { planAlsKalender } from '@/lib/kalender';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Plan als .ics-Datei – ein Tipp, und alle Stationen stehen im Kalender.
 * Auf dem iPhone öffnet Safari die Datei direkt in der Kalender-App.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const plan = await getPlanStore().get(id);
  if (!plan) return new Response('not-found', { status: 404 });

  const t = await requestDictionary();
  const titel = planTitle(t, plan);
  const url = new URL(`/plan/${plan.id}`, request.url).toString();
  const ics = planAlsKalender(plan, url, titel);

  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="wasjetzt-${plan.id}.ics"`,
      'Cache-Control': 'private, max-age=60',
    },
  });
}
