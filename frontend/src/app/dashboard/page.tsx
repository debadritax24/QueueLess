'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DashboardIndexRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/dashboard/appointments');
  }, [router]);
  return null;
}
