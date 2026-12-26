/**
 * Gruppenchat und Mitteilungen – über die echten Routen, mit dem
 * Speicher im Arbeitsspeicher (ohne DATABASE_URL).
 *
 * Geprüft wird vor allem, was schiefgehen darf, ohne dass es auffällt:
 * Geheimnisse und Push-Abos dürfen nie in einer Antwort stehen, und ohne
 * Geheimnis darf niemand im Namen eines anderen schreiben.
 */
delete process.env.DATABASE_URL;
process.env.WASJETZT_RATENBREMSE = '0';

import webpush from 'web-push';
import { getPlanStore } from '@/db/planStore';
import { POST as gruppe } from '@/app/api/plan/[id]/group/route';
import { GET as chatLesen, POST as chatSchreiben } from '@/app/api/plan/[id]/chat/route';
import { POST as pushAn, DELETE as pushAus } from '@/app/api/plan/[id]/push/route';
import { GET as planLesen } from '@/app/api/plan/[id]/route';
import type { Plan } from '@/types/domain';

let ok = 0;
let fail = 0;
function chk(name: string, cond: boolean, detail = '') {
  if (cond) ok += 1;
  else fail += 1;
  console.log(`   ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ` – ${detail}` : ''}`);
}

const planId = 'chattest01';
await getPlanStore().save({
  id: planId,
  shareCode: 'chattest',
  title: 'Test',
  summary: 'Test',
  variant: 'balanced',
  steps: [],
  startISO: '2026-12-27T13:00:00.000Z',
  endISO: '2026-12-27T16:00:00.000Z',
  participants: [],
} as unknown as Plan);

const ctx = { params: Promise.resolve({ id: planId }) };
const post = (pfad: string, body: unknown, method = 'POST') =>
  new Request(`http://localhost/api/plan/${planId}/${pfad}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

console.log('### Beitreten');
const r1 = await gruppe(post('group', { action: 'join', name: 'Ayse' }), ctx);
const j1 = (await r1.json()) as { plan: Plan; ich?: { id: string; geheim: string } };
chk('Beitritt liefert eigenes Geheimnis', Boolean(j1.ich?.geheim && j1.ich.geheim.length >= 20));
chk('Antwort enthält keine Geheimnisse', !JSON.stringify(j1.plan).includes('geheim'));
const ayse = j1.ich!;

const r2 = await gruppe(post('group', { action: 'join', name: 'Ben' }), ctx);
const ben = ((await r2.json()) as { ich: { id: string; geheim: string } }).ich;
const r3 = await gruppe(post('group', { action: 'join', name: 'ayse' }), ctx);
chk('Gleicher Name (andere Schreibung) → 409', r3.status === 409, `HTTP ${r3.status}`);
chk('…und kein Geheimnis', !('ich' in ((await r3.json()) as object)));

console.log('### Schreiben');
const s1 = await chatSchreiben(post('chat', { participantId: ayse.id, geheim: ayse.geheim, text: '  Wer bringt Snacks?  ' }), ctx);
const n1 = ((await s1.json()) as { nachricht: { name: string; text: string } }).nachricht;
chk('Nachricht wird gespeichert', s1.status === 200 && n1.name === 'Ayse' && n1.text === 'Wer bringt Snacks?', JSON.stringify(n1));
const s2 = await chatSchreiben(post('chat', { participantId: ayse.id, geheim: ben.geheim, text: 'gefälscht' }), ctx);
chk('Fremdes Geheimnis → 403', s2.status === 403, `HTTP ${s2.status}`);
const s3 = await chatSchreiben(post('chat', { participantId: ayse.id, text: 'ohne' }), ctx);
chk('Ohne Geheimnis → 403', s3.status === 403);
const s4 = await chatSchreiben(post('chat', { participantId: ben.id, geheim: ben.geheim, text: '   ' }), ctx);
chk('Leere Nachricht → 400', s4.status === 400);
const s5 = await chatSchreiben(post('chat', { participantId: ben.id, geheim: ben.geheim, text: 'x'.repeat(501) }), ctx);
chk('Über 500 Zeichen → 400', s5.status === 400);
await chatSchreiben(post('chat', { participantId: ben.id, geheim: ben.geheim, text: 'Ich! 🍿' }), ctx);

console.log('### Lesen');
const l1 = (await (await chatLesen(new Request(`http://localhost/api/plan/${planId}/chat`), ctx)).json()) as {
  nachrichten: { text: string; atISO: string }[];
  teilnehmer: object[];
};
chk('Zwei Nachrichten in Reihenfolge', l1.nachrichten.map((m) => m.text).join('|') === 'Wer bringt Snacks?|Ich! 🍿');
chk('Teilnehmerliste ohne Geheimnisse', l1.teilnehmer.length === 2 && !JSON.stringify(l1.teilnehmer).includes('geheim'));
const seit = encodeURIComponent(l1.nachrichten[0].atISO);
const l2 = (await (await chatLesen(new Request(`http://localhost/api/plan/${planId}/chat?seit=${seit}`), ctx)).json()) as {
  nachrichten: { text: string }[];
};
chk('?seit liefert nur Neueres', l2.nachrichten.length <= 1);

console.log('### Mitteilungen');
const abo = { endpoint: 'https://fcm.googleapis.com/fcm/send/test-123', keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' } };
const p0 = await pushAn(post('push', { participantId: ben.id, geheim: ben.geheim, abo }), ctx);
chk('Ohne VAPID-Schlüssel → 503 (still aus)', p0.status === 503);

const schluessel = webpush.generateVAPIDKeys(); // nur für diesen Lauf, nirgends gespeichert
process.env.VAPID_PUBLIC_KEY = schluessel.publicKey;
process.env.VAPID_PRIVATE_KEY = schluessel.privateKey;
const p1 = await pushAn(post('push', { participantId: ben.id, geheim: ben.geheim, abo }), ctx);
chk('Abo wird angenommen', p1.status === 200, `HTTP ${p1.status}`);
const p2 = await pushAn(post('push', { participantId: ben.id, geheim: ben.geheim, abo: { ...abo, endpoint: 'https://boese.example.com/x' } }), ctx);
chk('Fremder Server als Ziel → 400', p2.status === 400);
const p3 = await pushAn(post('push', { participantId: ben.id, geheim: ayse.geheim, abo }), ctx);
chk('Abo mit falschem Geheimnis → 403', p3.status === 403);
const gespeichert = await getPlanStore().get(planId);
chk('Abo liegt einmal im Plan', gespeichert?.pushAbos?.length === 1);
const oeffentlich = await (await planLesen(new Request(`http://localhost/api/plan/${planId}`), ctx)).text();
chk('GET /api/plan verrät weder Abo noch Geheimnis', !oeffentlich.includes('fcm.googleapis') && !oeffentlich.includes('geheim'));
const p4 = await pushAus(post('push', { participantId: ben.id, geheim: ben.geheim, abo }, 'DELETE'), ctx);
chk('Abbestellen entfernt das Abo', p4.status === 200 && ((await getPlanStore().get(planId))?.pushAbos ?? []).length === 0);
delete process.env.VAPID_PUBLIC_KEY;
delete process.env.VAPID_PRIVATE_KEY;

console.log(`\n==== ${ok} PASS / ${fail} FAIL ====`);
if (fail > 0) process.exit(1);
