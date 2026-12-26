import { NextResponse } from 'next/server';
import { getPlanStore } from '@/db/planStore';
import { shortId } from '@/lib/id';
import { bremse, REGELN } from '@/lib/ratenbremse';
import { teilnehmerMitGeheimnis } from '@/lib/teilnahme';
import { anAlleAusser } from '@/lib/push';
import { planTitle } from '@/lib/i18n/format';
import { dictionaryFor } from '@/lib/i18n';
import type { ChatMessage } from '@/types/domain';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** So viele Nachrichten behält ein Plan; ältere fallen heraus. */
export const CHAT_MAX = 300;
/** Längste erlaubte Nachricht. */
export const TEXT_MAX = 500;

/**
 * Gruppenchat eines Plans.
 * GET  ?seit=<ISO>  → neue Nachrichten und die Teilnehmerliste (zum Nachladen)
 * POST {participantId, geheim, text} → schreibt und benachrichtigt die anderen
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gebremst = bremse(request, 'chat-lesen', REGELN.nachschlagen);
  if (gebremst) return gebremst;

  const { id } = await params;
  const plan = await getPlanStore().get(id);
  if (!plan) return NextResponse.json({ error: 'not-found' }, { status: 404 });

  const seit = new URL(request.url).searchParams.get('seit');
  const ab = seit ? new Date(seit).getTime() : Number.NaN;
  const chat = plan.chat ?? [];
  const nachrichten = Number.isNaN(ab) ? chat : chat.filter((m) => new Date(m.atISO).getTime() > ab);

  return NextResponse.json(
    {
      nachrichten,
      teilnehmer: plan.participants.map(({ id: pid, name, rsvp }) => ({ id: pid, name, rsvp })),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gebremst = bremse(request, 'chat', REGELN.aendern);
  if (gebremst) return gebremst;

  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'bad-request' }, { status: 400 });
  }

  const text = typeof body.text === 'string' ? body.text.replace(/\s+$/g, '').replace(/^\s+/g, '') : '';
  if (!text) return NextResponse.json({ error: 'empty' }, { status: 400 });
  if (text.length > TEXT_MAX) return NextResponse.json({ error: 'too-long' }, { status: 400 });

  let nachricht: ChatMessage | null = null;
  let verboten = false;
  const updated = await getPlanStore().update(id, (plan) => {
    const ich = teilnehmerMitGeheimnis(plan, body.participantId, body.geheim);
    if (!ich) {
      verboten = true;
      return plan;
    }
    nachricht = { id: shortId(8), participantId: ich.id, name: ich.name, text, atISO: new Date().toISOString() };
    return { ...plan, chat: [...(plan.chat ?? []), nachricht].slice(-CHAT_MAX) };
  });

  if (!updated) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  if (verboten || !nachricht) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const gesendet = nachricht as ChatMessage;
  await anAlleAusser(updated, gesendet.participantId, {
    title: `${gesendet.name} · ${planTitle(dictionaryFor('de'), updated)}`,
    body: gesendet.text.length > 140 ? `${gesendet.text.slice(0, 137)}…` : gesendet.text,
    url: `/plan/${updated.id}#chat`,
    tag: `chat-${updated.id}`,
  });

  return NextResponse.json({ nachricht: gesendet });
}
