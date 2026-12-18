import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || 'AIzaSyAxuUt__EMpJw_rvm3jGjca1zdUDW-NDsY',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || 'sunshare-1b003.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || 'sunshare-1b003',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '1:488373312866:web:2ab18453f4c1d50d5b203b',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId
);

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (!isFirebaseConfigured) return null;
  if (!app) {
    app = initializeApp(firebaseConfig);
    authInstance = getAuth(app);
  }
  return authInstance;
}

/**
 * Matches FirebaseUserProvisioningService.sanitizeSegment on the Spring Boot backend:
 * lowercases and strips everything except [a-z0-9].
 */
export function sanitizeSegment(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Builds deterministic Firebase login emails matching backend conventions:
 * - MEMBER: h<block><flat>@<communitySlug>.com
 * - COMMUNITY_MANAGER: <username>@<communitySlug>.com
 * - PLATFORM_ADMIN: sunshare@admin.com
 */
export function buildDeterministicLoginEmail(params: {
  accountRole: 'MEMBER' | 'COMMUNITY_MANAGER' | 'PLATFORM_ADMIN';
  communityName?: string;
  blockNumber?: string;
  flatNumber?: string;
  username?: string;
}): string {
  const communitySlug = sanitizeSegment(params.communityName || '');
  if (params.accountRole === 'PLATFORM_ADMIN') {
    const raw = (params.username || '').trim().toLowerCase();
    if (raw.includes('@')) return raw;
    return 'sunshare@admin.com';
  }
  if (params.accountRole === 'COMMUNITY_MANAGER') {
    const userSlug = sanitizeSegment(params.username || 'manager');
    return `${userSlug}@${communitySlug}.com`;
  }
  const block = sanitizeSegment(params.blockNumber || '');
  const flat = sanitizeSegment(params.flatNumber || '');
  return `h${block}${flat}@${communitySlug}.com`;
}
