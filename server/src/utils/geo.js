/**
 * Geospatial utilities: Haversine distance calculation & built-in city coordinates
 * so location matching works cleanly without paid third-party geocoding keys.
 */

export const CITY_COORDINATES = {
  delhi: { lat: 28.6139, lng: 77.209, label: 'New Delhi' },
  'new delhi': { lat: 28.6139, lng: 77.209, label: 'New Delhi' },
  mumbai: { lat: 19.076, lng: 72.8777, label: 'Mumbai' },
  bengaluru: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru' },
  bangalore: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru' },
  hyderabad: { lat: 17.385, lng: 78.4867, label: 'Hyderabad' },
  chennai: { lat: 13.0827, lng: 80.2707, label: 'Chennai' },
  kolkata: { lat: 22.5726, lng: 88.3639, label: 'Kolkata' },
  pune: { lat: 18.5204, lng: 73.8567, label: 'Pune' },
  ahmedabad: { lat: 23.0225, lng: 72.5714, label: 'Ahmedabad' },
  jaipur: { lat: 26.9124, lng: 75.7873, label: 'Jaipur' },
  lucknow: { lat: 26.8467, lng: 80.9462, label: 'Lucknow' },
  chandigarh: { lat: 30.7333, lng: 76.7794, label: 'Chandigarh' },
  noida: { lat: 28.5355, lng: 77.391, label: 'Noida' },
  gurugram: { lat: 28.4595, lng: 77.0266, label: 'Gurugram' },
  gurgaon: { lat: 28.4595, lng: 77.0266, label: 'Gurugram' },
  bhopal: { lat: 23.2599, lng: 77.4126, label: 'Bhopal' },
  indore: { lat: 22.7196, lng: 75.8577, label: 'Indore' },
  patna: { lat: 25.5941, lng: 85.1376, label: 'Patna' },
  kochi: { lat: 9.9312, lng: 76.2673, label: 'Kochi' },
};

export function resolveCoordinates({ lat, lng, city }) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (
    Number.isFinite(numLat) &&
    Number.isFinite(numLng) &&
    numLat >= -90 &&
    numLat <= 90 &&
    numLng >= -180 &&
    numLng <= 180 &&
    (numLat !== 0 || numLng !== 0)
  ) {
    return { lat: numLat, lng: numLng, source: 'explicit' };
  }

  if (city) {
    const key = String(city).trim().toLowerCase();
    if (CITY_COORDINATES[key]) {
      return { ...CITY_COORDINATES[key], source: 'city_lookup' };
    }
  }

  // Default fallback center (New Delhi) when no coordinates are supplied
  return { lat: 28.6139, lng: 77.209, source: 'default' };
}

export function toGeoPoint({ lat, lng, city }) {
  const resolved = resolveCoordinates({ lat, lng, city });
  return {
    type: 'Point',
    coordinates: [resolved.lng, resolved.lat],
  };
}

export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return null;
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}
