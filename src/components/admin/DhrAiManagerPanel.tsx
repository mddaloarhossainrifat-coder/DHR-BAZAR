import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  Edit3,
  Eraser,
  History,
  ImagePlus,
  KeyRound,
  Lightbulb,
  Link2,
  Loader2,
  Menu,
  MessageSquarePlus,
  PackagePlus,
  PlugZap,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  TrendingUp,
  User,
  Wand2,
  X,
} from 'lucide-react';
import { ActionButtonLoader } from '../BrandedLoader';
import { Category, Language } from '../../types';
import {
  AiManagerPendingAction,
  AiManagerProductDraft,
  AiManagerUsageInfo,
  executeAiManagerAction,
  fetchAiManagerUsage,
  sendAiManagerMessage,
  testGeminiApiConnection,
} from '../../services/aiService';
import {
  AiConversationRecord,
  AiMessageRecord,
  ConversationScope,
  appendAiMessage,
  clearAiConversationMessages,
  createAiConversation,
  deleteAiConversation,
  extractTimestampMs,
  subscribeAiConversations,
  subscribeAiMessages,
  updateAiMessageCardState,
} from '../../services/aiChatHistoryService';
import { uploadProductMedia } from '../../services/firestoreService';
import { DhrAiAssistantPanel } from './DhrAiAssistantPanel';
import { AiMarkdownRenderer } from './AiMarkdownRenderer';
import { AiraAvatar } from './AiraAvatar';
import { AiraMemoryPanel } from './AiraMemoryPanel';
import { AiraProfileSettingsView } from './AiraProfileSettingsView';

