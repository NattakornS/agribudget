import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Session, User, AuthResponse, SignUpWithPasswordCredentials, Provider, OAuthResponse, UserIdentity } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabaseClient';
import { claimPendingInvitationsByEmail } from '@/services/cropShareService';
import { clearCategoryCache } from '@/services/categoryService';
import { clearCache } from '@/lib/queryCache';

interface IAuthProvider {
  id: string;
  provider: string;
  created_at?: string;
}

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  providers: IAuthProvider[];
  signOut: () => void;
  signUp: (credentials: SignUpWithPasswordCredentials) => Promise<AuthResponse>;
  signInWithPassword: (credentials: SignUpWithPasswordCredentials) => Promise<AuthResponse>;
  signInWithOAuth: (provider: Provider) => Promise<OAuthResponse>;
  unlinkProvider: (providerId: string) => Promise<void>;
  linkProvider: (provider: Provider) => Promise<AuthResponse>;
  refreshProviders: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [providers, setProviders] = useState<IAuthProvider[]>([]);

  const toProviders = (u: User | null | undefined): IAuthProvider[] =>
    (u?.identities ?? []).map((identity) => ({
      id: identity.id,
      provider: identity.provider,
      created_at: identity.created_at,
    }));

  // Explicit refresh (after link/unlink): one getUser() call to the auth server
  const refreshProviders = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.getUser();
      if (!error) setProviders(toProviders(data.user));
    } catch (error) {
      console.error('Error fetching providers:', error);
    }
  }, []);

  const lastUserId = useRef<string | null>(null);
  const claimedFor = useRef<string | null>(null);

  useEffect(() => {
    // onAuthStateChange emits INITIAL_SESSION on subscribe, so a separate getSession()
    // call is not needed. The callback must not await Supabase calls (it can deadlock
    // the auth lock), so follow-up work is fired without awaiting.
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const nextUser = nextSession?.user ?? null;

      // Different (or no) user: drop every cached query/category from the previous one
      if (lastUserId.current !== (nextUser?.id ?? null)) {
        clearCache();
        clearCategoryCache();
        lastUserId.current = nextUser?.id ?? null;
      }

      setSession(nextSession);
      // Keep the same user object on TOKEN_REFRESHED so effects depending on `user` don't re-run
      setUser((prev) => (prev && nextUser && prev.id === nextUser.id && _event === 'TOKEN_REFRESHED' ? prev : nextUser));
      setLoading(false);

      if (!nextUser) {
        setProviders([]);
        return;
      }
      // Identities come with the session user: no extra getUser() round-trip
      if (nextUser.identities) setProviders(toProviders(nextUser));

      // Claim invitations sent to this email once per user per page load
      if (nextUser.email && claimedFor.current !== nextUser.id) {
        claimedFor.current = nextUser.id;
        claimPendingInvitationsByEmail(nextUser.email, nextUser.id).catch(console.error);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const value = {
    session,
    user,
    loading,
    providers,
    signOut: () => supabase.auth.signOut(),
    signUp: (credentials: SignUpWithPasswordCredentials) =>
      supabase.auth.signUp(credentials),
    signInWithPassword: (credentials: SignUpWithPasswordCredentials) =>
      supabase.auth.signInWithPassword(credentials),
    signInWithOAuth: (provider: Provider) =>
      supabase.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin } }),
    unlinkProvider: async (providerId: string) => {
      try {
        const identity = { identity_id: providerId } as unknown as UserIdentity;
        const { error } = await supabase.auth.unlinkIdentity(identity);
        if (error) throw error;
        await refreshProviders();
      } catch (error) {
        console.error('Error unlinking provider:', error);
        throw error;
      }
    },
    linkProvider: async (provider: Provider) => {
      try {
        const { error } = await supabase.auth.linkIdentity({ provider, options: { redirectTo: window.location.origin } });
        if (error) throw error;
        await refreshProviders();
        return { data: { user: null, session: null }, error: null };
      } catch (error) {
        console.error('Error linking provider:', error);
        return { data: { user: null, session: null }, error: error as any };
      }
    },
    refreshProviders,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
