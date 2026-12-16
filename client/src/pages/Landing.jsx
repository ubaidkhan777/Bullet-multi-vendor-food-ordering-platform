import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FoodPic } from '../pics';
import { Reveal, useLoad } from '../components';
import api from '../api';
import { gsap, lenis, reduced } from '../motion';

const KINDS = ['pizza', 'burger', 'coffee', 'fries', 'donut', 'salad'];

// Every photo spot on the public site (hero, category buttons, promo cards).
// For each spot: 1) the picture the admin uploaded under Admin > Site photos,
// 2) otherwise a real dish photo uploaded by a vendor (a café photo for the Cafés button, and so on),
// 3) otherwise an illustration.
export function useSitePhotos(dishes) {
  const site = useLoad(async () => (await api.get('/site-photos')).data, []).data || {};
  const pool = (dishes || []).filter((d) => d.image); const used = new Set();
  const take = (want) => {
    const d = pool.find((x) => !used.has(x._id) && (!want || x.vendorType === want)) || pool.find((x) => !want || x.vendorType === want) || pool.find((x) => !used.has(x._id)) || pool[0];
    if (!d) return null; used.add(d._id); return { src: d.image, label: d.name, sub: d.vendorName, to: `/vendors/${d.vendorId}` };
  };
  const slot = (name, kind, want) => (site[name] ? { src: site[name], kind } : { ...(take(want) || {}), kind });
  // the small buttons and promo cards sit together, so they pick first and get different photos; the hero takes what is left
  const cat = { '': slot('cat-all', 'burger'), cafe: slot('cat-cafes', 'coffee', 'cafe'), restaurant: slot('cat-restaurants', 'pizza', 'restaurant') };
  const promo = [slot('promo-order', 'burger'), slot('promo-schedule', 'donut'), slot('promo-train', 'fries')];
  return { hero: KINDS.map((k, i) => slot(`hero-${i + 1}`, k)), promo, cat };
}

function Tile({ p, i }) {
  const body = (<span className="lh-in">
    {p.src ? <img src={p.src} alt={p.label || 'Dish'} draggable="false" /> : <span className="lh-art"><FoodPic kind={p.kind} size={92} /></span>}
    {p.label && <figcaption><b>{p.label}</b><small>{p.sub}</small></figcaption>}</span>);
  return <figure className={`lh-pic p${i + 1}`} data-d={[0.5, 0.9, 0.7, 1, 0.6, 0.8][i]}>{p.to ? <Link to={p.to}>{body}</Link> : body}</figure>;
}

