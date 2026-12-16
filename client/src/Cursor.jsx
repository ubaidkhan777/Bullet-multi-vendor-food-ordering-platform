import { useEffect, useRef } from 'react';
import { gsap, reduced } from './motion';

// Portfolio dot cursor (mouse devices only): inverts what it floats over and grows on links and buttons
export default function Cursor() {
  const ref = useRef();
  useEffect(() => {
    if (!matchMedia('(hover:hover) and (pointer:fine)').matches || reduced()) return undefined;
    const dot = ref.current; dot.style.display = 'block';
    const qx = gsap.quickTo(dot, 'x', { duration: 0.2 }); const qy = gsap.quickTo(dot, 'y', { duration: 0.2 }); let big = false;
    const mv = (e) => { dot.style.opacity = '1'; qx(e.clientX - 7); qy(e.clientY - 7); const b = !!e.target.closest?.('a,button,[role=button],label,select,input,textarea'); if (b !== big) { big = b; gsap.to(dot, { scale: b ? 3 : 1, duration: 0.25 }); } };
    addEventListener('mousemove', mv); return () => removeEventListener('mousemove', mv);
  }, []);
  return <div id="dot" ref={ref} aria-hidden="true" />;
}
