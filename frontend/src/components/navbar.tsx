'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { CalendarCheck2, LogOut, Menu, Shield, Store, User, X } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function Navbar() {
  const { profile, signOut, configured } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await signOut();
    setMobileOpen(false);
    router.push('/login');
  };

  const navLinks = [
    { href: '/explore', label: 'Explore Services' },
    ...(profile?.role === 'customer'
      ? [{ href: '/dashboard/appointments', label: 'My Appointments' }]
      : []),
    ...(profile?.role === 'provider' ? [{ href: '/provider', label: 'Provider Studio' }] : []),
    ...(profile?.role === 'admin' ? [{ href: '/admin', label: 'Admin Console' }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      {!configured && (
        <div className="bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-800 border-b border-amber-200">
          Supabase credentials are not yet configured in <code>frontend/.env.local</code>. Connect your project keys to enable authentication and live data.
        </div>
      )}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <CalendarCheck2 className="h-5 w-5" />
            </span>
            <span>QueueLess</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    active ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-3">
          {profile ? (
            <>
              <Link
                href={
                  profile.role === 'admin'
                    ? '/admin'
                    : profile.role === 'provider'
                    ? '/provider/settings'
                    : '/dashboard/profile'
                }
                className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
              >
                {profile.role === 'admin' ? (
                  <Shield className="h-4 w-4 text-primary" />
                ) : profile.role === 'provider' ? (
                  <Store className="h-4 w-4 text-primary" />
                ) : (
                  <User className="h-4 w-4 text-primary" />
                )}
                <span className="font-medium max-w-[140px] truncate">{profile.full_name}</span>
                <Badge variant="secondary" className="capitalize">
                  {profile.role}
                </Badge>
              </Link>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild>
                <Link href="/register">Get Started</Link>
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="md:hidden rounded-md p-2 text-muted-foreground hover:bg-accent"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t bg-background px-4 py-4 space-y-3">
          <div className="flex flex-col space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium hover:bg-accent"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="border-t pt-3 flex flex-col gap-2">
            {profile ? (
              <Button variant="outline" onClick={handleLogout} className="justify-start">
                <LogOut className="h-4 w-4" />
                Logout ({profile.full_name})
              </Button>
            ) : (
              <>
                <Button variant="outline" asChild onClick={() => setMobileOpen(false)}>
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild onClick={() => setMobileOpen(false)}>
                  <Link href="/register">Create Account</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
