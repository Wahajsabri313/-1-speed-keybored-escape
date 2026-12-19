import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  AdminAbuseCountdown,
  AdminAnnouncement,
  AdminEventId,
  AdminScope,
  AdminWorldState,
  ScheduledAdminAbuseKind,
} from './game/types';

export const ADMIN_OWNER_EMAIL = 'biguncwahajsabri@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function isVerifiedOwnerAdmin(user: User | null): boolean {
  return Boolean(
    user &&
      user.email &&
      user.email.toLowerCase() === ADMIN_OWNER_EMAIL &&
      user.emailVerified,
  );
}

export async function signInWithGoogle(): Promise<User | null> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export async function publishAdminWorldStateToFirestore(
  state: AdminWorldState,
): Promise<{ ok: boolean; error?: string }> {
  const user = auth.currentUser;
  if (!isVerifiedOwnerAdmin(user) || !user) {
    return { ok: false, error: 'Not signed in as verified owner admin' };
  }
  try {
    const ann = state.announcement;
    const ev = state.activeEvent;
    const cd = state.scheduledCountdown ?? null;
    await setDoc(doc(db, 'admin_state', 'global'), {
      adminAbuseTreadmillSpawned: Boolean(state.adminAbuseTreadmillSpawned),
      adminAbuseTreadmillScope: state.adminAbuseTreadmillScope,
      adminAbuseTreadmillBy: (state.adminAbuseTreadmillBy || 'Owner').slice(0, 40),
      winBoostMult: Math.max(1, Math.min(1_000_000_000, Number(state.winBoostMult) || 1)),
      winBoostScope: state.winBoostScope,
      winBoostEndsAt: Math.max(0, Math.floor(Number(state.winBoostEndsAt) || 0)),
      luckBoostMult: Math.max(1, Math.min(1_000_000_000, Number(state.luckBoostMult) || 1)),
      luckBoostScope: state.luckBoostScope,
      luckBoostEndsAt: Math.max(0, Math.floor(Number(state.luckBoostEndsAt) || 0)),
      activeEventId: ev ? ev.id.slice(0, 40) : '',
      activeEventScope: ev ? ev.scope : 'server',
      activeEventEndsAt: ev ? Math.max(0, Math.floor(ev.endsAt)) : 0,
      announcementScope: ann ? ann.scope : 'global',
      announcementTitle: ann ? ann.title.slice(0, 64) : '',
      announcementMessage: ann ? ann.message.slice(0, 200) : '',
      announcementAuthor: ann ? ann.author.slice(0, 40) : '',
      announcementExpiresAt: ann ? Math.max(0, Math.floor(ann.expiresAt)) : 0,
      countdownId: cd ? cd.id.slice(0, 64) : '',
      countdownKind: cd ? cd.kind.slice(0, 40) : '',
      countdownScope: cd ? cd.scope : 'global',
      countdownTitle: cd ? cd.title.slice(0, 80) : '',
      countdownDescription: cd ? cd.description.slice(0, 180) : '',
      countdownDurationSec: cd ? Math.max(0, Math.min(3600, Math.floor(cd.durationSec))) : 0,
      countdownStartsAt: cd ? Math.max(0, Math.floor(cd.startsAt)) : 0,
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn('Admin Firestore publish failed (kept local):', msg);
    return { ok: false, error: msg };
  }
}

export function subscribeToAdminWorldState(
  onRemoteState: (patch: Partial<AdminWorldState>) => void,
  onSyncError?: (message: string) => void,
): () => void {
  const ref = doc(db, 'admin_state', 'global');
  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) return;
      const d = snapshot.data();
      const now = Date.now();
      const activeEventId =
        typeof d.activeEventId === 'string' && d.activeEventId
          ? (d.activeEventId as AdminEventId)
          : null;
      const activeEventEndsAt = typeof d.activeEventEndsAt === 'number' ? d.activeEventEndsAt : 0;
      const annMsg = typeof d.announcementMessage === 'string' ? d.announcementMessage : '';
      const annExpires = typeof d.announcementExpiresAt === 'number' ? d.announcementExpiresAt : 0;

      const announcement: AdminAnnouncement | null =
        annMsg && annExpires > now
          ? {
              id: `fs_${annExpires}`,
              scope: d.announcementScope === 'server' ? 'server' : 'global',
              title:
                typeof d.announcementTitle === 'string'
                  ? d.announcementTitle
                  : 'GLOBAL ANNOUNCEMENT',
              message: annMsg,
              author: typeof d.announcementAuthor === 'string' ? d.announcementAuthor : 'Admin',
              createdAt: now,
              expiresAt: annExpires,
            }
          : null;

      const cdKind =
        typeof d.countdownKind === 'string' && d.countdownKind
          ? (d.countdownKind as ScheduledAdminAbuseKind)
          : null;
      const cdStartsAt = typeof d.countdownStartsAt === 'number' ? d.countdownStartsAt : 0;
      const scheduledCountdown: AdminAbuseCountdown | null =
        cdKind && cdStartsAt > now
          ? {
              id: typeof d.countdownId === 'string' && d.countdownId ? d.countdownId : `cd_${cdStartsAt}`,
              kind: cdKind,
              scope: (d.countdownScope as AdminScope) ?? 'global',
              title: typeof d.countdownTitle === 'string' ? d.countdownTitle : 'ADMIN ABUSE INCOMING',
              description:
                typeof d.countdownDescription === 'string' ? d.countdownDescription : '',
              durationSec:
                typeof d.countdownDurationSec === 'number' && d.countdownDurationSec > 0
                  ? d.countdownDurationSec
                  : 60,
              startsAt: cdStartsAt,
              createdBy: typeof d.announcementAuthor === 'string' ? d.announcementAuthor : 'Owner',
            }
          : null;

      onRemoteState({
        adminAbuseTreadmillSpawned: Boolean(d.adminAbuseTreadmillSpawned),
        adminAbuseTreadmillScope: (d.adminAbuseTreadmillScope as AdminScope) ?? 'global',
        adminAbuseTreadmillBy:
          typeof d.adminAbuseTreadmillBy === 'string' ? d.adminAbuseTreadmillBy : 'Admin',
        winBoostMult:
          typeof d.winBoostMult === 'number' && d.winBoostEndsAt > now ? d.winBoostMult : 1,
        winBoostScope: (d.winBoostScope as AdminScope) ?? 'global',
        winBoostEndsAt:
          typeof d.winBoostEndsAt === 'number' && d.winBoostEndsAt > now ? d.winBoostEndsAt : 0,
        luckBoostMult:
          typeof d.luckBoostMult === 'number' && d.luckBoostEndsAt > now ? d.luckBoostMult : 1,
        luckBoostScope: (d.luckBoostScope as AdminScope) ?? 'global',
        luckBoostEndsAt:
          typeof d.luckBoostEndsAt === 'number' && d.luckBoostEndsAt > now ? d.luckBoostEndsAt : 0,
        activeEvent:
          activeEventId && activeEventEndsAt > now
            ? {
                id: activeEventId,
                scope: (d.activeEventScope as AdminScope) ?? 'global',
                targetNames: [],
                startedAt: now,
                endsAt: activeEventEndsAt,
                launchedBy:
                  typeof d.announcementAuthor === 'string' ? d.announcementAuthor : 'Admin',
              }
            : null,
        scheduledCountdown,
        announcement,
      });
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn('Admin Firestore subscription issue:', msg);
      onSyncError?.(msg);
    },
  );
}
