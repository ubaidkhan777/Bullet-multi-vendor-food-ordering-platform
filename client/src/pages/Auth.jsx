import { useState } from 'react';
import AddressPicker from '../AddressPicker';
import { useNavigate, Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useApp } from '../context';
import { Err } from '../components';

const homeFor = (r) => (r === 'admin' ? '/admin' : r === 'delivery' ? '/rider' : r.startsWith('vendor_') ? '/vendor' : '/');
const F = ({ label, ...p }) => <label>{label}<input {...p} /></label>;

export function Login() {
  const { login } = useApp(); const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState('');
  const submit = async (e) => { e.preventDefault(); try { const u = await login(f.email, f.password); nav(homeFor(u.role)); } catch (x) { setErr(errMsg(x)); } };
  return (
    <form className="card form" onSubmit={submit}><h2>Login</h2><Err msg={err} />
      <F label="Email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <F label="Password" type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      <button>Login</button><p className="muted">Customers, vendor staff, riders and admins all log in here. <Link to="/register">Create account</Link></p></form>
  );
}

export function Register() {
  const { register } = useApp(); const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', address: '', location: null, password: '' }); const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => { e.preventDefault(); try { await register(f); nav('/'); } catch (x) { setErr(errMsg(x)); } };
  return (
    <form className="card form" onSubmit={submit}><h2>Create customer account</h2><Err msg={err} />
      <F label="Name" required value={f.name} onChange={set('name')} /><F label="Email" type="email" required value={f.email} onChange={set('email')} />
      <F label="Phone" value={f.phone} onChange={set('phone')} />
      <AddressPicker title="Default delivery location" hint="Drop a pin or use your location. We fill in the address and reuse it at checkout." address={f.address} location={f.location} onChange={(p) => setF((s) => ({ ...s, ...p }))} />
      <F label="Password (min 6)" type="password" minLength={6} required value={f.password} onChange={set('password')} /><button>Sign up</button></form>
  );
}

export function VendorRegister() {
  const nav = useNavigate(); const { notify } = useApp();
  const [v, setV] = useState({ name: '', type: 'cafe', description: '', address: '', phone: '' });
  const [o, setO] = useState({ name: '', email: '', password: '' }); const [err, setErr] = useState('');
  const submit = async (e) => { e.preventDefault(); try { await api.post('/vendors/register', { vendor: v, owner: o }); notify('Registered! Wait for admin approval, then log in.'); nav('/login'); } catch (x) { setErr(errMsg(x)); } };
  return (
    <form className="card form wide" onSubmit={submit}><h2>Register your café / restaurant</h2><Err msg={err} />
      <h3>Vendor</h3>
      <F label="Name" required value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
      <label>Type<select value={v.type} onChange={(e) => setV({ ...v, type: e.target.value })}><option value="cafe">Café</option><option value="restaurant">Restaurant</option></select></label>
      <F label="Description" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      <F label="Address" value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} />
      <F label="Phone" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
      <h3>Owner account</h3>
      <F label="Your name" required value={o.name} onChange={(e) => setO({ ...o, name: e.target.value })} />
      <F label="Email" type="email" required value={o.email} onChange={(e) => setO({ ...o, email: e.target.value })} />
      <F label="Password" type="password" minLength={6} required value={o.password} onChange={(e) => setO({ ...o, password: e.target.value })} />
      <button>Submit for approval</button></form>
  );
}
