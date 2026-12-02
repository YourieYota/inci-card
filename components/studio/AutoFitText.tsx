'use client';

import React, { useLayoutEffect, useRef } from 'react';

// Text box that, when `fit` is on, stays on one line and shrinks its font
// below the configured size until the text fits the box width.
export default function AutoFitText({ fit, style, className, children }: {
  fit?: boolean;
  style: React.CSSProperties;
  className?: string;
  children: React.ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  // No deps: re-measure after every render (text, size, box width can all change).
  useLayoutEffect(() => {
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return;
    const fitNow = () => {
      box.style.fontSize = String(style.fontSize ?? '');
      if (!fit) return;
      const max = parseFloat(getComputedStyle(box).fontSize);
      let size = max;
      // letter-spacing doesn't scale with font size, so refine a few times.
      for (let i = 0; i < 4 && text.offsetWidth > box.clientWidth && size > 4; i++) {
        size = Math.max(4, size * (box.clientWidth / text.offsetWidth) - 0.1);
        box.style.fontSize = `${size}px`;
      }
    };
    fitNow();
    if (fit) document.fonts?.ready.then(fitNow);
  });

  return (
    <div ref={boxRef} className={className} style={fit ? { ...style, whiteSpace: 'nowrap' } : style}>
      <span ref={textRef} style={fit ? { whiteSpace: 'nowrap' } : undefined}>{children}</span>
    </div>
  );
}
