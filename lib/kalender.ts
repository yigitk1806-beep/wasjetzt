import type { Plan } from '@/types/domain';

/**
 * Plan als iCalendar-Datei (RFC 5545): ein Termin je Station.
 *
 * Zeiten gehen als UTC hinaus (`…Z`), damit jeder Kalender sie in seine
 * eigene Zeitzone umrechnet – keine VTIMEZONE-Blöcke, die man falsch
 * pflegen könnte. Orte stehen als Adresse, wenn die Quelle eine kennt, und
 * immer zusätzlich als Koordinate (GEO), damit Karten-Apps sie finden.
 */
export function planAlsKalender(plan: Plan, planUrl: string, titel: string, jetzt = new Date()): string {
  const stempel = utc(jetzt.toISOString());
  const zeilen = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WasJetzt//Plan//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${text(titel)}`,
  ];

  plan.steps.forEach((step, index) => {
    const { place } = step;
    const ort = [place.name, place.location.address, place.location.area].filter(Boolean).join(', ');
    const beschreibung = [`${index + 1}/${plan.steps.length} · ${titel}`, planUrl].join('\n');
    zeilen.push(
      'BEGIN:VEVENT',
      `UID:${plan.id}-${step.id}@wasjetzt`,
      `DTSTAMP:${stempel}`,
      `DTSTART:${utc(step.startISO)}`,
      `DTEND:${utc(step.endISO)}`,
      `SUMMARY:${text(place.name)}`,
      `LOCATION:${text(ort)}`,
      `GEO:${place.location.lat.toFixed(6)};${place.location.lon.toFixed(6)}`,
      `DESCRIPTION:${text(beschreibung)}`,
      `URL:${planUrl}`,
      'END:VEVENT',
    );
  });

  zeilen.push('END:VCALENDAR');
  // RFC 5545 verlangt CRLF und höchstens 75 Oktette je Zeile.
  return zeilen.map(falten).join('\r\n') + '\r\n';
}

/** 2026-12-26T14:05:00.000Z → 20261226T140500Z */
function utc(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Sonderzeichen nach RFC 5545 maskieren. */
function text(wert: string): string {
  return wert.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Lange Zeilen falten, ohne ein UTF-8-Zeichen zu zerschneiden. */
function falten(zeile: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(zeile).length <= 75) return zeile;
  const teile: string[] = [];
  let aktuell = '';
  let laenge = 0;
  for (const zeichen of zeile) {
    const bytes = encoder.encode(zeichen).length;
    const grenze = teile.length === 0 ? 75 : 74; // Folgezeilen beginnen mit einem Leerzeichen
    if (laenge + bytes > grenze) {
      teile.push(aktuell);
      aktuell = '';
      laenge = 0;
    }
    aktuell += zeichen;
    laenge += bytes;
  }
  teile.push(aktuell);
  return teile.join('\r\n ');
}
