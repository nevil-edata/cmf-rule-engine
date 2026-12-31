/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User, Session, AuthError } from '@supabase/supabase-js';
import { supabase } from '../db/supabase';
import {
  clearClientChoice,
  forgetRememberedWork,
  getActiveCompanyId,
  readClientChoice,
  saveClientChoice,
  setActiveCompanyId,
  type ClientChoice,
  type ClientView,
} from './clientView';

export type UserRole = 'admin' | 'client_admin' | 'client_user';

export interface UserProfile {
  user_id: string;
  role: UserRole;
  company_id: string | null;
  full_name: string | null;
  is_active: boolean;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  /**
   * The profile the app works with. For an Admin who is working in a client this is that client's
   * Client Admin (role and company_id), so every page behaves as it does for the client.
   */
  profile: UserProfile | null;
  /** The role the account really has, whatever client is chosen */
  accountRole: UserRole | null;
  /** The client an Admin is working in; null for the all-clients view and for everyone else */
  clientView: ClientView | null;
  /** True for an Admin who has not chosen a client (or all clients) since signing in */
  needsClientChoice: boolean;
  /** Admins only: work in one client, or in all of them */
  chooseClient: (choice: ClientChoice) => void;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signInWithOtp: (email: string) => Promise<{ error: AuthError | null }>;
  verifyOtp: (email: string, token: string) => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [accountProfile, setAccountProfile] = useState<UserProfile | null>(null);
  const [clientChoice, setClientChoice] = useState<ClientChoice | null>(null);
  const [loading, setLoading] = useState(true);
  const syncVersionRef = useRef(0);
  const sessionRef = useRef<Session | null>(null);
  const isInitialCheckCompleteRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    // The data functions read the active company, so it is set before the pages render
    const applyChoice = (choice: ClientChoice | null) => {
      setActiveCompanyId(choice && choice !== 'all' ? choice.id : null);
      setClientChoice(choice);
    };

    const fetchProfile = async (userId: string): Promise<UserProfile | null> => {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('user_id, role, company_id, full_name, is_active')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('Failed to fetch user profile', error);
        return null;
      }

      return data;
    };

    const syncAuthState = async (nextSession: Session | null, isInitial: boolean) => {
      if (!isMounted) {
        return;
      }

      const syncVersion = ++syncVersionRef.current;
      const shouldShowLoading = isInitial || (!sessionRef.current && nextSession !== null);
      sessionRef.current = nextSession;

      if (shouldShowLoading) {
        setLoading(true);
      }

      setSession(nextSession);
      const nextUser = nextSession?.user ?? null;
      setUser(nextUser);

      if (!nextUser) {
        setAccountProfile(null);
        clearClientChoice();
        applyChoice(null);
        if (syncVersion === syncVersionRef.current && isMounted) {
          setLoading(false);
          isInitialCheckCompleteRef.current = true;
        }
        return;
      }

      const nextProfile = await fetchProfile(nextUser.id);
      if (!isMounted) {
        return;
      }

      if (syncVersion !== syncVersionRef.current) {
        return;
      }

      applyChoice(nextProfile?.role === 'admin' ? readClientChoice(nextUser.id) : null);
      setAccountProfile(nextProfile);

      if (shouldShowLoading) {
        setLoading(false);
        isInitialCheckCompleteRef.current = true;
      }
    };

    // Get initial session
    void supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      void syncAuthState(initialSession, true);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void syncAuthState(nextSession, !isInitialCheckCompleteRef.current);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  }, []);

  const signInWithOtp = useCallback(async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
      },
    });
    return { error };
  }, []);

  const verifyOtp = useCallback(async (email: string, token: string) => {
    const { error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'email',
    });
    return { error };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const accountRole = accountProfile?.role ?? null;
  const accountUserId = accountProfile?.user_id ?? null;
  const clientView =
    accountRole === 'admin' && clientChoice !== null && clientChoice !== 'all' ? clientChoice : null;
  const needsClientChoice = accountRole === 'admin' && clientChoice === null;

  const profile = useMemo<UserProfile | null>(
    () =>
      accountProfile && clientView
        ? { ...accountProfile, role: 'client_admin', company_id: clientView.id }
        : accountProfile,
    [accountProfile, clientView]
  );

  const chooseClient = useCallback(
    (choice: ClientChoice) => {
      if (accountRole !== 'admin' || !accountUserId) return;
      saveClientChoice(accountUserId, choice);
      const companyId = choice === 'all' ? null : choice.id;
      if (companyId !== getActiveCompanyId()) forgetRememberedWork();
      setActiveCompanyId(companyId);
      setClientChoice(choice);
    },
    [accountRole, accountUserId]
  );

  const value = useMemo(
    () => ({
      user,
      session,
      profile,
      accountRole,
      clientView,
      needsClientChoice,
      chooseClient,
      loading,
      signIn,
      signInWithOtp,
      verifyOtp,
      signOut,
    }),
    [
      user,
      session,
      profile,
      accountRole,
      clientView,
      needsClientChoice,
      chooseClient,
      loading,
      signIn,
      signInWithOtp,
      verifyOtp,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
