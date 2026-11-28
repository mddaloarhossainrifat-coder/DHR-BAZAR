import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useT } from '../../i18n/translations';
import {
  deleteBannerAdmin,
  deleteCategoryAdmin,
  deleteCouponAdmin,
  deleteProductAdmin,
  deleteProductsBulkAdmin,
  deleteReviewAdmin,
  deleteReviewsBulkAdmin,
  moderateReviewAdmin,
  saveBannerAdmin,
  saveCategoryAdmin,
  saveCouponAdmin,
  saveProductAdmin,
  uploadProductMedia,
} from '../../services/firestoreService';
import { Banner, Category, Coupon, Product } from '../../types';
import { BoxDelAnim } from '../../components/Animations';

export const AdminProductsPanel: React.FC = () => {
  const { lang, products, categories, showToast } = useStore();
  const t = useT(lang);

  const [editing, setEditing] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const demoProducts = products.filter((p) => p.isDemo);

  const startNewProduct = () => {
    const firstCat = categories[0];
    setIsNew(true);
    setEditing({
      id: `prod-${Date.now()}`,
      sku: `DHR-${Math.floor(100 + Math.random() * 900)}`,
      nameEn: '',
      nameBn: '',
      descriptionEn: '',
      descriptionBn: '',
      categoryId: firstCat?.id || 'cat-jackets',
      categoryEn: firstCat?.nameEn || 'Jackets',
      categoryBn: firstCat?.nameBn || 'জ্যাকেট',
      price: 2000,
      discountPrice: 1750,
      images: ['/src/assets/images/product_parka_jacket_1795759784851.jpg'],
      videoUrl: '',
      sizes: ['M', 'L', 'XL'],
      colors: [{ nameEn: 'Camel', nameBn: 'ক্যামেল', hex: '#B5895A' }],
      variantStock: { M_Camel: 5, L_Camel: 5, XL_Camel: 5 },
      totalStock: 15,
      rating: 5,
      reviewCount: 0,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: false,
      isSpecialOffer: false,
      isPublished: true,
      isDemo: false,
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadError(null);
    setUploading(true);
    setUploadPct(0);
    try {
      const url = await uploadProductMedia(file, 'products', (pct) => setUploadPct(pct));
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              images: Array.from(new Set([...prev.images.filter(Boolean), url])),
            }
          : prev
      );
      showToast(
        lang === 'bn'
          ? 'ছবি Firebase Storage-এ সফলভাবে আপলোড হয়েছে'
          : 'Image uploaded to Firebase Storage',
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setUploadError(msg);
      showToast(
        lang === 'bn' ? `ছবি আপলোড ব্যর্থ: ${msg}` : `Upload failed: ${msg}`,
        'error'
      );
    } finally {
      setUploading(false);
      setUploadPct(0);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    try {
      const cat = categories.find((c) => c.id === editing.categoryId);
      const total = Object.values(editing.variantStock || {}).reduce(
        (s, n) => s + Number(n || 0),
        0
      );
      const payload: Product = {
        ...editing,
        categoryEn: cat?.nameEn || editing.categoryEn,
        categoryBn: cat?.nameBn || editing.categoryBn,
        totalStock: total,
      };
      await saveProductAdmin(payload, isNew);
      showToast(
        lang === 'bn' ? 'পণ্য সংরক্ষিত হয়েছে' : 'Product saved to Firestore',
        'success'
      );
      setEditing(null);
      setUploadError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save product';
      showToast(
        lang === 'bn' ? `সংরক্ষণ ব্যর্থ: ${msg}` : `Save failed: ${msg}`,
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">{t.admin.modules.products}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {demoProducts.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearDemo(true)}
              className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? `ডেমো পণ্য মুছুন (${demoProducts.length})`
                  : `Clear Demo (${demoProducts.length})`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={startNewProduct}
            className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.common.add}</span>
          </button>
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-base">
              {isNew ? 'Create Product' : `Edit: ${editing.nameEn}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-[var(--dhr-muted)] underline cursor-pointer"
            >
              {t.common.cancel}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">SKU *</label>
              <input
                required
                value={editing.sku}
                onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Name (English) *</label>
              <input
                required
                value={editing.nameEn}
                onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Name (Bengali) *</label>
              <input
                required
                value={editing.nameBn}
                onChange={(e) => setEditing({ ...editing, nameBn: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Description (English)</label>
              <textarea
                rows={2}
                value={editing.descriptionEn}
                onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })}
                className="w-full p-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Description (Bengali)</label>
              <textarea
                rows={2}
                value={editing.descriptionBn}
                onChange={(e) => setEditing({ ...editing, descriptionBn: e.target.value })}
                className="w-full p-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select
                value={editing.categoryId}
                onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameEn} / {c.nameBn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Regular Price (৳) *</label>
              <input
                type="number"
                required
                min={0}
                value={editing.price}
                onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Discount Price (৳)</label>
              <input
                type="number"
                min={0}
                value={editing.discountPrice ?? editing.price}
                onChange={(e) => setEditing({ ...editing, discountPrice: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm tabular-nums"
              />
            </div>
          </div>

          {/* Images & Video */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold">Product Images &amp; Optional Video URL</label>
              <label
                className={`px-3 py-1.5 rounded-lg bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1.5 ${
                  uploading ? 'opacity-70 cursor-wait' : 'cursor-pointer hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)]'
                } transition-colors`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploading
                    ? `Uploading ${uploadPct}%...`
                    : 'Upload to Firebase Storage'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>

            {uploadError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start justify-between gap-2">
                <span>{uploadError}</span>
                <button
                  type="button"
                  onClick={() => setUploadError(null)}
                  className="p-0.5 rounded hover:bg-red-100 shrink-0 cursor-pointer"
                  aria-label="Dismiss error"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {editing.images.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {editing.images.map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl}-${idx}`}
                    className="relative w-14 h-14 rounded-lg overflow-hidden border border-[var(--dhr-border)] bg-[var(--dhr-surface)]"
                  >
                    <img
                      src={imgUrl}
                      alt={`Product ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Remove image"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          images: editing.images.filter((_, i) => i !== idx),
                        })
                      }
                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input
              type="text"
              value={editing.images.join(', ')}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  images: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              placeholder="Comma-separated image URLs"
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
            />
            <input
              type="text"
              value={editing.videoUrl || ''}
              onChange={(e) => setEditing({ ...editing, videoUrl: e.target.value })}
              placeholder="Optional Video URL (mp4)"
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
            />
          </div>

          {/* Size x Color Variant Stock Matrix */}
          <div className="space-y-2 p-3 rounded-xl bg-[var(--dhr-surface)]/60 border border-[var(--dhr-border)]">
            <div className="text-xs font-semibold">Size × Color Stock Matrix</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {editing.sizes.map((sz) =>
                editing.colors.map((col) => {
                  const k = `${sz}_${col.nameEn}`;
                  return (
                    <div key={k} className="flex items-center justify-between gap-2 bg-[var(--dhr-card)] p-2 rounded-lg border border-[var(--dhr-border)] text-xs">
                      <span className="truncate font-medium">
                        {sz} / {col.nameEn}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={editing.variantStock?.[k] ?? 0}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            variantStock: {
                              ...(editing.variantStock || {}),
                              [k]: Math.max(0, Number(e.target.value)),
                            },
                          })
                        }
                        className="w-14 h-7 px-1.5 rounded border border-[var(--dhr-border)] text-center tabular-nums"
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Visibility & Section Flags */}
          <div className="flex flex-wrap gap-4 text-xs font-medium">
            {[
              { key: 'isPublished', label: 'Published' },
              { key: 'isFeatured', label: 'Featured' },
              { key: 'isNewArrival', label: 'New Arrival' },
              { key: 'isBestSeller', label: 'Best Seller' },
              { key: 'isSpecialOffer', label: 'Special Offer' },
              { key: 'isDemo', label: 'Mark as Demo' },
            ].map((flag) => (
              <label key={flag.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean((editing as unknown as Record<string, unknown>)[flag.key])}
                  onChange={(e) =>
                    setEditing({ ...editing, [flag.key]: e.target.checked } as Product)
                  }
                />
                <span>{flag.label}</span>
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={saving || uploading}
            className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : t.common.saveChanges}
          </button>
        </form>
      )}

      {/* Products Table */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--dhr-surface)] text-[var(--dhr-muted)]">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Price</th>
              <th className="p-3">Stock</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">{t.common.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--dhr-border)]">
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-[var(--dhr-surface)]/35">
                <td className="p-3 flex items-center gap-2.5 min-w-[200px]">
                  <img
                    src={p.images[0]}
                    alt={p.nameEn}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-lg object-cover bg-[var(--dhr-surface)] shrink-0"
                  />
                  <div>
                    <div className="font-semibold">{lang === 'bn' ? p.nameBn : p.nameEn}</div>
                    <div className="text-[11px] text-[var(--dhr-muted)]">
                      {p.categoryEn} {p.isDemo ? '· Demo' : ''}
                    </div>
                  </div>
                </td>
                <td className="p-3 font-mono-tabular">{p.sku}</td>
                <td className="p-3 tabular-nums font-semibold">
                  ৳{(p.discountPrice ?? p.price).toLocaleString()}
                </td>
                <td className="p-3 tabular-nums">{p.totalStock}</td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={() =>
                      saveProductAdmin({ ...p, isPublished: !p.isPublished }, false)
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      p.isPublished ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {p.isPublished ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    <span>{p.isPublished ? t.common.published : t.common.draft}</span>
                  </button>
                </td>
                <td className="p-3 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNew(false);
                      setEditing(p);
                    }}
                    className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
                    aria-label="Edit product"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(p)}
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                    aria-label="Delete product"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <BoxDelAnim className="w-10 h-10" triggerKey={1} forcePlay label="Confirm delete product" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-base">Delete {deleteTarget.nameEn}?</h3>
                <p className="text-xs text-[var(--dhr-muted)]">{t.common.confirmDelete}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteProductAdmin(deleteTarget.id);
                  setDeleteTarget(null);
                  showToast('Product deleted', 'info');
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmClearDemo && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <BoxDelAnim className="w-10 h-10" triggerKey={1} forcePlay label="Clear demo products" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-base">
                  Clear {demoProducts.length} Demo Product(s)?
                </h3>
                <p className="text-xs text-[var(--dhr-muted)]">
                  Removes all demo-marked products permanently from Firestore.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearDemo(false)}
                className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteProductsBulkAdmin(demoProducts.map((p) => p.id));
                  setConfirmClearDemo(false);
                  showToast(`Removed ${demoProducts.length} demo product(s)`, 'info');
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminCategoriesPanel: React.FC = () => {
  const { categories, showToast } = useStore();
  const [nameEn, setNameEn] = useState('');
  const [nameBn, setNameBn] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim() || !nameBn.trim()) return;
    const cat: Category = {
      id: `cat-${Date.now()}`,
      nameEn: nameEn.trim(),
      nameBn: nameBn.trim(),
      slug: nameEn.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      order: categories.length + 1,
      isActive: true,
    };
    await saveCategoryAdmin(cat);
    setNameEn('');
    setNameBn('');
    showToast('Category saved', 'success');
  };

  return (
    <div className="space-y-5">
      <h2 className="font-display text-xl font-bold">Category Management</h2>
      <form
        onSubmit={handleAdd}
        className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        <input
          required
          value={nameEn}
          onChange={(e) => setNameEn(e.target.value)}
          placeholder="Category Name (English)"
          className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
        />
        <input
          required
          value={nameBn}
          onChange={(e) => setNameBn(e.target.value)}
          placeholder="ক্যাটাগরির নাম (বাংলা)"
          className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
        />
        <button
          type="submit"
          className="h-10 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
        >
          Add Category
        </button>
      </form>

      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl divide-y divide-[var(--dhr-border)]">
        {categories.map((cat) => (
          <div key={cat.id} className="p-3.5 flex items-center justify-between gap-3 text-sm">
            <div>
              <span className="font-semibold">{cat.nameEn}</span> ·{' '}
              <span className="text-[var(--dhr-muted)]">{cat.nameBn}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => saveCategoryAdmin({ ...cat, isActive: !cat.isActive })}
                className="px-2.5 py-1 rounded-lg bg-[var(--dhr-surface)] text-xs font-semibold cursor-pointer"
              >
                {cat.isActive ? 'Active' : 'Disabled'}
              </button>
              <button
                type="button"
                onClick={() => deleteCategoryAdmin(cat.id)}
                className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminBannersPanel: React.FC = () => {
  const { banners, showToast } = useStore();
  const [editing, setEditing] = useState<Banner | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await saveBannerAdmin(editing);
    setEditing(null);
    showToast('Banner saved', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">Hero Banner Management</h2>
        <button
          type="button"
          onClick={() =>
            setEditing({
              id: `ban-${Date.now()}`,
              titleEn: '',
              titleBn: '',
              subtitleEn: '',
              subtitleBn: '',
              ctaTextEn: 'Shop Now',
              ctaTextBn: 'এখনই কিনুন',
              ctaLink: '/shop',
              image: '/src/assets/images/hero_winter_editorial_1795759784860.jpg',
              order: banners.length + 1,
              isActive: true,
            })
          }
          className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Slide</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              value={editing.titleEn}
              onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })}
              placeholder="Heading (English)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <input
              required
              value={editing.titleBn}
              onChange={(e) => setEditing({ ...editing, titleBn: e.target.value })}
              placeholder="শিরোনাম (বাংলা)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <input
              value={editing.subtitleEn}
              onChange={(e) => setEditing({ ...editing, subtitleEn: e.target.value })}
              placeholder="Subtitle (English)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <input
              value={editing.subtitleBn}
              onChange={(e) => setEditing({ ...editing, subtitleBn: e.target.value })}
              placeholder="উপ-শিরোনাম (বাংলা)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <input
              value={editing.ctaTextEn}
              onChange={(e) => setEditing({ ...editing, ctaTextEn: e.target.value })}
              placeholder="CTA Button (EN)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <input
              value={editing.ctaTextBn}
              onChange={(e) => setEditing({ ...editing, ctaTextBn: e.target.value })}
              placeholder="বাটন টেক্সট (বাংলা)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <input
              required
              value={editing.image}
              onChange={(e) => setEditing({ ...editing, image: e.target.value })}
              placeholder="Banner Image URL"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <input
              type="number"
              value={editing.order}
              onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) })}
              placeholder="Slide Order"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
            >
              Save Slide
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {banners.map((b) => (
          <div
            key={b.id}
            className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-hidden flex flex-col"
          >
            <img
              src={b.image}
              alt={b.titleEn}
              referrerPolicy="no-referrer"
              className="h-36 w-full object-cover bg-[var(--dhr-surface)]"
            />
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{b.titleEn}</div>
                <div className="text-xs text-[var(--dhr-muted)]">Order #{b.order}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => saveBannerAdmin({ ...b, isActive: !b.isActive })}
                  className="px-2.5 py-1 rounded-lg bg-[var(--dhr-surface)] text-xs font-semibold cursor-pointer"
                >
                  {b.isActive ? 'Enabled' : 'Disabled'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(b)}
                  className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteBannerAdmin(b.id)}
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminCouponsPanel: React.FC = () => {
  const { coupons, showToast } = useStore();
  const [code, setCode] = useState('');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState(10);
  const [minOrder, setMinOrder] = useState(1000);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    const cpn: Coupon = {
      id: `cpn-${Date.now()}`,
      code: code.trim().toUpperCase(),
      type,
      value,
      minOrder,
      isActive: true,
    };
    await saveCouponAdmin(cpn);
    setCode('');
    showToast('Coupon created', 'success');
  };

  return (
    <div className="space-y-5">
      <h2 className="font-display text-xl font-bold">Discounts &amp; Coupons</h2>
      <form
        onSubmit={handleAdd}
        className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-5 gap-3"
      >
        <input
          required
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="CODE (e.g. EID20)"
          className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm uppercase font-mono-tabular"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as 'percent' | 'fixed')}
          className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
        >
          <option value="percent">Percent (%)</option>
          <option value="fixed">Fixed (৳)</option>
        </select>
        <input
          type="number"
          min={1}
          value={value}
          onChange={(e) => setValue(Number(e.target.value))}
          placeholder="Value"
          className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
        />
        <input
          type="number"
          min={0}
          value={minOrder}
          onChange={(e) => setMinOrder(Number(e.target.value))}
          placeholder="Min Order (৳)"
          className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
        />
        <button
          type="submit"
          className="h-10 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
        >
          Add Coupon
        </button>
      </form>

      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl divide-y divide-[var(--dhr-border)]">
        {coupons.map((c) => (
          <div key={c.id} className="p-3.5 flex items-center justify-between text-sm">
            <div>
              <span className="font-mono-tabular font-bold">{c.code}</span> ·{' '}
              <span>{c.type === 'percent' ? `${c.value}% OFF` : `৳${c.value} OFF`}</span> ·{' '}
              <span className="text-xs text-[var(--dhr-muted)]">Min ৳{c.minOrder}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => saveCouponAdmin({ ...c, isActive: !c.isActive })}
                className="px-2.5 py-1 rounded-lg bg-[var(--dhr-surface)] text-xs font-semibold cursor-pointer"
              >
                {c.isActive ? 'Active' : 'Paused'}
              </button>
              <button
                type="button"
                onClick={() => deleteCouponAdmin(c.id)}
                className="p-1.5 text-red-600 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminInventoryPanel: React.FC = () => {
  const { products, settings, showToast } = useStore();
  const threshold = settings.website.lowStockThreshold || 5;

  return (
    <div className="space-y-5">
      <h2 className="font-display text-xl font-bold">Inventory &amp; Low Stock Alerts</h2>
      <div className="space-y-3">
        {products.map((p) => {
          const isLow = p.totalStock <= threshold;
          return (
            <div
              key={p.id}
              className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <img
                  src={p.images[0]}
                  alt={p.nameEn}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-lg object-cover bg-[var(--dhr-surface)]"
                />
                <div>
                  <div className="text-sm font-semibold flex items-center gap-2">
                    <span>{p.nameEn}</span>
                    {isLow && (
                      <span className="inline-flex items-center gap-1 text-xs text-amber-700 font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5" /> Low Stock
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[var(--dhr-muted)] font-mono-tabular">
                    {p.sku} · Total: {p.totalStock} units
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  const boosted: Record<string, number> = {};
                  Object.keys(p.variantStock || {}).forEach((k) => {
                    boosted[k] = (p.variantStock[k] || 0) + 5;
                  });
                  const total = Object.values(boosted).reduce((s, n) => s + n, 0);
                  await saveProductAdmin({ ...p, variantStock: boosted, totalStock: total }, false);
                  showToast(`Restocked +5 per variant for ${p.sku}`, 'success');
                }}
                className="px-3.5 py-2 rounded-xl bg-[var(--dhr-surface)] text-xs font-semibold hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] transition-colors cursor-pointer"
              >
                +5 Quick Restock
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AdminReviewsPanel: React.FC = () => {
  const { reviews, showToast, lang } = useStore();
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Reviews &amp; Ratings Moderation</h2>
        {reviews.length > 0 && (
          confirmClearAll ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await deleteReviewsBulkAdmin(reviews.map((r) => r.id));
                  setConfirmClearAll(false);
                  showToast(
                    lang === 'bn' ? 'সব রিভিউ ডিলিট করা হয়েছে' : 'Cleared all reviews',
                    'info'
                  );
                }}
                className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                {lang === 'bn' ? `নিশ্চিত ডিলিট (${reviews.length})` : `Confirm Clear (${reviews.length})`}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-3 py-1.5 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? `সব রিভিউ মুছুন (${reviews.length})` : `Clear All (${reviews.length})`}</span>
            </button>
          )
        )}
      </div>
      {reviews.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-sm text-[var(--dhr-muted)]">
          No customer reviews submitted in Firestore yet.
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-start justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span>{r.authorName}</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-500 text-xs">
                    <Star className="w-3.5 h-3.5 fill-current" /> {r.rating}
                  </span>
                </div>
                <p className="text-xs text-[var(--dhr-muted)]">{r.comment}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await moderateReviewAdmin({ ...r, isApproved: !r.isApproved });
                    showToast('Review status updated', 'success');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3 h-3" />
                  <span>{r.isApproved ? 'Approved' : 'Hidden'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteReviewAdmin(r.id)}
                  aria-label="Delete review"
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
