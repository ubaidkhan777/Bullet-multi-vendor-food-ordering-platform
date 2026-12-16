import { useState } from 'react';
import { fmt } from './api';
import { Photos, Lightbox } from './photos';

export const Stars = ({ value = 0, size = 15 }) => (
  <span className="stars" style={{ fontSize: size }} role="img" aria-label={`${value} out of 5`}><span className="s-off">★★★★★</span><span className="s-on" style={{ width: `${(value / 5) * 100}%` }}>★★★★★</span></span>);

export const StarInput = ({ value, onChange }) => (
  <span className="star-in" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map((n) => (
    <button type="button" key={n} role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={n <= value ? 'on' : ''} onClick={() => onChange(n)}>★</button>))}</span>);

// stars + comment + up to 3 optional photos
export function ReviewForm({ onSubmit }) {
  const [open, setOpen] = useState(false); const [rating, setRating] = useState(5); const [comment, setComment] = useState(''); const [photos, setPhotos] = useState([]); const [busy, setBusy] = useState(false);
  if (!open) return <button type="button" className="sm" onClick={() => setOpen(true)}>Rate &amp; review</button>;
  const submit = async () => { setBusy(true); try { await onSubmit({ rating, comment: comment.trim(), photos }); setOpen(false); setPhotos([]); } finally { setBusy(false); } };
  return (
    <div className="rv-form">
      <StarInput value={rating} onChange={setRating} />
      <textarea maxLength={400} rows={2} placeholder="How was it? (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <Photos value={photos} onChange={setPhotos} max={3} size={72} label="Add photos" maxPx={1280} />
      <div className="row"><button type="button" className="sm" disabled={busy} onClick={submit}>{busy ? 'Posting…' : 'Post review'}</button><button type="button" className="link" onClick={() => setOpen(false)}>cancel</button></div>
    </div>);
}

export function ReviewList({ reviews = [] }) {
  const [box, setBox] = useState(null);
  return (<>
    <div className="rv-list">{[...reviews].reverse().map((r, i) => (
      <div className="rv" key={i}><div className="between"><b>{r.userName}</b><Stars value={r.rating} size={14} /></div>
        {r.comment && <p>{r.comment}</p>}
        {r.photos?.length > 0 && <div className="rv-photos">{r.photos.map((p) => <button type="button" key={p} onClick={() => setBox(p)}><img src={p} alt="Customer photo" loading="lazy" /></button>)}</div>}
        <small className="muted">{fmt(r.createdAt)}</small></div>))}</div>
    <Lightbox src={box} onClose={() => setBox(null)} />
  </>);
}
