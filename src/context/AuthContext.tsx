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

const LOCAL_AUTH_KEY = 'scentora_local_auth_v1';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  isLocalSession?: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  isAdmin: boolean;
  isLocalSession: boolean;
  authError: string | null;
  signingIn: boolean;
  authModalOpen: boolean;
  authModalReason: string | null;
  openAuthModal: (reason?: string) => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<AuthUser | null>;
  signInWithEmail: (email: string, password: string) => Promise<AuthUser | null>;
  signUpWithEmail: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ user: AuthUser | null; needsVerification?: boolean }>;
  signInLocalProfile: (name: string, email: string) => AuthUser;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readLocalUser(): AuthUser | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (!parsed.uid || !parsed.email) return null;
    return {
      uid: String(parsed.uid),
      email: String(parsed.email),
      displayName: parsed.displayName ? String(parsed.displayName) : 'SCENTORA Guest',
      photoURL: null,
      emailVerified: false,
      isLocalSession: true,
    };
  } catch {
    return null;
  }
}

function writeLocalUser(user: AuthUser | null): void {
  try {
    if (!user) {
      window.localStorage.removeItem(LOCAL_AUTH_KEY);
    } else {
      window.localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage quota errors
  }
}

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
    isLocalSession: false,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState<string | null>(null);

  const openAuthModal = useCallback((reason?: string) => {
    setAuthError(null);
    setAuthModalReason(reason ?? null);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthModalReason(null);
  }, []);

  const resolveAdminStatus = useCallback(async (nextUser: AuthUser | null) => {
    if (!nextUser || nextUser.isLocalSession) {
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
      const localUser = readLocalUser();
      setUser(localUser);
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
        'Google Sign-In needs Supabase keys (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY). You can continue with Email below on this device.'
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
        setAuthError(error.message || 'Could not start Google sign-in right now.');
        return null;
      }
      return null;
    } catch {
      setAuthError('Could not start Google sign-in right now. Please try again.');
      return null;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthUser | null> => {
      setAuthError(null);
      if (!supabase) {
        setAuthError('Supabase is not configured yet. Use device sign-in below.');
        return null;
      }
      setSigningIn(true);
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setAuthError(error.message || 'Invalid email or password.');
          return null;
        }
        const mapped = mapSupabaseUser(data.user);
        setUser(mapped);
        await resolveAdminStatus(mapped);
        setAuthModalOpen(false);
        setAuthModalReason(null);
        return mapped;
      } catch {
        setAuthError('Unable to sign in right now. Please try again.');
        return null;
      } finally {
        setSigningIn(false);
      }
    },
    [resolveAdminStatus]
  );

  const signUpWithEmail = useCallback(
    async (
      name: string,
      email: string,
      password: string
    ): Promise<{ user: AuthUser | null; needsVerification?: boolean }> => {
      setAuthError(null);
      if (!supabase) {
        setAuthError('Supabase is not configured yet. Use device sign-in below.');
        return { user: null };
      }
      setSigningIn(true);
      try {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: name.trim(),
            },
          },
        });
        if (error) {
          setAuthError(error.message || 'Could not create your account right now.');
          return { user: null };
        }
        if (data.session?.user) {
          const mapped = mapSupabaseUser(data.session.user);
          setUser(mapped);
          await resolveAdminStatus(mapped);
          setAuthModalOpen(false);
          setAuthModalReason(null);
          return { user: mapped };
        }
        return { user: null, needsVerification: true };
      } catch {
        setAuthError('Unable to create account right now. Please try again.');
        return { user: null };
      } finally {
        setSigningIn(false);
      }
    },
    [resolveAdminStatus]
  );

  const signInLocalProfile = useCallback((name: string, email: string): AuthUser => {
    if (isSupabaseConfigured) {
      throw new Error('Use email or Google sign-in when Supabase is connected.');
    }
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim() || cleanEmail.split('@')[0] || 'SCENTORA Guest';
    const localUser: AuthUser = {
      uid: `local_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
      email: cleanEmail,
      displayName: cleanName,
      photoURL: null,
      emailVerified: false,
      isLocalSession: true,
    };
    writeLocalUser(localUser);
    setUser(localUser);
    setIsAdmin(false);
    setAuthError(null);
    setAuthModalOpen(false);
    setAuthModalReason(null);
    return localUser;
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    if (supabase) {
      await supabase.auth.signOut();
    }
    writeLocalUser(null);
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
        isLocalSession: Boolean(user?.isLocalSession),
        authError,
        signingIn,
        authModalOpen,
        authModalReason,
        openAuthModal,
        closeAuthModal,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        signInLocalProfile,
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
