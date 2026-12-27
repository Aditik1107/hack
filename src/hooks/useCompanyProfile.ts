import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { fetchCompanyBundle } from '@/services/companyService';
import type { CompanyBundle } from '@/types/company';

export function useCompanyProfile() {
  const { authUser, role } = useAuth();
  const [bundle, setBundle] = useState<CompanyBundle | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!authUser || role !== 'company') {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await fetchCompanyBundle(authUser.id);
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
