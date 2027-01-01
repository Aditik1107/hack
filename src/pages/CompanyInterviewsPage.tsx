import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  ExternalLink,
  List,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Star,
  User,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { EmptyState } from '@/components/dashboard/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import {
  cancelCompanyInterview,
  fetchCompanyInterviews,
  getSavedDefaultInterviewMode,
  getSavedInterviewModeMap,
  persistInterviewDeliveryMode,
  saveDefaultInterviewMode,
  scheduleCompanyInterview,
  submitInterviewFeedbackAndStage,
} from '@/services/interviewService';
import {
  CALENDAR_INTEGRATION_STATUS,
  INTERVIEW_MODE_META,
  type CompanyInterviewItem,
  type InterviewDeliveryMode,
  type InterviewRecommendation,
  type InterviewType,
} from '@/types/interview';

type InterviewFilter = 'all' | 'upcoming' | 'completed' | 'pending_scheduling' | 'cancelled';

const TIMEZONE_CHOICES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Singapore',
];

function getDefaultTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz || 'UTC';
  } catch {
    return 'UTC';
  }
}

export default function CompanyInterviewsPage({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [items, setItems] = useState<CompanyInterviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<InterviewFilter>('all');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Schedule Modal State
  const [scheduleTarget, setScheduleTarget] = useState<CompanyInterviewItem | null>(null);
  const [schedDate, setSchedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('10:45');
  const [timezone, setTimezone] = useState(getDefaultTimezone);
  const [interviewType, setInterviewType] = useState<InterviewType>('Online');
  const [meetingUrlOrLocation, setMeetingUrlOrLocation] = useState('');
  const [interviewerName, setInterviewerName] = useState('');
  const [interviewerEmail, setInterviewerEmail] = useState('');
  const [instructions, setInstructions] = useState('');
  const [confirmScheduleStep, setConfirmScheduleStep] = useState(false);
  const [scheduling, setScheduling] = useState(false);

  // Additive FH-4 Interview Mode Selector state
  const [defaultInterviewMode, setDefaultInterviewMode] = useState<InterviewDeliveryMode>(() =>
    getSavedDefaultInterviewMode()
  );
  const [modalInterviewMode, setModalInterviewMode] = useState<InterviewDeliveryMode>(() =>
    getSavedDefaultInterviewMode()
  );
  const [modeByApp, setModeByApp] = useState<Record<string, InterviewDeliveryMode>>(() =>
    getSavedInterviewModeMap()
  );

  const handleSelectGlobalMode = (mode: InterviewDeliveryMode) => {
    setDefaultInterviewMode(mode);
    saveDefaultInterviewMode(mode);
    pushToast({
      title: `Interview mode: ${INTERVIEW_MODE_META[mode].label}`,
      description: INTERVIEW_MODE_META[mode].description,
      variant: 'info',
    });
  };

  // Cancel Modal
  const [cancelTarget, setCancelTarget] = useState<CompanyInterviewItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Feedback Modal
  const [feedbackTarget, setFeedbackTarget] = useState<CompanyInterviewItem | null>(null);
  const [techRating, setTechRating] = useState(4);
  const [probRating, setProbRating] = useState(4);
  const [roleRating, setRoleRating] = useState(4);
  const [commRating, setCommRating] = useState(4);
  const [overallRating, setOverallRating] = useState(4);
  const [writtenFeedback, setWrittenFeedback] = useState('');
  const [recommendation, setRecommendation] = useState<InterviewRecommendation>('select');
  const [nextStage, setNextStage] = useState<'Interview Completed' | 'Selected' | 'Not Selected'>(
    'Interview Completed'
  );
  const [stageReason, setStageReason] = useState('');
  const [savingFeedback, setSavingFeedback] = useState(false);

  const loadInterviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchCompanyInterviews();
    setLoading(false);

    if (!res.ok || !res.data) {
      setError(res.message);
      return;
    }
    setItems(res.data);
  }, []);

  useEffect(() => {
    void loadInterviews();
  }, [loadInterviews]);

  const categorized = useMemo(() => {
    return items.filter((item) => {
      const st = item.interview?.interview_status;
      if (filter === 'all') return true;
      if (filter === 'pending_scheduling') {
        return !item.interview || st === 'pending_outreach' || st === 'pending_scheduling';
      }
      if (filter === 'upcoming') {
        return (
          st === 'scheduled' ||
          st === 'confirmed' ||
          st === 'reschedule_requested' ||
          st === 'interview_requested'
        );
      }
      if (filter === 'completed') {
        return st === 'completed' || st === 'offer_extended';
      }
      if (filter === 'cancelled') {
        return st === 'cancelled' || st === 'declined';
      }
      return true;
    });
  }, [items, filter]);

  const openScheduleModal = (item: CompanyInterviewItem, prefillDate?: string) => {
    setScheduleTarget(item);
    setSchedDate(
      prefillDate || item.interview?.interview_date || new Date().toISOString().slice(0, 10)
    );
    setStartTime(item.interview?.start_time?.slice(0, 5) || '10:00');
    setEndTime(item.interview?.end_time?.slice(0, 5) || '10:45');
    setTimezone(item.interview?.timezone || getDefaultTimezone());
    setInterviewType(item.interview?.interview_type || 'Online');
    setMeetingUrlOrLocation(item.interview?.meeting_url_or_location || '');
    setInterviewerName(item.interview?.interviewer_name || '');
    setInterviewerEmail(item.interview?.interviewer_email || '');
    setInstructions(item.interview?.instructions || '');
    setModalInterviewMode(
      item.interview?.interview_mode ?? modeByApp[item.application_id] ?? defaultInterviewMode
    );
    setConfirmScheduleStep(false);
  };

  const handleValidateScheduleStep = () => {
    if (!schedDate || !startTime || !endTime) {
      pushToast({ title: 'Missing time', description: 'Select date, start time, and end time.', variant: 'warning' });
      return;
    }
    if (endTime <= startTime) {
      pushToast({ title: 'Invalid time range', description: 'End time must be after start time.', variant: 'warning' });
      return;
    }
    if (!meetingUrlOrLocation.trim()) {
      pushToast({
        title: 'Location / URL required',
        description: interviewType === 'Online' ? 'Enter a meeting link.' : 'Enter interview address/room.',
        variant: 'warning',
      });
      return;
    }
    if (!interviewerName.trim()) {
      pushToast({ title: 'Interviewer required', description: 'Enter the interviewer name.', variant: 'warning' });
      return;
    }
    setConfirmScheduleStep(true);
  };

  const handleConfirmSchedule = async () => {
    if (!scheduleTarget) return;
    setScheduling(true);
    const res = await scheduleCompanyInterview({
      campaignId: scheduleTarget.campaign_id,
      applicationId: scheduleTarget.application_id,
      interviewDate: schedDate,
      startTime,
      endTime,
      timezone,
      interviewType,
      meetingUrlOrLocation,
      interviewerName,
      interviewerEmail,
      instructions,
      interviewMode: modalInterviewMode,
    });
    setScheduling(false);

    if (!res.ok) {
      pushToast({ title: 'Scheduling blocked', description: res.message, variant: 'warning' });
      return;
    }

    setModeByApp((prev) => ({ ...prev, [scheduleTarget.application_id]: modalInterviewMode }));
    setScheduleTarget(null);
    pushToast({ title: 'Interview scheduled', description: res.message, variant: 'success' });
    await loadInterviews();
  };

  const handleCancelInterview = async () => {
    if (!cancelTarget?.interview?.id) return;
    setCancelling(true);
    const res = await cancelCompanyInterview(cancelTarget.interview.id, cancelReason);
    setCancelling(false);
    if (!res.ok) {
      pushToast({ title: 'Cancel failed', description: res.message, variant: 'warning' });
      return;
    }
    setCancelTarget(null);
    setCancelReason('');
    pushToast({ title: 'Interview cancelled', description: res.message, variant: 'info' });
    await loadInterviews();
  };

  const openFeedbackModal = (item: CompanyInterviewItem) => {
    setFeedbackTarget(item);
    setTechRating(item.feedback?.technical_knowledge ?? 4);
    setProbRating(item.feedback?.problem_solving ?? 4);
    setRoleRating(item.feedback?.role_specific_skills ?? 4);
    setCommRating(item.feedback?.job_relevant_communication ?? 4);
    setOverallRating(item.feedback?.overall_assessment ?? 4);
    setWrittenFeedback(item.feedback?.written_feedback ?? '');
    setRecommendation(item.feedback?.recommendation ?? 'select');
    setNextStage('Interview Completed');
    setStageReason('');
  };

  const handleSaveFeedback = async () => {
    if (!feedbackTarget?.interview?.id) return;
    setSavingFeedback(true);
    const res = await submitInterviewFeedbackAndStage({
      interviewId: feedbackTarget.interview.id,
      technicalKnowledge: techRating,
      problemSolving: probRating,
      roleSpecificSkills: roleRating,
      jobRelevantCommunication: commRating,
      overallAssessment: overallRating,
      writtenFeedback,
      recommendation,
      nextApplicationStatus: nextStage,
      statusReason: stageReason,
    });
    setSavingFeedback(false);

    if (!res.ok) {
      pushToast({ title: 'Feedback save failed', description: res.message, variant: 'warning' });
      return;
    }

    setFeedbackTarget(null);
    pushToast({ title: 'Feedback & stage updated', description: res.message, variant: 'success' });
    await loadInterviews();
  };

  // Calendar grid days
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDayIdx; i += 1) cells.push({ dateStr: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d += 1) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dateStr: `${year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [calendarMonth]);

  const wrapperClass = embedded
    ? 'space-y-6'
    : 'min-h-screen bg-bg-primary px-4 pt-24 pb-20 sm:px-6 lg:px-8 sm:pt-28';

  const innerContent = (
    <div className={embedded ? 'space-y-6' : 'mx-auto max-w-6xl space-y-6'}>
      {/* Header */}
      <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {!embedded && (
              <button
                type="button"
                onClick={() => navigate('/company/dashboard')}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                Interviews
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-text-main">
                Interviews &amp; Feedback
              </h1>
              <p className="mt-1 text-xs text-text-muted">
                Schedule shortlisted candidates, record feedback, and update hiring stages.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-600 dark:text-amber-300">
              {CALENDAR_INTEGRATION_STATUS.providerLabel}
            </span>
            <div className="inline-flex rounded-xl border border-line-subtle/15 bg-bg-inset p-1 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${
                  viewMode === 'list' ? 'bg-zinc-950 text-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]' : 'text-text-muted'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${
                  viewMode === 'calendar' ? 'bg-zinc-950 text-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]' : 'text-text-muted'
                }`}
              >
                <CalendarIcon className="h-3.5 w-3.5" />
                Calendar
              </button>
            </div>
          </div>
        </div>

        {/* Additive FH-4 Interview Mode Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle/10 pt-4">
          <div className="space-y-0.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
              Interview Delivery Mode
            </p>
            <p className="text-[11px] text-text-muted">
              {INTERVIEW_MODE_META[defaultInterviewMode].description}
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Interview delivery mode"
            className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-line-subtle/15 bg-bg-inset p-1"
          >
            {(
              ['ai_interview', 'meritiq_preferred', 'manual_company'] as InterviewDeliveryMode[]
            ).map((mode) => {
              const active = defaultInterviewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleSelectGlobalMode(mode)}
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-zinc-950 text-[#C8FF2E] shadow-sm dark:bg-[#C8FF2E] dark:text-[#090A0B]'
                      : 'text-text-muted hover:text-text-main'
                  }`}
                >
                  {INTERVIEW_MODE_META[mode].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 border-t border-line-subtle/10 pt-4">
          {(
            [
              ['all', `All Shortlisted (${items.length})`],
              ['upcoming', 'Upcoming Interviews'],
              ['pending_scheduling', 'Pending Scheduling'],
              ['completed', 'Completed'],
              ['cancelled', 'Cancelled / Declined'],
            ] as [InterviewFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === key
                  ? 'border-lime-600/55 dark:border-[#C8FF2E]/55 bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-text-main'
                  : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-300">
          {error}
        </div>
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : viewMode === 'calendar' ? (
        <div className="glass-panel rounded-3xl p-6 shadow-glass space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-text-main">
              {calendarMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                  )
                }
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-2 text-text-main"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                  )
                }
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-2 text-text-main"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold text-text-muted">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((cell, idx) => {
              if (!cell.dateStr) {
                return <div key={`empty-${idx}`} className="h-24 rounded-2xl bg-bg-inset/20" />;
              }
              const dayEvents = items.filter(
                (i) =>
                  i.interview?.interview_date === cell.dateStr &&
                  i.interview.interview_status !== 'cancelled'
              );

              return (
                <div
                  key={cell.dateStr}
                  className="flex h-24 flex-col justify-between rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-2 text-[11px]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-text-main">{cell.dayNum}</span>
                    {items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const pending = items.find((i) => !i.interview) ?? items[0];
                          openScheduleModal(pending, cell.dateStr!);
                        }}
                        className="rounded p-0.5 text-text-muted hover:text-lime-700 dark:hover:text-[#C8FF2E]"
                        title="Schedule on this date"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-1 overflow-y-auto">
                    {dayEvents.map((ev) => (
                      <button
                        key={ev.application_id}
                        type="button"
                        onClick={() => openScheduleModal(ev)}
                        className="block w-full truncate rounded bg-lime-500/20 dark:bg-[#C8FF2E]/20 px-1.5 py-0.5 text-left text-[10px] font-medium text-text-main"
                      >
                        {ev.interview?.start_time?.slice(0, 5)} {ev.candidate_name}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : categorized.length === 0 ? (
        <EmptyState
          icon={<CalendarIcon className="h-7 w-7" />}
          badge="No Matching Interviews"
          title={
            items.length === 0
              ? 'No Shortlisted Candidates Yet'
              : 'No Matching Interviews'
          }
          description="Lock a blind shortlist first to unlock candidate contact details for scheduling."
        />
      ) : (
        <div className="space-y-4">
          {categorized.map((item) => {
            const iv = item.interview;
            const latestResp = item.availability_responses?.[0];

            return (
              <div
                key={item.application_id}
                className="glass-panel rounded-3xl p-6 shadow-glass space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line-subtle/10 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-2.5 py-0.5 font-mono text-xs font-bold text-text-main">
                        {item.anonymous_applicant_id}
                      </span>
                      <span className="rounded-full border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-2.5 py-0.5 text-[11px] font-semibold text-lime-800 dark:text-[#C8FF2E]">
                        Stage: {item.application_status}
                      </span>
                      {iv && (
                        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-[#A8FFCB]">
                          Interview: {iv.interview_status.replace('_', ' ')}
                        </span>
                      )}
                      {(() => {
                        const rowMode =
                          iv?.interview_mode ?? modeByApp[item.application_id] ?? defaultInterviewMode;
                        return (
                          <span className="rounded-full border border-lime-600/35 bg-lime-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-lime-700 dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E]">
                            {INTERVIEW_MODE_META[rowMode].label}
                          </span>
                        );
                      })()}
                    </div>

                    <h2 className="font-display text-xl font-bold text-text-main">
                      {item.candidate_name}
                    </h2>
                    <p className="text-xs text-text-muted">
                      {item.job_title} ({item.department || 'General'})
                    </p>

                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-text-muted">
                      <span className="inline-flex items-center gap-1 text-text-main">
                        <Mail className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                        {item.candidate_email}
                      </span>
                      {item.candidate_phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                          {item.candidate_phone}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <MagneticButton variant="primary" onClick={() => openScheduleModal(item)}>
                      <CalendarIcon className="h-3.5 w-3.5" />
                      <span>{iv?.scheduled_at ? 'Reschedule' : 'Schedule Interview'}</span>
                    </MagneticButton>

                    {iv?.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => openFeedbackModal(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-600 dark:text-[#A8FFCB]"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" />
                          <span>{item.feedback ? 'Edit Feedback' : 'Record Feedback'}</span>
                        </button>

                        {iv.interview_status !== 'cancelled' &&
                          iv.interview_status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(item)}
                              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500 dark:text-rose-300"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Cancel</span>
                            </button>
                          )}
                      </>
                    )}
                  </div>
                </div>

                {/* Scheduled Details */}
                {iv?.scheduled_at ? (
                  <div className="grid gap-3 rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 text-xs sm:grid-cols-3">
                    <div>
                      <p className="text-text-muted">Scheduled Slot ({iv.timezone})</p>
                      <p className="mt-0.5 font-semibold text-text-main">
                        {iv.interview_date} • {iv.start_time?.slice(0, 5)} – {iv.end_time?.slice(0, 5)}
                      </p>
                      <p className="text-[11px] text-text-muted">
                        Local: {new Date(iv.scheduled_at).toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-text-muted">Format &amp; Venue</p>
                      <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-text-main">
                        {iv.interview_type === 'Online' ? (
                          <Video className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                        ) : (
                          <MapPin className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                        )}
                        {iv.interview_type}
                      </p>
                      {iv.meeting_url_or_location && (
                        <p className="truncate text-[11px] text-lime-700 dark:text-[#C8FF2E]">
                          {iv.meeting_url_or_location.startsWith('http') ? (
                            <a
                              href={iv.meeting_url_or_location}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 hover:underline"
                            >
                              Join Meeting Link <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            iv.meeting_url_or_location
                          )}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-text-muted">Interviewer</p>
                      <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-text-main">
                        <User className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                        {iv.interviewer_name || 'Assigned Panel'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-text-muted">
                    Pending scheduling — click <strong>Schedule Interview</strong> to send an invitation.
                  </p>
                )}

                {latestResp && (
                  <div className="rounded-xl border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-4 py-2.5 text-xs text-text-main">
                    <strong>Applicant Response ({latestResp.response_type.replace('_', ' ')}):</strong>{' '}
                    {latestResp.proposed_date
                      ? `${latestResp.proposed_date} ${latestResp.proposed_start_time ?? ''} (${latestResp.timezone}) — `
                      : ''}
                    {latestResp.reason || 'Confirmed availability'}
                  </div>
                )}

                {item.feedback && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-text-main">
                    <strong>Feedback Recorded:</strong> Overall {item.feedback.overall_assessment}/5 •
                    Recommendation: <strong>{item.feedback.recommendation.replace('_', ' ')}</strong> —{' '}
                    {item.feedback.written_feedback}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Schedule Modal */}
      {scheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl space-y-4 text-xs sm:p-8">
            <div className="flex items-start justify-between border-b border-line-subtle/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-text-main">
                  Schedule Interview — {scheduleTarget.candidate_name}
                </h2>
                <p className="text-text-muted">
                  {scheduleTarget.job_title} • ID {scheduleTarget.anonymous_applicant_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScheduleTarget(null)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!confirmScheduleStep ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-text-main">Interview Date *</label>
                    <input
                      type="date"
                      value={schedDate}
                      onChange={(e) => setSchedDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-text-main">Time Zone *</label>
                    <select
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                    >
                      {Array.from(new Set([timezone, ...TIMEZONE_CHOICES])).map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-text-main">Start Time *</label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-text-main">End Time *</label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-text-main">Interview Type *</label>
                    <select
                      value={interviewType}
                      onChange={(e) => setInterviewType(e.target.value as InterviewType)}
                      className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                    >
                      <option value="Online">Online (Video Call)</option>
                      <option value="In-person">In-person</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-text-main">
                      Interview Delivery Mode
                    </label>
                    <select
                      value={modalInterviewMode}
                      onChange={(e) => {
                        const nextMode = e.target.value as InterviewDeliveryMode;
                        setModalInterviewMode(nextMode);
                        if (scheduleTarget) {
                          void persistInterviewDeliveryMode(
                            scheduleTarget.application_id,
                            nextMode,
                            scheduleTarget.interview?.id
                          );
                        }
                      }}
                      className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                    >
                      <option value="ai_interview">AI Interview</option>
                      <option value="meritiq_preferred">MeritIQ-Preferred Assessment</option>
                      <option value="manual_company">Manual Company-Led</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-text-main">
                      {interviewType === 'Online' ? 'Meeting URL *' : 'Office Location *'}
                    </label>
                    <input
                      type="text"
                      value={meetingUrlOrLocation}
                      onChange={(e) => setMeetingUrlOrLocation(e.target.value)}
                      placeholder={
                        interviewType === 'Online'
                          ? 'https://meet.google.com/...'
                          : 'Campus HQ, Floor 3, Room A'
                      }
                      className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-text-main">Interviewer Name *</label>
                    <input
                      type="text"
                      value={interviewerName}
                      onChange={(e) => setInterviewerName(e.target.value)}
                      placeholder="e.g., Rohan Kulkarni (Staff Engineer)"
                      className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-text-main">
                      Interviewer Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={interviewerEmail}
                      onChange={(e) => setInterviewerEmail(e.target.value)}
                      placeholder="interviewer@company.com"
                      className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-text-main">Interview Instructions</label>
                  <textarea
                    rows={3}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Agenda, technical focus areas, or preparation instructions..."
                    className="mt-1 w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setScheduleTarget(null)}
                    className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 font-semibold text-text-muted"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleValidateScheduleStep}
                    className="rounded-xl bg-zinc-950 px-5 py-2 font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
                  >
                    Review &amp; Confirm
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 space-y-1.5">
                  <p className="font-semibold text-text-main">Confirm Interview Invitation</p>
                  <p className="text-text-main">
                    <strong>Candidate:</strong> {scheduleTarget.candidate_name} ({scheduleTarget.candidate_email})
                  </p>
                  <p className="text-text-main">
                    <strong>Slot:</strong> {schedDate} • {startTime} – {endTime} ({timezone})
                  </p>
                  <p className="text-text-main">
                    <strong>Format:</strong> {interviewType} — {meetingUrlOrLocation}
                  </p>
                  <p className="text-text-main">
                    <strong>Interviewer:</strong> {interviewerName}
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmScheduleStep(false)}
                    className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 font-semibold text-text-muted"
                  >
                    Edit Details
                  </button>
                  <button
                    type="button"
                    disabled={scheduling}
                    onClick={() => void handleConfirmSchedule()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-5 py-2 font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
                  >
                    {scheduling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    <span>Send Invitation</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cancel Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-3xl border border-rose-500/40 p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="font-display text-lg font-bold text-text-main">Cancel Interview</h3>
            <p className="text-text-muted">
              Notify {cancelTarget.candidate_name} that the interview is cancelled.
            </p>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Cancellation reason..."
              className="w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 font-semibold text-text-muted"
              >
                Keep
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void handleCancelInterview()}
                className="rounded-xl bg-rose-500 px-4 py-2 font-semibold text-white"
              >
                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Competency Rubric Feedback Modal */}
      {feedbackTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-emerald-500/40 p-6 shadow-2xl space-y-4 text-xs sm:p-8">
            <div className="flex items-start justify-between border-b border-line-subtle/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-text-main">
                  Structured Interview Feedback — {feedbackTarget.candidate_name}
                </h2>
                <p className="text-text-muted">
                  Rate job-relevant skills from 1 (Low) to 5 (Exceptional).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackTarget(null)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              {(
                [
                  ['Technical Knowledge', techRating, setTechRating],
                  ['Problem-Solving Ability', probRating, setProbRating],
                  ['Role-Specific Skills', roleRating, setRoleRating],
                  ['Job-Relevant Communication', commRating, setCommRating],
                  ['Overall Interview Assessment', overallRating, setOverallRating],
                ] as [string, number, (v: number) => void][]
              ).map(([label, value, setter]) => (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-2xl border border-line-subtle/15 bg-bg-inset px-4 py-2.5"
                >
                  <span className="font-semibold text-text-main">{label}</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setter(num)}
                        className={`rounded-lg p-1.5 transition ${
                          value >= num ? 'text-amber-400' : 'text-text-muted/30'
                        }`}
                      >
                        <Star className="h-4 w-4 fill-current" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-semibold text-text-main">Recommendation</label>
                <select
                  value={recommendation}
                  onChange={(e) => setRecommendation(e.target.value as InterviewRecommendation)}
                  className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                >
                  <option value="strong_select">Strong Select</option>
                  <option value="select">Select</option>
                  <option value="hold">Hold for Further Review</option>
                  <option value="not_selected">Not Selected</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-text-main">Recruitment Stage</label>
                <select
                  value={nextStage}
                  onChange={(e) =>
                    setNextStage(
                      e.target.value as 'Interview Completed' | 'Selected' | 'Not Selected'
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
                >
                  <option value="Interview Completed">Interview Completed</option>
                  <option value="Selected">Selected (Offer Stage)</option>
                  <option value="Not Selected">Not Selected</option>
                </select>
              </div>
            </div>

            <textarea
              rows={3}
              value={writtenFeedback}
              onChange={(e) => setWrittenFeedback(e.target.value)}
              placeholder="Competency-grounded interviewer notes..."
              className="w-full rounded-2xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
            />

            <input
              type="text"
              value={stageReason}
              onChange={(e) => setStageReason(e.target.value)}
              placeholder="Audit reason for stage update (optional)..."
              className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-text-main"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFeedbackTarget(null)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 font-semibold text-text-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingFeedback}
                onClick={() => void handleSaveFeedback()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-5 py-2 font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>{savingFeedback ? 'Saving...' : 'Save Evaluation & Update Stage'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return innerContent;
  return <div className={wrapperClass}>{innerContent}</div>;
}
