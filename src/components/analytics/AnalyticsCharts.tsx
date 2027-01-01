import React, { useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Filter,
  PieChart,
  TrendingUp,
} from 'lucide-react';
import type {
  CampaignPerformanceRow,
  DailyApplicationPoint,
  DecisionOfferBreakdown,
  RecruitmentFunnelStage,
  ScoreDistributionBucket,
} from '@/types/analytics';

const ChartEmpty: React.FC<{ title: string; message: string }> = ({ title, message }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-subtle/20 bg-bg-inset/50 px-4 py-10 text-center">
    <p className="text-sm font-semibold text-text-main">{title}</p>
    <p className="mt-1 max-w-sm text-xs text-text-muted">{message}</p>
  </div>
);

/* 1. Recruitment Funnel Chart */
export const RecruitmentFunnelChart: React.FC<{
  stages: RecruitmentFunnelStage[];
}> = ({ stages }) => {
  const totalStart = stages[0]?.count ?? 0;

  return (
    <div className="glass-panel rounded-3xl p-5 shadow-glass sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
          <h3 className="font-display text-base font-bold text-text-main sm:text-lg">
            Recruitment Funnel
          </h3>
        </div>
        <span className="text-[11px] text-text-muted">
          Unique applications per stage
        </span>
      </div>

      {totalStart === 0 ? (
        <ChartEmpty
          title="No Applications Yet"
          message="Publish a campaign or adjust filters to view stage conversion."
        />
      ) : (
        <div className="space-y-3">
          {stages.map((item, idx) => {
            const widthPct = Math.max(4, Math.min(100, item.conversion_from_start_pct));
            const gradients = [
              'from-zinc-700 to-zinc-500 dark:from-zinc-400 dark:to-zinc-200',
              'from-zinc-600 to-zinc-400 dark:from-zinc-300 dark:to-zinc-100',
              'from-zinc-700 to-lime-600 dark:from-zinc-300 dark:to-[#C8FF2E]',
              'from-lime-700 to-lime-500 dark:from-lime-400 dark:to-[#C8FF2E]',
              'from-lime-600 to-emerald-500 dark:from-[#C8FF2E] dark:to-emerald-400',
              'from-emerald-600 to-emerald-400 dark:from-emerald-400 dark:to-[#C8FF2E]',
            ];
            return (
              <div key={item.stage} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-text-main">
                    {idx + 1}. {item.stage}
                  </span>
                  <span className="font-mono text-[11px] text-text-muted">
                    <strong className="text-text-main">{item.count}</strong> ({item.conversion_from_start_pct}% total
                    {idx > 0 ? ` • ${item.conversion_from_prev_pct}% step` : ''})
                  </span>
                </div>
                <div className="h-3.5 w-full overflow-hidden rounded-full bg-bg-inset">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${gradients[idx % gradients.length]}`}
                    style={{ width: `${item.count === 0 ? 0 : widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* 2. Applications Over Time Line Chart */
export const ApplicationsOverTimeChart: React.FC<{
  points: DailyApplicationPoint[];
}> = ({ points }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 620;
  const height = 220;
  const padX = 42;
  const padY = 24;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const maxCount = Math.max(1, ...points.map((p) => p.count));
  const stepX = points.length > 1 ? innerW / (points.length - 1) : innerW / 2;

  const coords = points.map((p, idx) => {
    const x = points.length === 1 ? padX + innerW / 2 : padX + idx * stepX;
    const yApp = padY + innerH - (p.count / maxCount) * innerH;
    const ySub = padY + innerH - (p.submitted_count / maxCount) * innerH;
    return { x, yApp, ySub, ...p };
  });

  const appLine = coords.map((c) => `${c.x.toFixed(1)},${c.yApp.toFixed(1)}`).join(' ');
  const subLine = coords.map((c) => `${c.x.toFixed(1)},${c.ySub.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 0
      ? `M ${coords[0].x.toFixed(1)},${(padY + innerH).toFixed(1)} L ${coords
          .map((c) => `${c.x.toFixed(1)},${c.yApp.toFixed(1)}`)
          .join(' L ')} L ${coords[coords.length - 1].x.toFixed(1)},${(padY + innerH).toFixed(1)} Z`
      : '';

  const hovered = hoveredIdx !== null ? coords[hoveredIdx] : null;

  return (
    <div className="glass-panel rounded-3xl p-5 shadow-glass sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
          <h3 className="font-display text-base font-bold text-text-main sm:text-lg">
            Applications Over Time
          </h3>
        </div>
        <div className="flex items-center gap-4 text-[11px] text-text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
            Applied
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-500 dark:bg-zinc-300" />
            Submitted
          </span>
        </div>
      </div>

      {points.length === 0 ? (
        <ChartEmpty
          title="No Activity Yet"
          message="Daily application and submission counts will appear here."
        />
      ) : (
        <div className="space-y-2">
          <div className="relative w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label="Applications over time line chart"
              className="h-52 w-full"
            >
              <defs>
                <linearGradient id="meritiqAppsArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#84CC16" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#84CC16" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((frac) => {
                const y = padY + innerH - frac * innerH;
                const tickVal = Math.round(frac * maxCount);
                return (
                  <g key={frac}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={width - padX}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.1"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={padX - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="currentColor"
                      opacity="0.65"
                    >
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              {coords.length > 1 && <path d={areaPath} fill="url(#meritiqAppsArea)" />}

              {coords.length > 1 && (
                <>
                  <polyline
                    fill="none"
                    stroke="#84CC16"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={appLine}
                  />
                  <polyline
                    fill="none"
                    stroke="#9CA3AF"
                    strokeWidth="2"
                    strokeDasharray="5 3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={subLine}
                  />
                </>
              )}

              {coords.map((pt, idx) => (
                <g key={pt.date}>
                  <circle
                    cx={pt.x}
                    cy={pt.yApp}
                    r={hoveredIdx === idx ? 6 : 4}
                    fill="#A3E635"
                    stroke="#090A0B"
                    strokeWidth="1.5"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.ySub}
                    r={hoveredIdx === idx ? 5 : 3.5}
                    fill="#A1A1AA"
                    stroke="#090A0B"
                    strokeWidth="1.2"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                </g>
              ))}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted">
            <span>{points[0]?.date}</span>
            <span className="font-mono text-text-main">
              {hovered
                ? `${hovered.date}: ${hovered.count} applied, ${hovered.submitted_count} submitted`
                : 'Hover any point to inspect daily counts'}
            </span>
            <span>{points[points.length - 1]?.date}</span>
          </div>
        </div>
      )}
    </div>
  );
};

/* 3. Candidate Evaluation Score Distribution */
export const ScoreDistributionChart: React.FC<{
  buckets: ScoreDistributionBucket[];
  avgOverall: number | null;
  evaluatedCount: number;
}> = ({ buckets, avgOverall, evaluatedCount }) => {
  const maxBucket = Math.max(1, ...buckets.map((b) => b.count));

  return (
    <div className="glass-panel rounded-3xl p-5 shadow-glass sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
          <h3 className="font-display text-base font-bold text-text-main sm:text-lg">
            Evaluation Score Distribution
          </h3>
        </div>
        <span className="rounded-full border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 font-mono text-[11px] text-text-main">
          Avg: {avgOverall !== null ? `${avgOverall}/100` : 'N/A'}
        </span>
      </div>

      {evaluatedCount === 0 ? (
        <ChartEmpty
          title="No Evaluations Yet"
          message="Score bands appear as assignments are evaluated."
        />
      ) : (
        <div className="grid grid-cols-5 items-end gap-2 pt-4 sm:gap-4" style={{ minHeight: '190px' }}>
          {buckets.map((b, i) => {
            const heightPct = b.count === 0 ? 4 : Math.max(12, Math.round((b.count / maxBucket) * 100));
            const colors = [
              'bg-rose-400/80',
              'bg-amber-400/85',
              'bg-zinc-400/85 dark:bg-zinc-400',
              'bg-lime-600/90 dark:bg-lime-400',
              'bg-emerald-500 dark:bg-[#C8FF2E]',
            ];
            return (
              <div key={b.band} className="flex h-full flex-col items-center justify-end gap-2">
                <span className="font-mono text-xs font-bold text-text-main">{b.count}</span>
                <div className="flex h-32 w-full items-end rounded-xl bg-bg-inset/70 p-1">
                  <div
                    className={`w-full rounded-lg transition-all duration-500 ${colors[i % colors.length]}`}
                    style={{ height: `${heightPct}%` }}
                    title={`${b.band}: ${b.count} submission(s)`}
                  />
                </div>
                <span className="font-mono text-[10px] text-text-muted sm:text-[11px]">{b.band}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* 4. Campaign Comparison Chart */
export const CampaignComparisonChart: React.FC<{
  rows: CampaignPerformanceRow[];
}> = ({ rows }) => {
  const maxApps = Math.max(1, ...rows.map((r) => r.applicants_count));

  return (
    <div className="glass-panel rounded-3xl p-5 shadow-glass sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
          <h3 className="font-display text-base font-bold text-text-main sm:text-lg">
            Campaign Comparison
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-text-muted">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-zinc-400 dark:bg-zinc-300" />
            Applicants
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-lime-600 dark:bg-[#C8FF2E]" />
            Shortlisted
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Selected
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <ChartEmpty
          title="No Campaigns Yet"
          message="Create a campaign to compare volume and selection rates."
        />
      ) : (
        <div className="space-y-4">
          {rows.slice(0, 8).map((row) => (
            <div key={row.campaign_id} className="space-y-1.5 rounded-2xl border border-line-subtle/10 bg-bg-inset/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-text-main">{row.job_title}</span>
                <span className="font-mono text-[11px] text-text-muted">
                  Avg Score: {row.average_assignment_score ?? 'N/A'} • {row.applicants_count} apps
                </span>
              </div>
              <div className="space-y-1">
                <div className="h-2 w-full overflow-hidden rounded-full bg-bg-primary/60">
                  <div
                    className="h-full rounded-full bg-zinc-400 dark:bg-zinc-300"
                    style={{ width: `${row.applicants_count ? Math.max(4, (row.applicants_count / maxApps) * 100) : 0}%` }}
                  />
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-bg-primary/60">
                  <div
                    className="h-full rounded-full bg-lime-600 dark:bg-[#C8FF2E]"
                    style={{ width: `${row.shortlisted_count ? Math.max(4, (row.shortlisted_count / maxApps) * 100) : 0}%` }}
                  />
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-bg-primary/60">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${row.selected_count ? Math.max(4, (row.selected_count / maxApps) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* 5. Selection & Offer Breakdown Chart */
export const SelectionOfferBreakdownChart: React.FC<{
  breakdown: DecisionOfferBreakdown;
}> = ({ breakdown }) => {
  const decisionSegments = [
    { label: 'Selected', value: breakdown.decisions.selected, color: '#34D399' },
    { label: 'Waitlisted', value: breakdown.decisions.waitlisted, color: '#FBBF24' },
    { label: 'Not Selected', value: breakdown.decisions.not_selected, color: '#FB7185' },
    { label: 'Shortlisted Pending', value: breakdown.decisions.pending, color: '#A3E635' },
  ];
  const decisionTotal = decisionSegments.reduce((s, d) => s + d.value, 0);

  const offerSegments = [
    { label: 'Accepted', value: breakdown.offers.accepted, color: '#34D399' },
    { label: 'Offer Sent', value: breakdown.offers.sent, color: '#A3E635' },
    { label: 'Offer Drafted', value: breakdown.offers.drafted, color: '#D4D4D8' },
    { label: 'Declined', value: breakdown.offers.declined, color: '#FB7185' },
    { label: 'Expired', value: breakdown.offers.expired, color: '#71717A' },
  ];
  const offerTotal = offerSegments.reduce((s, o) => s + o.value, 0);

  const radius = 36;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  const arcs = decisionSegments
    .filter((s) => s.value > 0)
    .map((s) => {
      const length = (s.value / Math.max(1, decisionTotal)) * circumference;
      const item = { ...s, length, offset };
      offset += length;
      return item;
    });

  return (
    <div className="glass-panel rounded-3xl p-5 shadow-glass sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <PieChart className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
        <h3 className="font-display text-base font-bold text-text-main sm:text-lg">
          Selection &amp; Offer Breakdown
        </h3>
      </div>

      {decisionTotal === 0 && offerTotal === 0 ? (
        <ChartEmpty
          title="No Decisions Yet"
          message="Final decisions and offer responses will appear here."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex items-center gap-4">
            <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0" role="img" aria-label="Decision status donut chart">
              <circle cx="50" cy="50" r={radius} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="12" />
              {arcs.map((arc) => (
                <circle
                  key={arc.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth="12"
                  strokeDasharray={`${arc.length} ${circumference - arc.length}`}
                  strokeDashoffset={-arc.offset}
                  transform="rotate(-90 50 50)"
                />
              ))}
              <text x="50" y="54" textAnchor="middle" fontSize="14" fontWeight="bold" fill="currentColor">
                {decisionTotal}
              </text>
            </svg>
            <div className="space-y-1.5 text-xs">
              <p className="font-semibold text-text-main">Decisions</p>
              {decisionSegments.map((s) => (
                <div key={s.label} className="flex items-center justify-between gap-3 text-text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </span>
                  <strong className="font-mono text-text-main">{s.value}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-line-subtle/10 bg-bg-inset/50 p-3.5 text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-text-main">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Offer Status ({offerTotal} total)
            </p>
            {offerTotal === 0 ? (
              <p className="text-[11px] text-text-muted">No offer records drafted or sent in this scope yet.</p>
            ) : (
              <div className="space-y-1.5">
                {offerSegments.map((o) => (
                  <div key={o.label} className="flex items-center justify-between text-text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: o.color }} />
                      {o.label}
                    </span>
                    <strong className="font-mono text-text-main">{o.value}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
