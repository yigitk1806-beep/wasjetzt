/**
 * Kalender-Export: Prüft, dass die .ics-Datei dem Standard folgt, den
 * Apple-, Google- und Outlook-Kalender beim Import erwarten.
 */
import { planAlsKalender } from '@/lib/kalender';
import type { Plan } from '@/types/domain';

let ok = 0;
let fail = 0;
function chk(name: string, cond: boolean, detail = '') {
  if (cond) ok += 1;
  else fail += 1;
  console.log(`   ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ` – ${detail}` : ''}`);
}

const schritt = (id: string, name: string, start: string, ende: string, extra: object = {}) => ({
  id,
  startISO: start,
  endISO: ende,
  place: { name, location: { lat: 52.52, lon: 13.405, ...extra } },
});

const plan = {
  id: 'abc123',
  steps: [
    schritt('s1', 'Café Einstein; Unter den Linden, Mitte', '2026-12-26T13:00:00.000Z', '2026-12-26T14:00:00.000Z', {
      address: 'Unter den Linden 42',
    }),
    schritt(
      's2',
      'Ein sehr langer Ortsname mit Umlauten äöüß, der garantiert über fünfundsiebzig Bytes hinausgeht',
      '2026-12-26T14:20:00.000Z',
      '2026-12-26T16:00:00.000Z',
    ),
  ],
} as unknown as Plan;

const ics = planAlsKalender(plan, 'https://wasjetzt-three.vercel.app/plan/abc123', 'Dein Nachmittag', new Date('2026-12-26T10:00:00Z'));
const zeilen = ics.split('\r\n');

chk('Beginnt und endet mit VCALENDAR', ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
chk('Nur CRLF als Zeilenende', !/[^\r]\n/.test(ics));
chk('Ein Termin je Station', (ics.match(/BEGIN:VEVENT/g) ?? []).length === 2);
chk('Startzeit in UTC', ics.includes('DTSTART:20261226T130000Z'));
chk('Endzeit in UTC', ics.includes('DTEND:20261226T160000Z'));
chk('Semikolon und Komma maskiert', ics.includes('SUMMARY:Café Einstein\\; Unter den Linden\\, Mitte'));
chk('Koordinate als GEO', ics.includes('GEO:52.520000;13.405000'));
const zuLang = zeilen.filter((z) => new TextEncoder().encode(z).length > 75);
chk('Keine Zeile über 75 Bytes', zuLang.length === 0, zuLang[0] ?? '');
const entfaltet = ics.replace(/\r\n /g, '');
chk('Gefaltete Zeile setzt sich ohne Verlust zusammen', entfaltet.includes('garantiert über fünfundsiebzig Bytes hinausgeht'));
chk('Eindeutige UIDs', ics.includes('UID:abc123-s1@wasjetzt') && ics.includes('UID:abc123-s2@wasjetzt'));

console.log(`\n==== ${ok} PASS / ${fail} FAIL ====`);
if (fail > 0) process.exit(1);
