import React from 'react';
import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents, Polygon, Polyline, Circle, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import { BITUNG_CENTER, STATUS } from '../lib/constants';

const markerIcon = (color = '#d99b27', selected = false) => L.divIcon({
  className: 'custom-marker-wrap',
  html: `<div class="map-pin ${selected ? 'selected' : ''}" style="--pin:${color}"><span></span></div>`,
  iconSize: [28, 36], iconAnchor: [14, 34], popupAnchor: [0, -30]
});

function SnapHandler({ onPick, enabled, points = [], onClose }) {
  const [preview, setPreview] = useState(null);
  const [snapTarget, setSnapTarget] = useState(null);
  const map = useMap();

  function nearestPoint(latlng) {
    const clickPx = map.latLngToContainerPoint(latlng);
    let nearest = null;
    let nearestDistance = 27;
    points.forEach((point, index) => {
      const pointPx = map.latLngToContainerPoint(point);
      const distance = clickPx.distanceTo(pointPx);
      if (distance <= nearestDistance) {
        nearestDistance = distance;
        nearest = { point, index };
      }
    });
    return nearest;
  }

  useMapEvents({
    mousemove(e) {
      if (!enabled || !points.length) { setPreview(null); setSnapTarget(null); return; }
      const nearest = nearestPoint(e.latlng);
      setSnapTarget(nearest?.point || null);
      setPreview(nearest?.point || [e.latlng.lat, e.latlng.lng]);
    },
    click(e) {
      if (!enabled || !onPick) return;
      const nearest = nearestPoint(e.latlng);
      if (nearest && nearest.index === 0 && points.length >= 3) {
        onClose?.();
        setPreview(null);
        setSnapTarget(null);
        return;
      }
      onPick(nearest ? [nearest.point[0], nearest.point[1]] : [e.latlng.lat, e.latlng.lng]);
      setPreview(null);
      setSnapTarget(null);
    }
  });

  return <>
    {enabled && points.length > 0 && preview && <Polyline positions={[points[points.length - 1], preview]} pathOptions={{color:snapTarget ? '#e39b27' : '#2878d0',weight:3,dashArray:'5 6'}} />}
    {enabled && snapTarget && <CircleMarker center={snapTarget} radius={13} pathOptions={{color:'#e39b27',weight:3,fillColor:'#fff',fillOpacity:.35}} />}
  </>;
}
function ResizeMap({ expanded }) { const map = useMap(); useEffect(() => { const frame = requestAnimationFrame(() => map.invalidateSize({ pan: false })); return () => cancelAnimationFrame(frame); }, [expanded, map]); return null; }
function GpsMarker({ position }) { return position ? <><Circle center={position} radius={Number(position.accuracy || 30)} pathOptions={{color:'#2878d0',fillColor:'#2878d0',fillOpacity:.08}}/><Circle center={[position.lat,position.lng]} radius={5} pathOptions={{color:'#fff',weight:3,fillColor:'#2878d0',fillOpacity:1}}/></> : null; }
function Recenter({ center }) { const map = useMap(); useEffect(() => { if (center) map.flyTo(center, Math.max(map.getZoom(), 18), { duration: .6 }); }, [center, map]); return null; }

export default function MapView({ reports = [], selected, onPick, pickMode = false, center, draftPoints = [], drawMode = false, gpsPosition = null, onClosePolygon, expanded = false }) {
  return <MapContainer center={BITUNG_CENTER} zoom={12} minZoom={3} maxZoom={22} scrollWheelZoom doubleClickZoom={false} className="map-canvas">
    <TileLayer maxNativeZoom={19} maxZoom={22} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <SnapHandler onPick={onPick} enabled={pickMode || drawMode} points={draftPoints} onClose={onClosePolygon} /><ResizeMap expanded={expanded} /><Recenter center={center} /><GpsMarker position={gpsPosition} />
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
