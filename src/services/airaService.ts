import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { deleteAiConversation, extractTimestampMs } from './aiChatHistoryService';

export type AiMemoryScope = 'personal' | 'business';
export type AiMemoryCategory =
  | 'style'
  | 'goal'
  | 'business'
  | 'task'
  | 'decision'
  | 'topic'
  | 'preference';

export interface AiMemoryRecord {
  id: string;
  ownerUid: string;
  scope: AiMemoryScope;
  category: AiMemoryCategory;
  title: string;
  content: string;
  importance: 'high' | 'medium' | 'low';
  status: 'active' | 'completed' | 'archived';
  sourceConversationId?: string;
  tags?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
  localUpdatedAtMs?: number;
}

export interface AiAssistantSettingsRecord {
  uid: string;
  preferredLanguage: 'auto' | 'bn' | 'en' | 'banglish';
  toneStyle: 'warm' | 'balanced' | 'concise';
  humorEnabled: boolean;
  proactiveGreetingsEnabled: boolean;
  businessAlertsEnabled: boolean;
  dailyCheckInEnabled: boolean;
  dailyCheckInTime: string;
  notificationFrequency: 'each_visit' | 'hourly_cooldown' | 'daily_only';
  browserNotificationsEnabled: boolean;
  lastVisitAtIso?: string;
  lastProactiveAtIso?: string;
  lastDailyCheckInDateKey?: string;
  updatedAt?: unknown;
}

export function getDefaultAiAssistantSettings(uid: string): AiAssistantSettingsRecord {
  return {
    uid,
    preferredLanguage: 'auto',
    toneStyle: 'warm',
    humorEnabled: true,
    proactiveGreetingsEnabled: true,
    businessAlertsEnabled: true,
    dailyCheckInEnabled: false,
    dailyCheckInTime: '09:00',
    notificationFrequency: 'hourly_cooldown',
    browserNotificationsEnabled: false,
  };
}

export function subscribeAiMemories(
  ownerUid: string,
  isOwner: boolean,
  onData: (memories: AiMemoryRecord[]) => void,
  onError?: (err: Error) => void
) {
  const q = isOwner
    ? query(collection(db, 'aiMemories'), where('ownerUid', '==', ownerUid), limit(120))
    : query(
        collection(db, 'aiMemories'),
        where('ownerUid', '==', ownerUid),
        where('scope', '==', 'business'),
        limit(80)
      );

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data({ serverTimestamps: 'estimate' }) as AiMemoryRecord;
          return {
            ...data,
            localUpdatedAtMs: extractTimestampMs(data.updatedAt, 0),
          };
        })
        .filter((m) => m.status !== 'archived' && (isOwner || m.scope === 'business'))
        .sort((a, b) => (b.localUpdatedAtMs || 0) - (a.localUpdatedAtMs || 0));
      onData(list);
    },
    (error) => {
      console.warn('AI memories snapshot warning:', error.message);
      onError?.(error);
    }
  );
}

