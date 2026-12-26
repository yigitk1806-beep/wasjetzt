import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Participant, Plan } from '@/types/domain';

/** Neues Teilnehmer-Geheimnis: 144 Bit Zufall, URL-sicher. */
export function neuesGeheimnis(): string {
  return randomBytes(18).toString('base64url');
}

/**
 * Gehört das Geheimnis zu diesem Teilnehmer? Vergleich in konstanter Zeit.
 * Teilnehmer aus der Zeit vor dem Chat haben kein Geheimnis und dürfen
 * deshalb nicht schreiben – sie treten einfach neu bei.
 */
export function teilnehmerMitGeheimnis(plan: Plan, participantId: unknown, geheim: unknown): Participant | null {
  if (typeof participantId !== 'string' || typeof geheim !== 'string') return null;
  const p = plan.participants.find((x) => x.id === participantId);
  if (!p?.geheim) return null;
  const a = Buffer.from(p.geheim);
  const b = Buffer.from(geheim);
  return a.length === b.length && timingSafeEqual(a, b) ? p : null;
}
