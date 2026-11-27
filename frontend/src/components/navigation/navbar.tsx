'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, LayoutDashboard, LogOut, Menu, Settings, User, X } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { BrandLogo } from '@/components/shared/brand-logo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NAV_PUBLIC_LINKS } from '@/lib/constants';

export function Navbar() {
  const { profile, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await signOut();
    setMobileOpen(false);
    router.push('/login');
  };

  const roleDestination =
    profile?.role === 'admin'
      ? { href: '/admin', label: 'Admin Console' }
      : profile?.role === 'provider'
      ? { href: '/provider', label: 'Provider Studio' }
      : { href: '/dashboard/appointments', label: 'My Appointments' };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7EAE6] bg-[#F7F8F6]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <BrandLogo />

          <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
            {NAV_PUBLIC_LINKS.map((link) => {
              const active = link.href === '/explore' && pathname.startsWith('/explore');
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B38] ${
                    active
                      ? 'bg-[#EEF1ED] text-[#19231D]'
                      : 'text-[#737D76] hover:bg-[#EEF1ED]/70 hover:text-[#19231D]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            {profile && (
              <Link
                href={roleDestination.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  pathname.startsWith(roleDestination.href)
                    ? 'bg-[#DDE8DF] text-[#193B2A]'
                    : 'text-[#234B38] hover:bg-[#DDE8DF]/60'
                }`}
              >
                {roleDestination.label}
              </Link>
            )}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-2.5">
          {profile ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2 pr-2.5">
                  <User className="h-4 w-4 text-[#234B38]" />
                  <span className="max-w-[140px] truncate">{profile.full_name}</span>
                  <Badge variant="sage" className="capitalize">
                    {profile.role}
                  </Badge>
                  <ChevronDown className="h-3.5 w-3.5 text-[#737D76]" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => router.push(roleDestination.href)}>
                  <LayoutDashboard className="h-4 w-4 text-[#234B38]" />
                  {roleDestination.label}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    router.push(
                      profile.role === 'provider' ? '/provider/settings' : '/dashboard/profile'
                    )
                  }
                >
                  <Settings className="h-4 w-4 text-[#737D76]" />
                  Account settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleLogout} className="text-rose-700 focus:text-rose-700">
                  <LogOut className="h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link href="/login">Login</Link>
              </Button>
              <Button asChild>
                <Link href="/register">Get started</Link>
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E7EAE6] bg-white text-[#19231D] hover:bg-[#EEF1ED] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B38]"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E7EAE6] bg-white px-4 py-4 space-y-3">
          <nav className="flex flex-col space-y-1" aria-label="Mobile navigation">
            {NAV_PUBLIC_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#19231D] hover:bg-[#EEF1ED]"
              >
                {link.label}
              </Link>
            ))}
            {profile && (
              <Link
                href={roleDestination.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-[#DDE8DF]/60 px-3 py-2.5 text-sm font-medium text-[#193B2A]"
              >
                {roleDestination.label}
              </Link>
            )}
          </nav>

          <div className="border-t border-[#E7EAE6] pt-3 flex flex-col gap-2">
            {profile ? (
              <Button variant="outline" onClick={handleLogout} className="justify-start">
                <LogOut className="h-4 w-4" />
                Sign out ({profile.full_name})
              </Button>
            ) : (
              <>
                <Button variant="outline" asChild onClick={() => setMobileOpen(false)}>
                  <Link href="/login">Login</Link>
                </Button>
                <Button asChild onClick={() => setMobileOpen(false)}>
                  <Link href="/register">Get started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
