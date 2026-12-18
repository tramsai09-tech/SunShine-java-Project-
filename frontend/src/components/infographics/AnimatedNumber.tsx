import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  mono = true,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  mono?: boolean;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(shouldReduceMotion ? value : 0);

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplay(value);
      return;
    }

    let frame = 0;
    const duration = 420;
    const start = performance.now();
    const from = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (value - from) * eased);
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, shouldReduceMotion]);

  const formatted = display.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className={mono ? 'font-mono-num' : 'tabular-nums'}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
