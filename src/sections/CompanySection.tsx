import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  Eye,
  Lock,
  SlidersHorizontal,
  Unlock,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { AnimatedCounter } from '@/components/ui/AnimatedCounter';
import { useToast } from '@/components/ui/ToastProvider';
import { COMPANY_DEMO_CANDIDATES } from '@/data/demoData';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import type { CompanyCandidateRow } from '@/types';
import { cn } from '@/utils/cn';

type SortField = 'rank' | 'assignment' | 'verification' | 'overall';

const COMPANY_CAPABILITIES = [
  'Author custom tasks or generate MeritIQ assignments & coding OAs',
  'Grade deliverables on weighted 100-point technical rubrics',
  'Extract 6-dimension skill signals beyond plain MCQs',
  'Unlock Stage 3 timed coding OAs per blind candidate',
  'Inspect SHA-256 proctoring logs & reveal identities after lock',
];

export const CompanySection: React.FC = () => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPreference();
  const { pushToast } = useToast();

  const [candidates, setCandidates] = useState<CompanyCandidateRow[]>(COMPANY_DEMO_CANDIDATES);
  const [sortBy, setSortBy] = useState<SortField>('rank');
  const [sortAsc, setSortAsc] = useState(true);
  const [minScore, setMinScore] = useState<number>(0);
  const [selectedId, setSelectedId] = useState<string>(COMPANY_DEMO_CANDIDATES[0].candidateId);
  const [shortlistLocked, setShortlistLocked] = useState(false);

  const visibleCandidates = useMemo(() => {
    const filtered = candidates.filter((row) => row.overall >= minScore);
    return [...filtered].sort((a, b) => {
      const diff = a[sortBy] - b[sortBy];
      return sortAsc ? diff : -diff;
    });
  }, [candidates, minScore, sortBy, sortAsc]);

  const selectedCandidate =
    candidates.find((c) => c.candidateId === selectedId) ?? visibleCandidates[0] ?? candidates[0];

  const shortlistedCount = candidates.filter((c) => c.shortlisted).length;

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(field);
      setSortAsc(field === 'rank');
    }
  };

  const toggleShortlist = (candidateId: string) => {
    if (shortlistLocked) {
      pushToast({
        title: 'Shortlist locked',
        description: 'Unlock to edit selections.',
        variant: 'warning',
      });
      return;
    }

    setCandidates((prev) =>
      prev.map((row) =>
        row.candidateId === candidateId ? { ...row, shortlisted: !row.shortlisted } : row
      )
    );
  };

  const handleToggleLock = () => {
    const nextLocked = !shortlistLocked;
    setShortlistLocked(nextLocked);
    pushToast({
      title: nextLocked ? 'Shortlist locked' : 'Shortlist unlocked',
      description: nextLocked
        ? `Revealed ${shortlistedCount} shortlisted candidate(s).`
        : 'Back to blind mode.',
      variant: nextLocked ? 'success' : 'info',
    });
  };

  return (
    <section id="for-companies" className="relative bg-bg-secondary/45 py-20 backdrop-blur-[2px] sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-subtle/20 to-transparent"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 20 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55 }}
          className="order-2 lg:order-1 lg:col-span-7"
        >
          <div className="overflow-hidden rounded-xl border border-line-subtle/20 bg-bg-card/95 shadow-glass">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-subtle/15 bg-bg-secondary/70 px-5 py-4 sm:px-6">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-lime-700 dark:text-[#C8FF2E]">
                  Recruiter Ranking Console • Demo
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-text-main sm:text-xl">
                  Junior Data Analyst
                </h3>
              </div>

              <button
                type="button"
                onClick={handleToggleLock}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition',
                  shortlistLocked
                    ? 'border-[#C8FF2E]/60 bg-[#C8FF2E] text-[#090A0B]'
                    : 'border-line-subtle/25 bg-bg-card text-text-main hover:border-[#C8FF2E]/60'
                )}
              >
                {shortlistLocked ? (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Shortlist Locked (Unlock)</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    <span>Lock Shortlist &amp; Reveal</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 divide-x divide-y divide-line-subtle/15 border-b border-line-subtle/15 sm:grid-cols-4 sm:divide-y-0">
              <div className="px-4 py-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
                  Applicants
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-text-main">
                  <AnimatedCounter value={148} />
                </p>
              </div>
              <div className="px-4 py-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
                  Rubric Graded
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-text-soft">
                  <AnimatedCounter value={96} />
                </p>
              </div>
              <div className="px-4 py-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
                  Quiz Verified
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-lime-700 dark:text-[#C8FF2E]">
                  <AnimatedCounter value={72} />
                </p>
              </div>
              <div className="px-4 py-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
                  Shortlist Cap
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-text-main">
                  {shortlistedCount} / 25
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-text-muted">
                <SlidersHorizontal className="h-3.5 w-3.5 text-text-soft" />
                <span>Min Score:</span>
              </div>
              <div className="flex gap-1.5">
                {[
                  { label: 'All', value: 0 },
                  { label: '80+', value: 80 },
                  { label: '85+', value: 85 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setMinScore(opt.value)}
                    className={cn(
                      'rounded-lg px-2.5 py-1 font-mono text-xs font-medium transition',
                      minScore === opt.value
                        ? 'bg-zinc-950 text-[#C8FF2E] ring-1 ring-zinc-900 dark:bg-[#C8FF2E]/18 dark:text-[#C8FF2E] dark:ring-[#C8FF2E]/55'
                        : 'bg-line-subtle/5 text-text-muted hover:text-text-main'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 overflow-x-auto rounded-2xl border border-line-subtle/10 bg-bg-inset">
              <table className="w-full min-w-[520px] text-left text-xs sm:text-sm">
                <thead className="border-b border-line-subtle/10 text-[11px] uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-3.5 py-3">
                      <button
                        type="button"
                        onClick={() => handleSort('rank')}
                        className="inline-flex items-center gap-1 hover:text-text-main"
                      >
                        Rank <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3.5 py-3">Candidate ID</th>
                    <th className="px-3.5 py-3">
                      <button
                        type="button"
                        onClick={() => handleSort('assignment')}
                        className="inline-flex items-center gap-1 hover:text-text-main"
                      >
                        Assignment <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3.5 py-3">
                      <button
                        type="button"
                        onClick={() => handleSort('verification')}
                        className="inline-flex items-center gap-1 hover:text-text-main"
                      >
                        Verification <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3.5 py-3">
                      <button
                        type="button"
                        onClick={() => handleSort('overall')}
                        className="inline-flex items-center gap-1 hover:text-text-main"
                      >
                        Overall <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3.5 py-3 text-right">Shortlist</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle/10">
                  {visibleCandidates.map((row) => {
                    const isSelected = selectedCandidate?.candidateId === row.candidateId;
                    const isRevealed = shortlistLocked && row.shortlisted;

                    return (
                      <motion.tr
                        key={row.candidateId}
                        layout
                        onClick={() => setSelectedId(row.candidateId)}
                        className={cn(
                          'cursor-pointer transition-colors',
                          isSelected ? 'bg-line-subtle/10' : 'hover:bg-line-subtle/[0.04]'
                        )}
                      >
                        <td className="px-3.5 py-3 font-mono font-bold text-text-main">
                          #{row.rank}
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="font-mono font-semibold text-text-main">
                            {row.candidateId}
                          </div>
                          {isRevealed && (
                            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-lime-700 dark:text-[#C8FF2E]">
                              <Eye className="h-3 w-3" />
                              <span>{row.revealedName}</span>
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-3 font-mono text-text-soft">{row.assignment}</td>
                        <td className="px-3.5 py-3 font-mono text-text-soft">{row.verification}</td>
                        <td className="px-3.5 py-3 font-mono font-bold text-lime-700 dark:text-[#C8FF2E]">
                          {row.overall.toFixed(1)}
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleShortlist(row.candidateId);
                            }}
                            className={cn(
                              'rounded-full px-2.5 py-1 text-xs font-semibold transition',
                              row.shortlisted
                                ? 'bg-zinc-950 text-[#C8FF2E] ring-1 ring-zinc-900 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E] dark:ring-[#C8FF2E]/55'
                                : 'bg-line-subtle/5 text-text-muted hover:bg-line-subtle/10 hover:text-text-main'
                            )}
                          >
                            {row.shortlisted ? 'Shortlisted' : 'Shortlist'}
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedCandidate && (
              <div className="mt-4 rounded-2xl border border-line-subtle/10 bg-bg-inset p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-text-main">
                      {selectedCandidate.candidateId}
                    </span>
                    <span className="text-xs text-text-muted">• {selectedCandidate.topSkill}</span>
                  </div>
                  <span className="text-[11px] text-lime-700 dark:text-[#C8FF2E]">
                    {shortlistLocked && selectedCandidate.shortlisted
                      ? `${selectedCandidate.revealedName} — ${selectedCandidate.revealedCollege}`
                      : 'Hidden until shortlist lock'}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-text-soft">
                  {selectedCandidate.verificationNote}
                </p>
              </div>
            )}
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, x: 20 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5 }}
          className="order-1 lg:order-2 lg:col-span-5"
        >
          <p className="inline-flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-lime-700 dark:text-[#C8FF2E]">
            <span className="h-px w-6 bg-lime-600/55 dark:bg-[#C8FF2E]/55" aria-hidden="true" />
            <span>For Companies</span>
          </p>
          <h2 className="mt-3.5 font-display text-3xl font-bold tracking-tight text-text-main sm:text-4xl">
            Hire on Proof, Not Labels.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-muted">
            Shortlist candidates who can do the work, not just write great resumes.
          </p>

          <div className="mt-6 overflow-hidden rounded-xl border border-line-subtle/20 bg-zinc-950">
            <img
              src="/assets/stage-team.jpg"
              alt="Hiring engineers reviewing blind rubric scores and verification reports together"
              loading="lazy"
              className="h-44 w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
            />
          </div>

          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            {COMPANY_CAPABILITIES.map((cap) => (
              <li key={cap} className="flex items-center gap-3 text-sm text-text-soft">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
                <span>{cap}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <MagneticButton
              variant="primary"
              size="lg"
              onClick={() => navigate('/register/company')}
            >
              <span>Register Company</span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
