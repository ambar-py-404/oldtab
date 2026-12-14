import type { ReactNode } from 'react';

export function Strike({ children }: { children: ReactNode }) {
  return <del className="proof-strike">{children}<svg aria-hidden="true" viewBox="0 0 100 8" preserveAspectRatio="none">
    <path d="M0 6L100 2" vectorEffect="non-scaling-stroke" />
  </svg></del>;
}

export function Flap({ value }: { value: number }) {
  return <span className="flap"><span key={value}>{value}</span></span>;
}

export function installInk(root: HTMLElement) {
  const selector = 'nav a, .button.secondary';
  function ink(event: PointerEvent) {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.matches(selector) || event.pointerType === 'touch'
        || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bounds = target.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    target.style.setProperty('--ink-x', x + 'px');
    target.style.setProperty('--ink-y', y + 'px');
    target.style.setProperty('--ink-size', (2 * Math.hypot(bounds.width, bounds.height)) + 'px');
    target.toggleAttribute('data-ink', event.type === 'pointerenter');
  }
  root.addEventListener('pointerenter', ink, true);
  root.addEventListener('pointerleave', ink, true);
}
