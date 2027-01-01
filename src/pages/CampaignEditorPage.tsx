import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { CampaignWizard } from '@/components/campaigns/CampaignWizard';
import { useAuth } from '@/hooks/useAuth';
import { useCompanyProfile } from '@/hooks/useCompanyProfile';
import { fetchCampaignById } from '@/services/campaignService';
import type { CompanyCampaignBundle } from '@/types/campaign';

export default function CampaignEditorPage() {
  const { campaignId } = useParams<{ campaignId?: string }>();
  const navigate = useNavigate();
  const { authUser } = useAuth();
  const { bundle: companyBundle, loading: companyLoading } = useCompanyProfile();

  const [existingBundle, setExistingBundle] = useState<CompanyCampaignBundle | null>(null);
  const [loadingCampaign, setLoadingCampaign] = useState(Boolean(campaignId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!campaignId) {
      setExistingBundle(null);
      setLoadingCampaign(false);
      return;
    }

    let cancelled = false;
    setLoadingCampaign(true);
    setError(null);

    void fetchCampaignById(campaignId).then((res) => {
      if (cancelled) return;
      setLoadingCampaign(false);
      if (!res.ok || !res.data) {
        setError(res.message);
        return;
      }
      setExistingBundle(res.data);
    });

    return () => {
      cancelled = true;
    };
  }, [campaignId]);

  if (companyLoading || loadingCampaign) {
    return (
      <div className="min-h-screen bg-bg-primary px-4 pb-16 pt-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  if (!authUser || !companyBundle) {
    return (
      <div className="min-h-screen bg-bg-primary px-4 pb-16 pt-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl glass-panel rounded-3xl p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="mt-3 font-display text-xl font-bold text-text-main">
            Company Profile Required
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            Please complete your company onboarding profile before creating hiring campaigns.
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-bg-primary px-4 pb-16 pt-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl glass-panel rounded-3xl p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="mt-3 font-display text-xl font-bold text-text-main">
            Unable to Load Campaign
          </h1>
          <p className="mt-2 text-sm text-text-muted">{error}</p>
          <button
            type="button"
            onClick={() => navigate('/company/campaigns')}
            className="mt-5 rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-[#C8FF2E] transition hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
          >
            Back to Campaigns
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-primary px-4 pb-20 pt-28 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <CampaignWizard
          userId={authUser.id}
          companyId={companyBundle.company.id}
          companyName={companyBundle.company.company_name}
          existingBundle={existingBundle}
          onSaved={(saved) => {
            setExistingBundle(saved);
            if (saved.campaign.status === 'published' || saved.campaign.status === 'closed') {
              navigate('/company/campaigns');
            }
          }}
          onCancel={() => navigate('/company/campaigns')}
        />
      </div>
    </div>
  );
}
