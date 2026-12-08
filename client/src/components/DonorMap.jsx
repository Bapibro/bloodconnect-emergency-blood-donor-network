import { useEffect, useRef } from 'react';
import L from 'leaflet';

/**
 * Interactive OpenStreetMap view via Leaflet.
 * Uses vector circleMarkers so no external marker PNG assets can 404.
 */
export default function DonorMap({
  center = [21.1458, 79.0882],
  zoom = 12,
  markers = [],
  heightClass = 'h-80',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerGroupRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const validCoords = [];

    for (const m of markers) {
      if (!Number.isFinite(m.lat) || !Number.isFinite(m.lng)) continue;
      validCoords.push([m.lat, m.lng]);

      const color =
        m.type === 'request'
          ? '#D62839'
          : m.type === 'facility'
          ? '#2563EB'
          : m.type === 'origin'
          ? '#172033'
          : '#16A36A';

      const circle = L.circleMarker([m.lat, m.lng], {
        radius: m.type === 'request' ? 10 : 8,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.9,
      });

      if (m.popupHtml) {
        circle.bindPopup(m.popupHtml);
      }
      circle.addTo(layer);
    }

    if (validCoords.length > 0) {
      const bounds = L.latLngBounds(validCoords);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    } else if (center && Number.isFinite(center[0]) && Number.isFinite(center[1])) {
      map.setView(center, zoom);
    }
  }, [markers, center, zoom]);

  return (
    <div
      ref={containerRef}
      className={`relative z-0 isolate w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 ${heightClass}`}
    />
  );
}
