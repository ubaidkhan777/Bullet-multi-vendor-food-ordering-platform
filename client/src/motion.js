// Motion core — mirrors the Kairo stack: Lenis smooth scroll + GSAP ScrollTrigger, driven by one ticker.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
export { gsap, ScrollTrigger };
export const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export let lenis = null;

export function initMotion() {
  if (lenis) return () => {};
  const html = document.documentElement; html.classList.add('lenis');
  lenis = new Lenis({ lerp: 0.1, smoothWheel: !reduced(), wheelMultiplier: 1 });
  lenis.on('scroll', ScrollTrigger.update);
  const tick = (t) => lenis.raf(t * 1000);
  gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);

  // nav hides on scroll down, returns on scroll up
  const nav = () => document.querySelector('.nav');
  lenis.on('scroll', ({ scroll, direction }) => { nav()?.classList.toggle('hide', scroll > 220 && direction === 1); nav()?.classList.toggle('solid', scroll > 20); });

  // keep trigger positions right when content loads/changes height
  let rf; const ro = new ResizeObserver(() => { clearTimeout(rf); rf = setTimeout(() => { lenis.resize(); ScrollTrigger.refresh(); }, 120); });
  ro.observe(document.body);

  // magnetic buttons (mouse only)
  const move = (e) => {
    if (e.pointerType !== 'mouse' || reduced()) return;
    const t = e.target.closest?.('[data-magnet]');
    document.querySelectorAll('[data-magnet].pulled').forEach((el) => { if (el !== t) { el.classList.remove('pulled'); gsap.to(el, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1,.45)' }); } });
    if (t) { const r = t.getBoundingClientRect(); t.classList.add('pulled'); gsap.to(t, { x: (e.clientX - r.left - r.width / 2) * 0.22, y: (e.clientY - r.top - r.height / 2) * 0.3, duration: 0.45, ease: 'power3.out' }); }
  };
  document.addEventListener('pointermove', move);
  return () => { document.removeEventListener('pointermove', move); ro.disconnect(); gsap.ticker.remove(tick); lenis.destroy(); lenis = null; };
}
