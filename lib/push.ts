import webpush from 'web-push';
import { getPlanStore } from '@/db/planStore';
import type { Plan, PushAbo } from '@/types/domain';

/**
 * Mitteilungen an die Handys der Teilnehmer (Web Push).
 *
 * Braucht ein VAPID-Schlüsselpaar in den Umgebungsvariablen
 * `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` (und denselben öffentlichen
 * Schlüssel als `NEXT_PUBLIC_VAPID_PUBLIC_KEY` für den Browser). Fehlen sie,
 * ist Push still abgeschaltet – Chat und Gruppe funktionieren trotzdem.
 */
export function pushBereit(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

let eingerichtet = false;
function einrichten(): boolean {
  if (!pushBereit()) return false;
  if (!eingerichtet) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT ?? 'mailto:info@wasjetzt.de',
      process.env.VAPID_PUBLIC_KEY as string,
      process.env.VAPID_PRIVATE_KEY as string,
    );
    eingerichtet = true;
  }
  return true;
}

export type Mitteilung = { title: string; body: string; url: string; tag?: string };

/**
 * Schickt eine Mitteilung an alle Abos des Plans außer dem Absender.
 * Abgelaufene Abos (404/410 vom Push-Dienst) werden danach entfernt.
 * Wirft nie: Eine Mitteilung, die nicht ankommt, darf den Chat nicht stören.
 */
export async function anAlleAusser(plan: Plan, absenderId: string | null, mitteilung: Mitteilung): Promise<number> {
  if (!einrichten()) return 0;
  const ziele = (plan.pushAbos ?? []).filter((abo) => abo.participantId !== absenderId);
  if (ziele.length === 0) return 0;

  const payload = JSON.stringify(mitteilung);
  const tot: string[] = [];
  let gesendet = 0;

  await Promise.all(
    ziele.map(async (abo) => {
      try {
        await webpush.sendNotification({ endpoint: abo.endpoint, keys: abo.keys }, payload, {
          TTL: 60 * 60,
          urgency: 'normal',
        });
        gesendet += 1;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) tot.push(abo.endpoint);
        else console.warn('[push] nicht zugestellt', status ?? (error as Error).message);
      }
    }),
  );

  if (tot.length > 0) {
    await getPlanStore()
      .update(plan.id, (p) => ({ ...p, pushAbos: (p.pushAbos ?? []).filter((a) => !tot.includes(a.endpoint)) }))
      .catch(() => null);
  }
  return gesendet;
}

/** Prüft ein Abo aus dem Browser, bevor es gespeichert wird. */
export function aboAusEingabe(participantId: string, roh: unknown): PushAbo | null {
  const abo = roh as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  if (!abo || typeof abo.endpoint !== 'string' || !abo.keys) return null;
  const { p256dh, auth } = abo.keys;
  if (typeof p256dh !== 'string' || typeof auth !== 'string') return null;
  // Nur echte Push-Dienste über HTTPS, keine beliebigen Adressen: Sonst
  // würde der Server auf Zuruf fremde Rechner anfragen.
  let url: URL;
  try {
    url = new URL(abo.endpoint);
  } catch {
    return null;
  }
  const erlaubt = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
  if (url.protocol !== 'https:' || !erlaubt.test(url.hostname)) return null;
  if (abo.endpoint.length > 1000 || p256dh.length > 200 || auth.length > 100) return null;
  return { participantId, endpoint: abo.endpoint, keys: { p256dh, auth } };
}
