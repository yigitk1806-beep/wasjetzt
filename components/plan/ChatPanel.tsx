'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale } from '@/components/LocaleProvider';
import { Button } from '@/components/ui/Button';
import {
  ladeChat,
  ladeIch,
  pushAusschalten,
  pushEinschalten,
  pushStand,
  schreiben,
  type Ich,
  type PushStand,
} from '@/lib/gruppeClient';
import { formatClock } from '@/lib/time';
import type { ChatMessage, Plan } from '@/types/domain';

/** Wie oft der offene Chat nachschaut, solange die Seite sichtbar ist. */
const NACHLADEN_MS = 5000;

type Props = {
  plan: Plan;
  meId: string | null;
  /** Steigt nach jedem Beitritt – dann liegt ein neues Geheimnis bereit. */
  beitrittNr: number;
};

/**
 * Gruppenchat am Plan. Ohne Konto: Wer beigetreten ist, hat auf diesem
 * Gerät ein Geheimnis und darf damit schreiben. Neue Nachrichten kommen
 * per Nachladen (alle 5 s, nur bei sichtbarer Seite) und – wenn
 * eingeschaltet – als Mitteilung aufs Handy.
 */
export function ChatPanel({ plan, meId, beitrittNr }: Props) {
  const { t, locale } = useLocale();
  const [nachrichten, setNachrichten] = useState<ChatMessage[]>(plan.chat ?? []);
  const [ich, setIch] = useState<Ich | null>(null);
  const [text, setText] = useState('');
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState(false);
  const [push, setPush] = useState<PushStand>('nicht-moeglich');
  const [pushArbeitet, setPushArbeitet] = useState(false);
  const listeRef = useRef<HTMLOListElement>(null);
  const zuletzt = useRef<string | undefined>(plan.chat?.at(-1)?.atISO);

  useEffect(() => {
    const gefunden = ladeIch(plan.id);
    setIch(gefunden && gefunden.id === meId ? gefunden : null);
  }, [plan.id, meId, beitrittNr]);

  useEffect(() => {
    void pushStand(plan.id).then(setPush);
  }, [plan.id, beitrittNr]);

  const anhaengen = useCallback((neu: ChatMessage[]) => {
    if (neu.length === 0) return;
    setNachrichten((alt) => {
      const bekannt = new Set(alt.map((m) => m.id));
      const zusammen = [...alt, ...neu.filter((m) => !bekannt.has(m.id))];
      zuletzt.current = zusammen.at(-1)?.atISO;
      return zusammen.slice(-300);
    });
  }, []);

  // Nachladen, solange die Seite sichtbar ist; beim Zurückkehren sofort.
  useEffect(() => {
    let aktiv = true;
    async function holen() {
      if (document.visibilityState !== 'visible') return;
      const antwort = await ladeChat(plan.id, zuletzt.current);
      if (aktiv && antwort) anhaengen(antwort.nachrichten);
    }
    const timer = window.setInterval(() => void holen(), NACHLADEN_MS);
    const sichtbar = () => void holen();
    document.addEventListener('visibilitychange', sichtbar);
    return () => {
      aktiv = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sichtbar);
    };
  }, [plan.id, anhaengen]);

  // Neue Nachricht → ans Ende scrollen (nur innerhalb der Liste).
  useEffect(() => {
    const liste = listeRef.current;
    if (liste) liste.scrollTop = liste.scrollHeight;
  }, [nachrichten.length]);

  // Aus einer Mitteilung kommend (#chat) direkt zum Chat springen.
  useEffect(() => {
    if (window.location.hash === '#chat') {
      document.getElementById('chat')?.scrollIntoView({ block: 'center' });
    }
  }, []);

  async function senden() {
    const sauber = text.trim();
    if (!sauber || !ich) return;
    setSendet(true);
    setFehler(false);
    const nachricht = await schreiben(plan.id, ich, sauber);
    setSendet(false);
    if (!nachricht) {
      setFehler(true);
      return;
    }
    setText('');
    anhaengen([nachricht]);
  }

  async function pushUmschalten() {
    if (!ich) return;
    setPushArbeitet(true);
    try {
      setPush(push === 'an' ? await pushAusschalten(plan.id, ich) : await pushEinschalten(plan.id, ich));
    } catch {
      setPush(await pushStand(plan.id));
    } finally {
      setPushArbeitet(false);
    }
  }

  return (
    <div id="chat" className="scroll-mt-24 border-t border-line pt-3">
      <h3 className="mb-2 text-[0.88rem] font-semibold">{t.group.chatTitle}</h3>

      {nachrichten.length === 0 ? (
        <p className="text-[0.84rem] text-ink-muted">{t.group.chatEmpty}</p>
      ) : (
        <ol ref={listeRef} aria-live="polite" className="max-h-72 space-y-2 overflow-y-auto overscroll-contain pr-1">
          {nachrichten.map((m) => {
            const eigen = m.participantId === meId;
            return (
              <li key={m.id} className={`flex ${eigen ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[0.9rem] leading-snug ${
                    eigen ? 'rounded-br-md bg-brand-500 text-white' : 'rounded-bl-md bg-canvas-sunk text-ink'
                  }`}
                >
                  {eigen ? null : <p className="text-[0.74rem] font-semibold text-brand-700">{m.name}</p>}
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  <p className={`mt-0.5 text-right text-[0.68rem] tabular-nums ${eigen ? 'text-white/75' : 'text-ink-faint'}`}>
                    {formatClock(m.atISO, locale, plan.tzOffsetMin)}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {ich ? (
        <>
          <form
            className="mt-3 flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void senden();
            }}
          >
            <label htmlFor="chat-text" className="sr-only">
              {t.group.chatPlaceholder}
            </label>
            <textarea
              id="chat-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void senden();
                }
              }}
              rows={1}
              maxLength={500}
              placeholder={t.group.chatPlaceholder}
              enterKeyHint="send"
              className="max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-2xl bg-canvas-sunk px-4 py-2.5 text-[0.92rem] outline-none ring-brand-300 focus:ring-2"
            />
            <Button type="submit" size="md" loading={sendet} disabled={!text.trim()}>
              {t.group.send}
            </Button>
          </form>
          {fehler ? (
            <p role="alert" className="mt-1.5 text-[0.8rem] text-brand-700">
              {t.group.sendFailed}
            </p>
          ) : null}

          <PushZeile stand={push} arbeitet={pushArbeitet} onUmschalten={() => void pushUmschalten()} />
        </>
      ) : (
        <p className="mt-2 text-[0.82rem] text-ink-muted">{t.group.joinToChat}</p>
      )}
    </div>
  );
}

function PushZeile({ stand, arbeitet, onUmschalten }: { stand: PushStand; arbeitet: boolean; onUmschalten: () => void }) {
  const { t } = useLocale();
  if (stand === 'nicht-moeglich') return null;
  if (stand === 'ios-homescreen' || stand === 'blockiert') {
    return (
      <p className="mt-3 text-[0.78rem] leading-relaxed text-ink-muted">
        🔔 {stand === 'blockiert' ? t.group.notifyBlocked : t.group.notifyIos}
      </p>
    );
  }
  return (
    <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-canvas-sunk px-3.5 py-2.5">
      <p className="min-w-0 text-[0.8rem] leading-snug text-ink-muted">
        <span className="block font-semibold text-ink">🔔 {stand === 'an' ? t.group.notifyActive : t.group.notifyOn}</span>
        {t.group.notifyHint}
      </p>
      <Button size="sm" variant={stand === 'an' ? 'secondary' : 'primary'} loading={arbeitet} onClick={onUmschalten}>
        {stand === 'an' ? t.group.notifyOff : t.group.notifyButton}
      </Button>
    </div>
  );
}