export async function createAiMemory(
  ownerUid: string,
  isOwner: boolean,
  input: {
    scope: AiMemoryScope;
    category: AiMemoryCategory;
    title: string;
    content: string;
    importance: 'high' | 'medium' | 'low';
    tags?: string[];
  }
): Promise<AiMemoryRecord> {
  const memId = `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const effectiveScope: AiMemoryScope =
    isOwner && input.scope === 'personal' ? 'personal' : 'business';
  const payload: Record<string, unknown> = {
    id: memId,
    ownerUid,
    scope: effectiveScope,
    category: input.category,
    title: input.title.trim().slice(0, 160),
    content: input.content.trim().slice(0, 1500),
    importance: input.importance,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.tags && input.tags.length > 0) {
    payload.tags = input.tags.slice(0, 8);
  }
  try {
    await setDoc(doc(db, 'aiMemories', memId), payload);
    return {
      ...(payload as unknown as AiMemoryRecord),
      localUpdatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `aiMemories/${memId}`);
  }
}

export async function updateAiMemory(
  memoryId: string,
  isOwner: boolean,
  patch: Partial<{
    scope: AiMemoryScope;
    category: AiMemoryCategory;
    title: string;
    content: string;
    importance: 'high' | 'medium' | 'low';
    status: 'active' | 'completed' | 'archived';
    tags: string[];
  }>
) {
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.scope !== undefined) {
    cleanPatch.scope = isOwner && patch.scope === 'personal' ? 'personal' : 'business';
  }
  if (patch.category !== undefined) cleanPatch.category = patch.category;
  if (patch.title !== undefined) cleanPatch.title = patch.title.trim().slice(0, 160);
  if (patch.content !== undefined) cleanPatch.content = patch.content.trim().slice(0, 1500);
  if (patch.importance !== undefined) cleanPatch.importance = patch.importance;
  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.tags !== undefined) cleanPatch.tags = patch.tags.slice(0, 8);

  try {
    await updateDoc(doc(db, 'aiMemories', memoryId), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `aiMemories/${memoryId}`);
  }
}

export async function deleteAiMemory(memoryId: string) {
  try {
    await deleteDoc(doc(db, 'aiMemories', memoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `aiMemories/${memoryId}`);
  }
}

export function subscribeAiSettings(
  uid: string,
  onData: (settings: AiAssistantSettingsRecord) => void,
  onError?: (err: Error) => void
) {
  const defaults = getDefaultAiAssistantSettings(uid);
  return onSnapshot(
    doc(db, 'aiSettings', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(defaults);
        return;
      }
      const d = snap.data({ serverTimestamps: 'estimate' }) as Partial<AiAssistantSettingsRecord>;
      onData({
        ...defaults,
        ...d,
        uid,
      });
    },
    (error) => {
      console.warn('AI settings snapshot warning:', error.message);
      onError?.(error);
    }
  );
}

export async function saveAiSettings(
  uid: string,
  current: AiAssistantSettingsRecord,
  patch: Partial<AiAssistantSettingsRecord>
) {
  const merged: AiAssistantSettingsRecord = {
    ...getDefaultAiAssistantSettings(uid),
    ...current,
    ...patch,
    uid,
  };
  const payload: Record<string, unknown> = {
    uid,
    preferredLanguage: merged.preferredLanguage,
    toneStyle: merged.toneStyle,
    humorEnabled: Boolean(merged.humorEnabled),
    proactiveGreetingsEnabled: Boolean(merged.proactiveGreetingsEnabled),
    businessAlertsEnabled: Boolean(merged.businessAlertsEnabled),
    dailyCheckInEnabled: Boolean(merged.dailyCheckInEnabled),
    dailyCheckInTime: /^[0-2][0-9]:[0-5][0-9]$/.test(merged.dailyCheckInTime)
      ? merged.dailyCheckInTime
      : '09:00',
    notificationFrequency: merged.notificationFrequency,
    browserNotificationsEnabled: Boolean(merged.browserNotificationsEnabled),
    updatedAt: serverTimestamp(),
  };
  if (merged.lastVisitAtIso) payload.lastVisitAtIso = merged.lastVisitAtIso.slice(0, 64);
  if (merged.lastProactiveAtIso) payload.lastProactiveAtIso = merged.lastProactiveAtIso.slice(0, 64);
  if (merged.lastDailyCheckInDateKey) {
    payload.lastDailyCheckInDateKey = merged.lastDailyCheckInDateKey.slice(0, 16);
  }

  try {
    await setDoc(doc(db, 'aiSettings', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `aiSettings/${uid}`);
  }
}

export async function clearAllAiConversationsForAdmin(adminUid: string): Promise<number> {
  try {
    const q = query(collection(db, 'aiConversations'), where('adminUid', '==', adminUid));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      await deleteAiConversation(d.id);
    }
    return snap.docs.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'aiConversations');
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function triggerBrowserNotificationIfAllowed(title: string, body: string): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  try {
    new Notification(title, {
      body: body.slice(0, 220),
      tag: 'dhr-aira-checkin',
    });
    return true;
  } catch {
    return false;
  }
}
