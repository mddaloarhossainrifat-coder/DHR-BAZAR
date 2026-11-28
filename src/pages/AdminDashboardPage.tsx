import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Box,
  ExternalLink,
  FolderTree,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Monitor,
  Package,
  Palette,
  Percent,
  Phone,
  Printer,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { STATUS_LABELS, useT } from '../i18n/translations';
import {
  clearNotificationsAdmin,
  deleteCustomerAdmin,
  deleteCustomersBulkAdmin,
  deleteNotificationAdmin,
  deleteOrderAdmin,
  deleteOrdersBulkAdmin,
  markNotificationReadAdmin,
  recordAdminAuditLog,
  subscribeAdminNotifications,
  subscribeAllCustomers,
  subscribeAllOrders,
  updateOrderStatusAdmin,
} from '../services/firestoreService';
import {
  AdminModuleKey,
  AdminNotification,
  CustomerProfile,
  Order,
  OrderStatus,
} from '../types';
import { ThermalMemoModal } from '../components/ThermalMemoModal';
import { BoxDelAnim, BoxOpenAnim, CheckboxAnim } from '../components/Animations';
import {
  AdminBannersPanel,
  AdminCategoriesPanel,
  AdminCouponsPanel,
  AdminInventoryPanel,
  AdminProductsPanel,
  AdminReviewsPanel,
} from './admin/AdminCatalogPanels';
import {
  AdminLocationsPanel,
  AdminLogoPanel,
  AdminSettingsFormsPanel,
  AdminThemePanel,
  AdminUsersPanel,
} from './admin/AdminSettingsPanels';
import { WebsiteLivePreviewPanel } from '../components/admin/WebsiteLivePreviewPanel';

