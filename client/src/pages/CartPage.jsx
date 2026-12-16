import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api, { money, errMsg } from '../api';
import { useApp } from '../context';
import { Err, Empty } from '../components';
import AddressPicker from '../AddressPicker';

const localInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export default function CartPage() {
  const { user, cart, setQty, removeItem, loadCart, notify, updateUser } = useApp(); const nav = useNavigate();
  const [type, setType] = useState('instant'); const [fulfil, setFulfil] = useState('delivery');
  const [when, setWhen] = useState(localInput(new Date(Date.now() + 60 * 60000)));
  const [address, setAddress] = useState(user.address || ''); const [pay, setPay] = useState('cash'); const [notes, setNotes] = useState(''); const [loc, setLoc] = useState(user.location || null); const [save, setSave] = useState(!user.location); const [err, setErr] = useState('');
  const byVendor = cart.items.reduce((a, i) => ({ ...a, [i.vendorName]: [...(a[i.vendorName] || []), i] }), {});
  const subtotal = cart.items.reduce((s, i) => s + i.price * i.quantity, 0);
  const canPickup = Object.keys(byVendor).length === 1;                       // one counter at a time
  const pickup = type === 'preorder' && fulfil === 'pickup' && canPickup;
  const FEE = pickup ? 0 : 150;

  const checkout = async () => {
    try {
      const { data } = await api.post('/orders/checkout', { type, fulfilment: pickup ? 'pickup' : 'delivery', clearingTime: type === 'preorder' ? new Date(when).toISOString() : undefined, deliveryAddress: pickup ? undefined : address, deliveryLocation: pickup ? undefined : loc || undefined, paymentMethod: pay, notes });
      if (!pickup && save && loc) api.patch('/auth/me', { address, location: loc }).then((r) => updateUser(r.data.user)).catch(() => {});   // remember it as the default
      await loadCart(); notify('Order placed!'); nav(`/orders/${data._id}`);
    } catch (e) { setErr(errMsg(e)); }
  };
  if (!cart.items.length) return <Empty>Your cart is empty. <Link to="/">Browse vendors</Link></Empty>;
  return (
    <>
      <h1>Your cart</h1>
      <div className="split">
        <div>{Object.entries(byVendor).map(([vendor, items]) => (
          <div className="card" key={vendor}><h3>{vendor}</h3>
            {items.map((i) => (
              <div className="between line" key={i.menuItemId}><span>{i.name}</span>
                <span><button className="sm" onClick={() => setQty(i.menuItemId, i.quantity - 1)}>−</button> {i.quantity} <button className="sm" onClick={() => setQty(i.menuItemId, i.quantity + 1)}>+</button></span>
                <span>{money(i.price * i.quantity)}</span><button className="link" onClick={() => removeItem(i.menuItemId)}>remove</button></div>))}
          </div>))}</div>
        <div className="card form"><h3>{pickup ? 'Checkout — pick up at the counter' : 'Checkout — one order, one delivery'}</h3><Err msg={err} />
          <label>Order type<select value={type} onChange={(e) => setType(e.target.value)}><option value="instant">Instant</option><option value="preorder">Pre-order (cleared at a set time)</option></select></label>
          {type === 'preorder' && <label>Clearing time<input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></label>}
          {type === 'preorder' && <div className="field"><span className="lbl">How do you want it?</span>
            <div className="seg" role="radiogroup" aria-label="Delivery or pickup">
              <button type="button" role="radio" aria-checked={!pickup} className={!pickup ? 'on' : ''} onClick={() => setFulfil('delivery')}>Delivery</button>
              <button type="button" role="radio" aria-checked={pickup} className={pickup ? 'on' : ''} disabled={!canPickup} onClick={() => setFulfil('pickup')}>Pickup</button></div>
            {!canPickup && <small className="muted">Pickup works with one restaurant at a time. Your cart has {Object.keys(byVendor).length}.</small>}</div>}
          {pickup && <p className="muted">You collect it at <b>{Object.keys(byVendor)[0]}</b> at the clearing time. No rider and no delivery fee.</p>}
          {!pickup && <AddressPicker title="Delivery location" required address={address} location={loc} onChange={(p) => { if ('address' in p) setAddress(p.address); if ('location' in p) setLoc(p.location); }} />}
          {!pickup && loc && <label className="check"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} /> Save this as my default delivery location</label>}
          <label>Payment<select value={pay} onChange={(e) => setPay(e.target.value)}><option value="cash">{pickup ? 'Pay at the counter' : 'Cash on delivery'}</option><option value="card">Card</option><option value="wallet">Wallet</option></select></label>
          <label>Notes<input value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          <div className="between"><span>Subtotal</span><span>{money(subtotal)}</span></div>
          <div className="between"><span>{pickup ? 'Pickup (no delivery fee)' : 'Delivery (single rider)'}</span><span>{money(FEE)}</span></div>
          <div className="between"><b>Total</b><b>{money(subtotal + FEE)}</b></div>
          <button onClick={checkout}>Place order</button>
          <p className="muted">Friends ordering too? Use <Link to="/bullet-train">Bullet Train</Link> for discounted group delivery.</p></div>
      </div>
    </>
  );
}
