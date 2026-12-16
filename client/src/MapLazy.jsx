import { lazy, Suspense } from 'react';

// Leaflet is loaded only on screens that show a map
const View = lazy(() => import('./Map').then((m) => ({ default: m.MapView })));
const Picker = lazy(() => import('./Map').then((m) => ({ default: m.LocationPicker })));
const Fallback = ({ height = 240 }) => <div className="map skel" style={{ height }} />;
export const MapView = (p) => <Suspense fallback={<Fallback height={p.height}/>}><View {...p} /></Suspense>;
export const LocationPicker = (p) => <Suspense fallback={<Fallback height={p.height}/>}><Picker {...p} /></Suspense>;
