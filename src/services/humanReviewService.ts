import { supabase } from '@/lib/supabase';
import { recordRP4ProofEvent } from '@/services/rp4LedgerService';

export type HumanReviewVerdict = 'approve' | 'hold' | 'reject';

export interface HumanReviewDecisionRecord {
  id: string;
  application_id: string | null;
  campaign_id: string | null;
  anonymous_applicant_id: string;
  decision: HumanReviewVerdict;
  reason: string;
  contradiction_summary: string;
  rp4_hash: string | null;
  created_at: string;
  persisted_to: 'supabase' | 'local_demo';
}

const LOCAL_REVIEWS_KEY = 'meritiq-human-review-decisions-v1';

function readLocalDecisions(): HumanReviewDecisionRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_REVIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HumanReviewDecisionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalDecisions(records: HumanReviewDecisionRecord[]) {
  try {
    window.localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(records.slice(0, 50)));
  } catch {
    // ignore
  }
}

export async function fetchHumanReviewDecisions(): Promise<HumanReviewDecisionRecord[]> {
  const local = readLocalDecisions();
  if (!supabase) return local;

  try {
    const { data, error } = await supabase
      .from('human_review_decisions')
      .select(
        'id, application_id, campaign_id, anonymous_applicant_id, decision, reason, contradiction_summary, rp4_hash, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(30);

    if (!error && Array.isArray(data) && data.length > 0) {
      const remote: HumanReviewDecisionRecord[] = data.map((row) => ({
        ...(row as Omit<HumanReviewDecisionRecord, 'persisted_to'>),
        persisted_to: 'supabase',
      }));
      const seen = new Set(remote.map((r) => r.id));
      return [...remote, ...local.filter((r) => !seen.has(r.id))];
    }
  } catch {
    // Fallback cleanly for zero-login judge demo mode
  }

  return local;
}

export async function submitHumanReviewDecision(input: {
  applicationId?: string | null;
  campaignId?: string | null;
  anonymousApplicantId: string;
  decision: HumanReviewVerdict;
  reason: string;
  contradictionSummary: string;
}): Promise<{ ok: boolean; record?: HumanReviewDecisionRecord; message: string }> {
  const cleanReason = input.reason.trim();
  if (cleanReason.length < 10) {
    return {
      ok: false,
      message: 'Please enter a mandatory audit reason (at least 10 characters) before adjudicating.',
    };
  }

  // Record tamper-evident Rings RP-4 hash event (zero PII)
  const rp4 = await recordRP4ProofEvent({
    applicationId: input.applicationId ?? null,
    campaignId: input.campaignId ?? null,
    anonymousApplicantId: input.anonymousApplicantId,
    eventType: 'human_review_adjudicated',
    artifactDigestInput: `${input.decision}|${cleanReason}|${input.contradictionSummary}`,
  });

  const localRecord: HumanReviewDecisionRecord = {
    id: `hrd-${Date.now()}`,
    application_id: input.applicationId ?? null,
    campaign_id: input.campaignId ?? null,
    anonymous_applicant_id: input.anonymousApplicantId,
    decision: input.decision,
    reason: cleanReason,
    contradiction_summary: input.contradictionSummary,
    rp4_hash: rp4.payload_sha256,
    created_at: new Date().toISOString(),
    persisted_to: 'local_demo',
  };

  if (supabase) {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user?.id) {
        const { data, error } = await supabase
          .from('human_review_decisions')
          .insert({
            application_id: input.applicationId ?? null,
            campaign_id: input.campaignId ?? null,
            anonymous_applicant_id: input.anonymousApplicantId,
            reviewer_id: userData.user.id,
            decision: input.decision,
            reason: cleanReason,
            contradiction_summary: input.contradictionSummary,
            rp4_hash: rp4.payload_sha256,
          })
          .select(
            'id, application_id, campaign_id, anonymous_applicant_id, decision, reason, contradiction_summary, rp4_hash, created_at'
          )
          .single();

        if (!error && data) {
          const synced: HumanReviewDecisionRecord = {
            ...(data as Omit<HumanReviewDecisionRecord, 'persisted_to'>),
            persisted_to: 'supabase',
          };
          writeLocalDecisions([synced, ...readLocalDecisions()]);
          return {
            ok: true,
            record: synced,
            message: `Decision (${input.decision.toUpperCase()}) logged to Supabase & Rings RP-4 ledger.`,
          };
        }
      }
    } catch {
      // Fall through cleanly to local persistence for unauthenticated /demo judge runs
    }
  }

  writeLocalDecisions([localRecord, ...readLocalDecisions()]);
  return {
    ok: true,
    record: localRecord,
    message: `Decision (${input.decision.toUpperCase()}) logged locally & hashed to Rings RP-4 receipt (sign in for cloud sync).`,
  };
}
