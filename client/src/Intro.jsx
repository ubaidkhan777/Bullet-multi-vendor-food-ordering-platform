import { useLayoutEffect, useRef, useState } from 'react';
import { gsap, lenis, reduced } from './motion';

// Portfolio-style loader: a huge counter and a bullet that rides the progress bar, then the curtain lifts.
export default function Intro() {
  const [done, setDone] = useState(() => reduced() || sessionStorage.getItem('intro') === '1'); const root = useRef();
  useLayoutEffect(() => {
    if (done) return undefined;
    lenis?.stop(); const cnt = { v: 0 };
    const ctx = gsap.context(() => {
      const num = root.current.querySelector('.ld-n');
      gsap.timeline({ onComplete: () => { sessionStorage.setItem('intro', '1'); lenis?.start(); setDone(true); } })
        .to(cnt, { v: 100, duration: 1.4, ease: 'power2.inOut', onUpdate: () => { num.textContent = Math.round(cnt.v); } })
        .to('.ld-bar b', { scaleX: 1, duration: 1.4, ease: 'power2.inOut' }, 0)
        .to('.ld-bullet', { left: '100%', duration: 1.4, ease: 'power2.inOut' }, 0)
        .to(root.current, { yPercent: -100, duration: 0.9, ease: 'power4.inOut' }, '+=0.1');
    }, root);
    return () => ctx.revert();
  }, [done]);
  if (done) return null;
  return (<div className="ld" ref={root}><img className="ld-logo" src="/bullet-logo-dark.png" alt="Bullet" /><span className="ld-n anton">0</span><span className="ld-t">Loading Bullet</span><div className="ld-bar"><b /><i className="ld-bullet" /></div></div>);
}