export function Hero({ photos }) {
  const root = useRef();
  useLayoutEffect(() => {
    if (reduced()) return undefined;
    const wait = sessionStorage.getItem('intro') === '1' ? 0 : 2;   // start as the loader curtain lifts
    const ctx = gsap.context(() => {
      const disp = document.getElementById('disp'); const turb = document.getElementById('turb'); const w = { s: 0 }; let drift;
      const setS = () => disp.setAttribute('scale', w.s);
      const tl = gsap.timeline({ delay: wait, defaults: { ease: 'power3.out' } });
      tl.fromTo('.lh-shot', { x: () => -innerWidth * 0.35, opacity: 1 }, { x: () => innerWidth * 1.15, duration: 0.85, ease: 'power3.in' }, 0)
        .from('.lh-h1,.lh-h2,.lh-sub,.lh-cta', { y: 80, opacity: 0, duration: 1, stagger: 0.12 }, 0.25)
        .from('.lh-pic', { scale: 0.6, opacity: 0, y: 70, rotate: (i) => (i % 2 ? 9 : -9), duration: 1, stagger: 0.09 }, 0.5)
        .from('.lh-badge', { scale: 0, rotate: -90, duration: 0.9, ease: 'back.out(1.6)' }, 1)
        .fromTo(w, { s: 0 }, { s: 60, duration: 0.7, yoyo: true, repeat: 1, ease: 'sine.inOut', onUpdate: setS }, 1.1);
      // the headline ripples under the pointer (same effect as the portfolio)
      const h = document.getElementById('wavy');
      const enter = () => { gsap.to(w, { s: 55, duration: 0.6, onUpdate: setS }); drift = gsap.to({ f: 0 }, { f: 1, duration: 3, repeat: -1, ease: 'none', onUpdate() { turb.setAttribute('baseFrequency', `${0.012 + Math.sin(this.progress() * 6.28) * 0.004} 0.035`); } }); };
      const leave = () => { gsap.to(w, { s: 0, duration: 0.8, onUpdate: setS }); drift?.kill(); };
      h.addEventListener('mouseenter', enter); h.addEventListener('mouseleave', leave);
      // photos drift with the pointer and rise at different speeds on scroll
      const pics = gsap.utils.toArray('.lh-pic').map((el) => ({ x: gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3' }), y: gsap.quickTo(el, 'y', { duration: 0.9, ease: 'power3' }), d: +el.dataset.d }));
      const mv = (e) => { const nx = e.clientX / innerWidth - 0.5; const ny = e.clientY / innerHeight - 0.5; pics.forEach((p) => { p.x(nx * p.d * 70); p.y(ny * p.d * 50); }); };
      addEventListener('pointermove', mv);
      gsap.to('.lh-pic', { yPercent: (i) => -12 - (i % 3) * 7, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.lh-copy', { yPercent: -10, opacity: 0.35, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } });
      return () => { removeEventListener('pointermove', mv); h.removeEventListener('mouseenter', enter); h.removeEventListener('mouseleave', leave); drift?.kill(); };
    }, root);
    return () => ctx.revert();
  }, []);
  const go = () => (lenis ? lenis.scrollTo('#vendors', { offset: -90, duration: 1.6 }) : document.getElementById('vendors')?.scrollIntoView({ behavior: 'smooth' }));
  return (
    <header className="lhero" ref={root} id="top">
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><filter id="wave" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence id="turb" type="fractalNoise" baseFrequency="0.012 0.035" numOctaves="2" seed="3" result="n" /><feDisplacementMap id="disp" in="SourceGraphic" in2="n" scale="0" /></filter></svg>
      <div className="lh-shot" aria-hidden="true"><svg viewBox="0 0 300 26" preserveAspectRatio="none"><defs><linearGradient id="trail" x1="0" x2="1"><stop offset="0" stopColor="#c9b06b" stopOpacity="0" /><stop offset="1" stopColor="#c9b06b" /></linearGradient></defs><rect x="0" y="10" width="230" height="6" rx="3" fill="url(#trail)" /><path d="M215 2h46q39 0 39 11t-39 11h-46z" fill="#0b0b0b" /><path d="M262 2q38 0 38 11t-38 11z" fill="#c9b06b" /></svg></div>
      <div className="lh-photos">{photos.map((p, i) => <Tile key={i} p={p} i={i} />)}</div>
      <div className="lh-copy">
        <h1 className="lh-h1 anton" id="wavy">Hot food</h1>
        <h2 className="lh-h2 anton">at <span className="gd">bullet</span> speed</h2>
        <div className="lh-sub"><span><i>01</i>One cart</span><span><i>02</i>Live tracking</span><span><i>03</i>Bullet Train</span></div>
        <div className="lh-cta"><button type="button" className="pbtn ink" data-magnet onClick={go}>Start ordering</button><Link className="pbtn line" to="/bullet-train" data-magnet>Ride the Bullet Train</Link></div>
      </div>
      <div className="lh-tag">Many kitchens. One cart. One rider. One doorstep.</div>
      <div className="lh-badge" aria-hidden="true"><svg viewBox="0 0 120 120"><defs><path id="circ" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" /></defs><text><textPath href="#circ" textLength="272" lengthAdjust="spacing">ORDER • TRACK • ENJOY • FAST FOOD • </textPath></text></svg></div>
    </header>);
}

const WORDS = ['Order', 'Track', 'Enjoy', 'Hot food', 'Bullet speed', 'One cart', 'Many kitchens'];
export const Marquee = () => (
  <div className="marquee" aria-hidden="true"><div className="mq">{[0, 1].map((n) => <span key={n}>{WORDS.map((w) => <span key={w}>{w}<i /></span>)}</span>)}</div></div>);

const STEPS = [
  ['01', 'Order', 'Fill one cart from as many cafés and restaurants as you like. Pre-order for later, or go now.', ['One cart', 'Many vendors', 'Pre-order'], '#f1e9dc', '#0b0b0b'],
  ['02', 'Track', 'Every kitchen prepares its part, a rider is assigned automatically, and you watch them arrive on a live map.', ['Live map', 'Rider assigned', 'Real-time status'], '#c9b06b', '#0b0b0b'],
  ['03', 'Enjoy', 'One delivery, one doorstep, still hot. Ride a Bullet Train with friends and share the delivery fee.', ['Hot at your door', 'Bullet Train', 'Review with photos'], '#1a1a19', '#f4f1ea'],
];
// portfolio-style stacked cards: each one sticks and the next slides over it
export function HowItWorks({ photos }) {
  return (
    <section className="stack">
      <Reveal className="label anton"><span>How Bullet works</span></Reveal>
      <div className="scards">{STEPS.map(([n, t, d, chips, bg, fg], i) => { const p = photos[(i * 2 + 1) % 6] || {}; return (
        <article key={n} className="scard" style={{ '--i': i, background: bg, color: fg }}>
          <div><div className="n">{n} / Step</div><h3 className="anton">{t}</h3><p>{d}</p><div className="chips">{chips.map((c) => <i key={c}>{c}</i>)}</div></div>
          <div className="sc-art">{p.src ? <img src={p.src} alt="" loading="lazy" /> : <FoodPic kind={p.kind || KINDS[i]} size={200} />}<span className="sc-num anton">{n}</span></div>
        </article>); })}</div>
    </section>);
}
