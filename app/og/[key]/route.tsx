import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { siteConfig } from '@/app/seo';
import { shareCard, shareCards } from '@/lib/share-cards';

export const dynamicParams = false;

export function generateStaticParams() {
  return shareCards().map((card) => ({ key: `${card.key}.png` }));
}


export async function GET(_request: Request, { params }: RouteContext<'/og/[key]'>) {
  const { key } = await params;
  const card = shareCard(key.replace(/\.png$/, ''));
  if (!card) return new Response('Not found', { status: 404 });

  const [regular, bold, logo] = await Promise.all([
    readFile(join(process.cwd(), 'public/fonts/DejaVuSans.ttf')),
    readFile(join(process.cwd(), 'public/fonts/DejaVuSans-Bold.ttf')),
    readFile(join(process.cwd(), 'public/icon-192.png')),
  ]);
  const logoSrc = `data:image/png;base64,${logo.toString('base64')}`;

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#050C18', padding: '64px 72px', fontFamily: 'DejaVu' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img */}
          <img src={logoSrc} width={72} height={72} style={{ borderRadius: 18 }} alt="" />
          <div style={{ display: 'flex', marginLeft: 20, fontSize: 40, fontWeight: 700, color: '#FFFFFF' }}>
            Eazi<span style={{ color: '#3B7BFF' }}>tool</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', fontSize: 26, color: card.accent, fontWeight: 700, letterSpacing: 1 }}>
            <div style={{ width: 40, height: 6, background: card.accent, borderRadius: 3, marginRight: 16 }} />
            {card.eyebrow.toUpperCase()}
          </div>
          <div style={{ display: 'flex', marginTop: 18, fontSize: card.title.length > 22 ? 72 : 88, fontWeight: 700, color: '#FFFFFF', lineHeight: 1.05 }}>
            {card.title}
          </div>
          <div style={{ display: 'flex', marginTop: 22, fontSize: 32, color: '#CBD5E1', lineHeight: 1.35, maxWidth: 1000 }}>
            {card.subtitle}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 44 }}>
          <div style={{ display: 'flex' }}>
            {card.points.map((point) => (
              <div key={point} style={{ display: 'flex', marginRight: 14, padding: '10px 22px', borderRadius: 999, border: '2px solid #1E3A5F', color: '#E2E8F0', fontSize: 24 }}>
                {point}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', fontSize: 28, color: '#94A3B8' }}>{new URL(siteConfig.url).host}</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'DejaVu', data: regular, weight: 400, style: 'normal' },
        { name: 'DejaVu', data: bold, weight: 700, style: 'normal' },
      ],
    },
  );
}
