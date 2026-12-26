'use client';

import { useLocale } from '@/components/LocaleProvider';
import { kind, planTitle } from '@/lib/i18n/format';
import { useEffect, useState } from 'react';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import type { Plan } from '@/types/domain';

type Props = {
  plan: Plan;
  open: boolean;
  onClose: () => void;
};

/** Teilen ohne Hürde: ein Link, den jeder ohne Anmeldung öffnen kann. */
export function ShareSheet({ plan, open, onClose }: Props) {
  const { t, locale } = useLocale();
  const titel = planTitle(t, plan);
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [canUseNative, setCanUseNative] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setUrl(`${window.location.origin}/plan/${plan.id}`);
    setCanUseNative(typeof navigator.share === 'function');
  }, [plan.id]);

  const message = `${titel}: ${plan.steps.map((s) => `${s.place.emoji} ${kind(t, s.place.kind)}`).join(' → ')}`;
  const encoded = encodeURIComponent(`${message}\n${url}`);

  const channels = [
    { label: 'WhatsApp', emoji: '💬', href: `https://wa.me/?text=${encoded}` },
    {
      label: 'Telegram',
      emoji: '✈️',
      href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(message)}`,
    },
    { label: 'SMS', emoji: '📱', href: `sms:?&body=${encoded}` },
    {
      label: t.share.email,
      emoji: '✉️',
      href: `mailto:?subject=${encodeURIComponent(titel)}&body=${encoded}`,
    },
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={t.share.title}>
      <p className="mb-4 text-[0.88rem] text-ink-muted">{t.share.intro}</p>

      {canUseNative ? (
        <Button
          full
          size="lg"
          className="mb-3"
          onClick={() => {
            void navigator.share({ title: titel, text: message, url });
          }}
          icon={<span aria-hidden>↗</span>}
        >
          {t.common.share}
        </Button>
      ) : null}

      <div className="grid grid-cols-4 gap-2">
        {channels.map((channel) => (
          <a
            key={channel.label}
            href={channel.href}
            target="_blank"
            rel="noopener noreferrer"
            className="tap flex flex-col items-center gap-1.5 rounded-2xl bg-canvas-sunk py-3.5 text-[0.74rem] font-medium text-ink-soft"
          >
            <span className="text-xl" aria-hidden>
              {channel.emoji}
            </span>
            {channel.label}
          </a>
        ))}
      </div>

      <button
        type="button"
        onClick={() => void copy()}
        className="tap mt-3 flex w-full items-center justify-between gap-3 rounded-2xl bg-canvas-sunk px-4 py-3.5 text-left"
      >
        <span className="min-w-0 flex-1 truncate text-[0.82rem] text-ink-muted">{url}</span>
        <span className="shrink-0 text-[0.82rem] font-semibold text-brand-600">
          {copied ? t.common.copied : t.common.copy}
        </span>
      </button>

      <a
        href={`/api/plan/${plan.id}/kalender`}
        download={`wasjetzt-${plan.id}.ics`}
        className="tap mt-3 flex w-full items-center gap-3 rounded-2xl bg-canvas-sunk px-4 py-3.5"
      >
        <span className="text-xl" aria-hidden>
          📅
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.88rem] font-semibold text-ink">{t.share.calendar}</span>
          <span className="block text-[0.78rem] text-ink-muted">{t.share.calendarHint}</span>
        </span>
      </a>

      {plan.expiresAtISO ? (
        <p className="mt-4 text-[0.76rem] leading-relaxed text-ink-faint">
          {t.share.validUntil(
            new Date(plan.expiresAtISO).toLocaleString(locale, {
              weekday: 'short',
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            }),
          )}
        </p>
      ) : null}
    </Sheet>
  );
}
