import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { PiggyBank, Plus } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

export type FabVariant = 'default' | 'income' | 'expense' | 'fertilizer';

interface FloatingActionButtonProps {
  onClick: () => void;
  /** Picks the cartoon played on press before `onClick` fires. */
  variant?: FabVariant;
}

// How long the gag plays before the dialog opens, and when the particles are cleaned up
const OPEN_DELAY_MS = 550;
const CLEANUP_MS = 950;

// Cartoon money gun, barrel pointing left (the FAB sits on the right edge), a bill poking out the top
const MoneyGunIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="8" y="2.5" width="9" height="4.5" rx="1" />
    <path d="M2 8.5h16a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2h-1.5l1.2 5.5a1 1 0 0 1-1 1.2h-2.6a1 1 0 0 1-1-.8L12 13.5H2z" />
    <path d="M12 13.5c0 2 1 3 2.5 3" />
  </svg>
);

// Fertilizer sack with a little sprout on the label
const SackIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M8.5 2.5h7l-1.5 4h-4z" />
    <path d="M10 6.5C6.5 8.5 4.5 12 4.5 15.5a5.5 5.5 0 0 0 5.5 5.5h4a5.5 5.5 0 0 0 5.5-5.5c0-3.5-2-7-5.5-9" />
    <path d="M12 18v-4" />
    <path d="M12 15c-1.6 0-2.6-1-2.6-2.6 1.6 0 2.6 1 2.6 2.6zM12 14.2c0-1.4.9-2.3 2.3-2.3 0 1.4-.9 2.3-2.3 2.3z" />
  </svg>
);

type Particle = { style: React.CSSProperties; className: string; content?: React.ReactNode };

const px = (n: number) => `${n}px`;

// Coins drop from above into the piggy's slot, one after another
const COINS: Particle[] = [-10, 6, -3, 10].map((x, i) => ({
  className:
    'fab-coin h-4 w-4 -ml-2 -mt-2 rounded-full border-2 border-amber-600 bg-amber-300 text-[8px] font-bold leading-[12px] text-amber-700 text-center',
  content: '฿',
  style: { '--x': px(x), animationDelay: `${i * 90}ms` } as React.CSSProperties,
}));

// Banknotes spray out left/up from the barrel
const BILLS: Particle[] = [
  [-90, -30, -40],
  [-75, -70, 25],
  [-105, 5, -15],
  [-55, -95, 50],
  [-110, -55, -60],
  [-65, -15, 35],
].map(([dx, dy, rot], i) => ({
  className:
    'fab-bill h-3.5 w-6 -ml-3 -mt-2 rounded-[3px] border border-green-700 bg-green-400 text-[8px] font-bold leading-[11px] text-green-800 text-center',
  content: '฿',
  style: { '--dx': px(dx), '--dy': px(dy), '--rot': `${rot}deg`, animationDelay: `${i * 45}ms` } as React.CSSProperties,
}));

// Granules arc up-left out of the sack and rain down (NPK colours: white, pink, grey-blue)
const GRAIN_COLORS = ['bg-white', 'bg-rose-300', 'bg-sky-200', 'bg-stone-300'];
const GRAINS: Particle[] = Array.from({ length: 14 }, (_, i) => {
  const dx = -25 - ((i * 37) % 85); // spread 25–110px to the left
  const peak = -40 - ((i * 23) % 35);
  const dy = 20 + ((i * 13) % 30);
  return {
    className: cn('fab-grain h-1.5 w-1.5 -ml-[3px] -mt-[3px] rounded-full shadow-[0_0_0_1px_rgb(0_0_0/0.15)]', GRAIN_COLORS[i % 4]),
    style: { '--dx': px(dx), '--peak': px(peak), '--dy': px(dy), animationDelay: `${(i % 7) * 35}ms` } as React.CSSProperties,
  };
});

const VARIANTS: Record<FabVariant, { icon: React.ReactNode; iconAnim: string; particles: Particle[] }> = {
  default: { icon: <Plus className="size-8" />, iconAnim: '', particles: [] },
  income: { icon: <PiggyBank className="size-9" />, iconAnim: 'fab-piggy', particles: COINS },
  expense: { icon: <MoneyGunIcon className="size-9" />, iconAnim: 'fab-gun', particles: BILLS },
  fertilizer: { icon: <SackIcon className="size-9" />, iconAnim: 'fab-sack', particles: GRAINS },
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Portaled to <body> so the page-enter slide in Layout (a transform) doesn't drag this fixed button along.
const FloatingActionButton: React.FC<FloatingActionButtonProps> = ({ onClick, variant = 'default' }) => {
  const { t } = useLanguage();
  const [burst, setBurst] = useState(0); // >0 while a gag is playing; also the key that restarts it
  const timers = useRef<number[]>([]);
  const { icon, iconAnim, particles } = VARIANTS[variant];

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const handleClick = () => {
    if (burst) return; // ignore mashing while the gag plays
    if (variant === 'default' || prefersReducedMotion()) {
      onClick();
      return;
    }
    setBurst((b) => b + 1);
    timers.current.push(
      window.setTimeout(onClick, OPEN_DELAY_MS),
      window.setTimeout(() => setBurst(0), CLEANUP_MS),
    );
  };

  return createPortal(
    <div className="fixed bottom-24 right-5 z-30 md:bottom-6">
      {burst > 0 && (
        <div key={burst} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2">
          {particles.map((p, i) => (
            <span key={i} className={cn('absolute left-0 top-0 select-none', p.className)} style={p.style}>
              {p.content}
            </span>
          ))}
        </div>
      )}
      <Button
        onClick={handleClick}
        size="icon"
        variant="default"
        aria-label={t('add')}
        className="relative h-14 w-14 rounded-full p-0 shadow-[0_10px_30px_-8px_var(--glow)] bg-primary/80 hover:bg-primary/90 text-neutral-700 ring-2 ring-background/60 hover:scale-110
                   transition-transform
                   animate-in fade-in zoom-in-75 duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:animate-none"
      >
        <span key={burst} className={cn('flex items-center justify-center', burst > 0 && iconAnim)}>
          {icon}
        </span>
      </Button>
    </div>,
    document.body
  );
};

export default FloatingActionButton;
