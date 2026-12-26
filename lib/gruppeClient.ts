'use client';

import type { ChatMessage, Participant, Plan } from '@/types/domain';

/** Wer bin ich in diesem Plan? Liegt nur auf diesem Gerät. */
export type Ich = { id: string; geheim: string };

const schluessel = (planId: string) => `wasjetzt.ich.${planId}`;

export function ladeIch(planId: string): Ich | null {
  try {
    const roh = window.localStorage.getItem(schluessel(planId));
    const ich = roh ? (JSON.parse(roh) as Ich) : null;
    return ich?.id && ich.geheim ? ich : null;
  } catch {
    return null;
  }
}

export function speichereIch(planId: string, ich: Ich): void {
  try {
    window.localStorage.setItem(schluessel(planId), JSON.stringify(ich));
    // Ältere Version merkte sich nur die Kennung – für die Gruppenliste.
    window.localStorage.setItem(`wasjetzt.participant.${planId}`, ich.id);
  } catch {
    /* ohne Speicher klappt es in dieser Sitzung trotzdem */
  }
}

export async function beitreten(
  planId: string,
  name: string,
): Promise<{ plan: Plan; ich: Ich } | { fehler: 'name-taken' | 'failed' }> {
  try {
    const res = await fetch(`/api/plan/${planId}/group`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'join', name, rsvp: 'yes' }),
    });
    const data = (await res.json()) as { plan?: Plan; ich?: Ich; error?: string };
    if (data.error === 'name-taken') return { fehler: 'name-taken' };
    if (!res.ok || !data.plan || !data.ich) return { fehler: 'failed' };
    speichereIch(planId, data.ich);
    return { plan: data.plan, ich: data.ich };
  } catch {
    return { fehler: 'failed' };
  }
}

export async function ladeChat(
  planId: string,
  seit?: string,
): Promise<{ nachrichten: ChatMessage[]; teilnehmer: Pick<Participant, 'id' | 'name' | 'rsvp'>[] } | null> {
  try {
    const q = seit ? `?seit=${encodeURIComponent(seit)}` : '';
    const res = await fetch(`/api/plan/${planId}/chat${q}`, { cache: 'no-store' });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export async function schreiben(planId: string, ich: Ich, text: string): Promise<ChatMessage | null> {
  try {
    const res = await fetch(`/api/plan/${planId}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ participantId: ich.id, geheim: ich.geheim, text }),
    });
    if (!res.ok) return null;
    return ((await res.json()) as { nachricht: ChatMessage }).nachricht;
  } catch {
    return null;
  }
}

/* ---------- Mitteilungen ---------- */

export type PushStand = 'nicht-moeglich' | 'ios-homescreen' | 'blockiert' | 'aus' | 'an';

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';

function istIosOhneHomescreen(): boolean {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

const pushMerker = (planId: string) => `wasjetzt.push.${planId}`;
function merke(planId: string, an: boolean) {
  try {
    if (an) window.localStorage.setItem(pushMerker(planId), '1');
    else window.localStorage.removeItem(pushMerker(planId));
  } catch {
    /* egal */
  }
}

export async function pushStand(planId: string): Promise<PushStand> {
  if (typeof window === 'undefined') return 'nicht-moeglich';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return istIosOhneHomescreen() ? 'ios-homescreen' : 'nicht-moeglich';
  }
  if (!VAPID) return 'nicht-moeglich';
  if (Notification.permission === 'denied') return 'blockiert';
  const reg = await navigator.serviceWorker.getRegistration('/');
  const abo = await reg?.pushManager.getSubscription();
  let gemerkt = false;
  try {
    gemerkt = window.localStorage.getItem(pushMerker(planId)) === '1';
  } catch {
    gemerkt = false;
  }
  return abo && gemerkt && Notification.permission === 'granted' ? 'an' : 'aus';
}

function schluesselBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const roh = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(roh.length));
  for (let i = 0; i < roh.length; i += 1) bytes[i] = roh.charCodeAt(i);
  return bytes;
}

/** Erlaubnis holen, Abo anlegen und beim Server für diesen Plan eintragen. */
export async function pushEinschalten(planId: string, ich: Ich): Promise<PushStand> {
  const erlaubnis = await Notification.requestPermission();
  if (erlaubnis !== 'granted') return erlaubnis === 'denied' ? 'blockiert' : 'aus';

  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  const abo =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: schluesselBytes(VAPID) }));

  const res = await fetch(`/api/plan/${planId}/push`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ participantId: ich.id, geheim: ich.geheim, abo: abo.toJSON() }),
  });
  merke(planId, res.ok);
  return res.ok ? 'an' : 'aus';
}

/** Nur für diesen Plan abbestellen; das Browser-Abo bleibt für andere Pläne. */
export async function pushAusschalten(planId: string, ich: Ich): Promise<PushStand> {
  const reg = await navigator.serviceWorker.getRegistration('/');
  const abo = await reg?.pushManager.getSubscription();
  if (abo) {
    await fetch(`/api/plan/${planId}/push`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ participantId: ich.id, geheim: ich.geheim, abo: abo.toJSON() }),
    }).catch(() => null);
  }
  merke(planId, false);
  return 'aus';
}
