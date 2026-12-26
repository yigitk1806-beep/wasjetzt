/** Zwei Teile desselben Ortes oder zwei Filialen derselben Kette gelten als ein Ort. */
import { schonVerplant, stammname, verplanteOrte } from '@/engine/gleicherOrt';

let ok = 0;
let fail = 0;
function chk(name: string, cond: boolean, detail = '') {
  if (cond) ok += 1;
  else fail += 1;
  console.log(`   ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ` – ${detail}` : ''}`);
}
const ort = (id: string, name: string, wikipedia?: string) => ({ id, name, wikipedia });

const plan = verplanteOrte([ort('a', 'Gedenkstätte Berliner Mauer (Dokumentationszentrum)'), ort('b', 'Starbucks')]);
chk('Mauer-Gedenkstätte: Besucherzentrum gilt als derselbe Ort', schonVerplant(plan, ort('c', 'Gedenkstätte Berliner Mauer (Besucherzentrum)')));
chk('Zweite Starbucks-Filiale gilt als derselbe Ort', schonVerplant(plan, ort('d', 'Starbucks')));
chk('Anderer Ort bleibt frei', !schonVerplant(plan, ort('e', 'Mauerpark')));
chk('Gleicher Wikipedia-Artikel, anderer Name', schonVerplant(verplanteOrte([ort('f', 'Pergamonmuseum', 'de:Pergamonmuseum')]), ort('g', 'Pergamonmuseum Panorama', 'de:Pergamonmuseum')));
chk('Stammname schneidet Zusatz nach Gedankenstrich ab', stammname('Museum für Naturkunde – Leibniz-Institut') === 'museum für naturkunde');
chk('Sehr kurze Namen (< 3 Zeichen) verbinden nichts', !schonVerplant(verplanteOrte([ort('h', 'U2')]), ort('i', 'U2')));

console.log(`\n==== ${ok} PASS / ${fail} FAIL ====`);
if (fail > 0) process.exit(1);
