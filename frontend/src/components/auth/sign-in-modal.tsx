'use client';

import React from 'react';
import Link from 'next/link';
import { SignInCard } from '@/components/auth/sign-in-card';
import { BrandLogo } from '@/components/shared/brand-logo';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface SignInModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  redirectTo?: string | null;
}

export function SignInModal({ open, onOpenChange, redirectTo }: SignInModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl p-6 sm:p-7">
        <DialogHeader className="space-y-2 pr-6">
          <BrandLogo size="sm" />
          <DialogTitle className="font-serif text-2xl sm:text-3xl font-normal tracking-tight">
            Sign in to QueueLess
          </DialogTitle>
          <DialogDescription>
            Enter your username or email and password to access your dashboard, or recover access
            with a magic link.
          </DialogDescription>
        </DialogHeader>

        <SignInCard
          compact
          redirectTo={redirectTo}
          onSuccess={() => onOpenChange(false)}
          onNavigate={() => onOpenChange(false)}
        />

        <div className="mt-3 text-center">
          <Link
            href="/login"
            onClick={() => onOpenChange(false)}
            className="text-[11px] font-medium text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
          >
            Open full sign-in page
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
