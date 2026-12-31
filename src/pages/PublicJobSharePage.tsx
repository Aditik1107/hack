import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MapPin,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/hooks/useAuth';
import {
  buildPublicJobUrl,
  buildShareIntentUrl,
  fetchPublicJobPosting,
  generateSocialCaptions,
} from '@/services/socialSyndicationService';
import type { PublicJobPosting, SocialPlatform } from '@/types/social';

export default function PublicJobSharePage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const navigate = useNavigate();
  const { authUser, role } = useAuth();
  const { pushToast } = useToast();

  const [posting, setPosting] = useState<PublicJobPosting | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!campaignId) {
      setError('Missing job campaign link.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void fetchPublicJobPosting(campaignId).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (!res.ok || !res.data) {
        setError(res.message);
        return;
      }
      setPosting(res.data);
    });

    return () => {
      cancelled = true;
    };
  }, [campaignId]);

  const handleCopyLink = async () => {
    const url = buildPublicJobUrl(campaignId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      pushToast({ title: 'Job link copied', description: 'Share this role anywhere.', variant: 'success' });
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      pushToast({ title: 'Copy failed', description: url, variant: 'warning' });
    }
  };

  const handleShare = (platform: Exclude<SocialPlatform, 'instagram'>) => {
    if (!posting) return;
    const url = buildPublicJobUrl(posting.campaign.id);
    const reqSkills = posting.skills
      .filter((s) => s.skill_category === 'required_technical')
      .map((s) => s.skill_name);
    const captions = generateSocialCaptions({
      companyName: posting.campaign.company_name_snapshot,
      jobTitle: posting.campaign.job_title,
      department: posting.campaign.department,
      jobType: posting.campaign.job_type,
      workMode: posting.campaign.work_mode,
      jobLocation: posting.campaign.job_location,
      vacancies: posting.campaign.vacancies,
      applicationDeadline: posting.campaign.application_deadline,
      requiredSkills: reqSkills,
      jobUrl: url,
    });
    const shareUrl = buildShareIntentUrl(platform, captions[platform], url);
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  };

  if (loading) {
    return (
      <div className="min-h-screen px-4 pb-20 pt-32 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-center gap-3 rounded-3xl border border-line-subtle/15 bg-bg-card/80 p-14 text-sm text-text-muted">
          <Loader2 className="h-5 w-5 animate-spin text-lime-600 dark:text-[#C8FF2E]" />
          <span>Loading published MeritIQ role...</span>
        </div>
      </div>
    );
  }

  if (error || !posting) {
    return (
      <div className="min-h-screen px-4 pb-20 pt-32 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl glass-panel rounded-3xl p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="mt-3 font-display text-2xl font-bold text-text-main">
            Role Unavailable
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            {error || 'This job posting is closed or no longer published.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/"
              className="rounded-xl border border-line-subtle/20 bg-bg-inset px-5 py-2.5 text-xs font-semibold text-text-main"
            >
              Explore MeritIQ
            </Link>
            <Link
              to="/register/applicant"
              className="rounded-xl bg-lime-600 px-5 py-2.5 text-xs font-bold text-white dark:bg-[#C8FF2E] dark:text-[#090B0E]"
            >
              Browse Open Roles
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { campaign, skills } = posting;
  const requiredSkills = skills.filter((s) => s.skill_category === 'required_technical');
  const preferredSkills = skills.filter((s) => s.skill_category === 'preferred_technical');
  const softSkills = skills.filter((s) => s.skill_category === 'soft_skill');

  const handlePrimaryCta = () => {
    if (authUser && role === 'applicant') {
      navigate('/applicant/opportunities');
      return;
    }
    if (authUser && role === 'company') {
      navigate('/company/campaigns');
      return;
    }
    navigate('/register/applicant');
  };

  return (
    <div className="min-h-screen px-4 pb-24 pt-28 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Hero Role Header */}
        <section className="glass-panel rounded-3xl border border-line-subtle/20 p-6 shadow-glass sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-500/35 bg-lime-500/12 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-lime-700 dark:text-[#C8FF2E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Blind Skill-First Hiring • Zero College Filter
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-3 py-1.5 text-xs font-semibold text-text-main hover:border-lime-500/45"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-lime-600 dark:text-[#C8FF2E]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                Copy Link
              </button>
              <button
                type="button"
                onClick={() => handleShare('linkedin')}
                className="rounded-xl border border-line-subtle/20 bg-bg-inset px-2.5 py-1.5 font-mono text-[11px] font-bold text-text-muted hover:text-text-main"
                title="Share on LinkedIn"
              >
                LI
              </button>
              <button
                type="button"
                onClick={() => handleShare('x')}
                className="rounded-xl border border-line-subtle/20 bg-bg-inset px-2.5 py-1.5 font-mono text-[11px] font-bold text-text-muted hover:text-text-main"
                title="Share on X"
              >
                X
              </button>
              <button
                type="button"
                onClick={() => handleShare('whatsapp')}
                className="rounded-xl border border-line-subtle/20 bg-bg-inset px-2.5 py-1.5 font-mono text-[11px] font-bold text-text-muted hover:text-text-main"
                title="Share on WhatsApp"
              >
                WA
              </button>
              <button
                type="button"
                onClick={() => handleShare('telegram')}
                className="rounded-xl border border-line-subtle/20 bg-bg-inset px-2.5 py-1.5 font-mono text-[11px] font-bold text-text-muted hover:text-text-main"
                title="Share on Telegram"
              >
                TG
              </button>
            </div>
          </div>

          <div className="mt-5">
            <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-text-muted">
              <Building2 className="h-3.5 w-3.5" />
              {campaign.company_name_snapshot} • {campaign.department || 'Engineering'}
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-text-main sm:text-4xl">
              {campaign.job_title}
            </h1>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-text-muted">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-1.5 font-medium text-text-main">
              <Briefcase className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
              {campaign.job_type}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-1.5 font-medium text-text-main">
              <MapPin className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
              {campaign.work_mode}
              {campaign.job_location ? ` (${campaign.job_location})` : ''}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-1.5 font-medium text-text-main">
              <Users className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
              {campaign.vacancies} {campaign.vacancies === 1 ? 'Vacancy' : 'Vacancies'}
            </span>
            {campaign.application_deadline && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-1.5 font-medium text-text-main">
                <Calendar className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                Apply by {campaign.application_deadline}
              </span>
            )}
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <MagneticButton variant="primary" onClick={handlePrimaryCta}>
              <span>
                {authUser && role === 'applicant'
                  ? 'Apply Blindly in Dashboard'
                  : authUser && role === 'company'
                    ? 'Open Company Campaigns'
                    : 'Apply Blindly on MeritIQ'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>
            {!authUser && (
              <Link
                to="/login"
                className="rounded-2xl border border-line-subtle/20 bg-bg-inset px-5 py-3 text-xs font-semibold text-text-main transition hover:border-lime-500/45"
              >
                Already registered? Sign In
              </Link>
            )}
          </div>
        </section>

        {/* Description & Skills */}
        <section className="glass-panel rounded-3xl border border-line-subtle/15 p-6 shadow-glass sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold text-text-main">About the Role</h2>
            <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-text-muted">
              {campaign.job_description}
            </p>
          </div>

          {(requiredSkills.length > 0 || preferredSkills.length > 0 || softSkills.length > 0) && (
            <div className="space-y-4 border-t border-line-subtle/10 pt-5">
              {requiredSkills.length > 0 && (
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Required Technical Skills
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {requiredSkills.map((s) => (
                      <span
                        key={s.id}
                        className="rounded-xl border border-lime-500/35 bg-lime-500/10 px-3 py-1 text-xs font-semibold text-text-main"
                      >
                        {s.skill_name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {preferredSkills.length > 0 && (
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Preferred Skills
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {preferredSkills.map((s) => (
                      <span
                        key={s.id}
                        className="rounded-xl border border-line-subtle/20 bg-bg-inset px-3 py-1 text-xs font-medium text-text-muted"
                      >
                        {s.skill_name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {softSkills.length > 0 && (
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Collaboration &amp; Ownership
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {softSkills.map((s) => (
                      <span
                        key={s.id}
                        className="rounded-xl border border-line-subtle/15 bg-bg-inset/70 px-3 py-1 text-xs text-text-muted"
                      >
                        {s.skill_name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* How Blind Evaluation Works */}
          <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/65 p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-text-main">
              <CheckCircle2 className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
              How MeritIQ Evaluates Your Application
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-xl border border-line-subtle/10 bg-bg-card p-3">
                <p className="font-mono text-[10px] text-lime-700 dark:text-[#C8FF2E]">01</p>
                <p className="mt-1 font-semibold text-text-main">Blind ID Issued</p>
                <p className="mt-0.5 text-[11px] text-text-muted">
                  Your name, college, and grades stay hidden from reviewers.
                </p>
              </div>
              <div className="rounded-xl border border-line-subtle/10 bg-bg-card p-3">
                <p className="font-mono text-[10px] text-lime-700 dark:text-[#C8FF2E]">02</p>
                <p className="mt-1 font-semibold text-text-main">Real Work Task</p>
                <p className="mt-0.5 text-[11px] text-text-muted">
                  Submit practical work scored transparently against the rubric.
                </p>
              </div>
              <div className="rounded-xl border border-line-subtle/10 bg-bg-card p-3">
                <p className="font-mono text-[10px] text-lime-700 dark:text-[#C8FF2E]">03</p>
                <p className="mt-1 font-semibold text-text-main">Skill Verification</p>
                <p className="mt-0.5 text-[11px] text-text-muted">
                  Short tailored follow-up quiz &amp; coding OA verify real authorship.
                </p>
              </div>
              <div className="rounded-xl border border-line-subtle/10 bg-bg-card p-3">
                <p className="font-mono text-[10px] text-lime-700 dark:text-[#C8FF2E]">04</p>
                <p className="mt-1 font-semibold text-text-main">Shortlist Reveal</p>
                <p className="mt-0.5 text-[11px] text-text-muted">
                  Identity unlocks only after the hiring team locks the merit shortlist.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle/10 pt-4 text-xs text-text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Share2 className="h-3.5 w-3.5" />
              Auto-syndicated via MeritIQ Social Hub
            </span>
            <Link to="/demo" className="font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]">
              See how blind shortlisting works →
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
