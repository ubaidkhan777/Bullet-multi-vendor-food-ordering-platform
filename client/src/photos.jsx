import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { uploadImage } from './upload';
import { errMsg } from './api';
import { useApp } from './context';

// Picture picker: click or drag & drop, previews, remove. max=1 behaves as "replace" (logo, dish photo).
export function Photos({ value = [], onChange, max = 1, label = 'Add photo', wide, maxPx, size = 92 }) {
  const { notify } = useApp(); const input = useRef(); const [busy, setBusy] = useState(0); const [over, setOver] = useState(false);
  const replace = max === 1; const w = wide ? Math.round(size * 2.2) : size;
  const add = async (files) => {
    const list = [...files].filter((f) => f.type.startsWith('image/')).slice(0, replace ? 1 : max - value.length);
    if (!list.length) return;
    setBusy(list.length); const urls = [];
    for (const f of list) { try { urls.push(await uploadImage(f, maxPx)); } catch (e) { notify(errMsg(e), 'err'); } setBusy((b) => b - 1); }
    if (urls.length) onChange(replace ? urls : [...value, ...urls]);
  };
  return (
    <div className="photos">
      {value.map((u) => (
        <div className={`ph ${replace ? 'swap' : ''}`} key={u} style={{ width: w, height: size }} onClick={replace ? () => input.current.click() : undefined}>
          <img src={u} alt="" />{replace && <span className="chg">Change</span>}
          <button type="button" className="x" aria-label="Remove picture" onClick={(e) => { e.stopPropagation(); onChange(value.filter((x) => x !== u)); }}>✕</button></div>))}
      {Array.from({ length: busy }).map((_, i) => <div className="ph busy" key={`b${i}`} style={{ width: w, height: size }}><i className="spin" /></div>)}
      {value.length + busy < max && (
        <button type="button" className={`ph ph-add ${over ? 'over' : ''}`} style={{ width: w, height: size }} onClick={() => input.current.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}>
          <b>＋</b><small>{label}</small></button>)}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple={max > 1} hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
    </div>
  );
}

export function Lightbox({ src, onClose }) {
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  if (!src) return null;
  // portal to <body>: a transformed ancestor (hovered cards) would otherwise trap position:fixed
  return createPortal(<div className="lightbox" role="dialog" aria-modal="true" onClick={onClose}><img src={src} alt="Customer photo" onClick={(e) => e.stopPropagation()} /><button type="button" className="x" aria-label="Close" onClick={onClose}>✕</button></div>, document.body);
}