interface DhrAiManagerPanelProps {
  lang: Language;
  adminUid: string;
  categories: Category[];
  isOwner?: boolean;
  adminName?: string;
  geminiConfigured?: boolean | null;
  cloudinaryConfigured?: boolean | null;
  externalActiveConvId?: string | null;
  onExternalConvConsumed?: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const QUICK_PROMPTS = [
  {
    id: 'sales',
    icon: TrendingUp,
    labelEn: "Today's sales & pending orders",
    labelBn: 'আজকের বিক্রয় ও পেন্ডিং অর্ডার',
    prompt: 'আয়রা, আজকের সেলস এবং পেন্ডিং অর্ডারের লাইভ স্ট্যাটাস দেখাও।',
  },
  {
    id: 'stock',
    icon: BarChart3,
    labelEn: 'Out-of-stock & restock report',
    labelBn: 'স্টক শেষ ও কম স্টক রিপোর্ট',
    prompt: 'কোন প্রোডাক্টগুলোর স্টক শেষ বা কম আছে? পূর্ণাঙ্গ ইনভেন্টরি রিপোর্ট দাও।',
  },
  {
    id: 'add_product',
    icon: PackagePlus,
    labelEn: 'Add a new product via chat',
    labelBn: 'চ্যাটে নতুন প্রোডাক্ট যোগ করুন',
    prompt: 'আয়রা, আমি DHR Bazar-এ নতুন একটি প্রোডাক্ট যোগ করতে চাই। ধাপে ধাপে সাহায্য করো।',
  },
  {
    id: 'top_sellers',
    icon: Sparkles,
    labelEn: 'Monthly sales & top products',
    labelBn: 'মাসিক বিক্রয় ও সেরা পণ্য',
    prompt: 'এই মাসের মোট সেলস এবং সবচেয়ে বেশি বিক্রি হওয়া প্রোডাক্টগুলোর তালিকা দেখাও।',
  },
  {
    id: 'daily_plan',
    icon: Lightbulb,
    labelEn: 'Plan my day & personal tasks',
    labelBn: 'আজকের কাজের পরিকল্পনা সাজাও',
    prompt: 'আয়রা, আমার আজকের কাজ ও লক্ষ্যগুলো সুন্দরভাবে সাজিয়ে নিতে সাহায্য করো এবং দরকারি পয়েন্ট মনে রেখো।',
  },
  {
    id: 'casual_chat',
    icon: Coffee,
    labelEn: 'Friendly chat or learn something',
    labelBn: 'গল্প করি বা নতুন কিছু শিখি',
    prompt: 'কেমন আছো আয়রা? চলো আজ একটু গল্প করি বা নতুন কোনো কার্যকর স্কিল নিয়ে আলোচনা করি।',
  },
];

const LOCAL_DRAFT_CONV_KEY = '__local_session__';

function formatMessageTime(ms: number | undefined, lang: Language): string {
  if (!ms || !Number.isFinite(ms)) return '';
  try {
    return new Date(ms).toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const DhrAiManagerPanel: React.FC<DhrAiManagerPanelProps> = ({
  lang,
  adminUid,
  categories,
  isOwner = false,
  adminName,
  geminiConfigured,
  cloudinaryConfigured,
  externalActiveConvId,
  onExternalConvConsumed,
  showToast,
}) => {
  const [subMode, setSubMode] = useState<'chat' | 'memories' | 'profile' | 'copywriter' | 'apiConfig'>('chat');
  const [conversations, setConversations] = useState<AiConversationRecord[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [convSearch, setConvSearch] = useState('');
  const [convScopeFilter, setConvScopeFilter] = useState<'all' | 'business' | 'personal'>('all');
  const [newChatScope, setNewChatScope] = useState<ConversationScope>('auto');
  const [firestoreMessages, setFirestoreMessages] = useState<AiMessageRecord[]>([]);
  const [localMessagesByConv, setLocalMessagesByConv] = useState<
    Record<string, AiMessageRecord[]>
  >({});
  const [historySyncWarning, setHistorySyncWarning] = useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const [inputText, setInputText] = useState('');
  const [pendingImages, setPendingImages] = useState<string[]>([]);
  const [showImageUrlInput, setShowImageUrlInput] = useState(false);
  const [manualImageUrl, setManualImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);

  const [sending, setSending] = useState(false);
  const [regeneratingMsgId, setRegeneratingMsgId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedSend, setLastFailedSend] = useState<{
    text: string;
    images: string[];
    convKey: string;
    userMsgId: string;
  } | null>(null);
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  // Usage monitoring & Gemini API Configuration state
  const [usage, setUsage] = useState<AiManagerUsageInfo | null>(null);
  const [apiProvider, setApiProvider] = useState<string>('Google Gemini');
  const [apiKeyEnvVar, setApiKeyEnvVar] = useState<string>('GEMINI_API_KEY');
  const [apiKeyName, setApiKeyName] = useState<string>('Gemini API Key');
  const [activeModel, setActiveModel] = useState<string>('gemini-2.5-flash');
  const [apiVersion, setApiVersion] = useState<string>('v1beta');
  const [projectNumber, setProjectNumber] = useState<string | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);
  const [serverGeminiReady, setServerGeminiReady] = useState<boolean | null>(
    geminiConfigured ?? null
  );
  const [connectionStatus, setConnectionStatus] = useState<
    'untested' | 'testing' | 'connected' | 'error'
  >('untested');
  const [connectionLatencyMs, setConnectionLatencyMs] = useState<number | null>(null);
  const [lastTestedAt, setLastTestedAt] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // Interactive Draft Editor & Action Execution State
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [draftEditForm, setDraftEditForm] = useState<AiManagerProductDraft | null>(null);
  const [confirmPublishMsgId, setConfirmPublishMsgId] = useState<string | null>(null);
  const [busyCardKey, setBusyCardKey] = useState<string | null>(null);
  const [draftImageUploadMsgId, setDraftImageUploadMsgId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const draftFileInputRef = useRef<HTMLInputElement>(null);
  const draftUploadTargetRef = useRef<AiMessageRecord | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const isNearBottomRef = useRef(true);
  const inFlightSendRef = useRef(false);
  const protectedConvIdRef = useRef<string | null>(null);

  // Load initial AI Manager usage & model metadata
  useEffect(() => {
    let mounted = true;
    fetchAiManagerUsage()
      .then((res) => {
        if (!mounted) return;
        setUsage(res.usage);
        setApiProvider(res.provider);
        setApiKeyEnvVar(res.apiKeyEnvVar);
        setApiKeyName(res.apiKeyName);
        setActiveModel(res.model);
        setApiVersion(res.apiVersion);
        setProjectNumber(res.projectNumber || null);
        setModelError(res.modelError || null);
        setServerGeminiReady(res.geminiConfigured);
      })
      .catch(() => {
        // Silent usage prefill fallback
      });
    return () => {
      mounted = false;
    };
  }, [adminUid]);

  const handleTestApiConnection = async () => {
    setConnectionStatus('testing');
    setConnectionError(null);
    try {
      const res = await testGeminiApiConnection();
      setConnectionStatus('connected');
      setConnectionLatencyMs(res.latencyMs);
      setLastTestedAt(res.checkedAtIso);
      setActiveModel(res.model);
      setApiVersion(res.apiVersion);
      setApiProvider(res.provider);
      setServerGeminiReady(true);
      showToast(
        lang === 'bn'
          ? `Gemini API সংযোগ সফল (${res.model} · ${res.latencyMs}ms)`
          : `Gemini API connected (${res.model} · ${res.latencyMs}ms)`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini API connection test failed.';
      setConnectionStatus('error');
      setConnectionError(msg);
      showToast(msg, 'error');
    }
  };

  // Handle external navigation directly into a conversation (e.g. from proactive greeting card)
  useEffect(() => {
    if (!externalActiveConvId) return;
    protectedConvIdRef.current = externalActiveConvId;
    setSubMode('chat');
    setActiveConvId(externalActiveConvId);
    onExternalConvConsumed?.();
  }, [externalActiveConvId, onExternalConvConsumed]);

  // Enforce RBAC if non-owner
  useEffect(() => {
    if (!isOwner) {
      if (convScopeFilter === 'personal') setConvScopeFilter('all');
      if (newChatScope === 'personal') setNewChatScope('business');
    }
  }, [isOwner, convScopeFilter, newChatScope]);

  // Subscribe to persistent admin conversations in Firestore
  useEffect(() => {
    if (!adminUid) return;
    const unsub = subscribeAiConversations(
      adminUid,
      (rawList) => {
        const list = isOwner ? rawList : rawList.filter((c) => c.scope !== 'personal');
        setConversations((prevConvs) => {
          // Preserve newly created local conversation if snapshot hasn't echoed it yet
          const protectedId = protectedConvIdRef.current;
          if (protectedId && !list.some((c) => c.id === protectedId)) {
            const localMatch = prevConvs.find((c) => c.id === protectedId);
            if (localMatch) return [localMatch, ...list];
          }
          if (protectedId && list.some((c) => c.id === protectedId)) {
            protectedConvIdRef.current = null;
          }
          return list;
        });

        setActiveConvId((prev) => {
          if (prev && (prev === protectedConvIdRef.current || list.some((c) => c.id === prev))) {
            return prev;
          }
          return list[0]?.id || null;
        });
      },
      (err) => {
        setHistorySyncWarning(err.message);
      }
    );
    return () => unsub();
  }, [adminUid, isOwner]);

  // Subscribe to messages for active conversation
  useEffect(() => {
    if (!activeConvId) {
      setFirestoreMessages([]);
      return;
    }
    setHistorySyncWarning(null);
    const unsub = subscribeAiMessages(
      activeConvId,
      (msgs) => {
        setFirestoreMessages(msgs);
        setHistorySyncWarning(null);
      },
      (err) => {
        setHistorySyncWarning(err.message);
      }
    );
    return () => unsub();
  }, [activeConvId]);

  const currentConvKey = activeConvId || LOCAL_DRAFT_CONV_KEY;

  // Deterministic merge of Firestore messages + immediate in-memory optimistic/completed messages
  const messages = useMemo(() => {
    const locals = localMessagesByConv[currentConvKey] || [];
    const mergedMap = new Map<string, AiMessageRecord>();

    for (const fm of firestoreMessages) {
      mergedMap.set(fm.id, {
        ...fm,
        localCreatedAtMs: fm.localCreatedAtMs || extractTimestampMs(fm.createdAt),
      });
    }

    for (const lm of locals) {
      const existing = mergedMap.get(lm.id);
      if (!existing) {
        mergedMap.set(lm.id, lm);
      } else if (lm.deliveryStatus === 'error' || lm.deliveryStatus === 'sync_warning') {
        mergedMap.set(lm.id, {
          ...existing,
          deliveryStatus: lm.deliveryStatus,
          errorMessage: lm.errorMessage,
          retryPayload: lm.retryPayload,
        });
      }
    }

    return Array.from(mergedMap.values()).sort(
      (a, b) => (a.localCreatedAtMs || 0) - (b.localCreatedAtMs || 0)
    );
  }, [firestoreMessages, localMessagesByConv, currentConvKey]);

  // Keep local messages ref in sync for async callbacks without stale closures
  const messagesRef = useRef<AiMessageRecord[]>(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(144, Math.max(44, el.scrollHeight))}px`;
  }, [inputText]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior });
    isNearBottomRef.current = true;
    setShowScrollBottom(false);
  }, []);

  const handleScrollContainer = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 120;
    isNearBottomRef.current = near;
    setShowScrollBottom(!near && messages.length > 0);
  };

  // Auto-scroll when messages update or AI starts responding if user is near the bottom
  useEffect(() => {
    if (isNearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, sending, messages[messages.length - 1]?.text]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) || null,
    [conversations, activeConvId]
  );

  const latestActiveDraft = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].productDraft && messages[i].productDraft?.status === 'draft_preview') {
        return messages[i].productDraft || null;
      }
    }
    return null;
  }, [messages]);

  const upsertLocalMessage = useCallback(
    (convKey: string, msg: AiMessageRecord) => {
      setLocalMessagesByConv((prev) => {
        const list = prev[convKey] || [];
        const idx = list.findIndex((item) => item.id === msg.id);
        const nextList =
          idx >= 0
            ? list.map((item, i) => (i === idx ? { ...item, ...msg } : item))
            : [...list, msg];
        return { ...prev, [convKey]: nextList };
      });
    },
    []
  );

  const filteredConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    return conversations.filter((c) => {
      if (!isOwner && c.scope === 'personal') return false;
      if (convScopeFilter === 'personal' && c.scope !== 'personal') return false;
      if (convScopeFilter === 'business' && c.scope === 'personal') return false;
      if (q) {
        return (
          c.title.toLowerCase().includes(q) ||
          (c.lastMessagePreview || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [conversations, convSearch, convScopeFilter, isOwner]);

  const handleStartNewConversation = async () => {
    try {
      const requestedInitialScope: ConversationScope = !isOwner
        ? 'business'
        : convScopeFilter === 'personal'
        ? 'personal'
        : newChatScope;
      const created = await createAiConversation(
        adminUid,
        lang === 'bn' ? 'আয়রার সাথে নতুন চ্যাট' : 'New Chat with AIRA',
        requestedInitialScope
      );
      protectedConvIdRef.current = created.id;
      setConversations((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      setActiveConvId(created.id);
      setFirestoreMessages([]);
      setConfirmClearChat(false);
      setChatError(null);
      setLastFailedSend(null);
      setMobileHistoryOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create conversation', 'error');
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    try {
      await deleteAiConversation(convId);
      setLocalMessagesByConv((prev) => {
        const next = { ...prev };
        delete next[convId];
        return next;
      });
      if (activeConvId === convId) {
        const remaining = conversations.filter((c) => c.id !== convId);
        setActiveConvId(remaining[0]?.id || null);
      }
      showToast(lang === 'bn' ? 'কথোপকথন মুছে ফেলা হয়েছে' : 'Conversation deleted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const handleClearCurrentChat = async () => {
    const convId = activeConvId;
    if (!convId) {
      setLocalMessagesByConv((prev) => ({ ...prev, [LOCAL_DRAFT_CONV_KEY]: [] }));
      setConfirmClearChat(false);
      return;
    }
    try {
      await clearAiConversationMessages(convId);
      setLocalMessagesByConv((prev) => ({ ...prev, [convId]: [] }));
      setFirestoreMessages([]);
      setChatError(null);
      setLastFailedSend(null);
      setConfirmClearChat(false);
      showToast(lang === 'bn' ? 'চ্যাট হিস্ট্রি পরিষ্কার করা হয়েছে' : 'Chat cleared');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Clear failed', 'error');
    }
  };

  const handleUploadChatImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingImg(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files).slice(0, 5)) {
        const url = await uploadProductMedia(file, 'products', undefined, 'image');
        uploadedUrls.push(url);
      }
      setPendingImages((prev) => Array.from(new Set([...prev, ...uploadedUrls])).slice(0, 10));
      showToast(
        lang === 'bn'
          ? `${uploadedUrls.length}টি ছবি চ্যাটে যুক্ত হয়েছে`
          : `${uploadedUrls.length} image(s) attached`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Image upload failed. Check Cloudinary config.',
        'error'
      );
    } finally {
      setUploadingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddManualImageUrl = () => {
    const clean = manualImageUrl.trim();
    if (!clean) return;
    if (!clean.startsWith('https://') && !clean.startsWith('http://') && !clean.startsWith('/')) {
      showToast('Please enter a valid http/https image URL.', 'error');
      return;
    }
    setPendingImages((prev) => Array.from(new Set([...prev, clean])).slice(0, 10));
    setManualImageUrl('');
    setShowImageUrlInput(false);
  };

  const handleCopyResponse = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      window.setTimeout(() => {
        setCopiedMsgId((prev) => (prev === msgId ? null : prev));
      }, 1800);
    } catch {
      showToast('Failed to copy response to clipboard.', 'error');
    }
  };

  const handleSendMessage = async (
    overridePrompt?: string,
    retryOpts?: { text: string; images: string[]; convKey: string; userMsgId: string }
  ) => {
    if (inFlightSendRef.current || sending) return;

    const text = (
      retryOpts ? retryOpts.text : overridePrompt !== undefined ? overridePrompt : inputText
    ).trim();
    const attached = retryOpts
      ? retryOpts.images
      : overridePrompt !== undefined
      ? []
      : [...pendingImages];

    if (!text && attached.length === 0) return;

    inFlightSendRef.current = true;
    setChatError(null);
    setLastFailedSend(null);

    if (!retryOpts && overridePrompt === undefined) {
      setInputText('');
      setPendingImages([]);
    }

    setSending(true);
    isNearBottomRef.current = true;

    const userMsgId =
      retryOpts?.userMsgId || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const userCreatedAtMs = Date.now();
    const priorMessages = messagesRef.current.filter((m) => m.id !== userMsgId);

    let targetConv = activeConversation;
    let convKey = targetConv?.id || LOCAL_DRAFT_CONV_KEY;

    // 1. Immediately render user message optimistically in React state
    const optimisticUserMsg: AiMessageRecord = {
      id: userMsgId,
      conversationId: targetConv?.id || LOCAL_DRAFT_CONV_KEY,
      adminUid,
      role: 'user',
      text: text || 'Attached product images',
      images: attached.length > 0 ? attached : undefined,
      localCreatedAtMs: userCreatedAtMs,
      deliveryStatus: 'sending',
    };
    upsertLocalMessage(convKey, optimisticUserMsg);

    try {
      // 2. Ensure a persistent Firestore conversation exists (non-fatal if Firestore fails)
      let currentCount = priorMessages.length;
      const requestedScope: ConversationScope = !isOwner
        ? 'business'
        : targetConv?.scope || newChatScope || 'auto';

      if (!targetConv) {
        try {
          targetConv = await createAiConversation(
            adminUid,
            text ? text.slice(0, 72) : 'New Chat with AIRA',
            requestedScope
          );
          protectedConvIdRef.current = targetConv.id;
          convKey = targetConv.id;
          currentCount = 0;

          setConversations((prev) => [targetConv!, ...prev.filter((c) => c.id !== targetConv!.id)]);
          setActiveConvId(targetConv.id);

          // Move optimistic messages from temporary draft key to the real conversation ID
          setLocalMessagesByConv((prev) => {
            const draftMsgs = prev[LOCAL_DRAFT_CONV_KEY] || [];
            const moved = draftMsgs.map((m) => ({ ...m, conversationId: targetConv!.id }));
            const next = { ...prev, [targetConv!.id]: [...(prev[targetConv!.id] || []), ...moved] };
            delete next[LOCAL_DRAFT_CONV_KEY];
            return next;
          });
        } catch (convErr) {
          console.warn('Could not persist conversation header, continuing in active session:', convErr);
        }
      }

      // 3. Persist user message in Firestore (do not block Gemini call if Firestore sync warns)
      if (targetConv) {
        appendAiMessage(
          targetConv,
          adminUid,
          {
            role: 'user',
            text: optimisticUserMsg.text,
            images: attached.length > 0 ? attached : undefined,
          },
          currentCount + 1,
          userMsgId
        )
          .then(() => {
            upsertLocalMessage(convKey, {
              ...optimisticUserMsg,
              conversationId: targetConv!.id,
              deliveryStatus: 'sent',
            });
          })
          .catch((persistErr) => {
            console.warn('User message Firestore sync warning:', persistErr);
            setHistorySyncWarning(
              persistErr instanceof Error ? persistErr.message : 'History sync warning'
            );
          });
      }

      // 4. Call server-side Gemini AIRA Manager with sliding-window history
      const historyPayload = priorMessages
        .filter((m) => m.deliveryStatus !== 'error')
        .slice(-12)
        .map((m) => ({
          role: m.role,
          text: m.text,
          images: m.images,
        }));

      const aiRes = await sendAiManagerMessage({
        message: text || 'Here are the product images I uploaded.',
        images: attached,
        history: historyPayload,
        activeDraft: latestActiveDraft,
        langHint: lang,
        conversationId: targetConv?.id,
        requestedScope,
      });

      // 5. Render Gemini assistant response IMMEDIATELY in React state (never hidden even if Firestore lags)
      const assistantMsgId = `msg-${Date.now() + 1}-${Math.random().toString(36).slice(2, 7)}`;
      const assistantCreatedAtMs = Math.max(Date.now(), userCreatedAtMs + 1);
      const assistantMsg: AiMessageRecord = {
        id: assistantMsgId,
        conversationId: targetConv?.id || convKey,
        adminUid,
        role: 'assistant',
        text: aiRes.replyText,
        productDraft: aiRes.productDraft || undefined,
        pendingAction: aiRes.pendingAction || undefined,
        metricsCard: aiRes.metricsCard || undefined,
        toolNames: aiRes.toolNames?.length ? aiRes.toolNames : undefined,
        model: aiRes.model,
        mode: aiRes.detectedMode,
        scope: aiRes.resolvedScope,
        memoriesSaved: aiRes.memoriesSaved?.length ? aiRes.memoriesSaved : undefined,
        localCreatedAtMs: assistantCreatedAtMs,
        deliveryStatus: 'sent',
      };

      upsertLocalMessage(convKey, {
        ...optimisticUserMsg,
        conversationId: targetConv?.id || convKey,
        deliveryStatus: 'sent',
        errorMessage: undefined,
        retryPayload: undefined,
      });
      upsertLocalMessage(convKey, assistantMsg);

      if (aiRes.usage) setUsage(aiRes.usage);
      if (aiRes.model) setActiveModel(aiRes.model);
      if (aiRes.apiVersion) setApiVersion(aiRes.apiVersion);
      setServerGeminiReady(true);
      setConnectionStatus('connected');

      // 6. Persist assistant response in Firestore without risking loss of visible UI reply
      if (targetConv) {
        try {
          await appendAiMessage(
            targetConv,
            adminUid,
            {
              role: 'assistant',
              text: aiRes.replyText,
              productDraft: aiRes.productDraft || undefined,
              pendingAction: aiRes.pendingAction || undefined,
              metricsCard: aiRes.metricsCard || undefined,
              toolNames: aiRes.toolNames?.length ? aiRes.toolNames : undefined,
              model: aiRes.model,
              mode: aiRes.detectedMode,
              scope: aiRes.resolvedScope,
              memoriesSaved: aiRes.memoriesSaved?.length ? aiRes.memoriesSaved : undefined,
            },
            currentCount + 2,
            assistantMsgId
          );
        } catch (persistErr) {
          console.warn('Assistant message Firestore sync warning:', persistErr);
          upsertLocalMessage(convKey, {
            ...assistantMsg,
            deliveryStatus: 'sync_warning',
          });
          setHistorySyncWarning(
            lang === 'bn'
              ? 'উত্তরটি চ্যাটে দেখা যাচ্ছে, তবে ডাটাবেজ হিস্ট্রি সিঙ্ক করতে সমস্যা হয়েছে।'
              : 'Response received and displayed, though Firestore history sync reported a warning.'
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to reach AIRA.';
      setChatError(msg);
      setLastFailedSend({
        text: text || 'Attached product images',
        images: attached,
        convKey,
        userMsgId,
      });
      upsertLocalMessage(convKey, {
        ...optimisticUserMsg,
        conversationId: targetConv?.id || convKey,
        deliveryStatus: 'error',
        errorMessage: msg,
        retryPayload: {
          text: text || 'Attached product images',
          images: attached.length > 0 ? attached : undefined,
        },
      });
      showToast(msg, 'error');
    } finally {
      inFlightSendRef.current = false;
      setSending(false);
    }
  };

  const handleRegenerateAssistantMessage = async (assistantIndex: number) => {
    if (inFlightSendRef.current || sending) return;
    const list = messagesRef.current;
    const targetAssistant = list[assistantIndex];
    if (!targetAssistant || targetAssistant.role !== 'assistant') return;

    // Locate the preceding user prompt
    let userTurnIdx = -1;
    for (let i = assistantIndex - 1; i >= 0; i--) {
      if (list[i].role === 'user') {
        userTurnIdx = i;
        break;
      }
    }
    if (userTurnIdx < 0) return;

    const precedingUser = list[userTurnIdx];
    const historyBeforePrompt = list
      .slice(0, userTurnIdx)
      .filter((m) => m.deliveryStatus !== 'error')
      .slice(-12)
      .map((m) => ({
        role: m.role,
        text: m.text,
        images: m.images,
      }));

    inFlightSendRef.current = true;
    setRegeneratingMsgId(targetAssistant.id);
    setChatError(null);
    setSending(true);

    try {
      const requestedScope: ConversationScope = !isOwner
        ? 'business'
        : activeConversation?.scope || newChatScope || 'auto';

      const aiRes = await sendAiManagerMessage({
        message: precedingUser.text,
        images: precedingUser.images,
        history: historyBeforePrompt,
        activeDraft: latestActiveDraft,
        langHint: lang,
        conversationId: activeConversation?.id,
        requestedScope,
      });

      const newAssistantId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newAssistantMsg: AiMessageRecord = {
        id: newAssistantId,
        conversationId: targetAssistant.conversationId,
        adminUid,
        role: 'assistant',
        text: aiRes.replyText,
        productDraft: aiRes.productDraft || undefined,
        pendingAction: aiRes.pendingAction || undefined,
        metricsCard: aiRes.metricsCard || undefined,
        toolNames: aiRes.toolNames?.length ? aiRes.toolNames : undefined,
        model: aiRes.model,
        mode: aiRes.detectedMode,
        scope: aiRes.resolvedScope,
        memoriesSaved: aiRes.memoriesSaved?.length ? aiRes.memoriesSaved : undefined,
        localCreatedAtMs: Date.now(),
        deliveryStatus: 'sent',
      };

      const convKey = activeConvId || LOCAL_DRAFT_CONV_KEY;
      upsertLocalMessage(convKey, newAssistantMsg);

      if (aiRes.usage) setUsage(aiRes.usage);
      if (aiRes.model) setActiveModel(aiRes.model);
      if (aiRes.apiVersion) setApiVersion(aiRes.apiVersion);
      setServerGeminiReady(true);

      if (activeConversation) {
        appendAiMessage(
          activeConversation,
          adminUid,
          {
            role: 'assistant',
            text: aiRes.replyText,
            productDraft: aiRes.productDraft || undefined,
            pendingAction: aiRes.pendingAction || undefined,
            metricsCard: aiRes.metricsCard || undefined,
            toolNames: aiRes.toolNames?.length ? aiRes.toolNames : undefined,
            model: aiRes.model,
            mode: aiRes.detectedMode,
            scope: aiRes.resolvedScope,
            memoriesSaved: aiRes.memoriesSaved?.length ? aiRes.memoriesSaved : undefined,
          },
          list.length + 1,
          newAssistantId
        ).catch((persistErr) => {
          console.warn('Regenerated response Firestore sync warning:', persistErr);
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to regenerate response.';
      setChatError(msg);
      showToast(msg, 'error');
    } finally {
      inFlightSendRef.current = false;
      setRegeneratingMsgId(null);
      setSending(false);
    }
  };

  // Draft Card Handlers
  const handleOpenDraftEditor = (msgId: string, draft: AiManagerProductDraft) => {
    setEditingMsgId(msgId);
    setDraftEditForm({
      ...draft,
      images: [...(draft.images || [])],
      sizes: [...(draft.sizes || [])],
      colors: [...(draft.colors || [{ nameEn: 'Default', nameBn: 'ডিফল্ট', hex: '#7A4E2D' }])],
    });
  };

  const handleSaveDraftEdits = async () => {
    if (!editingMsgId || !draftEditForm || !activeConvId) return;
    try {
      await updateAiMessageCardState(activeConvId, editingMsgId, {
        productDraft: draftEditForm,
      });
      setEditingMsgId(null);
      setDraftEditForm(null);
      showToast(lang === 'bn' ? 'ড্রাফট প্রিভিউ আপডেট হয়েছে' : 'Draft preview updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update draft', 'error');
    }
  };

  const handleUploadImageDirectlyToDraft = async (msg: AiMessageRecord, files: FileList | null) => {
    if (!files || files.length === 0 || !activeConvId || !msg.productDraft) return;
    setDraftImageUploadMsgId(msg.id);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files).slice(0, 5)) {
        const url = await uploadProductMedia(file, 'products', undefined, 'image');
        urls.push(url);
      }
      const nextDraft: AiManagerProductDraft = {
        ...msg.productDraft,
        images: Array.from(new Set([...(msg.productDraft.images || []), ...urls])).slice(0, 20),
      };
      await updateAiMessageCardState(activeConvId, msg.id, { productDraft: nextDraft });
      if (editingMsgId === msg.id && draftEditForm) {
        setDraftEditForm(nextDraft);
      }
      showToast(lang === 'bn' ? 'প্রোডাক্ট ছবি যুক্ত হয়েছে' : 'Product image added to draft');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setDraftImageUploadMsgId(null);
      if (draftFileInputRef.current) draftFileInputRef.current.value = '';
    }
  };

  const handleExecuteDraftAction = async (msg: AiMessageRecord, publishNow: boolean) => {
    if (!msg.productDraft || !activeConvId) return;
    const busyKey = `${msg.id}-${publishNow ? 'pub' : 'draft'}`;
    setBusyCardKey(busyKey);
    try {
      const res = await executeAiManagerAction({
        actionType: publishNow ? 'publish_product' : 'save_product_draft',
        confirmed: true,
        payload: msg.productDraft,
      });
      const savedId = String(res.result.productId || '');
      await updateAiMessageCardState(activeConvId, msg.id, {
        productDraft: {
          ...msg.productDraft,
          status: publishNow ? 'published' : 'saved_draft',
          savedProductId: savedId,
        },
      });
      setConfirmPublishMsgId(null);
      showToast(
        publishNow
          ? lang === 'bn'
            ? 'প্রোডাক্ট সফলভাবে লাইভ স্টোরে প্রকাশিত হয়েছে!'
            : 'Product published to live store!'
          : lang === 'bn'
          ? 'প্রোডাক্ট ড্রাফট হিসেবে সংরক্ষিত হয়েছে।'
          : 'Product saved as Draft in Firestore.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed', 'error');
    } finally {
      setBusyCardKey(null);
    }
  };

  const handleExecutePendingAction = async (
    msg: AiMessageRecord,
    action: AiManagerPendingAction,
    confirm: boolean
  ) => {
    if (!activeConvId) return;
    if (!confirm) {
      await updateAiMessageCardState(activeConvId, msg.id, {
        pendingAction: { ...action, status: 'cancelled' },
      });
      return;
    }

    setBusyCardKey(`act-${msg.id}`);
    try {
      if (action.actionType === 'update_product' && action.productId && action.patch) {
        await executeAiManagerAction({
          actionType: 'update_product',
          confirmed: true,
          productId: action.productId,
          patch: action.patch,
        });
      } else if (action.actionType === 'create_category' && action.categoryPayload) {
        await executeAiManagerAction({
          actionType: 'create_category',
          confirmed: true,
          categoryPayload: action.categoryPayload,
        });
      } else {
        throw new Error('Incomplete action payload.');
      }

      await updateAiMessageCardState(activeConvId, msg.id, {
        pendingAction: { ...action, status: 'confirmed' },
      });
      showToast(lang === 'bn' ? 'অ্যাকশন সফলভাবে সম্পন্ন হয়েছে!' : 'Action executed successfully!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action execution failed', 'error');
    } finally {
      setBusyCardKey(null);
    }
  };

  const effectiveGeminiMissing = serverGeminiReady === false;

  return (
    <div className="space-y-3" style={{ fontFamily: 'var(--font-sans)' }}>
      {/* Clean Workspace Top Bar */}
      <div className="rounded-2xl border border-[#7A4E2D]/15 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <AiraAvatar size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-[#1F1A16]">
                আয়রা (AIRA)
              </h2>
              <span className="text-xs font-medium text-[#7A4E2D]">
                · AI Manager & Personal Assistant
              </span>
              <span className="text-xs text-[#6B5E52] font-mono tabular-nums hidden md:inline">
                · {activeModel}
              </span>
              <span className="text-[#1F1A16]/20 hidden md:inline" aria-hidden="true">
                ·
              </span>
              <span
                className={`text-xs font-semibold ${
                  connectionStatus === 'connected' || serverGeminiReady === true
                    ? 'text-emerald-700'
                    : connectionStatus === 'error'
                    ? 'text-red-700'
                    : serverGeminiReady === false
                    ? 'text-amber-700'
                    : 'text-[#6B5E52]'
                }`}
              >
                {connectionStatus === 'connected'
                  ? `Connected${connectionLatencyMs ? ` (${connectionLatencyMs}ms)` : ''}`
                  : connectionStatus === 'error'
                  ? 'Connection Failed'
                  : serverGeminiReady === true
                  ? 'Server Key Ready'
                  : serverGeminiReady === false
                  ? 'Key Missing'
                  : 'Checking...'}
              </span>
            </div>
            <p className="text-xs text-[#6B5E52] truncate">
              {lang === 'bn'
                ? 'বাংলা, বাংলিশ ও ইংরেজিতে DHR Bazar স্টোর পরিচালনা, মেমোরি ও দৈনন্দিন কথোপকথনের সঙ্গী'
                : 'DHR Bazar AI Manager & companion — store operations, persistent memory & everyday chat'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={connectionStatus === 'testing'}
            onClick={handleTestApiConnection}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#7A4E2D]/25 bg-[#FFFDF8] px-3 py-1.5 text-xs font-semibold text-[#7A4E2D] hover:bg-[#F3EBDD] disabled:opacity-60 transition cursor-pointer"
          >
            {connectionStatus === 'testing' ? (
              <ActionButtonLoader label="Testing..." />
            ) : (
              <>
                <PlugZap className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'API টেস্ট' : 'Test API'}</span>
              </>
            )}
          </button>

          <div className="inline-flex flex-wrap rounded-xl bg-[#F3EBDD] p-1 gap-0.5">
            <button
              type="button"
              onClick={() => setSubMode('chat')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                subMode === 'chat'
                  ? 'bg-[#7A4E2D] text-[#FFFDF8] shadow-xs'
                  : 'text-[#1F1A16] hover:bg-white/60'
              }`}
            >
              <span>{lang === 'bn' ? 'আয়রা চ্যাট' : 'AIRA Chat'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubMode('memories')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                subMode === 'memories'
                  ? 'bg-[#7A4E2D] text-[#FFFDF8] shadow-xs'
                  : 'text-[#1F1A16] hover:bg-white/60'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'স্মৃতি ও নোট' : 'Memories'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubMode('profile')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                subMode === 'profile'
                  ? 'bg-[#7A4E2D] text-[#FFFDF8] shadow-xs'
                  : 'text-[#1F1A16] hover:bg-white/60'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'সেটিংস' : 'AIRA Settings'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubMode('copywriter')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                subMode === 'copywriter'
                  ? 'bg-[#7A4E2D] text-[#FFFDF8] shadow-xs'
                  : 'text-[#1F1A16] hover:bg-white/60'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'কপি টুলস' : 'Copy Tools'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubMode('apiConfig')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                subMode === 'apiConfig'
                  ? 'bg-[#7A4E2D] text-[#FFFDF8] shadow-xs'
                  : 'text-[#1F1A16] hover:bg-white/60'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'API কনফিগ' : 'API Config'}</span>
            </button>
          </div>
        </div>
      </div>

      {effectiveGeminiMissing && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <strong>Server Gemini API Key Missing:</strong> Set{' '}
            <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">GEMINI_API_KEY</code>{' '}
            in your server / Vercel environment variables. Keys stay strictly server-side and are
            never entered or exposed in browser UI.
          </div>
        </div>
      )}

      {modelError && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{modelError}</span>
        </div>
      )}

      {subMode === 'apiConfig' ? (
        <div className="rounded-2xl border border-[#7A4E2D]/15 bg-white p-5 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F1A16]/10 pb-4">
            <div>
              <h3 className="text-base font-bold text-[#1F1A16] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#7A4E2D]" />
                <span>
                  {lang === 'bn'
                    ? 'Google Gemini API কনফিগারেশন ও কানেকশন'
                    : 'Google Gemini API Configuration & Connection'}
                </span>
              </h3>
              <p className="text-xs text-[#6B5E52] mt-1">
                {lang === 'bn'
                  ? 'API কী সম্পূর্ণ সার্ভার-সাইডে সংরক্ষিত থাকে এবং ব্রাউজারে কখনোই প্রকাশ করা হয় না।'
                  : 'All Gemini requests run securely on the server using environment variables. API keys are never exposed in frontend code or browser responses.'}
              </p>
            </div>
            <button
              type="button"
              disabled={connectionStatus === 'testing'}
              onClick={handleTestApiConnection}
              className="inline-flex items-center gap-2 rounded-xl bg-[#7A4E2D] px-4 py-2.5 text-xs font-bold text-[#FFFDF8] hover:opacity-95 disabled:opacity-60 transition cursor-pointer shadow-xs"
            >
              {connectionStatus === 'testing' ? (
                <ActionButtonLoader inverted label="Testing Connection..." />
              ) : (
                <>
                  <PlugZap className="w-4 h-4" />
                  <span>Test API Connection</span>
                </>
              )}
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3.5">
              <div className="text-[11px] font-semibold text-[#6B5E52]">API Provider</div>
              <div className="text-sm font-bold text-[#1F1A16] mt-1">{apiProvider}</div>
            </div>
            <div className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3.5">
              <div className="text-[11px] font-semibold text-[#6B5E52]">API Key Name</div>
              <div className="text-sm font-bold text-[#1F1A16] mt-1">
                {apiKeyName}{' '}
                <code className="text-[11px] font-mono bg-[#F3EBDD] px-1.5 py-0.5 rounded text-[#7A4E2D]">
                  {apiKeyEnvVar}
                </code>
              </div>
            </div>
            <div className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3.5">
              <div className="text-[11px] font-semibold text-[#6B5E52]">Server Key Status</div>
              <div className="mt-1 flex items-center gap-1.5">
                {serverGeminiReady ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    Configured on Server
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                    <AlertCircle className="w-4 h-4" />
                    Not Configured Yet
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3.5">
              <div className="text-[11px] font-semibold text-[#6B5E52]">Selected Model</div>
              <div className="text-sm font-bold text-[#7A4E2D] mt-1 font-mono">{activeModel}</div>
            </div>
            <div className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3.5">
              <div className="text-[11px] font-semibold text-[#6B5E52]">Supported API Version</div>
              <div className="text-sm font-bold text-[#1F1A16] mt-1 font-mono">{apiVersion}</div>
            </div>
            <div className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3.5">
              <div className="text-[11px] font-semibold text-[#6B5E52]">Connection Status</div>
              <div className="mt-1">
                {connectionStatus === 'connected' ? (
                  <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    Connected ({connectionLatencyMs ?? 0}ms)
                  </span>
                ) : connectionStatus === 'error' ? (
                  <span className="text-xs font-bold text-red-700 inline-flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    Failed
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-[#6B5E52]">
                    Click “Test API Connection” to verify live
                  </span>
                )}
              </div>
            </div>
          </div>

          {lastTestedAt && connectionStatus === 'connected' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                Live Gemini API verification succeeded for model{' '}
                <code className="font-mono">{activeModel}</code> ({apiVersion}).
              </span>
              <span className="text-[11px] text-emerald-700">
                Verified: {new Date(lastTestedAt).toLocaleString()}
              </span>
            </div>
          )}

          {connectionError && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{connectionError}</span>
            </div>
          )}

          <div className="rounded-xl border border-[#1F1A16]/10 bg-[#F3EBDD]/50 p-4 space-y-2 text-xs text-[#1F1A16]">
            <div className="font-bold text-[#7A4E2D]">
              Server / Vercel Environment Variable Setup
            </div>
            <p className="text-[#6B5E52]">
              Configure the following environment variables on your server or Vercel Project Settings
              (keep private keys out of <code className="font-mono">VITE_*</code> variables):
            </p>
            <div className="rounded-lg bg-white border border-[#1F1A16]/10 p-3 font-mono text-[11px] space-y-1 text-[#1F1A16]">
              <div>GEMINI_API_KEY=&lt;your-complete-gemini-api-key&gt;</div>
              <div>GEMINI_MODEL={activeModel}</div>
              <div>GEMINI_API_VERSION={apiVersion}</div>
              {projectNumber && <div>GEMINI_PROJECT_NUMBER={projectNumber}</div>}
            </div>
          </div>
        </div>
      ) : subMode === 'memories' ? (
        <AiraMemoryPanel
          lang={lang}
          adminUid={adminUid}
          isOwner={isOwner}
          showToast={showToast}
        />
      ) : subMode === 'profile' ? (
        <AiraProfileSettingsView
          lang={lang}
          adminUid={adminUid}
          isOwner={isOwner}
          adminName={adminName}
          showToast={showToast}
          onConversationsCleared={() => {
            setConversations([]);
            setActiveConvId(null);
            setFirestoreMessages([]);
            setLocalMessagesByConv({});
          }}
        />
      ) : subMode === 'copywriter' ? (
        <DhrAiAssistantPanel
          lang={lang}
          categories={categories}
          geminiConfigured={serverGeminiReady}
          showToast={showToast}
        />
      ) : (
        <div className="relative rounded-2xl border border-[#7A4E2D]/15 bg-[#FFFDF8] shadow-xs overflow-hidden flex h-[calc(100dvh-185px)] min-h-[480px] max-h-[880px]">
          {/* Mobile History Backdrop */}
          {mobileHistoryOpen && (
            <div
              onClick={() => setMobileHistoryOpen(false)}
              className="fixed inset-0 z-30 bg-black/40 lg:hidden"
            />
          )}

          {/* Left Sidebar: Persistent Conversation History */}
          <aside
            className={`${
              mobileHistoryOpen
                ? 'fixed inset-y-0 left-0 z-40 w-72 flex shadow-2xl bg-[#F3EBDD]'
                : 'hidden lg:flex lg:w-72 bg-[#F3EBDD]/65'
            } flex-col border-r border-[#1F1A16]/10 shrink-0 min-h-0`}
          >
            <div className="p-3 border-b border-[#1F1A16]/10 space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleStartNewConversation}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#7A4E2D] px-3 py-2.5 text-xs font-bold text-[#FFFDF8] hover:bg-[#633D21] transition cursor-pointer shadow-xs"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'নতুন চ্যাট' : 'New Chat'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen(false)}
                  className="lg:hidden p-2 rounded-lg text-[#1F1A16] hover:bg-black/5 cursor-pointer"
                  aria-label="Close chat history"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isOwner && (
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#6B5E52] font-medium">
                    {lang === 'bn' ? 'চ্যাটের ধরন:' : 'New chat scope:'}
                  </span>
                  <select
                    value={newChatScope}
                    onChange={(e) => setNewChatScope(e.target.value as ConversationScope)}
                    className="h-7 px-2 rounded-lg border border-[#1F1A16]/15 bg-white text-[11px] font-semibold text-[#1F1A16]"
                  >
                    <option value="auto">{lang === 'bn' ? 'স্বয়ংক্রিয়' : 'Auto'}</option>
                    <option value="business">{lang === 'bn' ? 'ব্যবসা' : 'Business'}</option>
                    <option value="personal">{lang === 'bn' ? 'ব্যক্তিগত' : 'Personal'}</option>
                  </select>
                </div>
              )}

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#6B5E52] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={convSearch}
                  onChange={(e) => setConvSearch(e.target.value)}
                  placeholder={lang === 'bn' ? 'চ্যাট খুঁজুন...' : 'Search chats...'}
                  className="w-full h-8 pl-8 pr-2.5 rounded-xl border border-[#1F1A16]/12 bg-white text-xs text-[#1F1A16] placeholder:text-[#6B5E52]/70 outline-none focus:border-[#7A4E2D]/40"
                />
              </div>

              {isOwner && (
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/75 p-0.5 border border-[#1F1A16]/10 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setConvScopeFilter('all')}
                    className={`py-1 rounded-lg font-semibold cursor-pointer transition ${
                      convScopeFilter === 'all' ? 'bg-[#7A4E2D] text-white' : 'text-[#1F1A16]'
                    }`}
                  >
                    {lang === 'bn' ? 'সব' : 'All'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConvScopeFilter('business')}
                    className={`py-1 rounded-lg font-semibold cursor-pointer transition ${
                      convScopeFilter === 'business' ? 'bg-[#7A4E2D] text-white' : 'text-[#1F1A16]'
                    }`}
                  >
                    {lang === 'bn' ? 'ব্যবসা' : 'Business'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConvScopeFilter('personal')}
                    className={`py-1 rounded-lg font-semibold cursor-pointer transition ${
                      convScopeFilter === 'personal' ? 'bg-[#7A4E2D] text-white' : 'text-[#1F1A16]'
                    }`}
                  >
                    {lang === 'bn' ? 'ব্যক্তিগত' : 'Personal'}
                  </button>
                </div>
              )}
            </div>

            <div className="px-3.5 py-2 flex items-center justify-between text-[11px] font-semibold text-[#6B5E52] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'সংরক্ষিত চ্যাট' : 'Saved Chats'}
              </span>
              <span className="tabular-nums">{filteredConversations.length}</span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-3 space-y-1">
              {filteredConversations.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-[#6B5E52]">
                  {convSearch.trim()
                    ? lang === 'bn'
                      ? 'এই নামে কোনো চ্যাট পাওয়া যায়নি।'
                      : 'No matching chats.'
                    : lang === 'bn'
                    ? 'কোনো কথোপকথন নেই। নিচে লিখুন অথবা নতুন চ্যাট শুরু করুন।'
                    : 'No saved chats yet. Start typing below!'}
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const isActive = conv.id === activeConvId;
                  return (
                    <div
                      key={conv.id}
                      className={`group flex items-start gap-2 rounded-xl px-2.5 py-2 transition cursor-pointer ${
                        isActive
                          ? 'bg-white border border-[#7A4E2D]/25 shadow-xs'
                          : 'hover:bg-white/65 border border-transparent'
                      }`}
                      onClick={() => {
                        setActiveConvId(conv.id);
                        setConfirmClearChat(false);
                        setChatError(null);
                        setLastFailedSend(null);
                        setMobileHistoryOpen(false);
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#1F1A16] truncate">
                          {conv.title}
                        </div>
                        <div className="text-[11px] text-[#6B5E52] truncate mt-0.5">
                          {conv.scope === 'personal'
                            ? lang === 'bn'
                              ? 'ব্যক্তিগত · '
                              : 'Personal · '
                            : conv.scope === 'business'
                            ? lang === 'bn'
                              ? 'ব্যবসা · '
                              : 'Business · '
                            : ''}
                          {conv.lastMessagePreview ||
                            (lang === 'bn' ? 'খালি চ্যাট' : 'Empty conversation')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteConversation(conv.id);
                        }}
                        className="opacity-70 lg:opacity-0 lg:group-hover:opacity-100 p-1 rounded-lg text-[#6B5E52] hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                        title="Delete conversation"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {usage && (
              <div className="p-3 border-t border-[#1F1A16]/10 bg-white/60 text-[11px] text-[#6B5E52] space-y-1.5 shrink-0">
                <div className="flex items-center justify-between">
                  <span>API Quota (Hour)</span>
                  <span className="font-bold text-[#1F1A16] tabular-nums">
                    {usage.hourRequests} / {usage.limitPerHour}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1F1A16]/10 overflow-hidden">
                  <div
                    className="h-full bg-[#7A4E2D] transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((usage.hourRequests / Math.max(1, usage.limitPerHour)) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] tabular-nums">
                  <span>Today: {usage.todayRequests}</span>
                  <span>
                    ~{(usage.promptTokensEstimate + usage.responseTokensEstimate).toLocaleString()}{' '}
                    tok
                  </span>
                </div>
              </div>
            )}
          </aside>

          {/* Main Chat Column (min-h-0 is critical so scroll area never overflows) */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#FFFDF8] relative">
            {/* Sticky Chat Header */}
            <div className="px-3.5 sm:px-5 py-2.5 border-b border-[#1F1A16]/10 bg-white/90 backdrop-blur-xs flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen(true)}
                  className="lg:hidden p-2 rounded-lg border border-[#1F1A16]/15 text-[#1F1A16] hover:bg-[#F3EBDD] cursor-pointer"
                  aria-label="Open chat history"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[#1F1A16] truncate">
                    {activeConversation?.title ||
                      (lang === 'bn' ? 'আয়রা (AIRA) — চ্যাট' : 'AIRA Chat')}
                  </div>
                  <div className="text-[11px] text-[#6B5E52] truncate">
                    {messages.length > 0
                      ? `${messages.length} ${lang === 'bn' ? 'মেসেজ' : 'messages'} · ${activeModel}`
                      : lang === 'bn'
                      ? 'বাংলা · বাংলিশ · English'
                      : 'Bangla · Banglish · English'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {messages.length > 0 && !confirmClearChat && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearChat(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F1A16]/15 bg-white px-2.5 py-1.5 text-xs font-medium text-[#6B5E52] hover:bg-[#F3EBDD] hover:text-[#1F1A16] transition cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {lang === 'bn' ? 'পরিষ্কার' : 'Clear'}
                    </span>
                  </button>
                )}

                {confirmClearChat && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-2.5 py-1 text-xs">
                    <span className="text-red-700 font-semibold">
                      {lang === 'bn' ? 'সব মুছবেন?' : 'Clear chat?'}
                    </span>
                    <button
                      type="button"
                      onClick={handleClearCurrentChat}
                      className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold cursor-pointer"
                    >
                      {lang === 'bn' ? 'হ্যাঁ' : 'Yes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearChat(false)}
                      className="px-2 py-0.5 rounded bg-white text-[#1F1A16] border border-red-200 cursor-pointer"
                    >
                      {lang === 'bn' ? 'না' : 'No'}
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleStartNewConversation}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#F3EBDD] px-3 py-1.5 text-xs font-semibold text-[#7A4E2D] hover:bg-[#7A4E2D] hover:text-[#FFFDF8] transition cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নতুন চ্যাট' : 'New Chat'}</span>
                </button>
              </div>
            </div>

            {historySyncWarning && (
              <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-800 flex items-center justify-between gap-2 shrink-0">
                <span className="truncate">{historySyncWarning}</span>
                <button
                  type="button"
                  onClick={() => setHistorySyncWarning(null)}
                  className="text-amber-700 hover:text-amber-900 cursor-pointer shrink-0"
                  aria-label="Dismiss warning"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Scrollable Conversation Area */}
            <div
              ref={scrollContainerRef}
              onScroll={handleScrollContainer}
              className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-5"
            >
              <div className="max-w-3xl mx-auto space-y-5">
                {messages.length === 0 && !sending ? (
                  <div className="py-6 sm:py-10 space-y-6">
                    <div className="text-center space-y-2.5">
                      <div className="flex justify-center">
                        <AiraAvatar size="xl" />
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-[#1F1A16]">
                        {lang === 'bn'
                          ? `হ্যালো${adminName ? ` ${adminName}` : ''}! আমি আয়রা (AIRA)`
                          : `Hello${adminName ? ` ${adminName}` : ''}! I am AIRA`}
                      </h3>
                      <p className="text-[13px] text-[#6B5E52] max-w-lg mx-auto leading-[1.7]">
                        {lang === 'bn'
                          ? 'আমি আপনার DHR Bazar-এর AI ম্যানেজার ও পার্সোনাল অ্যাসিস্ট্যান্ট। স্টোরের সেলস, অর্ডার, স্টক বা নতুন প্রোডাক্ট তৈরি ছাড়াও ব্যক্তিগত লক্ষ্য, শেখা কিংবা মন খুলে গল্প করতে আমার সাথে কথা বলতে পারেন।'
                          : 'I am AIRA — your DHR Bazar AI Manager & Personal Assistant. Talk to me about live sales, inventory, and products, or chat freely about daily goals, learning, and everyday life.'}
                      </p>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {QUICK_PROMPTS.map((qp) => {
                        const Icon = qp.icon;
                        return (
                          <button
                            key={qp.id}
                            type="button"
                            onClick={() => handleSendMessage(qp.prompt)}
                            className="text-left rounded-2xl border border-[#1F1A16]/10 bg-white p-3.5 hover:border-[#7A4E2D]/35 hover:bg-[#F3EBDD]/40 transition cursor-pointer group"
                          >
                            <div className="flex items-center gap-2 text-xs font-bold text-[#7A4E2D]">
                              <Icon className="w-4 h-4 shrink-0" />
                              <span>{lang === 'bn' ? qp.labelBn : qp.labelEn}</span>
                            </div>
                            <div className="text-xs text-[#6B5E52] mt-1 line-clamp-1 group-hover:text-[#1F1A16]">
                              {qp.prompt}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  messages.map((msg, msgIndex) => {
                    const isUser = msg.role === 'user';
                    const draft = msg.productDraft;
                    const pendingAct = msg.pendingAction;
                    const metrics = msg.metricsCard;
                    const isEditingThisDraft = editingMsgId === msg.id && draftEditForm;
                    const timeLabel = formatMessageTime(
                      msg.localCreatedAtMs || extractTimestampMs(msg.createdAt),
                      lang
                    );

                    return (
                      <div
                        key={msg.id}
                        className={`flex items-start gap-2.5 sm:gap-3 animate-fade-in-up ${
                          isUser ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {!isUser && (
                          <div className="mt-0.5 shrink-0">
                            <AiraAvatar size="sm" />
                          </div>
                        )}

                        <div
                          className={`min-w-0 max-w-[90%] sm:max-w-[82%] space-y-2 ${
                            isUser ? 'flex flex-col items-end' : 'flex flex-col items-start flex-1'
                          }`}
                        >
                          {/* Sender label & timestamp row */}
                          <div
                            className={`flex items-center gap-2 text-[11px] text-[#6B5E52] px-1 ${
                              isUser ? 'flex-row-reverse' : 'flex-row'
                            }`}
                          >
                            <span className="font-semibold text-[#1F1A16]">
                              {isUser
                                ? lang === 'bn'
                                  ? 'আপনি'
                                  : 'You'
                                : 'আয়রা (AIRA)'}
                            </span>
                            {msg.isProactiveGreeting && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#7A4E2D] font-medium">
                                  {lang === 'bn' ? 'দৈনিক চেক-ইন' : 'Check-In'}
                                </span>
                              </>
                            )}
                            {timeLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{timeLabel}</span>
                              </>
                            )}
                            {!isUser && msg.model && (
                              <>
                                <span aria-hidden="true" className="hidden sm:inline">
                                  ·
                                </span>
                                <span className="hidden sm:inline font-mono text-[10px]">
                                  {msg.model}
                                </span>
                              </>
                            )}
                          </div>

                          {/* Message Bubble */}
                          <div
                            className={`rounded-2xl px-4 py-3 ${
                              isUser
                                ? 'bg-[#7A4E2D] text-[#FFFDF8] rounded-tr-sm shadow-xs'
                                : 'bg-white border border-[#1F1A16]/12 text-[#1F1A16] rounded-tl-sm shadow-xs w-full'
                            }`}
                          >
                            {isUser ? (
                              <p className="text-[14px] whitespace-pre-wrap leading-[1.68] break-words">
                                {msg.text}
                              </p>
                            ) : (
                              <AiMarkdownRenderer content={msg.text} />
                            )}

                            {msg.images && msg.images.length > 0 && (
                              <div className="flex flex-wrap gap-2 mt-2.5">
                                {msg.images.map((imgUrl, idx) => (
                                  <img
                                    key={`${imgUrl}-${idx}`}
                                    src={imgUrl}
                                    alt="Attached product"
                                    className="h-16 w-16 rounded-lg object-cover border border-black/10 bg-black/5"
                                  />
                                ))}
                              </div>
                            )}

                            {!isUser && msg.memoriesSaved && msg.memoriesSaved.length > 0 && (
                              <div className="mt-2.5 pt-2 border-t border-[#1F1A16]/8 flex flex-wrap items-center gap-1.5 text-[11px] text-[#7A4E2D]">
                                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                                <span className="font-semibold">
                                  {lang === 'bn' ? 'আয়রা মনে রেখেছে:' : 'Saved to memory:'}
                                </span>
                                <span className="text-[#1F1A16]">
                                  {msg.memoriesSaved.map((m) => m.title).join(' · ')}
                                </span>
                              </div>
                            )}

                            {!isUser && msg.toolNames && msg.toolNames.length > 0 && (
                              <div className="mt-2 pt-2 border-t border-[#1F1A16]/8 flex flex-wrap items-center gap-2 text-[11px] text-[#6B5E52]">
                                <span>
                                  {lang === 'bn' ? 'ব্যবহৃত ডেটা:' : 'Verified with:'}
                                </span>
                                <span className="font-mono text-[#7A4E2D]">
                                  {msg.toolNames.join(' · ')}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Failed User Message Inline Retry Bar */}
                          {isUser && msg.deliveryStatus === 'error' && (
                            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 flex items-center gap-2.5">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate max-w-[240px] sm:max-w-sm">
                                {msg.errorMessage || 'Message failed to get a reply.'}
                              </span>
                              {msg.retryPayload && (
                                <button
                                  type="button"
                                  disabled={sending}
                                  onClick={() =>
                                    handleSendMessage(undefined, {
                                      text: msg.retryPayload!.text,
                                      images: msg.retryPayload!.images || [],
                                      convKey: currentConvKey,
                                      userMsgId: msg.id,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer shrink-0"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>{lang === 'bn' ? 'আবার চেষ্টা' : 'Retry'}</span>
                                </button>
                              )}
                            </div>
                          )}

                          {/* Assistant Message Action Bar (Copy & Regenerate) */}
                          {!isUser && (
                            <div className="flex items-center gap-1.5 px-1">
                              <button
                                type="button"
                                onClick={() => handleCopyResponse(msg.id, msg.text)}
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#6B5E52] hover:bg-[#F3EBDD] hover:text-[#1F1A16] transition cursor-pointer"
                                title={lang === 'bn' ? 'উত্তর কপি করুন' : 'Copy response'}
                              >
                                {copiedMsgId === msg.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                                    <span className="text-emerald-700">
                                      {lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={sending}
                                onClick={() => handleRegenerateAssistantMessage(msgIndex)}
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#6B5E52] hover:bg-[#F3EBDD] hover:text-[#1F1A16] disabled:opacity-40 transition cursor-pointer"
                                title={
                                  lang === 'bn'
                                    ? 'নতুন করে উত্তর তৈরি করুন'
                                    : 'Regenerate response'
                                }
                              >
                                <RefreshCw
                                  className={`w-3.5 h-3.5 ${
                                    regeneratingMsgId === msg.id ? 'animate-spin' : ''
                                  }`}
                                />
                                <span>{lang === 'bn' ? 'রি-জেনারেট' : 'Regenerate'}</span>
                              </button>
                            </div>
                          )}

                          {/* Live Business Metrics Card */}
                          {metrics && (
                            <div className="rounded-2xl border border-[#7A4E2D]/20 bg-white p-3.5 shadow-xs space-y-3 w-full">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-[#7A4E2D] inline-flex items-center gap-1.5">
                                  <BarChart3 className="w-3.5 h-3.5" />
                                  {lang === 'bn' ? metrics.titleBn : metrics.titleEn}
                                </span>
                                <span className="text-[10px] text-[#6B5E52]">
                                  Live Firestore
                                </span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {metrics.stats.map((st, sIdx) => (
                                  <div
                                    key={sIdx}
                                    className={`rounded-xl p-2.5 border ${
                                      st.tone === 'warn'
                                        ? 'bg-amber-50 border-amber-200'
                                        : st.tone === 'good'
                                        ? 'bg-emerald-50/70 border-emerald-200'
                                        : 'bg-[#FFFDF8] border-[#1F1A16]/10'
                                    }`}
                                  >
                                    <div className="text-[10px] text-[#6B5E52]">
                                      {lang === 'bn' ? st.labelBn : st.labelEn}
                                    </div>
                                    <div className="text-sm font-bold text-[#1F1A16] mt-0.5 tabular-nums">
                                      {st.value}
                                    </div>
                                  </div>
                                ))}
                              </div>
                              {metrics.highlights && metrics.highlights.length > 0 && (
                                <div className="divide-y divide-[#1F1A16]/8 rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8]">
                                  {metrics.highlights.map((hl, hIdx) => (
                                    <div
                                      key={hIdx}
                                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                                    >
                                      <div className="min-w-0">
                                        <div className="font-semibold text-[#1F1A16] truncate">
                                          {hl.title}
                                        </div>
                                        <div className="text-[10px] text-[#6B5E52] truncate">
                                          {hl.subtitle}
                                        </div>
                                      </div>
                                      <span className="shrink-0 text-[11px] font-bold text-[#7A4E2D] tabular-nums">
                                        {hl.badge}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Interactive Product Draft Preview Card */}
                          {draft && (
                            <div className="rounded-2xl border border-[#7A4E2D]/25 bg-white p-4 shadow-xs space-y-3.5 w-full">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F1A16]/10 pb-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="h-7 w-7 rounded-lg bg-[#F3EBDD] text-[#7A4E2D] flex items-center justify-center">
                                    <PackagePlus className="w-4 h-4" />
                                  </span>
                                  <div>
                                    <div className="text-xs font-bold text-[#1F1A16]">
                                      {lang === 'bn'
                                        ? 'প্রোডাক্ট ড্রাফট প্রিভিউ'
                                        : 'Product Draft Preview'}
                                    </div>
                                    <div className="text-[11px] text-[#6B5E52]">
                                      {draft.categoryName || 'Category'} · Stock: {draft.stockQuantity}
                                    </div>
                                  </div>
                                </div>

                                <span
                                  className={`text-xs font-semibold ${
                                    draft.status === 'published'
                                      ? 'text-emerald-700'
                                      : draft.status === 'saved_draft'
                                      ? 'text-[#7A4E2D]'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {draft.status === 'published'
                                    ? 'Published'
                                    : draft.status === 'saved_draft'
                                    ? 'Saved as Draft'
                                    : 'Awaiting Review'}
                                </span>
                              </div>

                              {isEditingThisDraft ? (
                                <div className="space-y-3 bg-[#FFFDF8] rounded-xl p-3 border border-[#1F1A16]/10">
                                  <div className="grid sm:grid-cols-2 gap-2.5">
                                    <div>
                                      <label className="block text-[10px] font-bold text-[#6B5E52] mb-1">
                                        Name (English)
                                      </label>
                                      <input
                                        type="text"
                                        value={draftEditForm.nameEn}
                                        onChange={(e) =>
                                          setDraftEditForm({
                                            ...draftEditForm,
                                            nameEn: e.target.value,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-[#6B5E52] mb-1">
                                        নাম (বাংলা)
                                      </label>
                                      <input
                                        type="text"
                                        value={draftEditForm.nameBn}
                                        onChange={(e) =>
                                          setDraftEditForm({
                                            ...draftEditForm,
                                            nameBn: e.target.value,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-[#6B5E52] mb-1">
                                        Original Price (৳)
                                      </label>
                                      <input
                                        type="number"
                                        value={draftEditForm.price}
                                        onChange={(e) =>
                                          setDraftEditForm({
                                            ...draftEditForm,
                                            price: Number(e.target.value || 0),
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-[#6B5E52] mb-1">
                                        Selling / Discount Price (৳)
                                      </label>
                                      <input
                                        type="number"
                                        value={draftEditForm.discountPrice ?? ''}
                                        onChange={(e) =>
                                          setDraftEditForm({
                                            ...draftEditForm,
                                            discountPrice: e.target.value
                                              ? Number(e.target.value)
                                              : undefined,
                                          })
                                        }
                                        placeholder="Optional"
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-[#6B5E52] mb-1">
                                        Category
                                      </label>
                                      <select
                                        value={draftEditForm.categoryId || ''}
                                        onChange={(e) => {
                                          const cat = categories.find(
                                            (c) => c.id === e.target.value
                                          );
                                          setDraftEditForm({
                                            ...draftEditForm,
                                            categoryId: cat?.id,
                                            categoryName:
                                              cat?.nameEn || draftEditForm.categoryName,
                                          });
                                        }}
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                                      >
                                        <option value="">
                                          {draftEditForm.categoryName || 'Auto-match category'}
                                        </option>
                                        {categories.map((c) => (
                                          <option key={c.id} value={c.id}>
                                            {c.nameEn} ({c.nameBn})
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-[#6B5E52] mb-1">
                                        Stock Quantity
                                      </label>
                                      <input
                                        type="number"
                                        value={draftEditForm.stockQuantity}
                                        onChange={(e) =>
                                          setDraftEditForm({
                                            ...draftEditForm,
                                            stockQuantity: Number(e.target.value || 0),
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                                      />
                                    </div>
                                  </div>

                                  <div className="grid sm:grid-cols-2 gap-2.5">
                                    <div>
                                      <label className="block text-[10px] font-bold text-[#6B5E52] mb-1">
                                        Sizes (comma-separated)
                                      </label>
                                      <input
                                        type="text"
                                        value={(draftEditForm.sizes || []).join(', ')}
                                        onChange={(e) =>
                                          setDraftEditForm({
                                            ...draftEditForm,
                                            sizes: e.target.value
                                              .split(',')
                                              .map((s) => s.trim())
                                              .filter(Boolean),
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-[#6B5E52] mb-1">
                                        Image URLs (comma-separated)
                                      </label>
                                      <input
                                        type="text"
                                        value={(draftEditForm.images || []).join(', ')}
                                        onChange={(e) =>
                                          setDraftEditForm({
                                            ...draftEditForm,
                                            images: e.target.value
                                              .split(',')
                                              .map((s) => s.trim())
                                              .filter(Boolean),
                                          })
                                        }
                                        placeholder="https://..."
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                                      />
                                    </div>
                                  </div>

                                  <div className="grid sm:grid-cols-2 gap-2.5">
                                    <div>
                                      <label className="block text-[10px] font-bold text-[#6B5E52] mb-1">
                                        Description (EN)
                                      </label>
                                      <textarea
                                        rows={3}
                                        value={draftEditForm.descriptionEn}
                                        onChange={(e) =>
                                          setDraftEditForm({
                                            ...draftEditForm,
                                            descriptionEn: e.target.value,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-[#6B5E52] mb-1">
                                        বর্ণনা (বাংলা)
                                      </label>
                                      <textarea
                                        rows={3}
                                        value={draftEditForm.descriptionBn}
                                        onChange={(e) =>
                                          setDraftEditForm({
                                            ...draftEditForm,
                                            descriptionBn: e.target.value,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                                      />
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 justify-end">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingMsgId(null);
                                        setDraftEditForm(null);
                                      }}
                                      className="px-3 py-1.5 rounded-lg border border-[#1F1A16]/15 text-xs font-semibold text-[#6B5E52] cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={handleSaveDraftEdits}
                                      className="px-3 py-1.5 rounded-lg bg-[#7A4E2D] text-xs font-bold text-[#FFFDF8] cursor-pointer"
                                    >
                                      Apply Changes
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <div className="flex flex-col sm:flex-row gap-3">
                                    <div className="sm:w-28 shrink-0 space-y-1.5">
                                      {draft.images && draft.images.length > 0 ? (
                                        <img
                                          src={draft.images[0]}
                                          alt={draft.nameEn}
                                          className="w-full h-28 rounded-xl object-cover border border-[#1F1A16]/10 bg-[#F3EBDD]"
                                        />
                                      ) : (
                                        <div className="w-full h-28 rounded-xl border border-dashed border-[#7A4E2D]/35 bg-[#FFFDF8] flex flex-col items-center justify-center p-2 text-center text-[10px] text-[#6B5E52]">
                                          <ImagePlus className="w-5 h-5 text-[#7A4E2D] mb-1" />
                                          No image yet
                                        </div>
                                      )}
                                      {(!draft.status || draft.status === 'draft_preview') && (
                                        <button
                                          type="button"
                                          disabled={draftImageUploadMsgId === msg.id}
                                          onClick={() => {
                                            draftUploadTargetRef.current = msg;
                                            draftFileInputRef.current?.click();
                                          }}
                                          className="w-full py-1 px-2 rounded-lg border border-[#7A4E2D]/25 bg-[#F3EBDD]/70 text-[10px] font-bold text-[#7A4E2D] hover:bg-[#F3EBDD] cursor-pointer inline-flex items-center justify-center gap-1"
                                        >
                                          {draftImageUploadMsgId === msg.id ? (
                                            <Loader2 className="w-3 h-3 animate-spin" />
                                          ) : (
                                            <ImagePlus className="w-3 h-3" />
                                          )}
                                          <span>Add Photo</span>
                                        </button>
                                      )}
                                    </div>

                                    <div className="flex-1 min-w-0 space-y-2">
                                      <div>
                                        <div className="text-sm font-bold text-[#1F1A16]">
                                          {draft.nameEn}
                                        </div>
                                        <div className="text-xs text-[#6B5E52]">{draft.nameBn}</div>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-base font-bold text-[#7A4E2D] tabular-nums">
                                          ৳{(draft.discountPrice ?? draft.price).toLocaleString()}
                                        </span>
                                        {draft.discountPrice && draft.discountPrice < draft.price && (
                                          <span className="text-xs text-[#6B5E52] line-through tabular-nums">
                                            ৳{draft.price.toLocaleString()}
                                          </span>
                                        )}
                                        {draft.sizes && draft.sizes.length > 0 && (
                                          <span className="text-[11px] text-[#6B5E52]">
                                            Sizes: {draft.sizes.join(', ')}
                                          </span>
                                        )}
                                      </div>

                                      {draft.colors && draft.colors.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6B5E52]">
                                          {draft.colors.map((c, cIdx) => (
                                            <span key={cIdx} className="inline-flex items-center gap-1">
                                              <span
                                                className="w-2.5 h-2.5 rounded-full border border-black/15"
                                                style={{ backgroundColor: c.hex || '#7A4E2D' }}
                                              />
                                              {c.nameEn}
                                            </span>
                                          ))}
                                        </div>
                                      )}

                                      <p className="text-xs text-[#6B5E52] line-clamp-3">
                                        {lang === 'bn' ? draft.descriptionBn : draft.descriptionEn}
                                      </p>
                                    </div>
                                  </div>

                                  {(!draft.status || draft.status === 'draft_preview') && (
                                    <div className="pt-2 border-t border-[#1F1A16]/10 space-y-2">
                                      {confirmPublishMsgId === msg.id ? (
                                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 flex flex-wrap items-center justify-between gap-2">
                                          <span className="text-xs font-semibold text-emerald-900">
                                            {lang === 'bn'
                                              ? 'লাইভ স্টোরে প্রোডাক্টটি পাবলিশ করতে চান?'
                                              : 'Publish this product live to the DHR Bazar storefront?'}
                                          </span>
                                          <div className="flex items-center gap-2">
                                            <button
                                              type="button"
                                              disabled={busyCardKey === `${msg.id}-pub`}
                                              onClick={() => handleExecuteDraftAction(msg, true)}
                                              className="px-3 py-1.5 rounded-lg bg-emerald-700 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer inline-flex items-center gap-1"
                                            >
                                              {busyCardKey === `${msg.id}-pub` ? (
                                                <ActionButtonLoader inverted label="Publishing..." />
                                              ) : (
                                                <>
                                                  <Check className="w-3.5 h-3.5" />
                                                  <span>Confirm Publish</span>
                                                </>
                                              )}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setConfirmPublishMsgId(null)}
                                              className="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-semibold text-[#1F1A16] cursor-pointer"
                                            >
                                              Cancel
                                            </button>
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="flex flex-wrap items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() => handleOpenDraftEditor(msg.id, draft)}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F1A16]/15 bg-[#FFFDF8] px-3 py-1.5 text-xs font-semibold text-[#1F1A16] hover:bg-[#F3EBDD] cursor-pointer"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" />
                                            <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                                          </button>
                                          <button
                                            type="button"
                                            disabled={sending}
                                            onClick={() =>
                                              handleSendMessage(
                                                `Please regenerate and improve the bilingual descriptions and SEO tags for "${draft.nameEn}".`
                                              )
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F1A16]/15 bg-[#FFFDF8] px-3 py-1.5 text-xs font-semibold text-[#1F1A16] hover:bg-[#F3EBDD] cursor-pointer"
                                          >
                                            <RefreshCw className="w-3.5 h-3.5" />
                                            <span>
                                              {lang === 'bn' ? 'রি-জেনারেট' : 'Regenerate'}
                                            </span>
                                          </button>
                                          <button
                                            type="button"
                                            disabled={busyCardKey === `${msg.id}-draft`}
                                            onClick={() => handleExecuteDraftAction(msg, false)}
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3EBDD] px-3 py-1.5 text-xs font-bold text-[#7A4E2D] hover:bg-[#7A4E2D]/15 cursor-pointer"
                                          >
                                            {busyCardKey === `${msg.id}-draft` ? (
                                              <ActionButtonLoader label="Saving..." />
                                            ) : (
                                              <span>
                                                {lang === 'bn'
                                                  ? 'ড্রাফট সেভ করুন'
                                                  : 'Save as Draft'}
                                              </span>
                                            )}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (!draft.images || draft.images.length === 0) {
                                                showToast(
                                                  lang === 'bn'
                                                    ? 'পাবলিশ করার আগে কমপক্ষে একটি ছবি যোগ করুন বা ড্রাফট হিসেবে সেভ করুন।'
                                                    : 'Add at least 1 photo before publishing, or Save as Draft first.',
                                                  'error'
                                                );
                                                return;
                                              }
                                              setConfirmPublishMsgId(msg.id);
                                            }}
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer ml-auto"
                                          >
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                            <span>
                                              {lang === 'bn' ? 'পাবলিশ করুন' : 'Publish Product'}
                                            </span>
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          )}

                          {/* Confirmation Card for Price/Stock/Category Updates */}
                          {pendingAct && (
                            <div className="rounded-2xl border border-[#7A4E2D]/25 bg-white p-3.5 shadow-xs space-y-2.5 w-full">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#1F1A16]">
                                  {lang === 'bn' ? pendingAct.titleBn : pendingAct.titleEn}
                                </span>
                                <span
                                  className={`text-[11px] font-semibold ${
                                    pendingAct.status === 'confirmed'
                                      ? 'text-emerald-700'
                                      : pendingAct.status === 'cancelled'
                                      ? 'text-gray-500'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {pendingAct.status === 'confirmed'
                                    ? 'Executed'
                                    : pendingAct.status === 'cancelled'
                                    ? 'Cancelled'
                                    : 'Confirmation Required'}
                                </span>
                              </div>

                              <p className="text-xs text-[#6B5E52]">
                                {lang === 'bn' ? pendingAct.summaryBn : pendingAct.summaryEn}
                              </p>

                              {pendingAct.after && (
                                <div className="rounded-xl bg-[#FFFDF8] border border-[#1F1A16]/10 p-2.5 text-[11px] grid grid-cols-2 gap-2">
                                  <div>
                                    <span className="font-bold text-[#6B5E52] block">Before</span>
                                    <span className="text-[#1F1A16]">
                                      {JSON.stringify(pendingAct.before || {})}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="font-bold text-[#7A4E2D] block">After</span>
                                    <span className="text-[#1F1A16] font-semibold">
                                      {JSON.stringify(pendingAct.after)}
                                    </span>
                                  </div>
                                </div>
                              )}

                              {(!pendingAct.status || pendingAct.status === 'pending') && (
                                <div className="flex items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    disabled={busyCardKey === `act-${msg.id}`}
                                    onClick={() =>
                                      handleExecutePendingAction(msg, pendingAct, true)
                                    }
                                    className="px-3.5 py-1.5 rounded-xl bg-[#7A4E2D] text-xs font-bold text-[#FFFDF8] hover:opacity-95 cursor-pointer inline-flex items-center gap-1.5"
                                  >
                                    {busyCardKey === `act-${msg.id}` ? (
                                      <ActionButtonLoader inverted label="Applying..." />
                                    ) : (
                                      <>
                                        <Check className="w-3.5 h-3.5" />
                                        <span>Confirm & Apply</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleExecutePendingAction(msg, pendingAct, false)
                                    }
                                    className="px-3 py-1.5 rounded-xl border border-[#1F1A16]/15 text-xs font-semibold text-[#6B5E52] hover:bg-[#F3EBDD] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {isUser && (
                          <div className="h-8 w-8 rounded-xl bg-[#F3EBDD] border border-[#7A4E2D]/20 text-[#7A4E2D] flex items-center justify-center shrink-0 mt-0.5">
                            <User className="w-4 h-4" />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {/* AI Typing Indicator */}
                {sending && (
                  <div className="flex items-start gap-3 animate-fade-in-up">
                    <AiraAvatar size="sm" />
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-[#1F1A16] px-1">
                        আয়রা (AIRA)
                      </div>
                      <div className="rounded-2xl rounded-tl-sm border border-[#1F1A16]/12 bg-white px-4 py-3 shadow-xs inline-flex items-center gap-2.5 text-xs text-[#6B5E52]">
                        <span className="inline-flex items-center gap-1" aria-hidden="true">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#7A4E2D] animate-bounce [animation-delay:-0.25s]" />
                          <span className="h-1.5 w-1.5 rounded-full bg-[#7A4E2D] animate-bounce [animation-delay:-0.12s]" />
                          <span className="h-1.5 w-1.5 rounded-full bg-[#7A4E2D] animate-bounce" />
                        </span>
                        <span>
                          {lang === 'bn'
                            ? 'আয়রা লিখছে...'
                            : 'AIRA is typing...'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Global Chat Error & Retry Banner */}
                {chatError && (
                  <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                      <span className="break-words">{chatError}</span>
                    </div>
                    {lastFailedSend && (
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => handleSendMessage(undefined, lastFailedSend)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'পুনরায় পাঠান' : 'Retry Message'}</span>
                      </button>
                    )}
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Floating Scroll to Bottom Button */}
            {showScrollBottom && (
              <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
                <button
                  type="button"
                  onClick={() => scrollToBottom('smooth')}
                  className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#7A4E2D]/25 bg-white px-3.5 py-2 text-xs font-semibold text-[#7A4E2D] shadow-md hover:bg-[#F3EBDD] transition cursor-pointer"
                  aria-label="Scroll to latest message"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নিচে যান' : 'Scroll to bottom'}</span>
                </button>
              </div>
            )}

            {/* Fixed Bottom Composer Area */}
            <div className="border-t border-[#1F1A16]/10 bg-white px-3 sm:px-5 py-3 shrink-0">
              <div className="max-w-3xl mx-auto space-y-2.5">
                {pendingImages.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {pendingImages.map((url, idx) => (
                      <div key={`${url}-${idx}`} className="relative group">
                        <img
                          src={url}
                          alt="Pending upload"
                          className="h-14 w-14 rounded-lg object-cover border border-[#1F1A16]/15"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPendingImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow-xs cursor-pointer"
                          aria-label="Remove image"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {showImageUrlInput && (
                  <div className="flex items-center gap-2 bg-[#FFFDF8] p-2 rounded-xl border border-[#1F1A16]/15">
                    <input
                      type="url"
                      value={manualImageUrl}
                      onChange={(e) => setManualImageUrl(e.target.value)}
                      placeholder="Paste product image URL (https://...)"
                      className="flex-1 text-xs bg-transparent outline-none px-1"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddManualImageUrl();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleAddManualImageUrl}
                      className="px-2.5 py-1 rounded-lg bg-[#7A4E2D] text-[11px] font-bold text-white cursor-pointer"
                    >
                      Attach
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowImageUrlInput(false)}
                      className="p-1 text-[#6B5E52] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-end gap-2 rounded-2xl border border-[#1F1A16]/15 bg-[#FFFDF8] p-2 focus-within:border-[#7A4E2D]/50 transition">
                  <input
                    ref={draftFileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const target = draftUploadTargetRef.current;
                      if (target) {
                        handleUploadImageDirectlyToDraft(target, e.target.files);
                      }
                    }}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleUploadChatImages(e.target.files)}
                  />
                  <button
                    type="button"
                    disabled={uploadingImg}
                    onClick={() => fileInputRef.current?.click()}
                    title={
                      cloudinaryConfigured === false
                        ? 'Cloudinary upload (or paste URL)'
                        : 'Upload product photo'
                    }
                    className="h-10 w-10 rounded-xl text-[#7A4E2D] hover:bg-[#F3EBDD] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50 transition"
                    aria-label="Upload photo"
                  >
                    {uploadingImg ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ImagePlus className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowImageUrlInput((s) => !s)}
                    title="Attach image URL"
                    className="h-10 w-10 rounded-xl text-[#6B5E52] hover:bg-[#F3EBDD] flex items-center justify-center shrink-0 cursor-pointer transition"
                    aria-label="Attach image URL"
                  >
                    <Link2 className="w-4 h-4" />
                  </button>

                  <textarea
                    ref={composerRef}
                    rows={1}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        e.key === 'Enter' &&
                        !e.shiftKey &&
                        !e.nativeEvent.isComposing
                      ) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder={
                      lang === 'bn'
                        ? 'আয়রাকে লিখুন (বাংলা, বাংলিশ বা English)... (নতুন লাইনের জন্য Shift+Enter)'
                        : 'Message AIRA in Bangla, Banglish, or English... (Shift+Enter for new line)'
                    }
                    className="flex-1 min-h-[44px] max-h-36 px-2 py-2.5 text-[14px] leading-snug bg-transparent text-[#1F1A16] placeholder:text-[#6B5E52]/75 outline-none resize-none"
                  />

                  <button
                    type="button"
                    disabled={sending || (!inputText.trim() && pendingImages.length === 0)}
                    onClick={() => handleSendMessage()}
                    className="h-10 px-4 rounded-xl bg-[#7A4E2D] text-[#FFFDF8] font-semibold text-xs inline-flex items-center gap-1.5 hover:bg-[#633D21] disabled:opacity-40 transition cursor-pointer shrink-0"
                    aria-label="Send message"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">
                      {lang === 'bn' ? 'পাঠান' : 'Send'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
