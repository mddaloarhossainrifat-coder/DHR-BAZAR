import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  Bot,
  Box,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Clock,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FolderTree,
  Globe,
  Heart,
  History,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  Layers,
  Layout,
  LayoutDashboard,
  LayoutTemplate,
  Loader2,
  LogOut,
  MapPin,
  Maximize2,
  Megaphone,
  Menu,
  MessageSquare,
  Monitor,
  Navigation,
  Package,
  Paintbrush,
  Palette,
  Percent,
  Phone,
  Plus,
  Printer,
  Redo2,
  Search,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Truck,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ActionButtonLoader, FullScreenLoader } from '../components/BrandedLoader';
import { DEFAULT_TRACKING_STATUSES } from '../data/initialData';
import { STATUS_LABELS, useT } from '../i18n/translations';
import {
  clearNotificationsAdmin,
  deleteCustomerAdmin,
  deleteCustomersBulkAdmin,
  deleteNotificationAdmin,
  deleteOrderAdmin,
  deleteOrdersBulkAdmin,
  fetchAllNotificationsServerFallback,
  fetchAllOrdersServerFallback,
  markAllNotificationsReadAdmin,
  markNotificationReadAdmin,
  placeOrderAtomic,
  recordAdminAuditLog,
  saveLocationDivisionAdmin,
  subscribeAdminNotifications,
  subscribeAllCustomers,
  subscribeAllOrders,
  syncTrackingLookupsForOrders,
  toEpochMs,
  updateOrderDetailsAdmin,
  updateOrderStatusAdmin,
} from '../services/firestoreService';
import {
  AiraProactiveResponse,
  checkAiraProactiveStatus,
  checkServerServiceHealth,
} from '../services/aiService';
import { appendAiMessage, createAiConversation } from '../services/aiChatHistoryService';
import { triggerBrowserNotificationIfAllowed } from '../services/airaService';
import { AiraAvatar } from '../components/admin/AiraAvatar';
import {
  AdminModuleKey,
  AdminNotification,
  CustomerProfile,
  Order,
  OrderStatus,
  TrackingIconKey,
} from '../types';
import { ThermalMemoModal } from '../components/ThermalMemoModal';
import { BoxDelAnim, BoxOpenAnim, CheckboxAnim } from '../components/Animations';
import { TRACKING_ICON_OPTIONS, TrackingStepIcon } from '../components/TrackingIcon';
import { SearchableLocationSelect } from '../components/SearchableLocationSelect';
import {
  AdminBannersPanel,
  AdminCategoriesPanel,
  AdminCouponsPanel,
  AdminInventoryPanel,
  AdminProductsPanel,
  AdminReviewsPanel,
} from './admin/AdminCatalogPanels';
import {
  AdminLogoPanel,
  AdminSettingsFormsPanel,
  AdminThemePanel,
  AdminUsersPanel,
} from './admin/AdminSettingsPanels';
import { AdminTrackingPanel } from './admin/AdminTrackingPanel';
import { AdminSectionsPanel } from './admin/AdminSectionsPanel';
import { AdminReportsPanel } from './admin/AdminReportsPanel';
import { AdminWebsiteBuilderPanel } from './admin/AdminWebsiteBuilderPanel';
import { AdminPopupsPanel } from './admin/AdminPopupsPanel';
import { AdminPromotionsPanel } from './admin/AdminPromotionsPanel';
import { AdminSeoPanel } from './admin/AdminSeoPanel';
import { AdminBackupPanel } from './admin/AdminBackupPanel';
import { AdminAuthSettingsPanel } from './admin/AdminAuthSettingsPanel';
import { AdminHistoryPanel } from './admin/AdminHistoryPanel';
import { AdminRecycleBinPanel } from './admin/AdminRecycleBinPanel';
import { AdminMenuDesignPanel } from './admin/AdminMenuDesignPanel';
import { AdminInteractiveExperiencePanel } from './admin/AdminInteractiveExperiencePanel';
import { AdminLoadingExperiencePanel } from './admin/AdminLoadingExperiencePanel';
import { AdminLayoutSizeManagerPanel } from './admin/AdminLayoutSizeManagerPanel';
import { AdminNotificationsPanel } from './admin/AdminNotificationsPanel';
import { AdminOrderDetailsDrawer } from './admin/AdminOrderDetailsDrawer';
import { AdminAddressManagementPanel } from './admin/AdminAddressManagementPanel';
import { AdminAppearanceThemesPanel } from './admin/AdminAppearanceThemesPanel';
import { AdminWishlistsPanel } from './admin/AdminWishlistsPanel';
import { AdminRewardsPanel } from './admin/AdminRewardsPanel';
import { AdminAiAssistantPanel } from './admin/AdminAiAssistantPanel';
import { CustomerNotificationsTab } from './admin/CustomerNotificationsTab';
import { DhrAiManagerPanel } from '../components/admin/DhrAiManagerPanel';
import { WebsiteLivePreviewPanel } from '../components/admin/WebsiteLivePreviewPanel';
import { AdminGlobalSearchModal } from '../components/admin/AdminGlobalSearchModal';

function playNewOrderChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Autoplay blocked or AudioContext unavailable
  }
}

const CORE_ORDER_STATUSES: OrderStatus[] = [
  'Order Received',
  'Confirmed',
  'Packaging in Progress',
  'Shipped to Courier',
  'Delivered',
  'Returned',
  'Cancelled',
];

const ROLE_BADGE_LABEL: Record<string, string> = {
  super_admin: 'Main Owner · Super Admin',
  admin: 'Admin',
  manager: 'Manager',
  staff: 'Staff',
};

