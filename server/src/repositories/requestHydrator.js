import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import { serializeBloodRequest, serializeResponse } from '../db/serializers.js';

/**
 * Hydrates BloodRequest rows with normalized request_responses, donor user info,
 * hospitalRef, and requester info in batch queries (no N+1).
 */
export async function hydrateBloodRequests(requestRows = [], { includeRequester = false } = {}) {
  if (!requestRows.length) return [];
  const supabase = getSupabase();

  const requestIds = requestRows.map((r) => r.id);
  const hospitalIds = Array.from(new Set(requestRows.map((r) => r.hospital_id).filter(Boolean)));
  const requesterIds = includeRequester
    ? Array.from(new Set(requestRows.map((r) => r.requester_id).filter(Boolean)))
    : [];

  const [{ data: responseRows, error: respErr }, hospResult, reqResult] = await Promise.all([
    supabase
      .from('request_responses')
      .select('*')
      .in('request_id', requestIds)
      .order('responded_at', { ascending: false }),
    hospitalIds.length
      ? supabase
          .from('hospitals')
          .select('id, hospital_name, verification_status, emergency_desk_phone')
          .in('id', hospitalIds)
      : Promise.resolve({ data: [], error: null }),
    requesterIds.length
      ? supabase.from('users').select('id, name, role, email').in('id', requesterIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  throwIfDbError(respErr);
  throwIfDbError(hospResult.error);
  throwIfDbError(reqResult.error);

  const donorIds = Array.from(new Set((responseRows || []).map((r) => r.donor_id)));
  let donorUserMap = {};
  if (donorIds.length) {
    const { data: donorUsers, error: duErr } = await supabase
      .from('users')
      .select('id, name, email, phone')
      .in('id', donorIds);
    throwIfDbError(duErr);
    donorUserMap = Object.fromEntries((donorUsers || []).map((u) => [u.id, u]));
  }

  const hospitalMap = Object.fromEntries((hospResult.data || []).map((h) => [h.id, h]));
  const requesterMap = Object.fromEntries((reqResult.data || []).map((u) => [u.id, u]));

  const responsesByReq = {};
  for (const resp of responseRows || []) {
    if (!responsesByReq[resp.request_id]) responsesByReq[resp.request_id] = [];
    responsesByReq[resp.request_id].push(
      serializeResponse(resp, donorUserMap[resp.donor_id] || null)
    );
  }

  return requestRows.map((row) =>
    serializeBloodRequest(row, {
      responses: responsesByReq[row.id] || [],
      hospital: row.hospital_id ? hospitalMap[row.hospital_id] || null : null,
      requester: includeRequester ? requesterMap[row.requester_id] || null : null,
    })
  );
}
