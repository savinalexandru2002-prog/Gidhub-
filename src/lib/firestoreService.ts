import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from './firebase';

export interface SavedBookmark {
  id: string;
  userId: string;
  repoFullName: string;
  repoName: string;
  owner: string;
  description: string;
  language: string;
  stars: number;
  htmlUrl: string;
  createdAt: string;
}

export interface SavedRun {
  id: string;
  userId: string;
  repoFullName: string;
  runnerType: string;
  tunnelUrl?: string;
  viewport?: string;
  createdAt: string;
}

// Ensure sanitized ID matching '^[a-zA-Z0-9_\\-]+$'
export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned.slice(0, 100) || 'item_' + Date.now();
}

/**
 * Sync or create user profile in Firestore
 */
export async function syncUserProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}) {
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        userId: user.uid,
        email: (user.email || 'user@example.com').slice(0, 256),
        displayName: (user.displayName || 'GitHub Developer').slice(0, 100),
        photoURL: (user.photoURL || '').slice(0, 1024),
        createdAt: new Date().toISOString(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Save or toggle bookmark for user
 */
export async function saveBookmark(userId: string, repo: {
  id: number | string;
  full_name: string;
  name: string;
  owner?: { login: string } | null;
  description?: string | null;
  language?: string | null;
  stargazers_count?: number;
  html_url: string;
}): Promise<void> {
  const safeId = sanitizeId(repo.full_name);
  const path = `users/${userId}/bookmarks/${safeId}`;
  try {
    const ref = doc(db, 'users', userId, 'bookmarks', safeId);
    const payload: SavedBookmark = {
      id: safeId,
      userId,
      repoFullName: repo.full_name.slice(0, 200),
      repoName: repo.name.slice(0, 100),
      owner: (repo.owner?.login || 'unknown').slice(0, 100),
      description: (repo.description || '').slice(0, 1000),
      language: (repo.language || 'Unknown').slice(0, 50),
      stars: Number(repo.stargazers_count || 0),
      htmlUrl: (repo.html_url || '').slice(0, 1024),
      createdAt: new Date().toISOString(),
    };
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Remove bookmark
 */
export async function removeBookmark(userId: string, repoFullName: string): Promise<void> {
  const safeId = sanitizeId(repoFullName);
  const path = `users/${userId}/bookmarks/${safeId}`;
  try {
    const ref = doc(db, 'users', userId, 'bookmarks', safeId);
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Subscribe to user's saved bookmarks
 */
export function subscribeBookmarks(
  userId: string,
  onUpdate: (bookmarks: SavedBookmark[]) => void
): Unsubscribe {
  const path = `users/${userId}/bookmarks`;
  const bookmarksCol = collection(db, 'users', userId, 'bookmarks');
  return onSnapshot(
    bookmarksCol,
    (snapshot) => {
      const items: SavedBookmark[] = [];
      snapshot.forEach((d) => items.push(d.data() as SavedBookmark));
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/**
 * Record a project execution in history
 */
export async function recordProjectRun(
  userId: string,
  run: {
    repoFullName: string;
    runnerType: string;
    tunnelUrl?: string;
    viewport?: string;
  }
): Promise<void> {
  const runId = sanitizeId(`run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `users/${userId}/runs/${runId}`;
  try {
    const ref = doc(db, 'users', userId, 'runs', runId);
    const payload: SavedRun = {
      id: runId,
      userId,
      repoFullName: run.repoFullName.slice(0, 200),
      runnerType: run.runnerType.slice(0, 50),
      tunnelUrl: run.tunnelUrl ? run.tunnelUrl.slice(0, 1024) : '',
      viewport: run.viewport ? run.viewport.slice(0, 30) : 'desktop',
      createdAt: new Date().toISOString(),
    };
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Subscribe to user's execution history
 */
export function subscribeRuns(
  userId: string,
  onUpdate: (runs: SavedRun[]) => void
): Unsubscribe {
  const path = `users/${userId}/runs`;
  const runsCol = collection(db, 'users', userId, 'runs');
  return onSnapshot(
    runsCol,
    (snapshot) => {
      const items: SavedRun[] = [];
      snapshot.forEach((d) => items.push(d.data() as SavedRun));
      // Sort newest first
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onUpdate(items.slice(0, 20)); // Limit to last 20
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
