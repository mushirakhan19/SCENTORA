import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from 'react';
import type { User } from '@supabase/supabase-js';
import { ADMIN_EMAIL, isSupabaseConfigured, supabase } from '../lib/supabase';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  isAdmin: boolean;
  authError: string | null;
  signingIn: boolean;
  signInWithGoogle: () => Promise<AuthUser | null>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapSupabaseUser(user: User | null): AuthUser | null {
  if (!user) return null;
  const meta = user.user_metadata ?? {};
  const displayNameRaw =
    typeof meta.full_name === 'string'
      ? meta.full_name
      : typeof meta.name === 'string'
        ? meta.name
        : user.email?.split('@')[0] ?? 'SCENTORA Guest';
  const photoRaw =
    typeof meta.avatar_url === 'string'
      ? meta.avatar_url
      : typeof meta.picture === 'string'
        ? meta.picture
        : null;

  return {
    uid: user.id,
    email: user.email ?? null,
    displayName: displayNameRaw,
    photoURL: photoRaw,
    emailVerified: Boolean(user.email_confirmed_at || user.confirmed_at),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const resolveAdminStatus = useCallback(async (nextUser: AuthUser | null) => {
    if (!nextUser) {
      setIsAdmin(false);
      return;
    }

    const emailMatches =
      nextUser.emailVerified &&
      nextUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

    if (emailMatches) {
      setIsAdmin(true);
      return;
    }

    if (!supabase) {
      setIsAdmin(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('admins')
        .select('uid')
        .eq('uid', nextUser.uid)
        .maybeSingle();
      setIsAdmin(!error && Boolean(data));
    } catch {
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      setUser(null);
      setIsAdmin(false);
      setAuthReady(true);
      return;
    }

    let active = true;

    const hydrateSession = async () => {
      try {
        const { data } = await client.auth.getSession();
        if (!active) return;
        const mapped = mapSupabaseUser(data.session?.user ?? null);
        setUser(mapped);
        await resolveAdminStatus(mapped);
      } catch {
        if (active) {
          setUser(null);
          setIsAdmin(false);
        }
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    };

    void hydrateSession();

    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      const mapped = mapSupabaseUser(session?.user ?? null);
      setUser(mapped);
      void resolveAdminStatus(mapped).finally(() => {
        if (active) {
          setAuthReady(true);
        }
      });
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [resolveAdminStatus]);

  const signInWithGoogle = useCallback(async (): Promise<AuthUser | null> => {
    setAuthError(null);
    if (!supabase) {
      setAuthError(
        'Connect VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Settings -> Secrets to enable sign-in.'
      );
      return null;
    }

    setSigningIn(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        setAuthError('Could not complete Google sign-in right now. Please try again.');
        return null;
      }
      return null;
    } catch {
      setAuthError('Could not complete Google sign-in right now. Please try again.');
      return null;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setIsAdmin(false);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        authError,
        signingIn,
        signInWithGoogle,
        signOutUser,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
