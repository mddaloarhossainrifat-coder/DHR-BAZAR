import {
  collection,
  doc,
  getDocs,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AiManagerMetricsCard,
  AiManagerPendingAction,
  AiManagerProductDraft,
} from './aiService';

export interface AiConversationRecord {
  id: string;
  adminUid: string;
  title: string;
  lastMessagePreview: string;
  messageCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  localUpdatedAtMs?: number;
}

export interface AiMessageRecord {
  id: string;
  conversationId: string;
  adminUid: string;
  role: 'user' | 'assistant';
  text: string;
  images?: string[];
  productDraft?: AiManagerProductDraft;
  pendingAction?: AiManagerPendingAction;
  metricsCard?: AiManagerMetricsCard;
  toolNames?: string[];
  model?: string;
  createdAt?: unknown;
  // Client-only UI metadata (never written to Firestore)
  localCreatedAtMs?: number;
  deliveryStatus?: 'sending' | 'sent' | 'sync_warning' | 'error';
  errorMessage?: string;
  retryPayload?: {
    text: string;
    images?: string[];
  };
}

function stripUndefinedDeep<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export function extractTimestampMs(val: unknown, fallbackMs?: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object') {
    const obj = val as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof obj.toMillis === 'function') {
      try {
        return obj.toMillis();
      } catch {
        // ignore
      }
    }
    if (typeof obj.seconds === 'number') {
      return obj.seconds * 1000 + Math.round((obj.nanoseconds || 0) / 1_000_000);
    }
  }
  return fallbackMs || Date.now();
}

export function subscribeAiConversations(
  adminUid: string,
  onData: (conversations: AiConversationRecord[]) => void,
  onError?: (err: Error) => void
) {
  const q = query(
    collection(db, 'aiConversations'),
    where('adminUid', '==', adminUid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data({ serverTimestamps: 'estimate' }) as AiConversationRecord;
          return {
            ...data,
            localUpdatedAtMs: extractTimestampMs(data.updatedAt, 0),
          };
        })
        .sort((a, b) => (b.localUpdatedAtMs || 0) - (a.localUpdatedAtMs || 0));
      onData(list);
    },
    (error) => {
      console.warn('AI conversations snapshot warning:', error.message);
      onError?.(error);
    }
  );
}

export function subscribeAiMessages(
  conversationId: string,
  onData: (messages: AiMessageRecord[]) => void,
  onError?: (err: Error) => void
) {
  const q = query(
    collection(db, 'aiConversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc'),
    limitToLast(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data({ serverTimestamps: 'estimate' }) as AiMessageRecord;
        return {
          ...data,
          localCreatedAtMs: extractTimestampMs(data.createdAt),
          deliveryStatus: 'sent' as const,
        };
      });
      onData(list);
    },
    (error) => {
      console.warn('AI messages snapshot warning:', error.message);
      onError?.(error);
    }
  );
}

export async function createAiConversation(
  adminUid: string,
  title = 'New AI Manager Chat'
): Promise<AiConversationRecord> {
  const convId = `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const cleanTitle = title.trim().slice(0, 160) || 'New AI Manager Chat';
  const nowMs = Date.now();
  const payload = {
    id: convId,
    adminUid,
    title: cleanTitle,
    lastMessagePreview: '',
    messageCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'aiConversations', convId), payload);
    return {
      ...payload,
      localUpdatedAtMs: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `aiConversations/${convId}`);
  }
}

export async function appendAiMessage(
  conversation: AiConversationRecord,
  adminUid: string,
  input: Omit<
    AiMessageRecord,
    'id' | 'conversationId' | 'adminUid' | 'createdAt' | 'localCreatedAtMs' | 'deliveryStatus' | 'errorMessage' | 'retryPayload'
  >,
  nextMessageCount: number,
  customMsgId?: string
): Promise<AiMessageRecord> {
  const msgId = customMsgId || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const nowMs = Date.now();
  const msgPayload: Record<string, unknown> = {
    id: msgId,
    conversationId: conversation.id,
    adminUid,
    role: input.role,
    text: (input.text || '').slice(0, 20000),
    createdAt: serverTimestamp(),
  };

  if (input.images && input.images.length > 0) {
    msgPayload.images = input.images.slice(0, 10);
  }
  if (input.productDraft) {
    msgPayload.productDraft = stripUndefinedDeep(input.productDraft);
  }
  if (input.pendingAction) {
    msgPayload.pendingAction = stripUndefinedDeep(input.pendingAction);
  }
  if (input.metricsCard) {
    msgPayload.metricsCard = stripUndefinedDeep(input.metricsCard);
  }
  if (input.toolNames && input.toolNames.length > 0) {
    msgPayload.toolNames = input.toolNames.slice(0, 10);
  }
  if (input.model) {
    msgPayload.model = input.model.slice(0, 80);
  }

  const isDefaultTitle =
    conversation.title === 'New AI Manager Chat' || conversation.title === 'নতুন AI চ্যাট';
  const nextTitle =
    isDefaultTitle && input.role === 'user' && input.text.trim()
      ? input.text.trim().slice(0, 72)
      : conversation.title;

  const preview = (input.text || '').replace(/\s+/g, ' ').trim().slice(0, 180);

  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'aiConversations', conversation.id, 'messages', msgId),
      msgPayload
    );
    batch.update(doc(db, 'aiConversations', conversation.id), {
      title: (nextTitle || 'New AI Manager Chat').slice(0, 160),
      lastMessagePreview: preview,
      messageCount: Math.min(2000, Math.max(0, nextMessageCount)),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      ...(msgPayload as unknown as AiMessageRecord),
      localCreatedAtMs: nowMs,
      deliveryStatus: 'sent',
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `aiConversations/${conversation.id}/messages/${msgId}`
    );
  }
}

export async function updateAiMessageCardState(
  conversationId: string,
  messageId: string,
  updates: {
    productDraft?: AiManagerProductDraft;
    pendingAction?: AiManagerPendingAction;
  }
) {
  const path = `aiConversations/${conversationId}/messages/${messageId}`;
  const cleanPatch: Record<string, unknown> = {};
  if (updates.productDraft) {
    cleanPatch.productDraft = stripUndefinedDeep(updates.productDraft);
  }
  if (updates.pendingAction) {
    cleanPatch.pendingAction = stripUndefinedDeep(updates.pendingAction);
  }
  if (Object.keys(cleanPatch).length === 0) return;

  try {
    await updateDoc(doc(db, 'aiConversations', conversationId, 'messages', messageId), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearAiConversationMessages(conversationId: string) {
  const colRef = collection(db, 'aiConversations', conversationId, 'messages');
  try {
    const snap = await getDocs(colRef);
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = writeBatch(db);
      snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await updateDoc(doc(db, 'aiConversations', conversationId), {
      lastMessagePreview: '',
      messageCount: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `aiConversations/${conversationId}/messages`);
  }
}

export async function deleteAiConversation(conversationId: string) {
  const colRef = collection(db, 'aiConversations', conversationId, 'messages');
  try {
    const snap = await getDocs(colRef);
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = writeBatch(db);
      snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    const batch = writeBatch(db);
    batch.delete(doc(db, 'aiConversations', conversationId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `aiConversations/${conversationId}`);
  }
}
