import { ImageResponse } from 'next/og';
import { getPlanStore } from '@/db/planStore';
import { planTitle } from '@/lib/i18n/format';
import { requestDictionary } from '@/lib/i18n/server';
import { formatClock } from '@/lib/time';

/**
 * Vorschaubild für geteilte Pläne: Wer den Link in WhatsApp & Co. bekommt,
 * sieht Titel und die ersten Stationen mit Uhrzeit, bevor er tippt.
 * Bewusst ohne Emoji – die müsste der Renderer erst aus dem Netz laden.
 */
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'WasJetzt – Plan';

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const plan = await getPlanStore().get(id);
  const t = await requestDictionary();

  const titel = plan ? planTitle(t, plan) : 'WasJetzt';
  const stationen = plan ? plan.steps.slice(0, 4) : [];
  const mehr = plan ? plan.steps.length - stationen.length : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'linear-gradient(135deg, #fff3ec 0%, #ffe3d3 55%, #ffc4a6 100%)',
          color: '#1c1917',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: 'linear-gradient(135deg, #fc7a3e, #dc4510)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              fontSize: 34,
              fontWeight: 700,
            }}
          >
            W
          </div>
          <div style={{ fontSize: 34, fontWeight: 700, color: '#b6330f' }}>WasJetzt</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div style={{ fontSize: 64, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.05 }}>{titel}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {stationen.map((step) => (
              <div key={step.id} style={{ display: 'flex', alignItems: 'center', gap: 22, fontSize: 32 }}>
                <div style={{ width: 110, color: '#dc4510', fontWeight: 700 }}>
                  {formatClock(step.startISO, 'de', plan?.tzOffsetMin)}
                </div>
                <div style={{ color: '#292524', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  {step.place.name}
                </div>
              </div>
            ))}
            {mehr > 0 ? <div style={{ fontSize: 26, color: '#78716c', marginLeft: 132 }}>+ {mehr}</div> : null}
          </div>
        </div>

        <div style={{ fontSize: 24, color: '#78716c' }}>Mehr erleben. Weniger planen.</div>
      </div>
    ),
    size,
  );
}
