'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { DEMO_ACCOUNT_PASSWORD, DEMO_ACCOUNTS, type DemoAccountOption } from '@/lib/auth';
import { cn } from '@/lib/utils';

interface DemoAccountsPanelProps {
  onSelect: (account: DemoAccountOption, password: string) => void;
  disabled?: boolean;
}

export function DemoAccountsPanel({ onSelect, disabled = false }: DemoAccountsPanelProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-border/80 bg-surface-subtle/70">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-accent" />
          <span>Seeded demo credentials (local testing)</span>
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div className="border-t border-border/70 px-4 py-3 space-y-2.5">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Click a role below to prefill credentials (password:{' '}
            <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-secondary-foreground">
              {DEMO_ACCOUNT_PASSWORD}
            </code>
            ). Run <code className="font-mono text-[11px]">npm run seed</code> first against your
            Supabase project.
          </p>

          <div className="grid gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                disabled={disabled}
                onClick={() => onSelect(acct, DEMO_ACCOUNT_PASSWORD)}
                className={cn(
                  'group flex flex-col items-start gap-1 rounded-xl border border-border bg-card p-2.5 text-left transition-all',
                  'hover:border-primary/50 hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  'disabled:pointer-events-none disabled:opacity-50'
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground truncate">
                    {acct.label}
                  </span>
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px] shrink-0">
                    {acct.badge}
                  </Badge>
                </div>
                <span className="text-[11px] font-mono text-muted-foreground truncate w-full">
                  @{acct.username} &middot; {acct.email}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
