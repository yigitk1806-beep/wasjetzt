import { NextResponse } from 'next/server';
import { getPlanStore } from '@/db/planStore';
import { bremse, REGELN } from '@/lib/ratenbremse';
import { teilnehmerMitGeheimnis } from '@/lib/teilnahme';
import { aboAusEingabe, pushBereit } from '@/lib/push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Mitteilungen für diesen Plan bestellen (POST) oder abbestellen (DELETE).
 * Body: {participantId, geheim, abo} – `abo` ist das PushSubscription-JSON.
 * Ein Teilnehmer kann mehrere Geräte haben; dasselbe Gerät zählt einmal.
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  return aendern(request, ctx, 'an');
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  return aendern(request, ctx, 'aus');
}

async function aendern(request: Request, { params }: { params: Promise<{ id: string }> }, modus: 'an' | 'aus') {
  const gebremst = bremse(request, 'push', REGELN.aendern);
  if (gebremst) return gebremst;
  if (modus === 'an' && !pushBereit()) return NextResponse.json({ error: 'push-off' }, { status: 503 });

  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'bad-request' }, { status: 400 });
  }

  let fehler: 'forbidden' | 'bad-subscription' | null = null;
  const updated = await getPlanStore().update(id, (plan) => {
    const ich = teilnehmerMitGeheimnis(plan, body.participantId, body.geheim);
    if (!ich) {
      fehler = 'forbidden';
      return plan;
    }
    const abo = aboAusEingabe(ich.id, body.abo);
    if (!abo) {
      fehler = 'bad-subscription';
      return plan;
    }
    const ohne = (plan.pushAbos ?? []).filter((a) => a.endpoint !== abo.endpoint);
    return { ...plan, pushAbos: modus === 'an' ? [...ohne, abo].slice(-60) : ohne };
  });

  if (!updated) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  if (fehler === 'forbidden') return NextResponse.json({ error: fehler }, { status: 403 });
  if (fehler) return NextResponse.json({ error: fehler }, { status: 400 });
  return NextResponse.json({ ok: true });
}
