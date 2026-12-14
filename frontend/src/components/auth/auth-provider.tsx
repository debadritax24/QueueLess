'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Session } from '@supabase/supabase-js';
import { SignInModal } from '@/components/auth/sign-in-modal';
import { ApiClientError, apiRequest } from '@/lib/api';
import { getDefaultDashboardPath, sanitizeRedirectPath } from '@/lib/auth';
import {
  getSupabaseBrowserClient,
  getSupabaseConfigIssue,
  isSupabaseConfigured,
} from '@/lib/supabase/client';
import type { Profile, ServiceProvider } from '@/types/api';

export interface AuthRefreshResult {
  profile: Profile | null;
  provider: ServiceProvider | null;
  error?: string;
  errorCode?: string;
  usedFallback?: boolean;
}

interface AuthContextValue {
  loading: boolean;
  configured: boolean;
  configIssue: string | null;
  authError: string | null;
  profile: Profile | null;
  provider: ServiceProvider | null;
  refreshAuth: (knownSession?: Session | null) => Promise<AuthRefreshResult>;
  signOut: () => Promise<void>;
  openSignInModal: (redirectPath?: string) => void;
  closeSignInModal: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  loading: true,
  configured: false,
  configIssue: null,
  authError: null,
  profile: null,
  provider: null,
  refreshAuth: async () => ({ profile: null, provider: null }),
  signOut: async () => {},
  openSignInModal: () => {},
  closeSignInModal: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [provider, setProvider] = useState<ServiceProvider | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const [modalRedirect, setModalRedirect] = useState<string | null>(null);
  const inFlightRef = useRef<Promise<AuthRefreshResult> | null>(null);

  const configured = isSupabaseConfigured();
  const configIssue = getSupabaseConfigIssue();

  const refreshAuth = useCallback((knownSession?: Session | null): Promise<AuthRefreshResult> => {
    if (inFlightRef.current) {
      return inFlightRef.current;
    }

    const run = async (): Promise<AuthRefreshResult> => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setProfile(null);
        setProvider(null);
        setAuthError(null);
        setLoading(false);
        return { profile: null, provider: null };
      }

      try {
        const session =
          knownSession !== undefined
            ? knownSession
            : (await supabase.auth.getSession()).data.session;

        if (!session) {
          setProfile(null);
          setProvider(null);
          setAuthError(null);
          return { profile: null, provider: null };
        }

        // Fast path: read the user's own RLS-protected profile directly from Supabase
        // instead of waiting on `/api/v1/auth/me` proxy + backend cold starts during sign-in.
        const { data: directProfile, error: directProfileErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle();

        if (!directProfileErr && directProfile) {
          const typedProfile = directProfile as Profile;
          if (!typedProfile.is_active) {
            const suspendedMsg = 'Your account has been suspended by an administrator.';
            await supabase.auth.signOut();
            setProfile(null);
            setProvider(null);
            setAuthError(suspendedMsg);
            return {
              profile: null,
              provider: null,
              error: suspendedMsg,
              errorCode: 'ACCOUNT_SUSPENDED',
            };
          }

          let directProvider: ServiceProvider | null = null;
          if (typedProfile.role === 'provider') {
            const { data: prov } = await supabase
              .from('service_providers')
              .select('*')
              .eq('user_id', session.user.id)
              .maybeSingle();
            directProvider = (prov as ServiceProvider | null) ?? null;
          }

          setProfile(typedProfile);
          setProvider(directProvider);
          setAuthError(null);
          return { profile: typedProfile, provider: directProvider };
        }

        // Fallback to backend `/auth/me` if direct RLS read did not return a profile
        try {
          const signal =
            typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
              ? AbortSignal.timeout(5000)
              : undefined;
          const res = await apiRequest<{ profile: Profile; provider: ServiceProvider | null }>(
            '/auth/me',
            { auth: true, signal }
          );
          setProfile(res.data.profile);
          setProvider(res.data.provider);
          setAuthError(null);
          return { profile: res.data.profile, provider: res.data.provider };
        } catch (apiErr) {
          if (apiErr instanceof ApiClientError && apiErr.status === 403) {
            await supabase.auth.signOut();
            setProfile(null);
            setProvider(null);
            setAuthError(apiErr.message);
            return {
              profile: null,
              provider: null,
              error: apiErr.message,
              errorCode: apiErr.code,
            };
          }

          const message =
            apiErr instanceof Error ? apiErr.message : 'Unable to load your account profile.';
          setProfile(null);
          setProvider(null);
          setAuthError(message);
          return {
            profile: null,
            provider: null,
            error: message,
            errorCode: apiErr instanceof ApiClientError ? apiErr.code : undefined,
          };
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to verify session.';
        setProfile(null);
        setProvider(null);
        setAuthError(message);
        return { profile: null, provider: null, error: message };
      } finally {
        setLoading(false);
        inFlightRef.current = null;
      }
    };

    const promise = run();
    inFlightRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    refreshAuth();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setProvider(null);
        setAuthError(null);
        setLoading(false);
        return;
      }
      refreshAuth(session);
    });

    return () => subscription.unsubscribe();
  }, [refreshAuth]);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setProfile(null);
    setProvider(null);
    setAuthError(null);
  }, []);

  const openSignInModal = useCallback(
    (redirectPath?: string) => {
      const safe = sanitizeRedirectPath(redirectPath);
      if (profile) {
        router.push(safe ?? getDefaultDashboardPath(profile.role));
        return;
      }
      setModalRedirect(safe);
      setSignInOpen(true);
    },
    [profile, router]
  );

  const closeSignInModal = useCallback(() => {
    setSignInOpen(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        loading,
        configured,
        configIssue,
        authError,
        profile,
        provider,
        refreshAuth,
        signOut,
        openSignInModal,
        closeSignInModal,
      }}
    >
      {children}
      <SignInModal open={signInOpen} onOpenChange={setSignInOpen} redirectTo={modalRedirect} />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