export const AdminDashboardPage: React.FC = () => {
  const {
    lang,
    toggleLang,
    user,
    adminAccount,
    authReady,
    navigate,
    logout,
    products,
    categories,
    locations,
    settings,
    recycleBin,
    canGlobalUndo,
    canGlobalRedo,
    isUndoRedoBusy,
    globalUndo,
    globalRedo,
    showToast,
  } = useStore();
  const t = useT(lang);

  const [activeModule, setActiveModule] = useState<AdminModuleKey>(() => {
    try {
      const saved = localStorage.getItem('dhr_admin_active_module') as AdminModuleKey | null;
      return saved || 'overview';
    } catch {
      return 'overview';
    }
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('dhr_admin_desktop_menu_open');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [createProductNonce, setCreateProductNonce] = useState(0);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('dhr_admin_groups_v1');
      if (raw) return JSON.parse(raw) as Record<string, boolean>;
    } catch {
      // ignore
    }
    return {
      websiteManagement: true,
      overview: true,
      design: true,
      marketing: true,
      catalog: true,
      orders: true,
      settings: true,
      security: true,
    };
  });
  const [recentModules, setRecentModules] = useState<AdminModuleKey[]>(() => {
    try {
      const raw = localStorage.getItem('dhr_admin_recent_v1');
      return raw ? (JSON.parse(raw) as AdminModuleKey[]) : ['overview'];
    } catch {
      return ['overview'];
    }
  });
  const [notifOpen, setNotifOpen] = useState(false);
  const [bellRingKey, setBellRingKey] = useState(0);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingModuleSwitch, setPendingModuleSwitch] = useState<AdminModuleKey | null>(null);

  // Quick Create Manual Order Modal
  const [manualOrderOpen, setManualOrderOpen] = useState(false);
  const [manualSaving, setManualSaving] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualDivisionId, setManualDivisionId] = useState('div-dhaka');
  const [manualDistrictId, setManualDistrictId] = useState('dist-dhaka');
  const [manualUpazilaId, setManualUpazilaId] = useState('upz-savar');
  const [manualArea, setManualArea] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [manualProductId, setManualProductId] = useState('');
  const [manualQty, setManualQty] = useState(1);
  const [manualNote, setManualNote] = useState('');

  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [notificationsTab, setNotificationsTab] = useState<'admin' | 'customer'>('admin');
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [notifsLoading, setNotifsLoading] = useState(true);
  const [ordersRealtimeHealthy, setOrdersRealtimeHealthy] = useState(true);
  const [notifsRealtimeHealthy, setNotifsRealtimeHealthy] = useState(true);
  const [notifSoundEnabled, setNotifSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('dhr_admin_notif_sound');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [selectedOrderDetailId, setSelectedOrderDetailId] = useState<string | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderDateFilter, setOrderDateFilter] = useState<'all' | 'today' | '7d' | '30d' | 'custom'>('all');
  const [orderDateFrom, setOrderDateFrom] = useState('');
  const [orderDateTo, setOrderDateTo] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [memoOrder, setMemoOrder] = useState<Order | null>(null);
  const seenNotifIdsRef = useRef<Set<string> | null>(null);
  const notifSoundRef = useRef(notifSoundEnabled);
  notifSoundRef.current = notifSoundEnabled;
  const [serviceHealth, setServiceHealth] = useState<{
    cloudinaryConfigured: boolean;
    geminiConfigured: boolean;
  } | null>(null);

  // Tracking & Destination Modal State
  const [trackingModalOrder, setTrackingModalOrder] = useState<Order | null>(null);
  const [trkStatus, setTrkStatus] = useState<OrderStatus>('Shipped to Courier');
  const [trkLabelEn, setTrkLabelEn] = useState('');
  const [trkLabelBn, setTrkLabelBn] = useState('');
  const [trkDestEn, setTrkDestEn] = useState('');
  const [trkDestBn, setTrkDestBn] = useState('');
  const [trkIcon, setTrkIcon] = useState<TrackingIconKey>('truck');
  const [trkNoteEn, setTrkNoteEn] = useState('');
  const [trkNoteBn, setTrkNoteBn] = useState('');
  const [trkCarrier, setTrkCarrier] = useState('');
  const [trkEst, setTrkEst] = useState('');
  const [trkSaving, setTrkSaving] = useState(false);

  // Order Details Edit Modal State
  const [editOrder, setEditOrder] = useState<Order | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<
    | null
    | { kind: 'orders'; items: Order[]; title: string }
    | { kind: 'customers'; items: CustomerProfile[]; title: string }
  >(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  // AIRA Proactive Entry Greeting & Check-In State
  const [proactiveGreeting, setProactiveGreeting] = useState<AiraProactiveResponse | null>(null);
  const [proactiveOpeningChat, setProactiveOpeningChat] = useState(false);
  const [externalAiraConvId, setExternalAiraConvId] = useState<string | null>(null);
  const proactiveCheckedUidRef = useRef<string | null>(null);

  const syncedLegacyRef = useRef(false);

  // Global Ctrl/Cmd+K search shortcut & Escape closes mobile navigation drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSidebarOpen(false);
        setQuickCreateOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Warn before closing tab if unsaved changes exist
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (authReady && !adminAccount) {
      navigate('/admin/login');
    }
  }, [authReady, adminAccount, navigate]);

  useEffect(() => {
    if (!adminAccount) return;
    seenNotifIdsRef.current = null;
    setNotifsLoading(true);

    const handleNotifsSnapshot = (list: AdminNotification[]) => {
      setNotifsRealtimeHealthy(true);
      setNotifsLoading(false);
      if (seenNotifIdsRef.current === null) {
        seenNotifIdsRef.current = new Set(list.map((n) => n.id));
      } else {
        const brandNew = list.filter(
          (n) => !n.read && !seenNotifIdsRef.current!.has(n.id)
        );
        list.forEach((n) => seenNotifIdsRef.current!.add(n.id));
        const newestOrderAlert = brandNew.find((n) => n.type === 'new_order') || brandNew[0];
        if (newestOrderAlert) {
          setBellRingKey((k) => k + 1);
          if (notifSoundRef.current) {
            playNewOrderChime();
          }
          const alertText =
            (lang === 'bn'
              ? newestOrderAlert.messageBn || newestOrderAlert.messageEn
              : newestOrderAlert.messageEn || newestOrderAlert.messageBn) || '';
          const alertTitle =
            (lang === 'bn'
              ? newestOrderAlert.titleBn || newestOrderAlert.titleEn
              : newestOrderAlert.titleEn || newestOrderAlert.titleBn) || 'Order Alert';
          showToast(`${alertTitle}${alertText ? `: ${alertText}` : ''}`, 'success');
          triggerBrowserNotificationIfAllowed(alertTitle, alertText);
        }
      }
      setNotifications(list);
    };

    const u1 = subscribeAllOrders(
      (list) => {
        setOrdersRealtimeHealthy(true);
        setOrders(list);
      },
      (err) => {
        console.warn('Orders realtime listener degraded; enabling fallback sync:', err.message);
        setOrdersRealtimeHealthy(false);
      }
    );
    const u2 = subscribeAllCustomers(setCustomers);
    const u3 = subscribeAdminNotifications(handleNotifsSnapshot, (err) => {
      console.warn('Notifications realtime listener degraded; enabling fallback sync:', err.message);
      setNotifsRealtimeHealthy(false);
      setNotifsLoading(false);
    });
    checkServerServiceHealth()
      .then(setServiceHealth)
      .catch(() => setServiceHealth({ cloudinaryConfigured: false, geminiConfigured: false }));
    return () => {
      u1();
      u2();
      u3();
    };
  }, [adminAccount, lang, showToast]);

  // Quota-efficient fallback polling ONLY when real-time listeners encounter connectivity errors
  useEffect(() => {
    if (!adminAccount || (ordersRealtimeHealthy && notifsRealtimeHealthy)) return;
    const syncOnce = async () => {
      try {
        if (!ordersRealtimeHealthy) {
          const freshOrders = await fetchAllOrdersServerFallback();
          setOrders(freshOrders);
        }
        if (!notifsRealtimeHealthy) {
          const freshNotifs = await fetchAllNotificationsServerFallback();
          setNotifications(freshNotifs);
        }
      } catch {
        // Keep last good state; retry on next cycle
      }
    };
    void syncOnce();
    const timer = window.setInterval(() => {
      void syncOnce();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [adminAccount, ordersRealtimeHealthy, notifsRealtimeHealthy]);

  // Trigger AIRA context-aware proactive greeting / check-in once per dashboard entry session
  useEffect(() => {
    if (!adminAccount) return;
    const hasAiAccess =
      adminAccount.role === 'super_admin' || adminAccount.permissions.includes('ai');
    if (!hasAiAccess) return;
    if (proactiveCheckedUidRef.current === adminAccount.uid) return;
    proactiveCheckedUidRef.current = adminAccount.uid;

    const sessionKey = `dhr_aira_proactive_tab_${adminAccount.uid}`;
    try {
      if (sessionStorage.getItem(sessionKey) === '1') {
        return;
      }
    } catch {
      // ignore sessionStorage unavailable
    }

    let cancelled = false;
    checkAiraProactiveStatus({ langHint: lang })
      .then((res) => {
        if (cancelled) return;
        try {
          sessionStorage.setItem(sessionKey, '1');
        } catch {
          // ignore
        }
        if (res.shouldNotify && res.greetingText) {
          setProactiveGreeting(res);
          if (res.shouldSendBrowserNotification) {
            triggerBrowserNotificationIfAllowed(res.headline, res.greetingText);
          }
        }
      })
      .catch(() => {
        // Non-blocking proactive check-in
      });

    return () => {
      cancelled = true;
    };
  }, [adminAccount, lang]);

  // One-time backfill of trackingLookups/{trackingId} for pre-existing orders so Tracking ID-only works everywhere
  useEffect(() => {
    if (!adminAccount || orders.length === 0 || syncedLegacyRef.current) return;
    syncedLegacyRef.current = true;
    void syncTrackingLookupsForOrders(orders);
  }, [adminAccount, orders]);

  const statusTemplates = useMemo(
    () =>
      (settings.trackingStatuses?.length
        ? settings.trackingStatuses
        : DEFAULT_TRACKING_STATUSES
      )
        .filter((s) => s.isActive)
        .sort((a, b) => a.order - b.order),
    [settings.trackingStatuses]
  );

  const allAvailableStatuses = useMemo(() => {
    const keys = new Set<OrderStatus>(CORE_ORDER_STATUSES);
    statusTemplates.forEach((st) => keys.add(st.key));
    return Array.from(keys);
  }, [statusTemplates]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const lowStockProducts = useMemo(
    () =>
      products.filter(
        (p) => p.totalStock <= (settings.website.lowStockThreshold || 5)
      ),
    [products, settings.website.lowStockThreshold]
  );

  const stats = useMemo(() => {
    const newOrders = orders.filter((o) => o.status === 'Order Received').length;
    const pendingOrders = orders.filter((o) =>
      !['Delivered', 'Cancelled', 'Returned'].includes(o.status)
    ).length;
    const confirmedOrders = orders.filter((o) => o.status === 'Confirmed').length;
    const processingOrders = orders.filter((o) => o.status === 'Packaging in Progress').length;
    const completedOrders = orders.filter((o) => o.status === 'Delivered').length;
    const cancelledOrdersCount = orders.filter((o) => o.status === 'Cancelled').length;
    const totalRevenue = orders
      .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned')
      .reduce((sum, o) => sum + (o.total || 0), 0);
    return {
      totalOrders: orders.length,
      newOrders,
      pendingOrders,
      confirmedOrders,
      processingOrders,
      completedOrders,
      cancelledOrdersCount,
      totalCustomers: customers.length,
      totalProducts: products.length,
      lowStock: lowStockProducts.length,
      totalRevenue,
    };
  }, [orders, customers.length, products.length, lowStockProducts.length]);

  const activeOrderDetail = useMemo(
    () => (selectedOrderDetailId ? orders.find((o) => o.id === selectedOrderDetailId) || null : null),
    [orders, selectedOrderDetailId]
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();
    const fromMs = orderDateFrom ? new Date(`${orderDateFrom}T00:00:00`).getTime() : 0;
    const toMs = orderDateTo ? new Date(`${orderDateTo}T23:59:59`).getTime() : Infinity;

    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (orderDateFilter !== 'all') {
        const orderMs = toEpochMs(o.createdAt);
        if (orderDateFilter === 'today' && orderMs < todayMs) return false;
        if (orderDateFilter === '7d' && orderMs < now - 7 * 86400000) return false;
        if (orderDateFilter === '30d' && orderMs < now - 30 * 86400000) return false;
        if (orderDateFilter === 'custom' && (orderMs < fromMs || orderMs > toMs)) return false;
      }
      if (q) {
        return [
          o.id,
          o.trackingId,
          o.customerName,
          o.phone,
          o.altPhone,
          o.email,
          o.division,
          o.district,
          o.upazila,
          o.unionOrMunicipality,
          o.area,
          o.destinationEn,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderDateFilter, orderDateFrom, orderDateTo, orderSearch]);

  if (!adminAccount) {
    return <FullScreenLoader open label={t.common.loading} />;
  }

  interface NavItemDef {
    key: AdminModuleKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }

  interface NavGroupDef {
    id: string;
    labelEn: string;
    labelBn: string;
    items: NavItemDef[];
  }

  const navGroups: NavGroupDef[] = [
    {
      id: 'websiteManagement',
      labelEn: 'WEBSITE MANAGEMENT',
      labelBn: 'WEBSITE MANAGEMENT',
      items: [
        { key: 'appearanceThemes', label: lang === 'bn' ? '1. অ্যাপিয়ারেন্স ও থিম' : '1. Appearance & Themes', icon: LayoutTemplate },
        { key: 'products', label: lang === 'bn' ? '2. পণ্য ম্যানেজমেন্ট' : '2. Product Management', icon: Box },
        { key: 'categories', label: lang === 'bn' ? '3. ক্যাটাগরি ম্যানেজমেন্ট' : '3. Category Management', icon: FolderTree },
        { key: 'orders', label: lang === 'bn' ? '4. অর্ডার ম্যানেজমেন্ট' : '4. Order Management', icon: Package },
        { key: 'customers', label: lang === 'bn' ? '5. গ্রাহক ম্যানেজমেন্ট' : '5. Customer Management', icon: Users },
        { key: 'wishlists', label: lang === 'bn' ? '6. উইশলিস্ট ম্যানেজমেন্ট' : '6. Wishlist Management', icon: Heart },
        { key: 'reviews', label: lang === 'bn' ? '7. প্রোডাক্ট রিভিউ' : '7. Product Reviews', icon: MessageSquare },
        { key: 'coupons', label: lang === 'bn' ? '8. কুপন ম্যানেজমেন্ট' : '8. Coupon Management', icon: Percent },
        { key: 'flashSale', label: lang === 'bn' ? '9. ফ্ল্যাশ সেল ম্যানেজমেন্ট' : '9. Flash Sale Management', icon: Zap },
        { key: 'inventory', label: lang === 'bn' ? '10. ইনভেন্টরি ম্যানেজমেন্ট' : '10. Inventory Management', icon: Layers },
        { key: 'rewards', label: lang === 'bn' ? '11. রিওয়ার্ড পয়েন্ট' : '11. Reward Points', icon: Award },
        { key: 'reports', label: lang === 'bn' ? '12. অ্যানালিটিক্স ও রিপোর্ট' : '12. Analytics & Reports', icon: BarChart3 },
        { key: 'notifications', label: lang === 'bn' ? '13. নোটিফিকেশন ম্যানেজমেন্ট' : '13. Notification Management', icon: Bell },
        { key: 'aiAssistant', label: lang === 'bn' ? '14. AI শপিং অ্যাসিস্ট্যান্ট' : '14. AI Shopping Assistant Settings', icon: Bot },
      ],
    },
    {
      id: 'overview',
      labelEn: 'ওভারভিউ ও প্রিভিউ',
      labelBn: 'ওভারভিউ ও প্রিভিউ',
      items: [
        { key: 'overview', label: 'ওভারভিউ', icon: LayoutDashboard },
        { key: 'preview', label: 'মোবাইল প্রিভিউ', icon: Monitor },
      ],
    },
    {
      id: 'design',
      labelEn: 'ডিজাইন নিয়ন্ত্রণ ও প্রকাশনা',
      labelBn: 'ডিজাইন নিয়ন্ত্রণ ও প্রকাশনা',
      items: [
        { key: 'builder', label: 'লাইভ ওয়েবসাইট এডিটর', icon: Paintbrush },
        { key: 'layoutSize', label: 'রেসপনসিভ লেআউট ও সাইজ', icon: Maximize2 },
        { key: 'menuDesign', label: 'মেনু ডিজাইন ম্যানেজার', icon: Layers },
        { key: 'interactiveExperience', label: 'ইন্টারঅ্যাক্টিভ এক্সপেরিয়েন্স', icon: Bot },
        { key: 'loadingExperience', label: 'লোডিং স্ক্রিন সেটিংস', icon: Loader2 },
        { key: 'banners', label: 'হিরো ব্যানার', icon: ImageIcon },
        { key: 'sections', label: 'হোমপেজ ও মেনু', icon: Layout },
        { key: 'logo', label: 'লোগো ও ব্র্যান্ডিং', icon: ImagePlus },
        { key: 'theme', label: 'থিম ও রঙ', icon: Palette },
        { key: 'animations', label: 'অ্যানিমেশন স্টুডিও', icon: Sparkles },
        { key: 'history', label: 'পরিবর্তনের ইতিহাস', icon: History },
        { key: 'recycleBin', label: 'রিসাইকেল বিন', icon: Trash2 },
      ],
    },
    {
      id: 'marketing',
      labelEn: 'মার্কেটিং ও অফার',
      labelBn: 'মার্কেটিং ও অফার',
      items: [
        { key: 'popups', label: 'প্রোমো পপআপ', icon: Megaphone },
      ],
    },
    {
      id: 'orders',
      labelEn: 'অর্ডার টুলস',
      labelBn: 'অর্ডার টুলস',
      items: [
        { key: 'tracking', label: 'ট্র্যাকিং স্টুডিও', icon: Navigation },
        { key: 'memos', label: 'অর্ডার মেমো (৫৮মিমি)', icon: Printer },
      ],
    },
    {
      id: 'settings',
      labelEn: 'প্রকাশনা নিয়ন্ত্রণ, SEO ও ব্যাকআপ',
      labelBn: 'প্রকাশনা নিয়ন্ত্রণ, SEO ও ব্যাকআপ',
      items: [
        { key: 'seo', label: 'গুগল SEO ও ইনডেক্সিং', icon: Globe },
        { key: 'locations', label: 'বাংলাদেশ লোকেশন', icon: MapPin },
        { key: 'delivery', label: 'ডেলিভারি চার্জ', icon: Truck },
        { key: 'contact', label: 'যোগাযোগ ও হোয়াটসঅ্যাপ', icon: Phone },
        { key: 'footer', label: 'ফুটার নিয়ন্ত্রণ', icon: LayoutDashboard },
        { key: 'language', label: 'ভাষা সেটিংস', icon: Globe },
        { key: 'website', label: 'ওয়েবসাইট ও ফায়ারবেস', icon: Settings },
        { key: 'backup', label: 'ব্যাকআপ ও রিস্টোর', icon: Database },
      ],
    },
    {
      id: 'security',
      labelEn: 'AI ও নিরাপত্তা',
      labelBn: 'AI ও নিরাপত্তা',
      items: [
        { key: 'ai', label: 'আয়রা (AIRA)', icon: Wand2 },
        { key: 'authSettings', label: 'গ্রাহক লগইন ও নিরাপত্তা', icon: KeyRound },
        { key: 'admins', label: 'অ্যাডমিন টিম', icon: Shield },
      ],
    },
  ];

  const allowedNavGroups = navGroups
    .map((grp) => ({
      ...grp,
      items:
        adminAccount.role === 'super_admin'
          ? grp.items
          : grp.items.filter(
              (n) =>
                n.key !== 'admins' &&
                (adminAccount.permissions.includes(n.key) ||
                  (n.key === 'appearanceThemes' &&
                    (adminAccount.permissions.includes('theme') ||
                      adminAccount.permissions.includes('sections') ||
                      adminAccount.permissions.includes('builder'))) ||
                  (n.key === 'wishlists' &&
                    (adminAccount.permissions.includes('customers') ||
                      adminAccount.permissions.includes('products'))) ||
                  (n.key === 'rewards' &&
                    (adminAccount.permissions.includes('customers') ||
                      adminAccount.permissions.includes('orders'))) ||
                  (n.key === 'aiAssistant' &&
                    (adminAccount.permissions.includes('ai') ||
                      adminAccount.permissions.includes('website'))))
            ),
    }))
    .filter((grp) => grp.items.length > 0);

  const allowedNavItems = allowedNavGroups.flatMap((g) => g.items);

  const effectiveModule =
    allowedNavItems.some((n) => n.key === activeModule)
      ? activeModule
      : allowedNavItems[0]?.key || 'overview';

  const activeGroupObj = allowedNavGroups.find((g) =>
    g.items.some((i) => i.key === effectiveModule)
  );
  const activeItemObj = allowedNavItems.find((i) => i.key === effectiveModule);

  const commitModuleSwitch = (nextKey: AdminModuleKey) => {
    setActiveModule(nextKey);
    setHasUnsavedChanges(false);
    setPendingModuleSwitch(null);
    setSidebarOpen(false);
    try {
      localStorage.setItem('dhr_admin_active_module', nextKey);
      const nextRecent = [nextKey, ...recentModules.filter((k) => k !== nextKey)].slice(0, 5);
      setRecentModules(nextRecent);
      localStorage.setItem('dhr_admin_recent_v1', JSON.stringify(nextRecent));
    } catch {
      // ignore
    }
  };

  const requestModuleChange = (nextKey: AdminModuleKey) => {
    if (nextKey === effectiveModule) {
      setSidebarOpen(false);
      return;
    }
    if (hasUnsavedChanges) {
      setPendingModuleSwitch(nextKey);
      return;
    }
    commitModuleSwitch(nextKey);
  };

  const toggleGroupExpand = (groupId: string) => {
    setExpandedGroups((prev) => {
      const next = { ...prev, [groupId]: prev[groupId] === false };
      try {
        localStorage.setItem('dhr_admin_groups_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleHamburgerMenu = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setDesktopSidebarOpen((prev) => {
        const next = !prev;
        try {
          localStorage.setItem('dhr_admin_desktop_menu_open', next ? '1' : '0');
        } catch {
          // ignore
        }
        return next;
      });
    } else {
      setSidebarOpen((prev) => !prev);
    }
  };

  const openAddNewProductModule = () => {
    setCreateProductNonce((n) => n + 1);
    requestModuleChange('products');
  };

  const manualDivisionObj = useMemo(
    () => locations.find((d) => d.id === manualDivisionId) || locations[0],
    [locations, manualDivisionId]
  );
  const manualDistrictObj = useMemo(
    () => manualDivisionObj?.districts.find((d) => d.id === manualDistrictId),
    [manualDivisionObj, manualDistrictId]
  );
  const manualUpazilaObj = useMemo(
    () => manualDistrictObj?.upazilas.find((u) => u.id === manualUpazilaId),
    [manualDistrictObj, manualUpazilaId]
  );

  const handleToggleNotifSound = () => {
    setNotifSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('dhr_admin_notif_sound', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleRefreshOrdersAndNotifs = async () => {
    setNotifsLoading(true);
    try {
      const [freshOrders, freshNotifs] = await Promise.all([
        fetchAllOrdersServerFallback(),
        fetchAllNotificationsServerFallback(),
      ]);
      setOrders(freshOrders);
      setNotifications(freshNotifs);
      setOrdersRealtimeHealthy(true);
      setNotifsRealtimeHealthy(true);
      showToast(lang === 'bn' ? 'লাইভ ডেটা রিফ্রেশ হয়েছে' : 'Orders & notifications refreshed', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Refresh failed', 'error');
    } finally {
      setNotifsLoading(false);
    }
  };

  const handleOpenOrderFromNotification = async (orderId: string, notifId?: string) => {
    setNotifOpen(false);
    if (notifId) {
      const n = notifications.find((item) => item.id === notifId);
      if (n && !n.read) {
        void markNotificationReadAdmin(notifId);
      }
    }
    const existing = orders.find((o) => o.id === orderId);
    if (existing) {
      setSelectedOrderDetailId(existing.id);
      return;
    }
    try {
      const freshOrders = await fetchAllOrdersServerFallback();
      setOrders(freshOrders);
      const found = freshOrders.find((o) => o.id === orderId);
      if (found) {
        setSelectedOrderDetailId(found.id);
      } else {
        showToast(lang === 'bn' ? 'অর্ডারটি খুঁজে পাওয়া যায়নি' : 'Order record not found', 'error');
      }
    } catch {
      showToast(lang === 'bn' ? 'অর্ডার লোড করা যায়নি' : 'Could not load order details', 'error');
    }
  };

  const handleMarkAllNotifsRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    await markAllNotificationsReadAdmin(unreadIds);
    showToast(
      lang === 'bn' ? `${unreadIds.length}টি নোটিফিকেশন পঠিত করা হয়েছে` : `Marked ${unreadIds.length} alert(s) as read`,
      'success'
    );
  };

  const handleCopyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(lang === 'bn' ? `${label} কপি হয়েছে` : `${label} copied`, 'success');
    } catch {
      showToast(value, 'info');
    }
  };

  const handleCreateManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (manualSaving) return;
    const prod = products.find((p) => p.id === manualProductId) || products[0];
    if (!prod || !manualName.trim() || !manualPhone.trim()) return;
    setManualSaving(true);
    try {
      const unitPrice = prod.discountPrice ?? prod.price;
      const qty = Math.max(1, manualQty);
      const subtotal = unitPrice * qty;
      const divName = manualDivisionObj?.nameEn || 'Dhaka';
      const distName = manualDistrictObj?.nameEn || 'Dhaka';
      const upzName = manualUpazilaObj?.nameEn || 'Savar';
      const isDhakaCity =
        divName.toLowerCase() === 'dhaka' && distName.toLowerCase() === 'dhaka';
      const deliveryCharge = isDhakaCity
        ? settings.delivery.insideDhakaCharge
        : settings.delivery.outsideDhakaCharge;
      const orderId = `DHR-${Math.floor(100000 + Math.random() * 900000)}`;
      const trackingId = `TRK-${Math.floor(100000 + Math.random() * 900000)}`;
      const cleanPhone = manualPhone.trim();
      const phoneLast4 = cleanPhone.replace(/\D/g, '').slice(-4) || '0000';
      await placeOrderAtomic({
        id: orderId,
        trackingId,
        isGuest: true,
        customerName: manualName.trim(),
        phone: cleanPhone,
        phoneLast4,
        country: 'Bangladesh',
        division: divName,
        divisionId: manualDivisionObj?.id,
        district: distName,
        districtId: manualDistrictObj?.id,
        upazila: upzName,
        upazilaId: manualUpazilaObj?.id,
        upazilaType: manualUpazilaObj?.locationType,
        area: manualArea.trim() || upzName,
        detailedAddress: manualAddress.trim() || manualArea.trim() || upzName,
        adminNotes: manualNote.trim() || 'Created manually from Admin Dashboard',
        items: [
          {
            productId: prod.id,
            sku: prod.sku,
            nameEn: prod.nameEn,
            nameBn: prod.nameBn,
            size: prod.sizes?.[0] || 'Standard',
            color: prod.colors?.[0]?.nameEn || 'Default',
            quantity: qty,
            unitPrice,
            image: prod.images?.[0] || '',
          },
        ],
        subtotal,
        discount: 0,
        deliveryCharge,
        deliveryMethod: isDhakaCity ? 'Inside Dhaka Standard' : 'Outside Dhaka Courier',
        total: subtotal + deliveryCharge,
        paymentMethod: 'COD',
        paymentStatus: 'Pending',
      });
      await recordAdminAuditLog(
        adminAccount,
        'manual_order_created',
        'order',
        `Created manual COD order ${orderId} (${trackingId}) for ${manualName.trim()}`,
        orderId
      );
      showToast(`Order ${orderId} created (${trackingId})`, 'success');
      setManualOrderOpen(false);
      setManualName('');
      setManualPhone('');
      setManualArea('');
      setManualAddress('');
      setManualNote('');
      setManualQty(1);
      setSelectedOrderDetailId(orderId);
      commitModuleSwitch('orders');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create order', 'error');
    } finally {
      setManualSaving(false);
    }
  };

  const avatarUrl = adminAccount.photoURL || user?.photoURL || '';
  const initials = (adminAccount.name || 'A')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const canDeleteOrders =
    adminAccount.role === 'super_admin' || adminAccount.permissions.includes('orders');
  const isOwnerSuperAdmin = adminAccount.role === 'super_admin';

  const handleReplyToProactiveGreeting = async () => {
    if (!proactiveGreeting || proactiveOpeningChat) return;
    setProactiveOpeningChat(true);
    try {
      const conv = await createAiConversation(
        adminAccount.uid,
        proactiveGreeting.headline.slice(0, 72) || 'আয়রা (AIRA) চেক-ইন',
        isOwnerSuperAdmin ? 'auto' : 'business'
      );
      await appendAiMessage(
        conv,
        adminAccount.uid,
        {
          role: 'assistant',
          text: proactiveGreeting.greetingText,
          scope: 'general',
          isProactiveGreeting: true,
        },
        1
      );
      setExternalAiraConvId(conv.id);
      setProactiveGreeting(null);
      commitModuleSwitch('ai');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to open AIRA chat', 'error');
    } finally {
      setProactiveOpeningChat(false);
    }
  };

  const cancelledOrders = orders.filter((o) => o.status === 'Cancelled');
  const deliveredOrders = orders.filter((o) => o.status === 'Delivered');

  const getStatusDisplay = (status: OrderStatus, customEn?: string, customBn?: string) => {
    if (lang === 'bn' && customBn) return customBn;
    if (lang === 'en' && customEn) return customEn;
    const tpl = statusTemplates.find((s) => s.key === status);
    if (tpl) return lang === 'bn' ? tpl.labelBn : tpl.labelEn;
    return STATUS_LABELS[status]?.[lang] || status;
  };

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    const tpl = statusTemplates.find((s) => s.key === nextStatus);
    await updateOrderStatusAdmin(order, nextStatus, {
      customStatusLabelEn: tpl?.labelEn || nextStatus,
      customStatusLabelBn: tpl?.labelBn || STATUS_LABELS[nextStatus]?.bn || nextStatus,
      destinationEn: tpl?.defaultDestinationEn || order.destinationEn,
      destinationBn: tpl?.defaultDestinationBn || order.destinationBn,
      iconKey: tpl?.iconKey || order.iconKey,
      noteEn: tpl?.defaultNoteEn,
      noteBn: tpl?.defaultNoteBn,
    });
    await recordAdminAuditLog(
      adminAccount,
      'order_status_updated',
      'order',
      `Order ${order.id} set to ${nextStatus}`,
      order.id
    );
    showToast(`Order ${order.id} updated to ${nextStatus}`, 'success');
  };

  const openTrackingModal = (ord: Order) => {
    const tpl = statusTemplates.find((s) => s.key === ord.status);
    setTrackingModalOrder(ord);
    setTrkStatus(ord.status);
    setTrkLabelEn(ord.customStatusLabelEn || tpl?.labelEn || ord.status);
    setTrkLabelBn(
      ord.customStatusLabelBn || tpl?.labelBn || STATUS_LABELS[ord.status]?.bn || ord.status
    );
    setTrkDestEn(ord.destinationEn || tpl?.defaultDestinationEn || ord.division || '');
    setTrkDestBn(ord.destinationBn || tpl?.defaultDestinationBn || ord.division || '');
    setTrkIcon(ord.iconKey || tpl?.iconKey || 'truck');
    setTrkNoteEn(tpl?.defaultNoteEn || '');
    setTrkNoteBn(tpl?.defaultNoteBn || '');
    setTrkCarrier(ord.carrierName || '');
    setTrkEst(ord.estimatedDelivery || '');
  };

  const handleSaveTrackingModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingModalOrder || trkSaving) return;
    setTrkSaving(true);
    try {
      await updateOrderStatusAdmin(trackingModalOrder, trkStatus, {
        customStatusLabelEn: trkLabelEn,
        customStatusLabelBn: trkLabelBn,
        destinationEn: trkDestEn,
        destinationBn: trkDestBn,
        iconKey: trkIcon,
        noteEn: trkNoteEn,
        noteBn: trkNoteBn,
        carrierName: trkCarrier,
        estimatedDelivery: trkEst,
      });
      await recordAdminAuditLog(
        adminAccount,
        'order_tracking_updated',
        'order',
        `Updated tracking for ${trackingModalOrder.id}: ${trkStatus} @ ${trkDestEn || 'Hub'}`,
        trackingModalOrder.id
      );
      showToast(`Live tracking updated for ${trackingModalOrder.trackingId}`, 'success');
      setTrackingModalOrder(null);
    } finally {
      setTrkSaving(false);
    }
  };

  const handleSaveEditOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editOrder || editSaving) return;
    setEditSaving(true);
    try {
      const original = orders.find((o) => o.id === editOrder.id) || editOrder;
      const computedTotal = Math.max(
        0,
        Number(editOrder.subtotal || 0) -
          Number(editOrder.discount || 0) +
          Number(editOrder.deliveryCharge || 0)
      );
      await updateOrderDetailsAdmin(original, {
        customerName: editOrder.customerName,
        phone: editOrder.phone,
        altPhone: editOrder.altPhone || '',
        email: editOrder.email || '',
        division: editOrder.division,
        district: editOrder.district,
        upazila: editOrder.upazila,
        unionOrMunicipality: editOrder.unionOrMunicipality || '',
        ward: editOrder.ward || '',
        area: editOrder.area,
        postalCode: editOrder.postalCode || '',
        detailedAddress: editOrder.detailedAddress,
        instructions: editOrder.instructions || '',
        adminNotes: editOrder.adminNotes || '',
        deliveryCharge: Number(editOrder.deliveryCharge || 0),
        deliveryMethod: editOrder.deliveryMethod || '',
        paymentStatus: editOrder.paymentStatus || 'Pending',
        discount: Number(editOrder.discount || 0),
        total: computedTotal,
      });
      await recordAdminAuditLog(
        adminAccount,
        'order_edited',
        'order',
        `Edited details for order ${editOrder.id}`,
        editOrder.id
      );
      showToast(`Order ${editOrder.id} details saved`, 'success');
      setEditOrder(null);
    } finally {
      setEditSaving(false);
    }
  };

  const exportOrdersCsv = () => {
    const header = [
      'Order ID',
      'Tracking ID',
      'Customer Name',
      'Phone',
      'Division',
      'District',
      'Area',
      'Address',
      'Status',
      'Destination',
      'Total (BDT)',
    ];
    const rows = filteredOrders.map((o) =>
      [
        o.id,
        o.trackingId,
        o.customerName,
        o.phone,
        o.division,
        o.district,
        o.area,
        o.detailedAddress,
        o.status,
        o.destinationEn || o.division,
        o.total,
      ]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dhr-bazar-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredOrders.length} orders to CSV`, 'success');
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    setDeletingBusy(true);
    try {
      if (deleteConfirm.kind === 'orders') {
        if (deleteConfirm.items.length === 1) {
          await deleteOrderAdmin(deleteConfirm.items[0]);
        } else {
          await deleteOrdersBulkAdmin(deleteConfirm.items);
        }
        await recordAdminAuditLog(
          adminAccount,
          'orders_deleted',
          'orders',
          `Deleted ${deleteConfirm.items.length} order(s): ${deleteConfirm.title}`,
          deleteConfirm.items[0]?.id
        );
        showToast(
          lang === 'bn'
            ? `${deleteConfirm.items.length}টি অর্ডার স্থায়ীভাবে ডিলিট করা হয়েছে`
            : `Deleted ${deleteConfirm.items.length} order(s)`,
          'info'
        );
      } else if (deleteConfirm.kind === 'customers') {
        if (deleteConfirm.items.length === 1) {
          await deleteCustomerAdmin(deleteConfirm.items[0].uid);
        } else {
          await deleteCustomersBulkAdmin(deleteConfirm.items.map((c) => c.uid));
        }
        await recordAdminAuditLog(
          adminAccount,
          'customers_deleted',
          'customers',
          `Removed ${deleteConfirm.items.length} customer record(s)`,
          deleteConfirm.items[0]?.uid
        );
        showToast(
          lang === 'bn'
            ? `${deleteConfirm.items.length}টি কাস্টমার রেকর্ড ডিলিট করা হয়েছে`
            : `Removed ${deleteConfirm.items.length} customer record(s)`,
          'info'
        );
      }
      setDeleteConfirm(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--dhr-canvas)] text-[var(--dhr-ink)] flex">
      {/* Desktop Slide-able Admin Navigation Menu */}
      <aside
        aria-label="Admin Navigation Menu"
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-68 bg-[var(--dhr-surface)] border-r border-[var(--dhr-border)] transition-transform duration-300 ease-out z-30 ${
          desktopSidebarOpen ? 'lg:translate-x-0' : 'lg:-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 border-b border-[var(--dhr-border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display text-lg font-bold truncate">DHR Bazar Admin</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setDesktopSidebarOpen(false);
              try {
                localStorage.setItem('dhr_admin_desktop_menu_open', '0');
              } catch {
                // ignore
              }
            }}
            aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
            title={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
            className="w-8 h-8 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]/80 flex items-center justify-center hover:bg-[var(--dhr-card)] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {allowedNavGroups.map((grp) => {
            const isExpanded = expandedGroups[grp.id] !== false;
            return (
              <div key={grp.id} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleGroupExpand(grp.id)}
                  className="w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] cursor-pointer"
                >
                  <span className="truncate">{lang === 'bn' ? grp.labelBn : grp.labelEn}</span>
                  {isExpanded ? (
                    <ChevronDown className="w-3 h-3 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3 h-3 shrink-0" />
                  )}
                </button>
                {isExpanded && (
                  <div className="space-y-0.5">
                    {grp.items.map((item) => {
                      const Icon = item.icon;
                      const active = effectiveModule === item.key;
                      return (
                        <React.Fragment key={item.key}>
                          <button
                            type="button"
                            onClick={() => requestModuleChange(item.key)}
                            className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] shadow-xs'
                                : 'text-[var(--dhr-ink)] hover:bg-[var(--dhr-card)]/75'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate flex-1">{item.label}</span>
                            {item.key === 'notifications' && unreadCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold tabular-nums shrink-0">
                                {unreadCount}
                              </span>
                            )}
                          </button>
                          {item.key === 'products' && (
                            <button
                              type="button"
                              onClick={openAddNewProductModule}
                              className="w-[calc(100%-1rem)] ml-4 px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-2 text-left text-[var(--dhr-accent)] hover:bg-[var(--dhr-card)]/80 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                {lang === 'bn' ? 'নতুন পণ্য যোগ করুন' : 'Add New Product'}
                              </span>
                            </button>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--dhr-border)] flex items-center gap-2.5">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={adminAccount.name}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-[var(--dhr-border)] shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">{adminAccount.name}</div>
            <div className="text-[11px] text-[var(--dhr-muted)] truncate">
              {ROLE_BADGE_LABEL[adminAccount.role] || adminAccount.role}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Smooth Slide-In Drawer Sidebar */}
      <div
        className={`fixed inset-0 z-50 lg:hidden flex transition-opacity duration-300 ${
          sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!sidebarOpen}
      >
        <div
          className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
          onClick={() => setSidebarOpen(false)}
        />
        <aside
          className={`relative w-76 max-w-[84vw] h-full bg-[var(--dhr-surface)] border-r border-[var(--dhr-border)] flex flex-col z-10 shadow-2xl transition-transform duration-300 ease-out ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="h-16 px-4 border-b border-[var(--dhr-border)] flex items-center justify-between">
            <span className="font-display text-base font-bold">DHR Bazar Admin</span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
              className="w-9 h-9 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]/70 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {allowedNavGroups.map((grp) => {
              const isExpanded = expandedGroups[grp.id] !== false;
              return (
                <div key={grp.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => toggleGroupExpand(grp.id)}
                    className="w-full px-2 py-1 rounded-lg flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--dhr-muted)] cursor-pointer"
                  >
                    <span>{lang === 'bn' ? grp.labelBn : grp.labelEn}</span>
                    {isExpanded ? (
                      <ChevronDown className="w-3 h-3 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3 h-3 shrink-0" />
                    )}
                  </button>
                  {isExpanded && (
                    <div className="space-y-0.5">
                      {grp.items.map((item) => {
                        const Icon = item.icon;
                        const active = effectiveModule === item.key;
                        return (
                          <React.Fragment key={item.key}>
                            <button
                              type="button"
                              onClick={() => requestModuleChange(item.key)}
                              className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 text-left cursor-pointer ${
                                active
                                  ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                                  : 'text-[var(--dhr-ink)] hover:bg-[var(--dhr-card)]/75'
                              }`}
                            >
                              <Icon className="w-4 h-4 shrink-0" />
                              <span className="truncate flex-1">{item.label}</span>
                              {item.key === 'notifications' && unreadCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold tabular-nums shrink-0">
                                  {unreadCount}
                                </span>
                              )}
                            </button>
                            {item.key === 'products' && (
                              <button
                                type="button"
                                onClick={openAddNewProductModule}
                                className="w-[calc(100%-1rem)] ml-4 px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-2 text-left text-[var(--dhr-accent)] hover:bg-[var(--dhr-card)]/80 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {lang === 'bn' ? 'নতুন পণ্য যোগ করুন' : 'Add New Product'}
                                </span>
                              </button>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
          <div className="p-3 border-t border-[var(--dhr-border)] flex items-center gap-2.5">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={adminAccount.name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-[var(--dhr-border)] shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">{adminAccount.name}</div>
              <div className="text-[11px] text-[var(--dhr-muted)] truncate">
                {ROLE_BADGE_LABEL[adminAccount.role] || adminAccount.role}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Main Content Viewport */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-out ${
          desktopSidebarOpen ? 'lg:pl-68' : 'lg:pl-0'
        }`}
      >
        {/* Top Admin Header */}
        <header className="sticky top-0 z-20 h-16 px-4 md:px-6 bg-[var(--dhr-canvas)]/95 backdrop-blur-md border-b border-[var(--dhr-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleHamburgerMenu}
              aria-label={lang === 'bn' ? 'অ্যাডমিন নেভিগেশন মেনু' : 'Toggle Admin Menu'}
              title={lang === 'bn' ? 'মেনু খুলুন / বন্ধ করুন' : 'Toggle Menu'}
              className="min-h-[40px] min-w-[40px] w-10 h-10 flex items-center justify-center rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] hover:bg-[var(--dhr-surface)] transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={adminAccount.name}
                referrerPolicy="no-referrer"
                className={`w-9 h-9 rounded-full object-cover border border-[var(--dhr-border)] shrink-0 ${
                  desktopSidebarOpen ? 'lg:hidden' : ''
                }`}
              />
            ) : (
              <div
                className={`w-9 h-9 rounded-full bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-bold flex items-center justify-center shrink-0 ${
                  desktopSidebarOpen ? 'lg:hidden' : ''
                }`}
              >
                {initials}
              </div>
            )}
            <div className="min-w-0">
              {/* Header Breadcrumbs */}
              <div className="text-[11px] text-[var(--dhr-muted)] flex items-center gap-1 truncate">
                <span>Admin</span>
                {activeGroupObj && (
                  <>
                    <span>/</span>
                    <span className="truncate">
                      {lang === 'bn' ? activeGroupObj.labelBn : activeGroupObj.labelEn}
                    </span>
                  </>
                )}
                <span>/</span>
                <span className="font-semibold text-[var(--dhr-ink)] truncate">
                  {activeItemObj?.label}
                </span>
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-bold truncate">{activeItemObj?.label}</span>
                {hasUnsavedChanges && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                    Unsaved Draft
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Persistent Global DB Undo & Redo */}
            <div className="inline-flex items-center rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)] p-0.5">
              <button
                type="button"
                disabled={!canGlobalUndo || isUndoRedoBusy}
                onClick={() => void globalUndo()}
                title="পূর্বাবস্থায় ফেরান (Undo)"
                className="min-h-[32px] px-2 rounded-md text-xs font-semibold inline-flex items-center gap-1 hover:bg-[var(--dhr-surface)] disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">পূর্বাবস্থায়</span>
              </button>
              <button
                type="button"
                disabled={!canGlobalRedo || isUndoRedoBusy}
                onClick={() => void globalRedo()}
                title="পুনরায় করুন (Redo)"
                className="min-h-[32px] px-2 rounded-md text-xs font-semibold inline-flex items-center gap-1 hover:bg-[var(--dhr-surface)] disabled:opacity-35 cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">পুনরায়</span>
              </button>
            </div>

            {allowedNavItems.some((n) => n.key === 'recycleBin') && (
              <button
                type="button"
                onClick={() => requestModuleChange('recycleBin')}
                title="রিসাইকেল বিন"
                className={`relative min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  effectiveModule === 'recycleBin'
                    ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] border-transparent'
                    : 'border-[var(--dhr-border)] bg-[var(--dhr-card)] hover:bg-[var(--dhr-surface)]'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {recycleBin.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-bold tabular-nums">
                    {recycleBin.length}
                  </span>
                )}
              </button>
            )}

            {/* Global Search (Ctrl/Cmd + K) */}
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              className="h-9 px-2.5 sm:px-3 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)] hover:bg-[var(--dhr-surface)] text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
              title="অ্যাডমিন সার্চ (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-[var(--dhr-muted)]" />
              <span className="hidden xl:inline text-[var(--dhr-muted)]">খুঁজুন...</span>
              <kbd className="hidden sm:inline px-1.5 py-0.5 rounded bg-[var(--dhr-surface)] text-[10px] font-mono-tabular text-[var(--dhr-muted)]">
                ⌘K
              </kbd>
            </button>

            {/* Quick Create Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setQuickCreateOpen((v) => !v)}
                className="h-9 px-2.5 sm:px-3 rounded-lg bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">দ্রুত তৈরি</span>
              </button>
              {quickCreateOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-xl shadow-xl p-1.5 z-50 text-xs space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      setManualProductId(products[0]?.id || '');
                      setManualOrderOpen(true);
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left hover:bg-[var(--dhr-surface)] font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                    <span>নতুন ম্যানুয়াল অর্ডার</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      openAddNewProductModule();
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left hover:bg-[var(--dhr-surface)] font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Box className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                    <span>নতুন পণ্য যোগ করুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      requestModuleChange('popups');
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left hover:bg-[var(--dhr-surface)] font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Megaphone className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                    <span>প্রোমো পপআপ তৈরি</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      requestModuleChange('builder');
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left hover:bg-[var(--dhr-surface)] font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Paintbrush className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                    <span>লাইভ ওয়েবসাইট এডিটর</span>
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={toggleLang}
              className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative w-9 h-9 rounded-lg border border-[var(--dhr-border)] flex items-center justify-center hover:bg-[var(--dhr-surface)] cursor-pointer"
                aria-label="Admin notifications"
              >
                <span
                  key={`bell-${bellRingKey}`}
                  className={`inline-flex items-center justify-center ${
                    bellRingKey > 0 ? 'dhr-anim-bell-ring' : ''
                  }`}
                >
                  <Bell className="w-4 h-4 dhr-icon dhr-icon-bell" />
                </span>
                {unreadCount + lowStockProducts.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount + lowStockProducts.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-96 max-w-[94vw] bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl shadow-xl p-3 space-y-2 z-50">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <span>{lang === 'bn' ? 'অর্ডার ও অ্যালার্ট' : 'Orders & Alerts'}</span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleToggleNotifSound}
                        title={notifSoundEnabled ? 'Mute order chime' : 'Enable order chime'}
                        className="p-1 rounded-md hover:bg-[var(--dhr-surface)] text-[var(--dhr-muted)] cursor-pointer"
                      >
                        {notifSoundEnabled ? (
                          <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <VolumeX className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllNotifsRead}
                          className="px-2 py-0.5 rounded-md bg-[var(--dhr-accent)]/10 text-[var(--dhr-accent)] text-[10px] font-semibold inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
                        >
                          <CheckCheck className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'সব পঠিত' : 'Mark All Read'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto space-y-1.5">
                    {lowStockProducts.map((p) => (
                      <div
                        key={`low-${p.id}`}
                        className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs flex items-start gap-2"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold text-amber-900">Low Stock: {p.nameEn}</div>
                          <div className="text-amber-800">{p.totalStock} units remaining</div>
                        </div>
                      </div>
                    ))}
                    {notifications.length === 0 && lowStockProducts.length === 0 ? (
                      <p className="text-xs text-[var(--dhr-muted)] p-3 text-center">
                        {lang === 'bn' ? 'কোনো অ্যালার্ট জমে নেই।' : 'No active alerts.'}
                      </p>
                    ) : (
                      notifications.slice(0, 12).map((n) => {
                        const orderId = n.orderId || n.relatedId || '';
                        const isOrderNotif = n.type === 'new_order' && Boolean(orderId);
                        const ms = toEpochMs(n.createdAt);
                        const timeStr = ms
                          ? new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : 'Now';
                        return (
                          <div
                            key={n.id}
                            className={`p-2.5 rounded-xl border text-xs flex items-start justify-between gap-2 transition-colors ${
                              n.read
                                ? 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] opacity-75'
                                : 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)]/40'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (isOrderNotif) {
                                  void handleOpenOrderFromNotification(orderId, n.id);
                                } else {
                                  void markNotificationReadAdmin(n.id);
                                }
                              }}
                              className="flex-1 text-left cursor-pointer min-w-0 space-y-0.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold truncate">
                                  {isOrderNotif ? `NEW ORDER #${orderId}` : lang === 'bn' ? n.titleBn : n.titleEn}
                                </span>
                                <span className="text-[10px] text-[var(--dhr-muted)] shrink-0 tabular-nums">
                                  {timeStr}
                                </span>
                              </div>
                              <div className="text-[var(--dhr-muted)] line-clamp-2">
                                {lang === 'bn' ? n.messageBn : n.messageEn}
                              </div>
                              {isOrderNotif && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--dhr-accent)] pt-0.5">
                                  <Eye className="w-3 h-3" />
                                  <span>{lang === 'bn' ? 'অর্ডার দেখুন' : 'VIEW ORDER'}</span>
                                </span>
                              )}
                            </button>
                            <button
                              type="button"
                              aria-label="Delete notification"
                              onClick={async () => {
                                await deleteNotificationAdmin(n.id);
                                showToast(
                                  lang === 'bn' ? 'নোটিফিকেশন ডিলিট হয়েছে' : 'Alert deleted',
                                  'info'
                                );
                              }}
                              className="p-1 rounded-lg text-red-600 hover:bg-red-50 shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                  <div className="pt-2 border-t border-[var(--dhr-border)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        requestModuleChange('notifications');
                      }}
                      className="text-xs font-bold text-[var(--dhr-accent)] hover:underline cursor-pointer"
                    >
                      {lang === 'bn' ? 'সব নোটিফিকেশন দেখুন' : 'View All Notifications'}
                    </button>
                    {notifications.some((n) => n.read) && (
                      <button
                        type="button"
                        onClick={async () => {
                          const readIds = notifications.filter((n) => n.read).map((n) => n.id);
                          await clearNotificationsAdmin(readIds);
                          showToast(
                            lang === 'bn' ? 'পঠিত নোটিফিকেশন মুছে ফেলা হয়েছে' : 'Cleared read alerts',
                            'info'
                          );
                        }}
                        className="px-2 py-0.5 rounded-md bg-[var(--dhr-surface)] text-[10px] font-semibold hover:opacity-80 cursor-pointer"
                      >
                        {lang === 'bn' ? 'পঠিত মুছুন' : 'Clear Read'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {allowedNavItems.some((n) => n.key === 'preview') && (
              <button
                type="button"
                onClick={() => requestModuleChange('preview')}
                className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  effectiveModule === 'preview'
                    ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                    : 'border border-[var(--dhr-border)] bg-[var(--dhr-card)] hover:bg-[var(--dhr-surface)]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {lang === 'bn' ? 'প্রিভিউ' : 'Live Preview'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/')}
              className="h-9 px-3 rounded-lg bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.admin.viewStore}</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/admin/login');
              }}
              className="h-9 px-3 rounded-lg border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-50 hover:text-red-700 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Module Content */}
        <main className="p-4 md:p-6 space-y-6">
          {proactiveGreeting && effectiveModule !== 'ai' && (
            <div className="rounded-2xl border border-[#7A4E2D]/25 bg-[#FFFDF8] p-4 shadow-xs flex flex-col sm:flex-row sm:items-start gap-3.5">
              <AiraAvatar size="md" />
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold text-[#7A4E2D]">
                      আয়রা (AIRA)
                    </span>
                    <span className="text-[#1F1A16]/25" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-bold text-[#1F1A16] truncate">
                      {proactiveGreeting.headline}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProactiveGreeting(null)}
                    className="p-1 rounded-lg text-[#6B5E52] hover:bg-[#F3EBDD] cursor-pointer"
                    aria-label="Dismiss AIRA greeting"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs sm:text-[13px] text-[#1F1A16] leading-relaxed whitespace-pre-wrap">
                  {proactiveGreeting.greetingText}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="text-[11px] text-[#6B5E52] tabular-nums flex flex-wrap items-center gap-2">
                    {proactiveGreeting.businessSnapshot?.canReadOrders && (
                      <span>
                        {lang === 'bn' ? 'পেন্ডিং অর্ডার:' : 'Pending orders:'}{' '}
                        <strong className="text-[#1F1A16]">
                          {proactiveGreeting.businessSnapshot.pendingOrdersCount}
                        </strong>
                      </span>
                    )}
                    {proactiveGreeting.businessSnapshot?.canReadInventory && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {lang === 'bn' ? 'লো/আউট স্টক:' : 'Low/out stock:'}{' '}
                          <strong className="text-[#1F1A16]">
                            {proactiveGreeting.businessSnapshot.lowStockCount +
                              proactiveGreeting.businessSnapshot.outOfStockCount}
                          </strong>
                        </span>
                      </>
                    )}
                    {proactiveGreeting.unfinishedTasksCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {lang === 'bn' ? 'অসমাপ্ত কাজ:' : 'Open tasks:'}{' '}
                          <strong className="text-[#7A4E2D]">
                            {proactiveGreeting.unfinishedTasksCount}
                          </strong>
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setProactiveGreeting(null)}
                      className="px-3 py-1.5 rounded-xl border border-[#1F1A16]/15 text-xs font-semibold text-[#6B5E52] hover:bg-[#F3EBDD] cursor-pointer"
                    >
                      {lang === 'bn' ? 'পরে কথা বলব' : 'Dismiss'}
                    </button>
                    <button
                      type="button"
                      disabled={proactiveOpeningChat}
                      onClick={handleReplyToProactiveGreeting}
                      className="px-3.5 py-1.5 rounded-xl bg-[#7A4E2D] text-xs font-bold text-[#FFFDF8] hover:bg-[#633D21] disabled:opacity-60 cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>
                        {proactiveOpeningChat
                          ? lang === 'bn'
                            ? 'খুলছে...'
                            : 'Opening...'
                          : lang === 'bn'
                          ? 'আয়রাকে উত্তর দিন'
                          : 'Reply to AIRA'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {effectiveModule === 'overview' && (
            <div className="space-y-6">
              {/* Quick Shortcuts Bar */}
              <div className="flex flex-wrap items-center gap-2">
                {(['builder', 'history', 'recycleBin', 'preview', 'products', 'orders', 'backup'] as AdminModuleKey[])
                  .filter((k) => allowedNavItems.some((n) => n.key === k))
                  .map((k) => {
                    const mod = allowedNavItems.find((n) => n.key === k)!;
                    const Icon = mod.icon;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => requestModuleChange(k)}
                        className="px-3 py-1.5 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                      >
                        <Icon className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                        <span>{mod.label}</span>
                      </button>
                    );
                  })}
              </div>

              {/* KPI Grid (8 Requested Order & Customer Metrics) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: lang === 'bn' ? 'মোট অর্ডার' : 'Total Orders', value: stats.totalOrders, module: 'orders' as AdminModuleKey },
                  { label: lang === 'bn' ? 'নতুন অর্ডার' : 'New Orders', value: stats.newOrders, filter: 'Order Received' as OrderStatus },
                  { label: lang === 'bn' ? 'পেন্ডিং অর্ডার' : 'Pending Orders', value: stats.pendingOrders, module: 'orders' as AdminModuleKey },
                  { label: lang === 'bn' ? 'কনফার্মড' : 'Confirmed Orders', value: stats.confirmedOrders, filter: 'Confirmed' as OrderStatus },
                  { label: lang === 'bn' ? 'প্রসেসিং' : 'Processing Orders', value: stats.processingOrders, filter: 'Packaging in Progress' as OrderStatus },
                  { label: lang === 'bn' ? 'ডেলিভার্ড' : 'Delivered Orders', value: stats.completedOrders, filter: 'Delivered' as OrderStatus },
                  { label: lang === 'bn' ? 'বাতিল অর্ডার' : 'Cancelled Orders', value: stats.cancelledOrdersCount, filter: 'Cancelled' as OrderStatus },
                  { label: lang === 'bn' ? 'মোট গ্রাহক' : 'Total Customers', value: stats.totalCustomers, module: 'customers' as AdminModuleKey },
                ].map((kpi) => (
                  <button
                    key={kpi.label}
                    type="button"
                    onClick={() => {
                      if (kpi.filter) {
                        setOrderStatusFilter(kpi.filter);
                        requestModuleChange('orders');
                      } else if (kpi.module) {
                        if (kpi.module === 'orders') setOrderStatusFilter('all');
                        requestModuleChange(kpi.module);
                      }
                    }}
                    className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-left hover:border-[var(--dhr-accent)] transition-colors cursor-pointer"
                  >
                    <div className="text-xs text-[var(--dhr-muted)]">{kpi.label}</div>
                    <div className="text-2xl font-bold tabular-nums mt-1">{kpi.value}</div>
                  </button>
                ))}
              </div>

              {/* Sales Overview, Recent Orders & Latest Notifications */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-4 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-[var(--dhr-muted)]">Gross COD Order Value</div>
                      <div className="text-2xl font-bold tabular-nums mt-0.5">
                        ৳{stats.totalRevenue.toLocaleString()}
                      </div>
                    </div>
                    {allowedNavItems.some((n) => n.key === 'reports') && (
                      <button
                        type="button"
                        onClick={() => setActiveModule('reports')}
                        className="text-xs font-semibold text-[var(--dhr-accent)] hover:underline cursor-pointer"
                      >
                        Full Analytics
                      </button>
                    )}
                  </div>
                  <div className="space-y-2 pt-2">
                    {CORE_ORDER_STATUSES.map((st) => {
                      const count = orders.filter((o) => o.status === st).length;
                      const pct = orders.length ? Math.round((count / orders.length) * 100) : 0;
                      return (
                        <div key={st} className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span>{getStatusDisplay(st)}</span>
                            <span className="tabular-nums font-semibold">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[var(--dhr-surface)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--dhr-accent)] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3 overflow-x-auto">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold">Recent Orders</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderStatusFilter('all');
                        setActiveModule('orders');
                      }}
                      className="text-xs font-semibold text-[var(--dhr-accent)] hover:underline cursor-pointer"
                    >
                      Manage All
                    </button>
                  </div>
                  {orders.length === 0 ? (
                    <div className="py-6 text-center space-y-2">
                      <BoxOpenAnim className="w-12 h-12 mx-auto" label="No recent orders" />
                      <p className="text-xs text-[var(--dhr-muted)]">
                        No orders placed yet. Orders from checkout appear here live.
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="text-[var(--dhr-muted)] border-b border-[var(--dhr-border)]">
                        <tr>
                          <th className="py-2">Order ID</th>
                          <th className="py-2">Customer</th>
                          <th className="py-2">Total</th>
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--dhr-border)]">
                        {orders.slice(0, 6).map((o) => (
                          <tr
                            key={o.id}
                            onClick={() => setSelectedOrderDetailId(o.id)}
                            className="hover:bg-[var(--dhr-surface)]/75 cursor-pointer transition-colors"
                          >
                            <td className="py-2.5 font-mono-tabular font-semibold text-[var(--dhr-accent)]">
                              {o.id}
                            </td>
                            <td className="py-2.5">{o.customerName}</td>
                            <td className="py-2.5 tabular-nums font-semibold">৳{o.total}</td>
                            <td className="py-2.5">
                              {getStatusDisplay(
                                o.status,
                                o.customStatusLabelEn,
                                o.customStatusLabelBn
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="lg:col-span-3 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-[var(--dhr-accent)]" />
                      <span>{lang === 'bn' ? 'সর্বশেষ অ্যালার্ট' : 'Latest Alerts'}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => requestModuleChange('notifications')}
                      className="text-xs font-semibold text-[var(--dhr-accent)] hover:underline cursor-pointer"
                    >
                      {lang === 'bn' ? 'সব দেখুন' : 'View All'}
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[var(--dhr-muted)] py-4 text-center">
                      {lang === 'bn' ? 'কোনো নতুন নোটিফিকেশন নেই।' : 'No notifications yet.'}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {notifications.slice(0, 5).map((n) => {
                        const orderId = n.orderId || n.relatedId || '';
                        const isOrderNotif = n.type === 'new_order' && Boolean(orderId);
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (isOrderNotif) {
                                void handleOpenOrderFromNotification(orderId, n.id);
                              } else {
                                void markNotificationReadAdmin(n.id);
                              }
                            }}
                            className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                              !n.read
                                ? 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)]/40'
                                : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] opacity-75'
                            }`}
                          >
                            <div className="font-semibold truncate flex items-center gap-1.5">
                              {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0" />}
                              <span className="truncate">{lang === 'bn' ? n.titleBn : n.titleEn}</span>
                            </div>
                            <div className="text-[var(--dhr-muted)] truncate mt-0.5">
                              {lang === 'bn' ? n.messageBn : n.messageEn}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {(effectiveModule === 'orders' || effectiveModule === 'memos') && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold">
                  {effectiveModule === 'memos'
                    ? 'Order Memos (58mm Thermal)'
                    : 'Order & Tracking Management'}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {filteredOrders.length > 0 && (
                    <button
                      type="button"
                      onClick={exportOrdersCsv}
                      className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
                  )}
                  {canDeleteOrders && cancelledOrders.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteConfirm({
                          kind: 'orders',
                          items: cancelledOrders,
                          title:
                            lang === 'bn'
                              ? `বাতিল হওয়া ${cancelledOrders.length}টি অর্ডার`
                              : `${cancelledOrders.length} Cancelled Order(s)`,
                        })
                      }
                      className="h-9 px-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'bn'
                          ? `বাতিল মুছুন (${cancelledOrders.length})`
                          : `Clear Cancelled (${cancelledOrders.length})`}
                      </span>
                    </button>
                  )}
                  {canDeleteOrders && deliveredOrders.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteConfirm({
                          kind: 'orders',
                          items: deliveredOrders,
                          title:
                            lang === 'bn'
                              ? `ডেলিভারি হওয়া ${deliveredOrders.length}টি অর্ডার`
                              : `${deliveredOrders.length} Delivered Order(s)`,
                        })
                      }
                      className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'bn'
                          ? `ডেলিভার্ড মুছুন (${deliveredOrders.length})`
                          : `Clear Delivered (${deliveredOrders.length})`}
                      </span>
                    </button>
                  )}
                  {canDeleteOrders && filteredOrders.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteConfirm({
                          kind: 'orders',
                          items: filteredOrders,
                          title:
                            lang === 'bn'
                              ? `তালিকার সব ${filteredOrders.length}টি অর্ডার`
                              : `All ${filteredOrders.length} Filtered Order(s)`,
                        })
                      }
                      className="h-9 px-3 rounded-xl bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'bn'
                          ? `সব মুছুন (${filteredOrders.length})`
                          : `Clear List (${filteredOrders.length})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Search, Status & Date Filter Bar */}
              <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-3 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-[var(--dhr-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search Order ID, Tracking ID, Customer Name, Phone, District, Upazila..."
                    className="w-full h-9 pl-8 pr-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                  />
                </div>
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)}
                  className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold"
                >
                  <option value="all">All Statuses ({orders.length})</option>
                  {allAvailableStatuses.map((s) => (
                    <option key={s} value={s}>
                      {getStatusDisplay(s)}
                    </option>
                  ))}
                </select>
                <select
                  value={orderDateFilter}
                  onChange={(e) =>
                    setOrderDateFilter(e.target.value as 'all' | 'today' | '7d' | '30d' | 'custom')
                  }
                  className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold"
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                  <option value="custom">Custom Range</option>
                </select>
                {orderDateFilter === 'custom' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={orderDateFrom}
                      onChange={(e) => setOrderDateFrom(e.target.value)}
                      className="h-9 px-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                    />
                    <span className="text-xs text-[var(--dhr-muted)]">to</span>
                    <input
                      type="date"
                      value={orderDateTo}
                      onChange={(e) => setOrderDateTo(e.target.value)}
                      className="h-9 px-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                    />
                  </div>
                )}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-2 text-sm text-[var(--dhr-muted)]">
                  <BoxOpenAnim className="w-12 h-12 mx-auto" label="No matching orders" />
                  <p>No orders found for this filter.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((ord) => (
                    <div
                      key={ord.id}
                      onClick={() => setSelectedOrderDetailId(ord.id)}
                      className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)]/60 transition-colors cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        {ord.status === 'Cancelled' ? (
                          <BoxDelAnim
                            className="w-10 h-10 shrink-0 mt-0.5"
                            label={`Cancelled parcel ${ord.id}`}
                          />
                        ) : ord.status === 'Delivered' ? (
                          <CheckboxAnim
                            className="w-10 h-10 shrink-0 mt-0.5"
                            label={`Delivered parcel ${ord.id}`}
                          />
                        ) : (
                          <BoxOpenAnim
                            className="w-10 h-10 shrink-0 mt-0.5"
                            label={`Parcel ${ord.id}`}
                          />
                        )}
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono-tabular font-bold text-[var(--dhr-accent)]">
                              {ord.id}
                            </span>
                            <span>·</span>
                            <span className="font-mono-tabular font-semibold">
                              {ord.trackingId}
                            </span>
                            <span>·</span>
                            <span className="font-semibold">
                              ৳{ord.total.toLocaleString()} ({ord.paymentMethod})
                            </span>
                            {toEpochMs(ord.createdAt) > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--dhr-muted)]">
                                <Clock className="w-3 h-3" />
                                {new Date(toEpochMs(ord.createdAt)).toLocaleDateString()}
                              </span>
                            )}
                            {(ord.destinationEn || ord.destinationBn) && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--dhr-surface)] text-[11px] font-medium">
                                <TrackingStepIcon iconKey={ord.iconKey} className="w-3 h-3 text-[var(--dhr-accent)]" />
                                {lang === 'bn'
                                  ? ord.destinationBn || ord.destinationEn
                                  : ord.destinationEn || ord.destinationBn}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-semibold">
                            {ord.customerName} · <span className="tabular-nums">{ord.phone}</span>
                          </div>
                          <div className="text-xs text-[var(--dhr-muted)]">
                            {[
                              ord.detailedAddress,
                              ord.area,
                              ord.unionOrMunicipality,
                              ord.upazila,
                              ord.district,
                              ord.division,
                            ]
                              .filter(Boolean)
                              .join(', ')}
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex flex-wrap items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedOrderDetailId(ord.id)}
                          className="h-9 px-3 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Details</span>
                        </button>
                        <select
                          value={ord.status}
                          onChange={(e) =>
                            handleStatusChange(ord, e.target.value as OrderStatus)
                          }
                          className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold"
                        >
                          {allAvailableStatuses.map((s) => (
                            <option key={s} value={s}>
                              {getStatusDisplay(s)}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => openTrackingModal(ord)}
                          className="h-9 px-3 rounded-xl border border-[var(--dhr-accent)]/40 bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] transition cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>Tracking / Hub</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditOrder({ ...ord })}
                          className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[var(--dhr-surface)] cursor-pointer"
                          title="Edit Order Details"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMemoOrder(ord)}
                          className="h-9 px-3 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>58mm Memo</span>
                        </button>
                        {canDeleteOrders && (
                          <button
                            type="button"
                            aria-label={`Delete order ${ord.id}`}
                            onClick={() =>
                              setDeleteConfirm({
                                kind: 'orders',
                                items: [ord],
                                title: `${ord.id} (${ord.customerName})`,
                              })
                            }
                            className="h-9 px-2.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {effectiveModule === 'customers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold">Registered Customers</h2>
                {isOwnerSuperAdmin && customers.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteConfirm({
                        kind: 'customers',
                        items: customers,
                        title:
                          lang === 'bn'
                            ? `সব ${customers.length}টি কাস্টমার প্রোফাইল`
                            : `All ${customers.length} Customer Profile(s)`,
                      })
                    }
                    className="h-9 px-3 rounded-xl bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'bn'
                        ? `সব কাস্টমার মুছুন (${customers.length})`
                        : `Clear All (${customers.length})`}
                    </span>
                  </button>
                )}
              </div>
              <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--dhr-surface)] text-[var(--dhr-muted)]">
                    <tr>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Wishlist Items</th>
                      <th className="p-3">Saved Addresses</th>
                      {isOwnerSuperAdmin && <th className="p-3 text-right">{t.common.actions}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--dhr-border)]">
                    {customers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isOwnerSuperAdmin ? 5 : 4}
                          className="p-6 text-center text-[var(--dhr-muted)]"
                        >
                          {lang === 'bn' ? 'কোনো কাস্টমার জমে নেই।' : 'No customer records found.'}
                        </td>
                      </tr>
                    ) : (
                      customers.map((c) => (
                        <tr key={c.uid}>
                          <td className="p-3 font-semibold">
                            <div>{c.name}</div>
                            {c.username && (
                              <div className="text-[11px] font-normal text-[var(--dhr-muted)]">
                                @{c.username}
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            {c.email && !c.email.endsWith('@customer.dhrbazar.app')
                              ? c.email
                              : c.phone || '—'}
                          </td>
                          <td className="p-3 tabular-nums">{(c.wishlistIds || []).length}</td>
                          <td className="p-3 tabular-nums">{(c.savedAddresses || []).length}</td>
                          {isOwnerSuperAdmin && (
                            <td className="p-3 text-right">
                              <button
                                type="button"
                                aria-label={`Delete customer ${c.name}`}
                                onClick={() =>
                                  setDeleteConfirm({
                                    kind: 'customers',
                                    items: [c],
                                    title: c.name || c.email || c.uid,
                                  })
                                }
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {effectiveModule === 'reports' && <AdminReportsPanel orders={orders} />}
          {effectiveModule === 'preview' && <WebsiteLivePreviewPanel />}
          {effectiveModule === 'builder' && (
            <AdminWebsiteBuilderPanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'layoutSize' && (
            <AdminLayoutSizeManagerPanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'menuDesign' && (
            <AdminMenuDesignPanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'interactiveExperience' && (
            <AdminInteractiveExperiencePanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'loadingExperience' && (
            <AdminLoadingExperiencePanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'history' && <AdminHistoryPanel />}
          {effectiveModule === 'recycleBin' && <AdminRecycleBinPanel />}
          {effectiveModule === 'popups' && (
            <AdminPopupsPanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'flashSale' && (
            <AdminPromotionsPanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'seo' && (
            <AdminSeoPanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'backup' && <AdminBackupPanel />}
          {effectiveModule === 'ai' && (
            <DhrAiManagerPanel
              lang={lang}
              adminUid={adminAccount.uid}
              categories={categories}
              isOwner={isOwnerSuperAdmin}
              adminName={adminAccount.name}
              geminiConfigured={serviceHealth?.geminiConfigured ?? null}
              cloudinaryConfigured={serviceHealth?.cloudinaryConfigured ?? null}
              externalActiveConvId={externalAiraConvId}
              onExternalConvConsumed={() => setExternalAiraConvId(null)}
              showToast={showToast}
            />
          )}
          {effectiveModule === 'notifications' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-xl p-1.5 w-fit">
                <button
                  type="button"
                  onClick={() => setNotificationsTab('admin')}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    notificationsTab === 'admin'
                      ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                      : 'text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
                  }`}
                >
                  {lang === 'bn' ? 'অ্যাডমিন অর্ডার অ্যালার্ট' : 'Admin Order Alerts'}
                </button>
                <button
                  type="button"
                  onClick={() => setNotificationsTab('customer')}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    notificationsTab === 'customer'
                      ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                      : 'text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
                  }`}
                >
                  {lang === 'bn' ? 'গ্রাহক নোটিফিকেশন পাঠান' : 'Send Customer Notifications'}
                </button>
              </div>
              {notificationsTab === 'admin' ? (
                <AdminNotificationsPanel
                  lang={lang}
                  notifications={notifications}
                  orders={orders}
                  realtimeHealthy={ordersRealtimeHealthy && notifsRealtimeHealthy}
                  soundEnabled={notifSoundEnabled}
                  loading={notifsLoading}
                  onToggleSound={handleToggleNotifSound}
                  onRefresh={handleRefreshOrdersAndNotifs}
                  onMarkRead={async (notifId) => {
                    await markNotificationReadAdmin(notifId);
                  }}
                  onMarkAllRead={handleMarkAllNotifsRead}
                  onDelete={async (notifId) => {
                    await deleteNotificationAdmin(notifId);
                    showToast(lang === 'bn' ? 'নোটিফিকেশন ডিলিট হয়েছে' : 'Alert deleted', 'info');
                  }}
                  onClearRead={async () => {
                    const readIds = notifications.filter((n) => n.read).map((n) => n.id);
                    await clearNotificationsAdmin(readIds);
                    showToast(lang === 'bn' ? 'পঠিত নোটিফিকেশন মুছে ফেলা হয়েছে' : 'Cleared read alerts', 'info');
                  }}
                  onOpenOrder={handleOpenOrderFromNotification}
                />
              ) : (
                <CustomerNotificationsTab
                  lang={lang}
                  customers={customers}
                  actorName={adminAccount?.name || adminAccount?.email || 'Admin'}
                  onNotify={(msg, type) => showToast(msg, type || 'info')}
                />
              )}
            </div>
          )}
          {effectiveModule === 'tracking' && <AdminTrackingPanel />}
          {effectiveModule === 'products' && (
            <AdminProductsPanel
              onDirtyChange={setHasUnsavedChanges}
              createNewNonce={createProductNonce}
            />
          )}
          {effectiveModule === 'categories' && <AdminCategoriesPanel />}
          {effectiveModule === 'banners' && <AdminBannersPanel />}
          {effectiveModule === 'sections' && (
            <AdminSectionsPanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'logo' && (
            <AdminLogoPanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'coupons' && <AdminCouponsPanel />}
          {effectiveModule === 'inventory' && <AdminInventoryPanel />}
          {effectiveModule === 'wishlists' && (
            <AdminWishlistsPanel
              lang={lang}
              customers={customers}
              products={products}
              onNotify={(msg, type) => showToast(msg, type || 'info')}
            />
          )}
          {effectiveModule === 'rewards' && (
            <AdminRewardsPanel
              lang={lang}
              customers={customers}
              onDirtyChange={setHasUnsavedChanges}
            />
          )}
          {effectiveModule === 'aiAssistant' && (
            <AdminAiAssistantPanel
              lang={lang}
              onDirtyChange={setHasUnsavedChanges}
            />
          )}
          {effectiveModule === 'reviews' && <AdminReviewsPanel />}
          {effectiveModule === 'locations' && (
            <AdminAddressManagementPanel
              lang={lang}
              locations={locations}
              onSaveDivision={async (division) => {
                await saveLocationDivisionAdmin(division);
                showToast(
                  lang === 'bn' ? 'লোকেশন আপডেট হয়েছে' : 'Location override saved',
                  'success'
                );
              }}
            />
          )}
          {effectiveModule === 'appearanceThemes' && (
            <AdminAppearanceThemesPanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'theme' && (
            <AdminThemePanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {(effectiveModule === 'delivery' ||
            effectiveModule === 'language' ||
            effectiveModule === 'footer' ||
            effectiveModule === 'contact' ||
            effectiveModule === 'animations' ||
            effectiveModule === 'website') && (
            <AdminSettingsFormsPanel
              section={effectiveModule}
              onDirtyChange={setHasUnsavedChanges}
            />
          )}
          {effectiveModule === 'authSettings' && (
            <AdminAuthSettingsPanel onDirtyChange={setHasUnsavedChanges} />
          )}
          {effectiveModule === 'admins' && <AdminUsersPanel />}
        </main>
      </div>

      {/* Live Tracking & Manual Destination Modal */}
      {trackingModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveTrackingModal}
            className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[var(--dhr-border)] pb-3">
              <div>
                <h3 className="font-bold text-base">
                  Update Live Tracking · {trackingModalOrder.trackingId}
                </h3>
                <p className="text-xs text-[var(--dhr-muted)]">
                  Order {trackingModalOrder.id} ({trackingModalOrder.customerName})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrackingModalOrder(null)}
                className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Tracking Step / Status</label>
                <select
                  value={trkStatus}
                  onChange={(e) => {
                    const key = e.target.value;
                    setTrkStatus(key);
                    const tpl = statusTemplates.find((s) => s.key === key);
                    if (tpl) {
                      setTrkLabelEn(tpl.labelEn);
                      setTrkLabelBn(tpl.labelBn);
                      if (tpl.defaultDestinationEn) setTrkDestEn(tpl.defaultDestinationEn);
                      if (tpl.defaultDestinationBn) setTrkDestBn(tpl.defaultDestinationBn);
                      setTrkIcon(tpl.iconKey);
                      if (tpl.defaultNoteEn) setTrkNoteEn(tpl.defaultNoteEn);
                      if (tpl.defaultNoteBn) setTrkNoteBn(tpl.defaultNoteBn);
                    }
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs font-semibold"
                >
                  {allAvailableStatuses.map((st) => (
                    <option key={st} value={st}>
                      {getStatusDisplay(st)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Live Step Icon</label>
                <select
                  value={trkIcon}
                  onChange={(e) => setTrkIcon(e.target.value as TrackingIconKey)}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs font-semibold"
                >
                  {TRACKING_ICON_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Manual Destination / Hub (English)
                </label>
                <input
                  value={trkDestEn}
                  onChange={(e) => setTrkDestEn(e.target.value)}
                  placeholder="e.g. Dhaka Central Hub, Savar Hub, Nabinagar..."
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  গন্তব্য / হাব (বাংলা)
                </label>
                <input
                  value={trkDestBn}
                  onChange={(e) => setTrkDestBn(e.target.value)}
                  placeholder="যেমন: ঢাকা সেন্ট্রাল হাব, সাভার, নবীনগর..."
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Display Label (EN)</label>
                <input
                  value={trkLabelEn}
                  onChange={(e) => setTrkLabelEn(e.target.value)}
                  placeholder="Custom status display label"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">প্রদর্শিত স্ট্যাটাস (বাংলা)</label>
                <input
                  value={trkLabelBn}
                  onChange={(e) => setTrkLabelBn(e.target.value)}
                  placeholder="কাস্টম বাংলা লেবেল"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Courier / Carrier (Optional)</label>
                <input
                  value={trkCarrier}
                  onChange={(e) => setTrkCarrier(e.target.value)}
                  placeholder="e.g. Steadfast / Pathao / DHR Express"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Est. Delivery Window</label>
                <input
                  value={trkEst}
                  onChange={(e) => setTrkEst(e.target.value)}
                  placeholder="e.g. Tomorrow 2 PM - 6 PM"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Timeline Message (EN)</label>
                <textarea
                  rows={2}
                  value={trkNoteEn}
                  onChange={(e) => setTrkNoteEn(e.target.value)}
                  placeholder="Parcel arrived at Savar Sorting Hub..."
                  className="w-full p-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">টাইমলাইন বার্তা (বাংলা)</label>
                <textarea
                  rows={2}
                  value={trkNoteBn}
                  onChange={(e) => setTrkNoteBn(e.target.value)}
                  placeholder="পার্সেলটি সাভার হাব-এ পৌঁছেছে..."
                  className="w-full p-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTrackingModalOrder(null)}
                className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={trkSaving}
                className="px-5 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {trkSaving ? 'Updating...' : 'Save Live Tracking Update'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Order Details Modal */}
      {editOrder && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditOrder}
            className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[var(--dhr-border)] pb-3">
              <h3 className="font-bold text-base">Edit Order · {editOrder.id}</h3>
              <button
                type="button"
                onClick={() => setEditOrder(null)}
                className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Customer Name</label>
                <input
                  required
                  value={editOrder.customerName}
                  onChange={(e) => setEditOrder({ ...editOrder, customerName: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Phone</label>
                <input
                  required
                  value={editOrder.phone}
                  onChange={(e) => setEditOrder({ ...editOrder, phone: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Division</label>
                <input
                  value={editOrder.division}
                  onChange={(e) => setEditOrder({ ...editOrder, division: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">District</label>
                <input
                  value={editOrder.district}
                  onChange={(e) => setEditOrder({ ...editOrder, district: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Upazila / Thana</label>
                <input
                  value={editOrder.upazila}
                  onChange={(e) => setEditOrder({ ...editOrder, upazila: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Area / Locality</label>
                <input
                  value={editOrder.area}
                  onChange={(e) => setEditOrder({ ...editOrder, area: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Alternative Phone</label>
                <input
                  value={editOrder.altPhone || ''}
                  onChange={(e) => setEditOrder({ ...editOrder, altPhone: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email</label>
                <input
                  type="email"
                  value={editOrder.email || ''}
                  onChange={(e) => setEditOrder({ ...editOrder, email: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Union / City Corp / Municipality</label>
                <input
                  value={editOrder.unionOrMunicipality || ''}
                  onChange={(e) =>
                    setEditOrder({ ...editOrder, unionOrMunicipality: e.target.value })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Ward / Postal Code</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={editOrder.ward || ''}
                    onChange={(e) => setEditOrder({ ...editOrder, ward: e.target.value })}
                    placeholder="Ward"
                    className="w-full h-10 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                  />
                  <input
                    value={editOrder.postalCode || ''}
                    onChange={(e) => setEditOrder({ ...editOrder, postalCode: e.target.value })}
                    placeholder="Postcode"
                    className="w-full h-10 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Payment Status</label>
                <select
                  value={editOrder.paymentStatus || 'Pending'}
                  onChange={(e) =>
                    setEditOrder({
                      ...editOrder,
                      paymentStatus: e.target.value as Order['paymentStatus'],
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs font-semibold"
                >
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                  <option value="Unpaid">Unpaid</option>
                  <option value="Refunded">Refunded</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Delivery Method</label>
                <input
                  value={editOrder.deliveryMethod || ''}
                  onChange={(e) => setEditOrder({ ...editOrder, deliveryMethod: e.target.value })}
                  placeholder="Standard / Express Courier"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Detailed Address</label>
              <input
                value={editOrder.detailedAddress}
                onChange={(e) => setEditOrder({ ...editOrder, detailedAddress: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Delivery Charge (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={editOrder.deliveryCharge}
                  onChange={(e) =>
                    setEditOrder({ ...editOrder, deliveryCharge: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Discount (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={editOrder.discount}
                  onChange={(e) =>
                    setEditOrder({ ...editOrder, discount: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Admin Internal Notes</label>
              <textarea
                rows={2}
                value={editOrder.adminNotes || ''}
                onChange={(e) => setEditOrder({ ...editOrder, adminNotes: e.target.value })}
                placeholder="Private courier / call confirmation notes..."
                className="w-full p-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditOrder(null)}
                className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="px-5 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {editSaving ? <ActionButtonLoader inverted label="Saving..." /> : 'Save Order Details'}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeOrderDetail && (
        <AdminOrderDetailsDrawer
          order={activeOrderDetail}
          lang={lang}
          adminName={adminAccount?.name || 'Store Admin'}
          onClose={() => setSelectedOrderDetailId(null)}
          onChangeStatus={handleStatusChange}
          onPrintInvoice={(ord) => setMemoOrder(ord)}
          onEditOrder={(ord) => setEditOrder({ ...ord })}
          onOpenTrackingModal={(ord) => openTrackingModal(ord)}
          onCopyText={handleCopyText}
          onToast={showToast}
        />
      )}

      {memoOrder && (
        <ThermalMemoModal order={memoOrder} onClose={() => setMemoOrder(null)} />
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <BoxDelAnim className="w-10 h-10" triggerKey={1} forcePlay label="Confirm delete" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-base">
                  {lang === 'bn' ? 'স্থায়ীভাবে ডিলিট করবেন?' : 'Delete Permanently?'}
                </h3>
                <p className="text-xs text-[var(--dhr-muted)]">
                  {deleteConfirm.title} —{' '}
                  {lang === 'bn'
                    ? 'ডিলিট করলে ডাটাবেজ থেকে সম্পূর্ণ মুছে যাবে এবং আর জমে থাকবে না।'
                    : 'This will permanently remove the selected record(s) from Firestore.'}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={executeConfirmedDelete}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {deletingBusy
                  ? lang === 'bn'
                    ? 'মুছে ফেলা হচ্ছে...'
                    : 'Deleting...'
                  : t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Search Modal (Ctrl/Cmd + K) */}
      <AdminGlobalSearchModal
        isOpen={globalSearchOpen}
        onClose={() => setGlobalSearchOpen(false)}
        modules={allowedNavGroups.flatMap((g) =>
          g.items.map((item) => ({
            key: item.key,
            label: item.label,
            groupLabel: lang === 'bn' ? g.labelBn : g.labelEn,
          }))
        )}
        orders={orders}
        products={products}
        customers={customers}
        categories={categories}
        recentModules={recentModules}
        onNavigateModule={(k) => requestModuleChange(k)}
        onSelectOrder={(ord) => {
          setSelectedOrderDetailId(ord.id);
          requestModuleChange('orders');
        }}
        onOpenCreateOrder={() => {
          setManualProductId(products[0]?.id || '');
          setManualOrderOpen(true);
        }}
      />

      {/* Quick Create Manual COD Order Modal */}
      {manualOrderOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateManualOrder}
            className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-lg w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[var(--dhr-border)] pb-3">
              <h3 className="font-display text-base font-bold">Quick Create Manual COD Order</h3>
              <button
                type="button"
                onClick={() => setManualOrderOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Product *</label>
                <select
                  value={manualProductId || products[0]?.id || ''}
                  onChange={(e) => setManualProductId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameEn} — ৳{(p.discountPrice ?? p.price).toLocaleString()} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Quantity *</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    required
                    value={manualQty}
                    onChange={(e) => setManualQty(Math.max(1, Number(e.target.value)))}
                    className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Customer Name *</label>
                  <input
                    required
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="Full name"
                    className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Phone *</label>
                  <input
                    required
                    value={manualPhone}
                    onChange={(e) => setManualPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Division *</label>
                  <SearchableLocationSelect
                    lang={lang}
                    value={manualDivisionId}
                    options={locations.map((d) => ({
                      value: d.id,
                      labelEn: d.nameEn,
                      labelBn: d.nameBn,
                    }))}
                    onChange={(val) => {
                      setManualDivisionId(val);
                      setManualDistrictId('');
                      setManualUpazilaId('');
                    }}
                    placeholder="Select Division"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">District *</label>
                  <SearchableLocationSelect
                    lang={lang}
                    value={manualDistrictId}
                    disabled={!manualDivisionObj}
                    options={(manualDivisionObj?.districts || []).map((d) => ({
                      value: d.id,
                      labelEn: d.nameEn,
                      labelBn: d.nameBn,
                    }))}
                    onChange={(val) => {
                      setManualDistrictId(val);
                      setManualUpazilaId('');
                    }}
                    placeholder="Select District"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Upazila / Thana *</label>
                  <SearchableLocationSelect
                    lang={lang}
                    value={manualUpazilaId}
                    disabled={!manualDistrictObj}
                    options={(manualDistrictObj?.upazilas || []).map((u) => ({
                      value: u.id,
                      labelEn: u.nameEn,
                      labelBn: u.nameBn,
                      badge: u.locationType === 'thana' ? 'Thana' : 'Upazila',
                    }))}
                    onChange={setManualUpazilaId}
                    placeholder="Select Upazila / Thana"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Area / Village / Mohalla</label>
                  <input
                    value={manualArea}
                    onChange={(e) => setManualArea(e.target.value)}
                    placeholder="e.g. Nabinagar, Ward 5..."
                    className="w-full h-11 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Detailed Address *</label>
                <input
                  required
                  value={manualAddress}
                  onChange={(e) => setManualAddress(e.target.value)}
                  placeholder="House, Road, Flat, Landmark..."
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Internal Note (Optional)</label>
                <input
                  value={manualNote}
                  onChange={(e) => setManualNote(e.target.value)}
                  placeholder="Phone / Facebook Messenger order..."
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setManualOrderOpen(false)}
                className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={manualSaving || products.length === 0}
                className="px-5 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {manualSaving ? 'Creating...' : 'Create COD Order'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Unsaved Changes Confirmation Modal */}
      {pendingModuleSwitch && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-sm w-full p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="font-bold text-base">Unsaved Changes</h3>
              <p className="text-xs text-[var(--dhr-muted)]">
                You have unsaved edits in the current module. Switch modules anyway and discard unsaved view state?
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingModuleSwitch(null)}
                className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                Stay &amp; Save
              </button>
              <button
                type="button"
                onClick={() => commitModuleSwitch(pendingModuleSwitch)}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Discard &amp; Switch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