const ORDER_STATUSES: OrderStatus[] = [
  'Order Received',
  'Confirmed',
  'Packaging in Progress',
  'Shipped to Courier',
  'Delivered',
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
    settings,
    showToast,
  } = useStore();
  const t = useT(lang);

  const [activeModule, setActiveModule] = useState<AdminModuleKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [memoOrder, setMemoOrder] = useState<Order | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<
    | null
    | { kind: 'orders'; items: Order[]; title: string }
    | { kind: 'customers'; items: CustomerProfile[]; title: string }
  >(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  useEffect(() => {
    if (authReady && !adminAccount) {
      navigate('/admin/login');
    }
  }, [authReady, adminAccount, navigate]);

  useEffect(() => {
    if (!adminAccount) return;
    const u1 = subscribeAllOrders(setOrders);
    const u2 = subscribeAllCustomers(setCustomers);
    const u3 = subscribeAdminNotifications(setNotifications);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [adminAccount]);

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
      ['Order Received', 'Confirmed', 'Packaging in Progress', 'Shipped to Courier'].includes(
        o.status
      )
    ).length;
    const completedOrders = orders.filter((o) => o.status === 'Delivered').length;
    const totalRevenue = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + (o.total || 0), 0);
    return {
      totalOrders: orders.length,
      newOrders,
      pendingOrders,
      completedOrders,
      totalProducts: products.length,
      lowStock: lowStockProducts.length,
      totalRevenue,
    };
  }, [orders, products.length, lowStockProducts.length]);

  if (!adminAccount) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--dhr-canvas)]">
        <p className="text-sm text-[var(--dhr-muted)]">{t.common.loading}</p>
      </div>
    );
  }

  const navItems: { key: AdminModuleKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'overview', label: t.admin.modules.overview, icon: LayoutDashboard },
    { key: 'preview', label: t.admin.modules.preview, icon: Monitor },
    { key: 'orders', label: t.admin.modules.orders, icon: Package },
    { key: 'memos', label: t.admin.modules.memos, icon: Printer },
    { key: 'products', label: t.admin.modules.products, icon: Box },
    { key: 'categories', label: t.admin.modules.categories, icon: FolderTree },
    { key: 'inventory', label: t.admin.modules.inventory, icon: Layers },
    { key: 'customers', label: t.admin.modules.customers, icon: Users },
    { key: 'reviews', label: t.admin.modules.reviews, icon: MessageSquare },
    { key: 'coupons', label: t.admin.modules.coupons, icon: Percent },
    { key: 'banners', label: t.admin.modules.banners, icon: ImageIcon },
    { key: 'logo', label: t.admin.modules.logo, icon: ImagePlus },
    { key: 'locations', label: t.admin.modules.locations, icon: MapPin },
    { key: 'delivery', label: t.admin.modules.delivery, icon: Truck },
    { key: 'theme', label: t.admin.modules.theme, icon: Palette },
    { key: 'language', label: t.admin.modules.language, icon: Globe },
    { key: 'contact', label: t.admin.modules.contact, icon: Phone },
    { key: 'footer', label: t.admin.modules.footer, icon: LayoutDashboard },
    { key: 'animations', label: t.admin.modules.animations, icon: Sparkles },
    { key: 'website', label: t.admin.modules.website, icon: Settings },
    { key: 'admins', label: t.admin.modules.admins, icon: Shield },
  ];

  const allowedNavItems =
    adminAccount.role === 'super_admin'
      ? navItems
      : navItems.filter(
          (n) => n.key !== 'admins' && adminAccount.permissions.includes(n.key)
        );

  const effectiveModule =
    allowedNavItems.some((n) => n.key === activeModule)
      ? activeModule
      : allowedNavItems[0]?.key || 'overview';

  const avatarUrl = adminAccount.photoURL || user?.photoURL || '';
  const initials = (adminAccount.name || 'A')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const filteredOrders =
    orderStatusFilter === 'all'
      ? orders
      : orders.filter((o) => o.status === orderStatusFilter);

  const canDeleteOrders =
    adminAccount.role === 'super_admin' || adminAccount.permissions.includes('orders');
  const isOwnerSuperAdmin = adminAccount.role === 'super_admin';

  const cancelledOrders = orders.filter((o) => o.status === 'Cancelled');
  const deliveredOrders = orders.filter((o) => o.status === 'Delivered');

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    await updateOrderStatusAdmin(order, nextStatus);
    await recordAdminAuditLog(
      adminAccount,
      'order_status_updated',
      'order',
      `Order ${order.id} set to ${nextStatus}`,
      order.id
    );
    showToast(`Order ${order.id} updated to ${nextStatus}`, 'success');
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
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[var(--dhr-surface)] border-r border-[var(--dhr-border)]">
        <div className="h-16 px-5 border-b border-[var(--dhr-border)] flex items-center justify-between">
          <span className="font-display text-lg font-bold">DHR Bazar Admin</span>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {allowedNavItems.map((item) => {
            const Icon = item.icon;
            const active = effectiveModule === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveModule(item.key)}
                className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                    : 'text-[var(--dhr-ink)] hover:bg-[var(--dhr-card)]/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-3.5 border-t border-[var(--dhr-border)] flex items-center gap-2.5">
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

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 max-w-[82vw] h-full bg-[var(--dhr-surface)] border-r border-[var(--dhr-border)] flex flex-col z-10">
            <div className="h-14 px-4 border-b border-[var(--dhr-border)] flex items-center justify-between">
              <span className="font-display text-base font-bold">DHR Bazar Admin</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {allowedNavItems.map((item) => {
                const Icon = item.icon;
                const active = effectiveModule === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.key);
                      setSidebarOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 text-left ${
                      active
                        ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                        : 'text-[var(--dhr-ink)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Admin Header */}
        <header className="sticky top-0 z-30 h-16 px-4 md:px-6 bg-[var(--dhr-canvas)]/95 backdrop-blur-md border-b border-[var(--dhr-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[var(--dhr-surface)]"
            >
              <Menu className="w-5 h-5" />
            </button>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={adminAccount.name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-[var(--dhr-border)] shrink-0 lg:hidden"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-bold flex items-center justify-center shrink-0 lg:hidden">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">
                {allowedNavItems.find((i) => i.key === effectiveModule)?.label}
              </div>
              <div className="text-[11px] text-[var(--dhr-muted)] truncate flex items-center gap-1.5">
                <span className="font-semibold text-[var(--dhr-ink)]">{adminAccount.name}</span>
                <span>·</span>
                <span className="px-1.5 py-0.5 rounded bg-[var(--dhr-surface)] text-[10px] font-semibold text-[var(--dhr-accent)]">
                  {ROLE_BADGE_LABEL[adminAccount.role] || adminAccount.role}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
                <Bell className="w-4 h-4" />
                {unreadCount + lowStockProducts.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount + lowStockProducts.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-84 max-w-[92vw] bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl shadow-xl p-3 space-y-2 z-50">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-xs font-bold">
                      {lang === 'bn' ? 'অ্যাডমিন অ্যালার্ট' : 'Admin Alerts'}
                    </span>
                    {notifications.length > 0 && (
                      <div className="flex items-center gap-1.5">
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
                        <button
                          type="button"
                          onClick={async () => {
                            await clearNotificationsAdmin(notifications.map((n) => n.id));
                            showToast(
                              lang === 'bn' ? 'সব নোটিফিকেশন ডিলিট হয়েছে' : 'Cleared all alerts',
                              'info'
                            );
                          }}
                          className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 text-[10px] font-semibold hover:bg-red-100 cursor-pointer"
                        >
                          {lang === 'bn' ? 'সব মুছুন' : 'Clear All'}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto space-y-1.5">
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
                      <p className="text-xs text-[var(--dhr-muted)] p-2">
                        {lang === 'bn' ? 'কোনো অ্যালার্ট জমে নেই।' : 'No active alerts.'}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-2.5 rounded-xl border text-xs flex items-start justify-between gap-2 ${
                            n.read
                              ? 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] opacity-70'
                              : 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)]/30'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => markNotificationReadAdmin(n.id)}
                            className="flex-1 text-left cursor-pointer min-w-0"
                          >
                            <div className="font-semibold truncate">
                              {lang === 'bn' ? n.titleBn : n.titleEn}
                            </div>
                            <div className="text-[var(--dhr-muted)] mt-0.5">
                              {lang === 'bn' ? n.messageBn : n.messageEn}
                            </div>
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
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {allowedNavItems.some((n) => n.key === 'preview') && (
              <button
                type="button"
                onClick={() => setActiveModule('preview')}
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
          {effectiveModule === 'overview' && (
            <div className="space-y-6">
              {/* KPI Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Total Orders', value: stats.totalOrders },
                  { label: 'New Orders', value: stats.newOrders },
                  { label: 'Pending Orders', value: stats.pendingOrders },
                  { label: 'Completed', value: stats.completedOrders },
                  { label: 'Total Products', value: stats.totalProducts },
                  { label: 'Low Stock', value: stats.lowStock },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)]"
                  >
                    <div className="text-xs text-[var(--dhr-muted)]">{kpi.label}</div>
                    <div className="text-2xl font-bold tabular-nums mt-1">{kpi.value}</div>
                  </div>
                ))}
              </div>

              {/* Sales Overview & Status Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
                  <div>
                    <div className="text-xs text-[var(--dhr-muted)]">Gross COD Order Value</div>
                    <div className="text-2xl font-bold tabular-nums mt-0.5">
                      ৳{stats.totalRevenue.toLocaleString()}
                    </div>
                  </div>
                  <div className="space-y-2 pt-2">
                    {ORDER_STATUSES.map((st) => {
                      const count = orders.filter((o) => o.status === st).length;
                      const pct = orders.length ? Math.round((count / orders.length) * 100) : 0;
                      return (
                        <div key={st} className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span>{STATUS_LABELS[st][lang]}</span>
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

                <div className="lg:col-span-7 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3 overflow-x-auto">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold">Recent Orders</h3>
                    <button
                      type="button"
                      onClick={() => setActiveModule('orders')}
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
                          <tr key={o.id}>
                            <td className="py-2.5 font-mono-tabular font-semibold">{o.id}</td>
                            <td className="py-2.5">{o.customerName}</td>
                            <td className="py-2.5 tabular-nums font-semibold">৳{o.total}</td>
                            <td className="py-2.5">{STATUS_LABELS[o.status][lang]}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}

          {(effectiveModule === 'orders' || effectiveModule === 'memos') && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold">
                  {effectiveModule === 'memos' ? 'Order Memos (58mm Thermal)' : 'Order Management'}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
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
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)}
                    className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs font-semibold"
                  >
                    <option value="all">All Statuses</option>
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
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
                      className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        {ord.status === 'Cancelled' ? (
                          <BoxDelAnim className="w-10 h-10 shrink-0 mt-0.5" label={`Cancelled parcel ${ord.id}`} />
                        ) : ord.status === 'Delivered' ? (
                          <CheckboxAnim className="w-10 h-10 shrink-0 mt-0.5" label={`Delivered parcel ${ord.id}`} />
                        ) : (
                          <BoxOpenAnim className="w-10 h-10 shrink-0 mt-0.5" label={`Parcel ${ord.id}`} />
                        )}
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono-tabular font-bold">{ord.id}</span>
                            <span>·</span>
                            <span className="font-mono-tabular text-[var(--dhr-muted)]">
                              {ord.trackingId}
                            </span>
                            <span>·</span>
                            <span className="font-semibold text-[var(--dhr-accent)]">
                              ৳{ord.total.toLocaleString()} ({ord.paymentMethod})
                            </span>
                          </div>
                          <div className="text-sm font-semibold">
                            {ord.customerName} · <span className="tabular-nums">{ord.phone}</span>
                          </div>
                          <div className="text-xs text-[var(--dhr-muted)]">
                            {ord.detailedAddress}, {ord.area}, {ord.upazila}, {ord.district},{' '}
                            {ord.division}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={ord.status}
                          onChange={(e) =>
                            handleStatusChange(ord, e.target.value as OrderStatus)
                          }
                          className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold"
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABELS[s][lang]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setMemoOrder(ord)}
                          className="h-9 px-3.5 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
                            <span className="hidden sm:inline">
                              {lang === 'bn' ? 'ডিলিট' : 'Delete'}
                            </span>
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
                          <td className="p-3 font-semibold">{c.name}</td>
                          <td className="p-3">{c.email || '—'}</td>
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

          {effectiveModule === 'preview' && <WebsiteLivePreviewPanel />}
          {effectiveModule === 'products' && <AdminProductsPanel />}
          {effectiveModule === 'categories' && <AdminCategoriesPanel />}
          {effectiveModule === 'banners' && <AdminBannersPanel />}
          {effectiveModule === 'logo' && <AdminLogoPanel />}
          {effectiveModule === 'coupons' && <AdminCouponsPanel />}
          {effectiveModule === 'inventory' && <AdminInventoryPanel />}
          {effectiveModule === 'reviews' && <AdminReviewsPanel />}
          {effectiveModule === 'locations' && <AdminLocationsPanel />}
          {effectiveModule === 'theme' && <AdminThemePanel />}
          {(effectiveModule === 'delivery' ||
            effectiveModule === 'language' ||
            effectiveModule === 'footer' ||
            effectiveModule === 'contact' ||
            effectiveModule === 'animations' ||
            effectiveModule === 'website') && (
            <AdminSettingsFormsPanel section={effectiveModule} />
          )}
          {effectiveModule === 'admins' && <AdminUsersPanel />}
        </main>
      </div>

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
    </div>
  );
};
