import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Globe,
  MapPin,
  RefreshCw,
  Scale,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';
import { RP4ReceiptPill } from '@/components/ui/RP4ReceiptPill';
import { FAIRNESS_AUDIT_SYNTHETIC } from '@/data/judgeDemoData';
import { fetchRP4Ledger, type RP4LedgerRecord } from '@/services/rp4LedgerService';

export const FairnessBiasAuditTab: React.FC = () => {
  const [ledger, setLedger] = useState<RP4LedgerRecord[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(true);

  const loadLedger = async () => {
    setLoadingLedger(true);
    const items = await fetchRP4Ledger(20);
    setLedger(items);
    setLoadingLedger(false);
  };

  useEffect(() => {
    void loadLedger();
  }, []);

  const audit = FAIRNESS_AUDIT_SYNTHETIC;
  // Position 0.98 cleanly on a 0.60 .. 1.40 visual gauge (0.80–1.25 shaded band)
  const gaugePct = Math.min(100, Math.max(0, ((audit.disparateImpactRatio - 0.6) / 0.8) * 100));

  return (
    <div className="space-y-6">
      {/* Top Fairness & Efficiency KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>Disparate Impact Ratio</span>
            <Scale className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-lime-700 dark:text-[#C8FF2E]">
            {audit.disparateImpactRatio.toFixed(2)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-text-muted">
            {audit.tier23RatePct}% / {audit.tier1RatePct}% (n = {audit.cohortSize})
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>Fairness Band (EEOC)</span>
            <CheckCircle2 className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-text-main">
            {audit.fairnessBandMin.toFixed(2)}–{audit.fairnessBandMax.toFixed(2)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-lime-700 dark:text-[#C8FF2E]">
            Within Four-Fifths Parity Band
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>Time-to-Shortlist Cut</span>
            <TrendingDown className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-text-main">
            {audit.timeToShortlistCutPct}%
          </p>
          <p className="mt-1 font-mono text-[11px] text-text-muted">
            Target cut via automated rubric citations
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>Rings RP-4 Ledger</span>
            <ShieldCheck className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-text-main">{ledger.length}</p>
          <p className="mt-1 font-mono text-[11px] text-text-muted">
            Hash-only proofs • 0 bytes PII
          </p>
        </div>
      </div>

      {/* Synthetic Cohort Parity Breakdown + Visual 0.80–1.25 Gauge */}
      <div className="glass-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-lime-700 dark:text-[#C8FF2E]">
              Synthetic Cohort Parity Calibration (n = {audit.cohortSize})
            </p>
            <h3 className="mt-1 font-display text-lg font-bold text-text-main">
              Tier-1 vs. Tier-2/3 Selection Rate Equilibrium
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-600/40 bg-lime-500/12 px-3 py-1 font-mono text-xs font-bold text-lime-700 dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/12 dark:text-[#C8FF2E]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            PASS • DI = 0.98
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-line-subtle/15 bg-bg-inset/70 p-4">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-text-muted">Tier-1 Institutions</span>
              <span className="font-bold text-text-main">
                {audit.tier1Selected}/{audit.tier1Total} ({audit.tier1RatePct}%)
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-line-subtle/15">
              <div className="h-full w-1/2 rounded-full bg-zinc-700 dark:bg-zinc-300" />
            </div>
          </div>

          <div className="rounded-xl border border-line-subtle/15 bg-bg-inset/70 p-4">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-text-muted">Tier-2 / Tier-3 Institutions</span>
              <span className="font-bold text-lime-700 dark:text-[#C8FF2E]">
                {audit.tier23Selected}/{audit.tier23Total} ({audit.tier23RatePct}%)
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-line-subtle/15">
              <div className="h-full w-[49%] rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
            </div>
          </div>
        </div>

        {/* Visual 0.80–1.25 Fairness Band Gauge */}
        <div className="space-y-2">
          <div className="flex items-center justify-between font-mono text-[10px] text-text-muted">
            <span>0.60 (Adverse Impact)</span>
            <span className="font-semibold text-lime-700 dark:text-[#C8FF2E]">
              Target Fairness Band: 0.80 – 1.25
            </span>
            <span>1.40</span>
          </div>
          <div className="relative h-3.5 w-full overflow-hidden rounded-full border border-line-subtle/15 bg-bg-inset">
            {/* Shaded 0.80 to 1.25 band = 25% to 81.25% */}
            <div
              className="absolute inset-y-0 bg-lime-500/25 dark:bg-[#C8FF2E]/20"
              style={{ left: '25%', width: '56.25%' }}
            />
            {/* Current DI marker at 0.98 */}
            <div
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-lime-600 shadow dark:border-zinc-950 dark:bg-[#C8FF2E]"
              style={{ left: `${gaugePct}%` }}
              title="Observed Disparate Impact Ratio: 0.98"
            />
          </div>
          <p className="text-[11px] text-text-muted">{audit.note}</p>
        </div>
      </div>

      {/* Rings RP-4 Tamper-Evident Hash Ledger Viewer */}
      <div className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-lime-700 dark:text-[#C8FF2E]">
              Rings RP-4 Tamper-Evident Ledger
            </p>
            <h3 className="mt-1 font-display text-lg font-bold text-text-main">
              Hash-Only Proof-of-Work Receipts (Zero PII)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void loadLedger()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-card px-3 py-1.5 font-mono text-xs text-text-main hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingLedger ? 'animate-spin' : ''}`} />
            <span>Refresh Chain</span>
          </button>
        </div>

        <div className="glass-table-shell overflow-x-auto rounded-2xl">
          <table className="glass-table w-full min-w-[660px] text-left text-xs">
            <thead className="border-b border-line-subtle/15 font-mono text-[10px] uppercase text-text-muted">
              <tr>
                <th className="px-4 py-3">Blind ID</th>
                <th className="px-4 py-3">Verification Event</th>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">SHA-256 Proof Receipt</th>
                <th className="px-4 py-3 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle/10">
              {ledger.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-3 font-mono font-bold text-text-main">
                    {row.anonymous_applicant_id}
                  </td>
                  <td className="px-4 py-3 font-mono text-text-soft">{row.event_type}</td>
                  <td className="px-4 py-3 font-mono text-text-muted">{row.version}</td>
                  <td className="px-4 py-3">
                    <RP4ReceiptPill
                      hash={row.payload_sha256}
                      anonymousId={row.anonymous_applicant_id}
                      timestamp={row.created_at}
                      eventType={row.event_type}
                      version={row.version}
                    />
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[10px] text-text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(row.created_at).toLocaleString()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Phase 2 / Phase 3 Tier-2 City Pilot Summary */}
      <div className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
          <h3 className="font-display text-base font-bold text-text-main">
            Phase 2 / Phase 3 — Tier-2 City Rollout &amp; Inclusive Access Pilot
          </h3>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {audit.tier2CityPilots.map((pilot) => (
            <div
              key={pilot.phase}
              className="rounded-xl border border-line-subtle/15 bg-bg-inset/70 p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-lime-700 dark:text-[#C8FF2E]">
                  {pilot.phase}
                </span>
                <span className="rounded-full border border-line-subtle/20 bg-bg-card px-2.5 py-0.5 font-mono text-[10px] text-text-main">
                  {pilot.targetCandidates}
                </span>
              </div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-main">
                <MapPin className="h-3.5 w-3.5 text-text-muted" />
                {pilot.cities}
              </p>
              <p className="text-xs leading-relaxed text-text-muted">{pilot.focus}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
