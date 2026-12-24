/**
 * Draußen nur, solange es hell ist – passend zur Jahreszeit.
 *
 *   node --import ./infra/aliasHaken.mjs --experimental-strip-types \
 *     infra/tests/tageslicht.mts
 *
 * Anlass: Am 14.11.2026 schlug die App Minigolf von 15:15 bis 16:25 vor –
 * Sonnenuntergang in Berlin war um 16:12.
 */
import { passesHardFilters } from '../../engine/hardFilters.ts';
import type { PlanContext } from '../../engine/types.ts';
import type { Place } from '../../types/domain.ts';

let ok = 0;
let fail = 0;
function chk(name: string, bedingung: boolean, info = ''): void {
  if (bedingung) ok += 1;
  else fail += 1;
  console.log(`   ${bedingung ? 'PASS' : 'FAIL'}  ${name}${info ? ' – ' + info : ''}`);
}

const origin = { lat: 52.5376, lon: 13.3865 };
// Sonnenuntergang Berlin am 14.11.2026: 16:12 Ortszeit = 15:12 UTC.
// Im Juni: 21:33 Ortszeit = 19:33 UTC.
function ctx(sunsetISO: string): PlanContext {
  return {
    tzOffsetMin: 60,
    radiusMeters: 10_000,
    latestEnd: new Date('2026-12-31T23:00:00Z'),
    budgetCap: undefined,
    request: { origin, budget: 'any', party: 'friends' },
    preferences: { dislikes: {} },
    weather: { sunsetISO, sunsetsISO: [sunsetISO] },
  } as unknown as PlanContext;
}

function ort(kind: string, category: Place['category'], indoorOutdoor: Place['indoorOutdoor']): Place {
  return {
    id: 'x', name: kind, category, kind, emoji: '', indoorOutdoor,
    location: { lat: 52.536, lon: 13.389 },
    price: { level: 1, estimated: true },
    scores: {}, bestSeasons: [], rainSuitability: 0.5, heatSuitability: 0.5, coldSuitability: 0.5,
    typicalDurationMin: 60, source: 'openstreetmap',
  } as unknown as Place;
}

function pruefe(place: Place, c: PlanContext, startUtc: string, dauer: number) {
  return passesHardFilters({
    place, ctx: c, start: new Date(startUtc), durationMin: dauer,
    distanceMeters: 300, spentMin: 0, weatherAtStart: null, reserveMinutes: 0,
  });
}

const november = ctx('2026-11-14T15:12:00Z');
const juni = ctx('2026-06-14T19:33:00Z');
const minigolf = ort('Minigolf', 'activity', 'outdoor');
const park = ort('Park', 'nature', 'outdoor');

console.log('### November');
const r1 = pruefe(minigolf, november, '2026-11-14T14:30:00Z', 70);
chk('Minigolf 15:30–16:40 (nach Dämmerungsende 16:32) wird abgelehnt', !r1.ok && r1.reason === 'dark', JSON.stringify(r1));
const r2 = pruefe(minigolf, november, '2026-11-14T13:00:00Z', 70);
chk('Minigolf 14:00–15:10 bleibt erlaubt', r2.ok, JSON.stringify(r2));
const r3 = pruefe(park, november, '2026-11-14T14:30:00Z', 60);
chk('Park bis 16:30 – in der Dämmerung – bleibt erlaubt', r3.ok, JSON.stringify(r3));
const r4 = pruefe(park, november, '2026-11-14T15:00:00Z', 60);
chk('Park 16:00–17:00 wird abgelehnt', !r4.ok && r4.reason === 'dark', JSON.stringify(r4));

console.log('\n### Juni – dieselbe Uhrzeit ist hell');
const r5 = pruefe(minigolf, juni, '2026-06-14T14:15:00Z', 70);
chk('Minigolf 16:15–17:25 im Juni erlaubt', r5.ok, JSON.stringify(r5));
const r6 = pruefe(park, juni, '2026-06-14T18:30:00Z', 60);
chk('Park bis 21:30 im Juni erlaubt', r6.ok, JSON.stringify(r6));

console.log('\n### Abends normal draußen bleibt erlaubt');
const r7 = pruefe(ort('Biergarten', 'bar', 'outdoor'), november, '2026-11-14T17:00:00Z', 90);
chk('Biergarten nach Sonnenuntergang erlaubt', r7.ok || r7.reason !== 'dark', JSON.stringify(r7));
const r8 = pruefe(ort('Museum', 'culture', 'indoor'), november, '2026-11-14T16:00:00Z', 90);
chk('Drinnen ist die Uhrzeit egal', r8.ok || r8.reason !== 'dark', JSON.stringify(r8));

console.log('\n### Ohne Sonnenuntergang wird nicht geraten');
const ohne = { ...november, weather: {} } as unknown as PlanContext;
const r9 = pruefe(park, ohne, '2026-11-14T16:00:00Z', 60);
chk('Fehlt die Angabe, sperrt die Regel nicht', r9.ok || r9.reason !== 'dark', JSON.stringify(r9));

console.log(`\n==== ${ok} PASS / ${fail} FAIL ====`);
if (fail > 0) process.exit(1);
