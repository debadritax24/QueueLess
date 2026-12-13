'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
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
  refreshAuth: () => Promise<AuthRefreshResult>;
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

  const refreshAuth = useCallback((): Promise<AuthRefreshResult> => {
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
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          setProfile(null);
          setProvider(null);
          setAuthError(null);
          return { profile: null, provider: null };
        }

        try {
          const res = await apiRequest<{ profile: Profile; provider: ServiceProvider | null }>(
            '/auth/me',
            { auth: true }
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

          // Fallback to RLS-scoped Supabase profile read if the Express backend is unreachable
          // or misconfigured while the browser holds a verified Supabase Auth session.
          const { data: userData, error: userErr } = await supabase.auth.getUser();
          if (!userErr && userData.user) {
            const { data: fallbackProfile } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', userData.user.id)
              .maybeSingle();

            if (fallbackProfile) {
              const typedProfile = fallbackProfile as Profile;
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

              let fallbackProvider: ServiceProvider | null = null;
              if (typedProfile.role === 'provider') {
                const { data: prov } = await supabase
                  .from('service_providers')
                  .select('*')
                  .eq('user_id', userData.user.id)
                  .maybeSingle();
                fallbackProvider = (prov as ServiceProvider | null) ?? null;
              }

              const apiMessage =
                apiErr instanceof Error ? apiErr.message : 'Backend API is unavailable.';
              setProfile(typedProfile);
              setProvider(fallbackProvider);
              setAuthError(apiMessage);
              return {
                profile: typedProfile,
                provider: fallbackProvider,
                usedFallback: true,
                error: apiMessage,
              };
            }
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
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setProvider(null);
        setAuthError(null);
        setLoading(false);
        return;
      }
      refreshAuth();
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
