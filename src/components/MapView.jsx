import React from 'react';
import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents, Polygon, Polyline, Circle } from 'react-leaflet';
import L from 'leaflet';
import { BITUNG_CENTER, STATUS } from '../lib/constants';

const markerIcon = (color = '#d99b27', selected = false) => L.divIcon({
  className: 'custom-marker-wrap',
  html: `<div class="map-pin ${selected ? 'selected' : ''}" style="--pin:${color}"><span></span></div>`,
  iconSize: [28, 36], iconAnchor: [14, 34], popupAnchor: [0, -30]
});

function ClickHandler({ onPick, enabled }) {
  useMapEvents({ click(e) { if (enabled && onPick) onPick([e.latlng.lat, e.latlng.lng]); } });
  return null;
}
function GpsMarker({ position }) { return position ? <><Circle center={position} radius={Number(position.accuracy || 30)} pathOptions={{color:'#2878d0',fillColor:'#2878d0',fillOpacity:.08}}/><Circle center={[position.lat,position.lng]} radius={5} pathOptions={{color:'#fff',weight:3,fillColor:'#2878d0',fillOpacity:1}}/></> : null; }
function Recenter({ center }) { const map = useMap(); useEffect(() => { if (center) map.flyTo(center, Math.max(map.getZoom(), 15), { duration: .6 }); }, [center, map]); return null; }

export default function MapView({ reports = [], selected, onPick, pickMode = false, center, draftPoints = [], drawMode = false, gpsPosition = null }) {
  return <MapContainer center={BITUNG_CENTER} zoom={12} scrollWheelZoom className="map-canvas">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <ClickHandler onPick={onPick} enabled={pickMode || drawMode} /><Recenter center={center} /><GpsMarker position={gpsPosition} />
    {draftPoints.length > 1 && <Polyline positions={draftPoints} pathOptions={{color:'#16845b',weight:3,dashArray:'7 5'}} />}
    {draftPoints.length >= 3 && !drawMode && <Polygon positions={draftPoints} pathOptions={{color:'#16845b',weight:3,fillColor:'#27a879',fillOpacity:.22}} />}
    {draftPoints.map((pt,i)=><Marker key={`vertex-${i}`} position={pt} icon={markerIcon('#16845b',true)}><Popup>Titik {i+1}</Popup></Marker>)}
    {reports.filter(r => r.geometry?.type === 'Polygon' && r.geometry.coordinates?.[0]?.length >= 4).map(r => <Polygon key={`poly-${r.id}`} positions={r.geometry.coordinates[0].map(([lng,lat])=>[lat,lng])} pathOptions={{color:(STATUS[r.status]||STATUS.menunggu).color,weight:2,fillOpacity:.18}} />)}
    {reports.filter(r => Number.isFinite(Number(r.latitude)) && Number.isFinite(Number(r.longitude))).map(r => {
      const meta = STATUS[r.status] || STATUS.menunggu;
      return <Marker key={r.id || r.report_number} position={[Number(r.latitude), Number(r.longitude)]} icon={markerIcon(meta.color, selected === r.id)}>
        <Popup><div className="map-popup"><strong>{r.report_number || 'Laporan'}</strong><div>{r.title || r.category}</div><small>{r.district || 'Kota Bitung'}</small><span className={`status-pill ${meta.className}`}>{meta.label}</span></div></Popup>
      </Marker>;
    })}
    {selected && pickMode && <Marker position={selected} icon={markerIcon('#102b46', true)} />}
  </MapContainer>;
}
