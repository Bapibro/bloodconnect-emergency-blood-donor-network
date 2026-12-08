/**
 * Geospatial utilities: Haversine distance calculation, built-in city coordinates
 * (defaulting to Nagpur, Maharashtra, India), and verified public Nagpur blood bank directory.
 */

export const DEFAULT_CITY = 'Nagpur';
export const DEFAULT_COORDINATES = { lat: 21.1458, lng: 79.0882, label: 'Nagpur' };

export const CITY_COORDINATES = {
  nagpur: { lat: 21.1458, lng: 79.0882, label: 'Nagpur' },
  pune: { lat: 18.5204, lng: 73.8567, label: 'Pune' },
  mumbai: { lat: 19.076, lng: 72.8777, label: 'Mumbai' },
  bengaluru: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru' },
  bangalore: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru' },
  hyderabad: { lat: 17.385, lng: 78.4867, label: 'Hyderabad' },
  chennai: { lat: 13.0827, lng: 80.2707, label: 'Chennai' },
  kolkata: { lat: 22.5726, lng: 88.3639, label: 'Kolkata' },
  delhi: { lat: 28.6139, lng: 77.209, label: 'New Delhi' },
  'new delhi': { lat: 28.6139, lng: 77.209, label: 'New Delhi' },
  ahmedabad: { lat: 23.0225, lng: 72.5714, label: 'Ahmedabad' },
  jaipur: { lat: 26.9124, lng: 75.7873, label: 'Jaipur' },
  lucknow: { lat: 26.8467, lng: 80.9462, label: 'Lucknow' },
  chandigarh: { lat: 30.7333, lng: 76.7794, label: 'Chandigarh' },
  bhopal: { lat: 23.2599, lng: 77.4126, label: 'Bhopal' },
  indore: { lat: 22.7196, lng: 75.8577, label: 'Indore' },
  patna: { lat: 25.5941, lng: 85.1376, label: 'Patna' },
  kochi: { lat: 9.9312, lng: 76.2673, label: 'Kochi' },
  nashik: { lat: 19.9975, lng: 73.7898, label: 'Nashik' },
  aurangabad: { lat: 19.8762, lng: 75.3433, label: 'Chhatrapati Sambhajinagar' },
};

/**
 * Verified public directory references for major government blood banks in Nagpur, Maharashtra.
 * Live unit inventory is NOT simulated here; callers must contact the blood bank or check eRaktKosh.
 */
export const VERIFIED_NAGPUR_BLOOD_BANKS = [
  {
    id: 'nagpur-gmch',
    name: 'Model Blood Bank, Government Medical College & Hospital (GMCH) Nagpur',
    type: 'Government Medical College Blood Bank',
    address: 'Model Blood Bank, 2nd Floor, Hospital Building, GMCH, Hanuman Nagar, Nagpur, Maharashtra 440003',
    city: 'Nagpur',
    state: 'Maharashtra',
    phone: '0712-2744695',
    website: 'https://gmchnagpur.org',
    lat: 21.1549,
    lng: 79.0935,
    sourceLabel: 'Verified Public Directory (Official / eRaktKosh Reference)',
  },
  {
    id: 'nagpur-iggmc',
    name: 'Blood Bank, Indira Gandhi Government Medical College & Hospital (IGGMC / Mayo)',
    type: 'Government Medical College Blood Bank',
    address: 'Meyo Hospital Road, Central Avenue Road, Mominpura, Nagpur, Maharashtra 440018',
    city: 'Nagpur',
    state: 'Maharashtra',
    phone: '0712-2820134',
    website: 'https://iggmc.edu.in',
    lat: 21.1534,
    lng: 79.094,
    sourceLabel: 'Verified Public Directory (Official Institutional Reference)',
  },
  {
    id: 'nagpur-aiims',
    name: 'Department of Transfusion Medicine & Blood Bank, AIIMS Nagpur',
    type: 'Central Government Institute (AIIMS)',
    address: 'Plot No. 2, Sector 20, MIHAN, Nagpur, Maharashtra 441124',
    city: 'Nagpur',
    state: 'Maharashtra',
    phone: '9404044944',
    website: 'https://aiimsnagpur.edu.in',
    lat: 21.0359,
    lng: 79.0267,
    sourceLabel: 'Verified Public Directory (aiimsnagpur.edu.in Reference)',
  },
];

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

  // Default fallback center (Nagpur, Maharashtra, India) when no coordinates are supplied
  return { ...DEFAULT_COORDINATES, source: 'default' };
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
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}
