'use client';

import { Toaster } from 'sonner';
import { useTheme } from '@/components/providers/theme-provider';

export function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} richColors position="top-right" />;
}
