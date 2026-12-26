import type { Plan } from '@/types/domain';

/**
 * Der Plan, wie ihn jeder mit dem Link sehen darf.
 *
 * Entfernt, was nur der Server kennen darf: die Geheimnisse der Teilnehmer
 * (sonst könnte jeder im Namen eines anderen schreiben) und die
 * Mitteilungs-Abos (sonst könnte jeder fremden Handys Mitteilungen
 * schicken). Jede Antwort und jede Seite, die einen Plan ausliefert, geht
 * hier durch.
 */
export function oeffentlich(plan: Plan): Plan {
  const { pushAbos: _abos, ...rest } = plan;
  return {
    ...rest,
    participants: plan.participants.map(({ geheim: _geheim, ...p }) => p),
  };
}
