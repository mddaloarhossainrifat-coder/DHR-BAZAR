import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  FolderTree,
  LayoutDashboard,
  Package,
  Plus,
  Search,
  Sparkles,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { AdminModuleKey, Category, CustomerProfile, Order, Product } from '../../types';

interface NavModuleDescriptor {
  key: AdminModuleKey;
  label: string;
  groupLabel: string;
}

interface AdminGlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  modules: NavModuleDescriptor[];
  orders: Order[];
  products: Product[];
  customers: CustomerProfile[];
  categories: Category[];
  recentModules: AdminModuleKey[];
  onNavigateModule: (key: AdminModuleKey) => void;
  onSelectOrder: (order: Order) => void;
  onOpenCreateOrder: () => void;
}

export const AdminGlobalSearchModal: React.FC<AdminGlobalSearchModalProps> = ({
  isOpen,
  onClose,
  modules,
  orders,
  products,
  customers,
  categories,
  recentModules,
  onNavigateModule,
  onSelectOrder,
  onOpenCreateOrder,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const q = query.trim().toLowerCase();

  const matchedModules = useMemo(() => {
    if (!q) return modules.slice(0, 6);
    return modules.filter(
      (m) =>
        m.label.toLowerCase().includes(q) ||
        m.key.toLowerCase().includes(q) ||
        m.groupLabel.toLowerCase().includes(q)
    );
  }, [modules, q]);

  const matchedOrders = useMemo(() => {
    if (!q) return orders.slice(0, 4);
    return orders
      .filter(
        (o) =>
          o.id.toLowerCase().includes(q) ||
          o.trackingId.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.phone.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [orders, q]);

  const matchedProducts = useMemo(() => {
    if (!q) return products.slice(0, 4);
    return products
      .filter(
        (p) =>
          p.nameEn.toLowerCase().includes(q) ||
          p.nameBn.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [products, q]);

  const matchedCustomers = useMemo(() => {
    if (!q) return [];
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [customers, q]);

  const matchedCategories = useMemo(() => {
    if (!q) return [];
    return categories
      .filter(
        (c) => c.nameEn.toLowerCase().includes(q) || c.nameBn.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [categories, q]);

  if (!isOpen) return null;

  const quickActions = [
    {
      label: 'Create Manual COD Order',
      onClick: () => {
        onClose();
        onOpenCreateOrder();
      },
    },
    {
      label: 'Add New Product',
      onClick: () => {
        onNavigateModule('products');
        onClose();
      },
    },
    {
      label: 'Create Category',
      onClick: () => {
        onNavigateModule('categories');
        onClose();
      },
    },
    {
      label: 'Create Promo Popup',
      onClick: () => {
        onNavigateModule('popups');
        onClose();
      },
    },
    {
      label: 'Open Website Builder',
      onClick: () => {
        onNavigateModule('builder');
        onClose();
      },
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-[8vh] p-4">
      <div
        className="w-full max-w-2xl rounded-2xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] shadow-2xl overflow-hidden flex flex-col max-h-[82vh] animate-pop-in"
        role="dialog"
        aria-modal="true"
        aria-label="Global Admin Search"
      >
        <div className="p-3.5 border-b border-[var(--dhr-border)] flex items-center gap-2.5 bg-[var(--dhr-surface)]/45">
          <Search className="w-4 h-4 text-[var(--dhr-muted)] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Orders, Tracking IDs, Products, Customers, Categories, or Admin Modules..."
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-5 text-xs">
          {/* Quick Actions */}
          {!q && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                <span>Quick Actions</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {quickActions.map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    onClick={act.onClick}
                    className="px-3 py-1.5 rounded-xl bg-[var(--dhr-surface)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{act.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Recently Visited */}
          {!q && recentModules.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Recently Visited</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentModules.map((key) => {
                  const mod = modules.find((m) => m.key === key);
                  if (!mod) return null;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        onNavigateModule(key);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] font-semibold cursor-pointer"
                    >
                      {mod.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Modules */}
          {matchedModules.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Admin Modules</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchedModules.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => {
                      onNavigateModule(m.key);
                      onClose();
                    }}
                    className="p-2.5 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] flex items-center justify-between text-left cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold">{m.label}</div>
                      <div className="text-[10px] text-[var(--dhr-muted)]">{m.groupLabel}</div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--dhr-muted)]" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Orders & Tracking */}
          {matchedOrders.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" />
                <span>Orders &amp; Tracking IDs</span>
              </div>
              <div className="space-y-1.5">
                {matchedOrders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      onSelectOrder(o);
                      onClose();
                    }}
                    className="w-full p-2.5 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] flex items-center justify-between text-left cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold">
                        <span className="font-mono-tabular">{o.id}</span> ·{' '}
                        <span className="font-mono-tabular text-[var(--dhr-accent)]">
                          {o.trackingId}
                        </span>{' '}
                        · {o.customerName}
                      </div>
                      <div className="text-[11px] text-[var(--dhr-muted)]">
                        {o.phone} · {o.status}
                      </div>
                    </div>
                    <span className="font-bold tabular-nums">৳{o.total.toLocaleString()}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Products */}
          {matchedProducts.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" />
                <span>Products</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchedProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onNavigateModule('products');
                      onClose();
                    }}
                    className="p-2 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    {p.images?.[0] && (
                      <img
                        src={p.images[0]}
                        alt=""
                        className="w-9 h-9 rounded-lg object-cover shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{p.nameEn}</div>
                      <div className="text-[10px] text-[var(--dhr-muted)]">
                        {p.sku} · ৳{(p.discountPrice ?? p.price).toLocaleString()}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Customers & Categories */}
          {matchedCustomers.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Customers</span>
              </div>
              <div className="space-y-1">
                {matchedCustomers.map((c) => (
                  <button
                    key={c.uid}
                    type="button"
                    onClick={() => {
                      onNavigateModule('customers');
                      onClose();
                    }}
                    className="w-full p-2 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="font-semibold">{c.name}</span>
                    <span className="text-[var(--dhr-muted)]">{c.email || c.phone}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedCategories.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
                <FolderTree className="w-3.5 h-3.5" />
                <span>Categories</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {matchedCategories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onNavigateModule('categories');
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold cursor-pointer"
                  >
                    {c.nameEn}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
