'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/auth/auth-provider';
import { useTheme } from '@/components/providers/theme-provider';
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

export function Navbar() {
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme, mounted } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMenuOpen(false);
    };
    mq.addEventListener('change', onMediaChange);
    return () => {
      mq.removeEventListener('change', onMediaChange);
    };
  }, []);

  const handleLogout = async () => {
    await signOut();
    setMenuOpen(false);
    router.push('/login');
  };

  const roleDestination =
    profile?.role === 'admin'
      ? { href: '/admin', label: 'Admin Console' }
      : profile?.role === 'provider'
      ? { href: '/provider', label: 'Provider Studio' }
      : { href: '/dashboard/appointments', label: 'My Appointments' };

  const navLinkClass =
    'inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[13px] font-medium text-foreground/85 transition-colors hover:text-[#850E35] dark:hover:text-[#EE6983] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

  return (
    <header className="sticky top-0 z-50 border-b border-border/75 bg-[#FFF9F0]/90 dark:bg-[#16090E]/90 backdrop-blur-xl transition-colors duration-200">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Geometric Logo */}
        <BrandLogo />

        {/* Center: 4 Editorial Navigation Links matching reference */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          <DropdownMenu>
            <DropdownMenuTrigger className={navLinkClass}>
              Personal <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              <DropdownMenuItem onSelect={() => router.push('/explore')}>
                Explore Marketplace
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push('/explore?sort=duration_asc')}>
                Quickest Appointments
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push('/dashboard/appointments')}>
                My Appointments
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push('/dashboard/profile')}>
                Profile &amp; Timezone
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger className={navLinkClass}>
              Business <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              <DropdownMenuItem onSelect={() => router.push('/provider')}>
                Provider Studio
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push('/provider/services')}>
                Manage Services
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push('/provider/availability')}>
                Weekly Shifts &amp; Holidays
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => router.push('/register?role=provider')}>
                List Your Business
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Link href="/#pricing" className={navLinkClass}>
            Pricing
          </Link>

          <DropdownMenu>
            <DropdownMenuTrigger className={navLinkClass}>
              Company <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuItem onSelect={() => router.push('/about')}>
                About QueueLess
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push('/#features')}>
                Platform Features
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push('/#blog')}>
                Editorial Blog
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push('/contact')}>
                Contact Us
              </DropdownMenuItem>
              {profile?.role === 'admin' && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => router.push('/admin')}>
                    Admin Console
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        {/* Right: Theme Toggle + Auth Pills */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={mounted && theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={mounted && theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border/80 bg-[#FFE8E8]/80 dark:bg-secondary/70 text-[#850E35] dark:text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {mounted && theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>

          {profile ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-8 items-center gap-2 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="max-w-[115px] truncate">
                    {profile.username || profile.full_name}
                  </span>
                  <Badge
                    variant="secondary"
                    className="hidden sm:inline-flex capitalize px-1.5 py-0 text-[10px]"
                  >
                    {profile.role}
                  </Badge>
                  <ChevronDown className="h-3 w-3 opacity-70" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onSelect={() => router.push(roleDestination.href)}>
                  <LayoutDashboard className="h-4 w-4 text-[#850E35] dark:text-[#EE6983]" />
                  {roleDestination.label}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    router.push(
                      profile.role === 'provider' ? '/provider/settings' : '/dashboard/profile'
                    )
                  }
                >
                  <Settings className="h-4 w-4 text-muted-foreground" />
                  Account settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={handleLogout}
                  className="text-rose-600 dark:text-rose-400 focus:text-rose-700 dark:focus:text-rose-300"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                href="/login"
                className="inline-flex h-8 items-center justify-center rounded-full border border-border bg-card px-4 text-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="inline-flex h-8 items-center justify-center rounded-full bg-primary px-4 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Sign up
              </Link>
            </div>
          )}

          {/* Mobile Drawer Button */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation Drawer */}
      {menuOpen && (
        <div className="md:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-card/95 backdrop-blur-xl shadow-elevated">
          <div className="mx-auto max-w-7xl px-4 py-5 space-y-5">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Platform
                </p>
                <div className="flex flex-col space-y-1">
                  {[
                    { href: '/explore', label: 'Explore services' },
                    { href: '/#features', label: 'Features' },
                    { href: '/#pricing', label: 'Pricing' },
                    { href: '/#faq', label: 'FAQ' },
                    { href: '/#blog', label: 'Blog' },
                  ].map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-lg px-2 py-1.5 text-foreground/85 hover:bg-secondary hover:text-foreground"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Portals
                </p>
                <div className="flex flex-col space-y-1">
                  {[
                    { href: '/dashboard/appointments', label: 'Customer Portal' },
                    { href: '/provider', label: 'Provider Studio' },
                    ...(profile?.role === 'admin'
                      ? [{ href: '/admin', label: 'Admin Console' }]
                      : []),
                    { href: '/about', label: 'About Us' },
                    { href: '/contact', label: 'Contact' },
                  ].map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-lg px-2 py-1.5 text-foreground/85 hover:bg-secondary hover:text-foreground"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {!profile && (
              <div className="flex gap-2 border-t border-border pt-4">
                <Button size="sm" variant="default" className="flex-1" asChild>
                  <Link href="/login" onClick={() => setMenuOpen(false)}>
                    Log in
                  </Link>
                </Button>
                <Button size="sm" variant="outline" className="flex-1" asChild>
                  <Link href="/register" onClick={() => setMenuOpen(false)}>
                    Sign up
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
