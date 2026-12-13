'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth/auth-provider';
import { getDefaultDashboardPath } from '@/lib/auth';

export default function DashboardIndexRedirect() {
  const router = useRouter();
  const { loading, profile } = useAuth();

  useEffect(() => {
    if (loading) return;
    router.replace(getDefaultDashboardPath(profile?.role));
  }, [loading, profile, router]);

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md items-center justify-center px-4 text-sm text-muted-foreground">
      Opening your QueueLess dashboard...
    </div>
  );
}
