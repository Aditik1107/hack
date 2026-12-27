import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { fetchApplicantBundle } from '@/services/applicantService';
import type { ApplicantBundle } from '@/types/applicant';

export function useApplicantProfile() {
  const { authUser, role } = useAuth();
  const [bundle, setBundle] = useState<ApplicantBundle | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!authUser || role !== 'applicant') {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await fetchApplicantBundle(authUser.id);
    if (res.ok && res.data) {
      setBundle(res.data);
      setError(null);
    } else {
      setError(res.message);
    }
    setLoading(false);
  }, [authUser, role]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
    bundle,
    setBundle,
    loading,
    error,
    reload,
  };
}
