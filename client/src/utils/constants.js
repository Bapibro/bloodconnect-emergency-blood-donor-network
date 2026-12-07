export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const COMPONENT_OPTIONS = [
  { value: 'rbc', label: 'Red Blood Cells (RBC)' },
  { value: 'whole_blood', label: 'Whole Blood' },
  { value: 'plasma', label: 'Plasma (FFP)' },
  { value: 'platelets', label: 'Platelets' },
];

export const COMPONENT_LABEL_MAP = {
  rbc: 'Red Blood Cells (RBC)',
  whole_blood: 'Whole Blood',
  plasma: 'Plasma (FFP)',
  platelets: 'Platelets',
};

export const URGENCY_STYLES = {
  critical: {
    label: 'Critical',
    badge: 'bg-red-100 text-red-800 border border-red-200',
    dot: 'bg-red-600',
  },
  urgent: {
    label: 'Urgent',
    badge: 'bg-amber-100 text-amber-800 border border-amber-200',
    dot: 'bg-amber-500',
  },
  standard: {
    label: 'Standard',
    badge: 'bg-slate-100 text-slate-700 border border-slate-200',
    dot: 'bg-slate-500',
  },
};

export const STATUS_STYLES = {
  Pending: 'bg-slate-100 text-slate-700 border border-slate-200',
  'Matching Donors': 'bg-blue-50 text-blue-700 border border-blue-200',
  'Donor Responded': 'bg-amber-50 text-amber-800 border border-amber-200',
  Fulfilled: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Cancelled: 'bg-slate-100 text-slate-500 border border-slate-200',
  Expired: 'bg-red-50 text-red-700 border border-red-200',
};

export const CITIES = [
  { name: 'New Delhi', lat: 28.6139, lng: 77.209 },
  { name: 'Mumbai', lat: 19.076, lng: 72.8777 },
  { name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { name: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  { name: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { name: 'Kolkata', lat: 22.5726, lng: 88.3639 },
  { name: 'Pune', lat: 18.5204, lng: 73.8567 },
  { name: 'Noida', lat: 28.5355, lng: 77.391 },
  { name: 'Gurugram', lat: 28.4595, lng: 77.0266 },
  { name: 'Jaipur', lat: 26.9124, lng: 75.7873 },
];

export function formatDate(dateVal) {
  if (!dateVal) return '—';
  return new Date(dateVal).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateVal) {
  if (!dateVal) return '—';
  return new Date(dateVal).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
