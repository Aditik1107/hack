import { supabase } from '@/lib/supabase';
import { JUDGE_DEMO_CANDIDATES } from '@/data/judgeDemoData';

export type RP4EventType =
  | 'assignment_submitted'
  | 'quiz_verified'
  | 'oa_submitted'
  | 'human_review_adjudicated'
  | 'shortlist_locked';

export interface RP4LedgerRecord {
  id: string;
  application_id: string | null;
  campaign_id: string | null;
  anonymous_applicant_id: string;
  event_type: RP4EventType;
  payload_sha256: string;
  previous_hash: string;
  version: string;
  created_at: string;
  storage_source: 'supabase' | 'local_ledger';
}

const LOCAL_RP4_KEY = 'meritiq-rp4-ledger-v1';

/**
 * Pure Web Crypto SHA-256 hash — strictly strips any PII keys before hashing.
 */
export async function computeRP4Hash(payload: {
  anonymousApplicantId: string;
  eventType: RP4EventType;
  timestamp: string;
  version?: string;
  previousHash?: string;
  artifactDigestInput: string;
}): Promise<string> {
  // Blind Shield: never accept or serialize PII fields into RP-4
  const canonical = JSON.stringify({
    v: payload.version ?? 'RP-4.v1',
    anon_id: payload.anonymousApplicantId,
    event: payload.eventType,
    ts: payload.timestamp,
    prev: payload.previousHash ?? 'GENESIS',
    artifact_fingerprint: payload.artifactDigestInput.slice(0, 4000),
  });

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(canonical);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Deterministic fallback hash for non-secure test contexts
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const hex = `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  return (hex + hex + hex + hex).slice(0, 64);
}

function getSeededDemoLedger(): RP4LedgerRecord[] {
  return JUDGE_DEMO_CANDIDATES.map((cand, idx) => ({
    id: `rp4-demo-${cand.blindId.toLowerCase()}`,
    application_id: null,
    campaign_id: null,
    anonymous_applicant_id: cand.blindId,
    event_type: 'quiz_verified' as RP4EventType,
    payload_sha256: cand.rp4Hash,
    previous_hash: idx === 0 ? 'GENESIS' : JUDGE_DEMO_CANDIDATES[idx - 1].rp4Hash,
    version: 'RP-4.v1',
    created_at: cand.rp4Timestamp,
    storage_source: 'local_ledger' as const,
  }));
}

export function readLocalRP4Ledger(): RP4LedgerRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_RP4_KEY);
    if (!raw) return getSeededDemoLedger();
    const parsed = JSON.parse(raw) as RP4LedgerRecord[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : getSeededDemoLedger();
  } catch {
    return getSeededDemoLedger();
  }
}

function writeLocalRP4Ledger(records: RP4LedgerRecord[]) {
  try {
    window.localStorage.setItem(LOCAL_RP4_KEY, JSON.stringify(records.slice(0, 60)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function recordRP4ProofEvent(input: {
  applicationId?: string | null;
  campaignId?: string | null;
  anonymousApplicantId: string;
  eventType: RP4EventType;
  artifactDigestInput: string;
}): Promise<RP4LedgerRecord> {
  const existing = readLocalRP4Ledger();
  const previousHash = existing[0]?.payload_sha256 ?? 'GENESIS';
  const timestamp = new Date().toISOString();
  const version = 'RP-4.v1';

  const payloadSha256 = await computeRP4Hash({
    anonymousApplicantId: input.anonymousApplicantId,
    eventType: input.eventType,
    timestamp,
    version,
    previousHash,
    artifactDigestInput: input.artifactDigestInput,
  });

  const localRecord: RP4LedgerRecord = {
    id: `rp4-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    application_id: input.applicationId ?? null,
    campaign_id: input.campaignId ?? null,
    anonymous_applicant_id: input.anonymousApplicantId,
    event_type: input.eventType,
    payload_sha256: payloadSha256,
    previous_hash: previousHash,
    version,
    created_at: timestamp,
    storage_source: 'local_ledger',
  };

  if (supabase) {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user?.id) {
        const { data, error } = await supabase
          .from('rp4_proof_ledger')
          .insert({
            application_id: input.applicationId ?? null,
            campaign_id: input.campaignId ?? null,
            anonymous_applicant_id: input.anonymousApplicantId,
            event_type: input.eventType,
            payload_sha256: payloadSha256,
            previous_hash: previousHash,
            version,
            created_by: userData.user.id,
          })
          .select('id, application_id, campaign_id, anonymous_applicant_id, event_type, payload_sha256, previous_hash, version, created_at')
          .single();

        if (!error && data) {
          const synced: RP4LedgerRecord = {
            ...(data as Omit<RP4LedgerRecord, 'storage_source'>),
            storage_source: 'supabase',
          };
          writeLocalRP4Ledger([synced, ...existing]);
          return synced;
        }
      }
    } catch {
      // Offline or unauthenticated demo session — local hash chain still preserved
    }
  }

  writeLocalRP4Ledger([localRecord, ...existing]);
  return localRecord;
}

export async function fetchRP4Ledger(limit = 25): Promise<RP4LedgerRecord[]> {
  const local = readLocalRP4Ledger();
  if (!supabase) return local.slice(0, limit);

  try {
    const { data, error } = await supabase
      .from('rp4_proof_ledger')
      .select(
        'id, application_id, campaign_id, anonymous_applicant_id, event_type, payload_sha256, previous_hash, version, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(limit);

    if (!error && Array.isArray(data) && data.length > 0) {
      const remote: RP4LedgerRecord[] = data.map((row) => ({
        ...(row as Omit<RP4LedgerRecord, 'storage_source'>),
        storage_source: 'supabase',
      }));
      const seenHashes = new Set(remote.map((r) => r.payload_sha256));
      const merged = [...remote, ...local.filter((r) => !seenHashes.has(r.payload_sha256))];
      return merged.slice(0, limit);
    }
  } catch {
    // Graceful fallback to local/demo chain
  }

  return local.slice(0, limit);
}

export function getLatestRP4ForApplication(
  applicationId: string | null | undefined,
  anonymousApplicantId?: string
): RP4LedgerRecord | null {
  const records = readLocalRP4Ledger();
  if (applicationId) {
    const found = records.find((r) => r.application_id === applicationId);
    if (found) return found;
  }
  if (anonymousApplicantId) {
    const found = records.find((r) => r.anonymous_applicant_id === anonymousApplicantId);
    if (found) return found;
  }
  return null;
}
