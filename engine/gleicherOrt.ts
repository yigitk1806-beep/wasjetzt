import type { Place } from '@/types/domain';

/**
 * Zwei Einträge, ein Ort: „Gedenkstätte Berliner Mauer (Dokumentationszentrum)“
 * und „… (Besucherzentrum)“ sind in OpenStreetMap zwei Objekte, für den Plan
 * aber derselbe Programmpunkt. Gleiches gilt für Filialen derselben Kette –
 * zweimal Starbucks an einem Nachmittag will niemand.
 *
 * Deshalb merkt sich der Planer neben der Kennung einen Schlüssel aus dem
 * Stammnamen (ohne Klammerzusatz und ohne Teil nach Gedankenstrich/
 * Doppelpunkt) und dem Wikipedia-Artikel.
 */
export function ortsSchluessel(place: Pick<Place, 'id' | 'name' | 'wikipedia'>): string[] {
  const schluessel = [place.id];
  const stamm = stammname(place.name);
  if (stamm.length >= 3) schluessel.push(`name:${stamm}`);
  if (place.wikipedia) schluessel.push(`wiki:${place.wikipedia.toLowerCase()}`);
  return schluessel;
}

export function stammname(name: string): string {
  return name
    .replace(/\s*[([].*$/, '')
    .split(/\s+[-–—:|]\s+|:\s/)[0]
    .toLowerCase()
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Ort in die Menge der schon verplanten Orte aufnehmen. */
export function merkeOrt(menge: Set<string>, place: Pick<Place, 'id' | 'name' | 'wikipedia'>): void {
  for (const s of ortsSchluessel(place)) menge.add(s);
}

/** Ist dieser Ort (oder ein Teil desselben Ortes) schon im Plan? */
export function schonVerplant(menge: Set<string>, place: Pick<Place, 'id' | 'name' | 'wikipedia'>): boolean {
  return ortsSchluessel(place).some((s) => menge.has(s));
}

/** Menge aus vorhandenen Schritten bauen. */
export function verplanteOrte(places: Pick<Place, 'id' | 'name' | 'wikipedia'>[]): Set<string> {
  const menge = new Set<string>();
  for (const p of places) merkeOrt(menge, p);
  return menge;
}
