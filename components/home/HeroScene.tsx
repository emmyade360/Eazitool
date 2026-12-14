'use client';

import Link from 'next/link';
import { useEffect, useRef, type CSSProperties } from 'react';
import { Briefcase, FilePenLine, ImageDown, ScanSearch, type LucideIcon } from 'lucide-react';
import styles from './hero-scene.module.css';

/**
 * The hero's 3D mark: the logo's pieces as solid blocks (stacks of thin
 * layers, so rounded corners stay solid from an angle). They fly in and snap
 * together on load, ease apart and back while the hero is on screen, and
 * come apart as the hero scrolls away. Pure CSS motion; this component only
 * pauses it off screen. Reduced motion: the assembled mark, still.
 */

interface Piece {
  name: string;
  /** Position and size in the logo's 48-unit grid. */
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  front: string;
  side: string;
  /** Where it flies in from (units, degrees). */
  intro: [number, number, number, number];
  /** How far forward it drifts in the "exploded view" story (units). */
  lift: number;
  /** Where it goes as the hero scrolls away (units, degrees). */
  away: [number, number, number, number];
  delay: number;
}

const PIECES: Piece[] = [
  { name: 'spine', x: 10.5, y: 10.5, w: 7, h: 27, r: 2.5, front: 'linear-gradient(180deg,#7DB2FF,#2058E8)', side: '#173C99', intro: [-16, -4, 18, -24], lift: 4, away: [-20, -8, 26, -30], delay: 120 },
  { name: 'top', x: 19.5, y: 10.5, w: 18, h: 7, r: 3, front: 'linear-gradient(135deg,#4BF0AE,#00A862)', side: '#006B3D', intro: [16, -14, 28, 26], lift: 9, away: [22, -22, 34, 38], delay: 220 },
  { name: 'mid', x: 19.5, y: 20.5, w: 11.5, h: 7, r: 3, front: 'linear-gradient(135deg,#FFFFFF,#D9E4F2)', side: '#8E9DB3', intro: [22, 0, 40, 0], lift: 13, away: [28, 2, 48, -14], delay: 320 },
  { name: 'bottom', x: 19.5, y: 30.5, w: 18, h: 7, r: 3, front: 'linear-gradient(135deg,#4BF0AE,#00A862)', side: '#006B3D', intro: [16, 14, 28, -26], lift: 9, away: [20, 24, 32, -40], delay: 420 },
  { name: 'node', x: 32.75, y: 21.75, w: 4.5, h: 4.5, r: 2.25, front: 'radial-gradient(circle at 35% 30%,#C8FFE6,#18C77F 60%,#0B8F58)', side: '#0A7A4B', intro: [30, 0, 56, 0], lift: 18, away: [34, 0, 64, 0], delay: 560 },
];

const LAYERS = 7;
const DEPTH = 5;

const QUICK: Array<{ href: string; label: string; hint: string; icon: LucideIcon; tone: string; spot: string }> = [
  { href: '/tools/pdf-editor', label: 'Edit a PDF', hint: 'Change text, sign', icon: FilePenLine, tone: 'bg-rose-500', spot: styles.spotA },
  { href: '/tools/image-resizer', label: 'Resize a photo', hint: 'To any KB size', icon: ImageDown, tone: 'bg-emerald-500', spot: styles.spotB },
  { href: '/tools/roast-cv', label: 'Check my CV', hint: 'Score, then fix it', icon: ScanSearch, tone: 'bg-violet-500', spot: styles.spotC },
  { href: '/jobs/remote', label: 'Find a job', hint: 'Remote & on-site', icon: Briefcase, tone: 'bg-blue-500', spot: styles.spotD },
];

const u = (n: number) => `calc(var(--u) * ${n})`;

export function HeroScene() {
  const root = useRef<HTMLDivElement>(null);

  // Stories pause while the hero is off screen, and resume when it returns.
  useEffect(() => {
    const el = root.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      el.dataset.paused = entry.isIntersecting ? 'false' : 'true';
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={root} className={styles.scene}>
      <div className={styles.viewport} aria-hidden>
        <div className={styles.glow} />
        <div className={styles.stage}>
          <div className={styles.slab}>
            {Array.from({ length: 4 }, (_, i) => (
              <span key={i} className={styles.slabLayer} style={{ transform: `translateZ(${u(-DEPTH - 1 - i * 1.2)})` }} />
            ))}
          </div>
          {PIECES.map((piece) => (
            <div
              key={piece.name}
              className={styles.block}
              style={
                {
                  left: u(piece.x),
                  top: u(piece.y),
                  width: u(piece.w),
                  height: u(piece.h),
                  '--ax': u(piece.away[0]),
                  '--ay': u(piece.away[1]),
                  '--az': u(piece.away[2]),
                  '--ar': `${piece.away[3]}deg`,
                } as CSSProperties
              }
            >
              <div
                className={styles.intro}
                style={
                  {
                    '--ix': u(piece.intro[0]),
                    '--iy': u(piece.intro[1]),
                    '--iz': u(piece.intro[2]),
                    '--ir': `${piece.intro[3]}deg`,
                    animationDelay: `${piece.delay}ms`,
                  } as CSSProperties
                }
              >
                <div className={styles.story} style={{ '--lift': u(piece.lift), animationDelay: `${1600 + piece.delay}ms` } as CSSProperties}>
                  {Array.from({ length: LAYERS }, (_, i) => (
                    <span
                      key={i}
                      className={i === 0 ? styles.front : styles.layer}
                      style={{
                        borderRadius: u(piece.r),
                        background: i === 0 ? piece.front : piece.side,
                        transform: `translateZ(${u((-i * DEPTH) / (LAYERS - 1))})`,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className={styles.shadow} />
      </div>

      <ul className={styles.quick}>
        {QUICK.map(({ href, label, hint, icon: Icon, tone, spot }) => (
          <li key={href} className={`${styles.card} ${spot}`}>
            <Link
              href={href}
              className="flex h-full min-h-14 flex-col items-start gap-2.5 rounded-2xl bg-white/95 p-3.5 text-left shadow-xl lg:flex-row lg:items-center lg:gap-3 lg:px-3 lg:py-2.5 shadow-black/25 ring-1 ring-white/40 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${tone}`}>
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-bold leading-5 text-slate-900">{label}</span>
                <span className="mt-0.5 block text-xs leading-4 text-slate-500">{hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
