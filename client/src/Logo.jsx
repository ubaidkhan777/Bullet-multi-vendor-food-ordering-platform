import { FoodPic, picFor } from './pics';
// Bullet brand: the supplied logo mark + italic wordmark
export function LogoMark({ size = 40 }) {
  return <img className="logo-mark" src="/bullet-icon.png" width={size} height={size} alt="Bullet logo" draggable="false" />;
}
export const Brand = ({ size }) => <span className="brand-wrap"><LogoMark size={size} /><span className="brand-text">Bullet</span></span>;

// vendor "logo": gradient avatar with emoji + first letter
const GRADS = [['#FF6A13', '#FF8A3D'], ['#FFD166', '#FFB347'], ['#FF8A3D', '#FFD166']];
export const gradFor = (s = '') => GRADS[([...s].reduce((a, c) => a + c.charCodeAt(0), 0) + s.length) % 3];
export function VendorLogo({ vendor, size = 64 }) {
  if (vendor.logo) return <img className="vlogo vimg" src={vendor.logo} alt={`${vendor.name} logo`} width={size} height={size} style={{ width: size, height: size }} />;
  const [a, b] = gradFor(vendor.name);
  return (
    <div className="vlogo" style={{ width: size, height: size, background: `linear-gradient(135deg,${a},${b})`, fontSize: size * 0.42 }}>
      <span><FoodPic kind={vendor.type === 'cafe' ? 'coffee' : 'burger'} size={size * 0.5} /></span><b>{vendor.name?.[0]}</b>
    </div>
  );
}

export function Cover({ vendor, height = 150 }) {
  if (vendor.cover) return <div className="cover has-img" style={{ height }}><img src={vendor.cover} alt="" loading="lazy" /></div>;
  const v = ([...(vendor.name || '')].reduce((a, c) => a + c.charCodeAt(0), 0) + (vendor.name || '').length) % 3;
  const k = vendor.type === 'cafe' ? ['coffee', 'donut', 'fries'] : ['burger', 'pizza', 'salad'];
  return (
    <div className="cover" data-v={v} style={{ height }}>
      <span className="cv e1"><FoodPic kind={k[0]} size={height * 0.62} /></span><span className="cv e2"><FoodPic kind={k[1]} size={height * 0.4} /></span><span className="cv e3"><FoodPic kind={k[2]} size={height * 0.5} /></span>
    </div>
  );
}
