'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { UserRole } from '@/types/api';

export function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { loading, configured, configIssue, profile } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && configured && !profile) {
      const target =
        pathname && pathname !== '/login'
          ? `/login?redirect=${encodeURIComponent(pathname)}`
          : '/login';
      router.replace(target);
    }
  }, [loading, configured, profile, pathname, router]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!configured) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <ShieldAlert className="mx-auto h-8 w-8 text-amber-600 dark:text-amber-400" />
            <h2 className="text-lg font-semibold text-foreground">Supabase Configuration Needed</h2>
            <p className="text-sm text-muted-foreground">
              {configIssue ||
                'Add your valid Supabase project keys to the root .env file to access authenticated dashboards.'}
            </p>
            <Button asChild variant="outline">
              <Link href="/">Return Home</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!profile) {
    return null;
  }

  if (!allowedRoles.includes(profile.role)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <ShieldAlert className="mx-auto h-8 w-8 text-rose-600 dark:text-rose-400" />
            <h2 className="text-lg font-semibold text-foreground">Access Restricted</h2>
            <p className="text-sm text-muted-foreground">
              Your account role (<strong className="capitalize text-foreground">{profile.role}</strong>) does not have
              permission to view this section.
            </p>
            <Button asChild>
              <Link href="/">Go Home</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
