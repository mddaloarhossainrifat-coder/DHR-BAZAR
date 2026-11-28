import React, { useState } from 'react';
import { Database, Download, HardDriveDownload, RefreshCw } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { fetchFullDatabaseBackupAdmin } from '../../services/firestoreService';

export const AdminBackupPanel: React.FC = () => {
  const { showToast } = useStore();
  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<Awaited<
    ReturnType<typeof fetchFullDatabaseBackupAdmin>
  > | null>(null);

  const loadSnapshot = async () => {
    setLoading(true);
    try {
      const data = await fetchFullDatabaseBackupAdmin();
      setSnapshot(data);
      showToast('Database snapshot fetched safely from Firestore', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Backup fetch failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const downloadJson = (filename: string, payload: unknown) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const collections: { key: keyof NonNullable<typeof snapshot>['collections']; label: string }[] = [
    { key: 'products', label: 'Products' },
    { key: 'categories', label: 'Categories' },
    { key: 'orders', label: 'Orders' },
    { key: 'customers', label: 'Customers' },
    { key: 'reviews', label: 'Reviews' },
    { key: 'banners', label: 'Banners' },
    { key: 'coupons', label: 'Coupons' },
    { key: 'locations', label: 'Bangladesh Locations' },
    { key: 'settings', label: 'Website & Builder Settings' },
    { key: 'newsletterSubscribers', label: 'Newsletter Subscribers' },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <Database className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>Database Export &amp; Backup Center</span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)]">
            Download a complete JSON snapshot of your Cloud Firestore products, orders, customers, settings, and website builder data.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={loadSnapshot}
          className="px-4 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Reading Firestore...' : snapshot ? 'Refresh Snapshot' : 'Prepare Full Backup'}</span>
        </button>
      </div>

      {snapshot && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-bold">Complete DHR Bazar Firestore Archive</div>
              <div className="text-xs text-[var(--dhr-muted)]">
                Generated at {new Date(snapshot.exportedAt).toLocaleString()}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                downloadJson(
                  `dhr-bazar-full-backup-${new Date().toISOString().slice(0, 10)}.json`,
                  snapshot
                )
              }
              className="px-5 py-2.5 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <HardDriveDownload className="w-4 h-4" />
              <span>Download Full JSON Backup</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {collections.map((col) => {
              const items = snapshot.collections[col.key] || [];
              return (
                <div
                  key={String(col.key)}
                  className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs text-[var(--dhr-muted)]">{col.label}</div>
                    <div className="text-xl font-bold tabular-nums">{items.length}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadJson(
                        `dhr-bazar-${String(col.key)}-${new Date().toISOString().slice(0, 10)}.json`,
                        items
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[var(--dhr-surface)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
