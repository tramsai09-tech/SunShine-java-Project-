import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updatePassword as firebaseUpdatePassword,
  type User as FirebaseUser,
} from 'firebase/auth';
import type { CompleteProfileRequest, UserProfileResponse } from '../types/api';
import { getFirebaseAuth, isFirebaseConfigured } from '../lib/firebase';
import { api, configureApiClient } from '../lib/api';

interface AuthContextValue {
  user: UserProfileResponse | null;
  loading: boolean;
  firebaseConfigured: boolean;
  signInWithCredentials: (loginEmail: string, password: string) => Promise<UserProfileResponse>;
  updateInitialPassword: (newPassword: string) => Promise<void>;
  completeOnboardingProfile: (req: CompleteProfileRequest) => Promise<UserProfileResponse>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfileResponse | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    configureApiClient(async () => {
      if (firebaseUser) {
        return firebaseUser.getIdToken();
      }
      return null;
    });
  }, [firebaseUser]);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        const token = await fbUser.getIdToken();
        configureApiClient(async () => token);
        const profile = await api.getMe();
        setUser(profile);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const signInWithCredentials = useCallback(
    async (loginEmail: string, password: string): Promise<UserProfileResponse> => {
      const auth = getFirebaseAuth();
      if (!auth) {
        throw new Error('Firebase authentication is not configured.');
      }

      const cred = await signInWithEmailAndPassword(auth, loginEmail, password);
      setFirebaseUser(cred.user);
      const token = await cred.user.getIdToken();
      configureApiClient(async () => token);
      const profile = await api.getMe();
      setUser(profile);
      return profile;
    },
    []
  );

  const updateInitialPassword = useCallback(
    async (newPassword: string) => {
      if (firebaseUser) {
        await firebaseUpdatePassword(firebaseUser, newPassword);
      }
      await api.markPasswordChanged();
      setUser((prev) => (prev ? { ...prev, mustChangePassword: false } : prev));
    },
    [firebaseUser]
  );

  const completeOnboardingProfile = useCallback(
    async (req: CompleteProfileRequest): Promise<UserProfileResponse> => {
      const updated = await api.completeProfile(req);
      setUser(updated);
      return updated;
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    const profile = await api.getMe();
    setUser(profile);
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    const auth = getFirebaseAuth();
    if (auth && firebaseUser) {
      await firebaseSignOut(auth);
    }
    setFirebaseUser(null);
  }, [firebaseUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        firebaseConfigured: isFirebaseConfigured,
        signInWithCredentials,
        updateInitialPassword,
        completeOnboardingProfile,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
