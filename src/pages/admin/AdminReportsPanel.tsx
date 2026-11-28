import React, { useMemo } from 'react';
import { BarChart3, Download, Package, TrendingUp } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Order } from '../../types';

export const AdminReportsPanel: React.FC<{ orders: Order[] }> = ({ orders }) => {
  const { products, categories, showToast } = useStore();

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned');
    const deliveredOrders = orders.filter((o) => o.status === 'Delivered');
    const grossRevenue = activeOrders.reduce((s, o) => s + (o.total || 0), 0);
    const deliveredRevenue = deliveredOrders.reduce((s, o) => s + (o.total || 0), 0);
    const avgOrderValue = activeOrders.length ? Math.round(grossRevenue / activeOrders.length) : 0;
    const totalUnitsSold = activeOrders.reduce(
      (s, o) => s + (o.items || []).reduce((acc, it) => acc + (it.quantity || 1), 0),
      0
    );

    const productSales = new Map<string, { name: string; units: number; revenue: number }>();
    const categorySales = new Map<string, { name: string; units: number; revenue: number }>();

    activeOrders.forEach((o) => {
      (o.items || []).forEach((it) => {
        const lineTotal = (it.unitPrice || 0) * (it.quantity || 1);
        const existingProd = productSales.get(it.productId) || {
          name: it.nameEn || it.sku,
          units: 0,
          revenue: 0,
        };
        existingProd.units += it.quantity || 1;
        existingProd.revenue += lineTotal;
        productSales.set(it.productId, existingProd);

        const prodRef = products.find((p) => p.id === it.productId);
        const catName = prodRef?.categoryEn || 'Other';
        const existingCat = categorySales.get(catName) || {
          name: catName,
          units: 0,
          revenue: 0,
        };
        existingCat.units += it.quantity || 1;
        existingCat.revenue += lineTotal;
        categorySales.set(catName, existingCat);
      });
    });

    const topProducts = Array.from(productSales.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);
    const categoryBreakdown = Array.from(categorySales.values()).sort(
      (a, b) => b.revenue - a.revenue
    );

    return {
      grossRevenue,
      deliveredRevenue,
      avgOrderValue,
      totalUnitsSold,
      topProducts,
      categoryBreakdown,
    };
  }, [orders, products]);

  const exportCsv = () => {
    const header = [
      'Order ID',
      'Tracking ID',
      'Customer',
      'Phone',
      'Division',
      'Status',
      'Subtotal',
      'Discount',
      'Delivery Charge',
      'Total',
    ];
    const rows = orders.map((o) => [
      o.id,
      o.trackingId,
      `"${(o.customerName || '').replace(/"/g, '""')}"`,
      o.phone,
      `"${(o.division || '').replace(/"/g, '""')}"`,
      `"${(o.status || '').replace(/"/g, '""')}"`,
      o.subtotal,
      o.discount,
      o.deliveryCharge,
      o.total,
    ]);
    const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dhr-bazar-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Orders & Revenue CSV exported!', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>Sales Analytics &amp; Reports</span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
            Live revenue metrics, category breakdown, best-selling products &amp; CSV export.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export Orders CSV</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)]">
          <div className="text-xs text-[var(--dhr-muted)]">Active Order Revenue</div>
          <div className="text-2xl font-bold tabular-nums mt-1">
            ৳{metrics.grossRevenue.toLocaleString()}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)]">
          <div className="text-xs text-[var(--dhr-muted)]">Collected (Delivered)</div>
          <div className="text-2xl font-bold tabular-nums text-emerald-700 mt-1">
            ৳{metrics.deliveredRevenue.toLocaleString()}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)]">
          <div className="text-xs text-[var(--dhr-muted)]">Average Order Value</div>
          <div className="text-2xl font-bold tabular-nums mt-1">
            ৳{metrics.avgOrderValue.toLocaleString()}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)]">
          <div className="text-xs text-[var(--dhr-muted)]">Total Units Ordered</div>
          <div className="text-2xl font-bold tabular-nums mt-1">{metrics.totalUnitsSold}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-[var(--dhr-accent)]" />
            <span>Top Selling Products</span>
          </h3>
          {metrics.topProducts.length === 0 ? (
            <p className="text-xs text-[var(--dhr-muted)]">No order data available yet.</p>
          ) : (
            <div className="divide-y divide-[var(--dhr-border)]">
              {metrics.topProducts.map((tp) => (
                <div key={tp.name} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold truncate pr-3">{tp.name}</span>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="text-[var(--dhr-muted)]">{tp.units} pcs</span>
                    <span className="font-bold text-[var(--dhr-accent)]">
                      ৳{tp.revenue.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <Package className="w-4 h-4 text-[var(--dhr-accent)]" />
            <span>Category Performance ({categories.length} Categories)</span>
          </h3>
          {metrics.categoryBreakdown.length === 0 ? (
            <p className="text-xs text-[var(--dhr-muted)]">No category sales recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {metrics.categoryBreakdown.map((cat) => {
                const share = metrics.grossRevenue
                  ? Math.round((cat.revenue / metrics.grossRevenue) * 100)
                  : 0;
                return (
                  <div key={cat.name} className="space-y-1 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span>{cat.name}</span>
                      <span className="tabular-nums">
                        ৳{cat.revenue.toLocaleString()} ({share}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--dhr-surface)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--dhr-accent)] rounded-full"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
