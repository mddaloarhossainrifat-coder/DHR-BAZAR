import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Monitor,
  Plus,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  aspectRatioToCss,
  BANNER_ASPECT_RATIO_OPTIONS,
  BANNER_FALLBACK_IMAGE,
  BANNER_POSITION_PRESETS,
  buildBannerOverlayGradient,
  isLightColorHex,
  isValidBannerImageUrl,
  normalizeBannerImageUrl,
} from '../../utils/heroBannerUtils';
import { broadcastCustomizationPublished } from '../../utils/customizationSync';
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
  slugifyText,
  submitProductReview,
  uploadProductMedia,
} from '../../services/firestoreService';
import { checkServerServiceHealth } from '../../services/aiService';
import { moveToRecycleBin } from '../../services/versionHistoryService';
import { Banner, Category, Coupon, Product, ProductAttribute } from '../../types';
import { BoxDelAnim } from '../../components/Animations';
import { ProductMediaUploader } from '../../components/admin/ProductMediaUploader';
import { DhrAiAssistantPanel } from '../../components/admin/DhrAiAssistantPanel';
import { ActionButtonLoader } from '../../components/BrandedLoader';

const PRODUCT_DRAFT_STORAGE_KEY = 'dhr_admin_product_draft_v1';

interface SavedProductDraft {
  editing: Product;
  tagsInput: string;
  isNew: boolean;
}

interface AdminProductsPanelProps {
  onDirtyChange?: (dirty: boolean) => void;
  createNewNonce?: number;
}

export const AdminProductsPanel: React.FC<AdminProductsPanelProps> = ({
  onDirtyChange,
  createNewNonce = 0,
}) => {
  const { lang, products, categories, showToast } = useStore();
  const t = useT(lang);

  const [editing, setEditing] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showAiHelper, setShowAiHelper] = useState(false);
  const [savedDraft, setSavedDraft] = useState<SavedProductDraft | null>(() => {
    try {
      const raw = localStorage.getItem(PRODUCT_DRAFT_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SavedProductDraft;
      return parsed?.editing ? parsed : null;
    } catch {
      return null;
    }
  });

  const [serviceHealth, setServiceHealth] = useState<{
    cloudinaryConfigured: boolean;
    cloudinaryReason?: string | null;
    geminiConfigured: boolean;
  } | null>(null);

  // Table Filters & Bulk Selection
  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Variant / Attribute Builder Inputs
  const [newSize, setNewSize] = useState('');
  const [newColorEn, setNewColorEn] = useState('');
  const [newColorBn, setNewColorBn] = useState('');
  const [newColorHex, setNewColorHex] = useState('#7A4E2D');
  const [attrNameEn, setAttrNameEn] = useState('');
  const [attrNameBn, setAttrNameBn] = useState('');
  const [attrValueEn, setAttrValueEn] = useState('');
  const [attrValueBn, setAttrValueBn] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  useEffect(() => {
    checkServerServiceHealth()
      .then(setServiceHealth)
      .catch(() => setServiceHealth({ cloudinaryConfigured: false, geminiConfigured: false }));
  }, []);

  useEffect(() => {
    onDirtyChange?.(Boolean(editing));
    if (editing) {
      try {
        localStorage.setItem(
          PRODUCT_DRAFT_STORAGE_KEY,
          JSON.stringify({ editing, tagsInput, isNew } satisfies SavedProductDraft)
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [editing, tagsInput, isNew, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  const clearProductDraftStorage = () => {
    try {
      localStorage.removeItem(PRODUCT_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setSavedDraft(null);
  };

  const demoProducts = products.filter((p) => p.isDemo);
  const parentCategories = useMemo(
    () => categories.filter((c) => !c.parentId).sort((a, b) => a.order - b.order),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (statusFilter === 'published' && !p.isPublished) return false;
      if (statusFilter === 'draft' && p.isPublished) return false;
      if (q) {
        return (
          p.nameEn.toLowerCase().includes(q) ||
          p.nameBn.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          p.categoryEn.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, searchTerm, catFilter, statusFilter]);

  const openEditor = (prod: Product, createNew: boolean) => {
    setIsNew(createNew);
    setShowAiHelper(false);
    setTagsInput((prod.tags || []).join(', '));
    setEditing({
      ...prod,
      slug: prod.slug || slugifyText(`${prod.nameEn}-${prod.sku || prod.id}`),
      images: prod.images?.length ? prod.images : [],
      videos: prod.videos || (prod.videoUrl ? [prod.videoUrl] : []),
      sizes: Array.isArray(prod.sizes) ? prod.sizes : [],
      colors: prod.colors?.length
        ? prod.colors
        : [{ nameEn: 'Default', nameBn: 'ডিফল্ট', hex: '#7A4E2D' }],
      attributes: prod.attributes || [],
      variantStock: prod.variantStock || {},
      variantPrices: prod.variantPrices || {},
    });
  };

  const startNewProduct = () => {
    const firstCat = parentCategories[0] || categories[0];
    openEditor(
      {
        id: `prod-${Date.now()}`,
        sku: `DHR-${Math.floor(100 + Math.random() * 900)}`,
        slug: '',
        nameEn: '',
        nameBn: '',
        shortDescriptionEn: '',
        shortDescriptionBn: '',
        descriptionEn: '',
        descriptionBn: '',
        seoTitle: '',
        seoDescription: '',
        categoryId: firstCat?.id || 'cat-electronics',
        categoryEn: firstCat?.nameEn || 'General',
        categoryBn: firstCat?.nameBn || 'সাধারণ',
        brand: 'DHR Bazar',
        material: '',
        tags: [],
        price: 2000,
        discountPrice: 1750,
        images: [],
        videoUrl: '',
        videos: [],
        sizes: [],
        colors: [{ nameEn: 'Default', nameBn: 'ডিফল্ট', hex: '#7A4E2D' }],
        attributes: [],
        variantStock: { Standard_Default: 15 },
        variantPrices: {},
        totalStock: 15,
        rating: 5,
        reviewCount: 0,
        isFeatured: true,
        isNewArrival: true,
        isBestSeller: false,
        isSpecialOffer: false,
        isPublished: true,
        isDemo: false,
      },
      true
    );
  };

  useEffect(() => {
    if (createNewNonce > 0) {
      startNewProduct();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createNewNonce]);

  const duplicateProduct = async (p: Product) => {
    const copyId = `prod-${Date.now()}`;
    const copySku = `${p.sku}-COPY-${Math.floor(10 + Math.random() * 89)}`;
    const duplicated: Product = {
      ...p,
      id: copyId,
      sku: copySku,
      nameEn: `${p.nameEn} (Copy)`,
      nameBn: `${p.nameBn} (কপি)`,
      isPublished: false,
      isDemo: false,
    };
    await saveProductAdmin(duplicated, true);
    showToast(
      lang === 'bn' ? 'পণ্যটি কপি করা হয়েছে (Draft)' : 'Product duplicated as draft',
      'success'
    );
  };

  const handleAddSize = () => {
    if (!editing || !newSize.trim()) return;
    const sz = newSize.trim();
    if (editing.sizes.includes(sz)) {
      setNewSize('');
      return;
    }
    const nextStock = { ...(editing.variantStock || {}) };
    editing.colors.forEach((c) => {
      const k = `${sz}_${c.nameEn}`;
      if (!(k in nextStock)) nextStock[k] = 5;
    });
    setEditing({ ...editing, sizes: [...editing.sizes, sz], variantStock: nextStock });
    setNewSize('');
  };

  const handleRemoveSize = (sz: string) => {
    if (!editing) return;
    setEditing({ ...editing, sizes: editing.sizes.filter((s) => s !== sz) });
  };

  const applySizePreset = (sizesPreset: string[]) => {
    if (!editing) return;
    const effective = sizesPreset.length > 0 ? sizesPreset : ['Standard'];
    const nextStock = { ...(editing.variantStock || {}) };
    effective.forEach((sz) => {
      editing.colors.forEach((c) => {
        const k = `${sz}_${c.nameEn}`;
        if (!(k in nextStock)) nextStock[k] = 5;
      });
    });
    setEditing({ ...editing, sizes: sizesPreset, variantStock: nextStock });
  };

  const handleAddColor = () => {
    if (!editing || !newColorEn.trim()) return;
    const colEn = newColorEn.trim();
    const colBn = newColorBn.trim() || colEn;
    if (editing.colors.some((c) => c.nameEn.toLowerCase() === colEn.toLowerCase())) {
      setNewColorEn('');
      setNewColorBn('');
      return;
    }
    const nextStock = { ...(editing.variantStock || {}) };
    const effectiveSizes = editing.sizes.length > 0 ? editing.sizes : ['Standard'];
    effectiveSizes.forEach((sz) => {
      const k = `${sz}_${colEn}`;
      if (!(k in nextStock)) nextStock[k] = 5;
    });
    setEditing({
      ...editing,
      colors: [...editing.colors, { nameEn: colEn, nameBn: colBn, hex: newColorHex }],
      variantStock: nextStock,
    });
    setNewColorEn('');
    setNewColorBn('');
  };

  const handleRemoveColor = (nameEn: string) => {
    if (!editing || editing.colors.length <= 1) return;
    setEditing({
      ...editing,
      colors: editing.colors.filter((c) => c.nameEn !== nameEn),
    });
  };

  const handleAddAttribute = () => {
    if (!editing || !attrNameEn.trim() || !attrValueEn.trim()) return;
    const attr: ProductAttribute = {
      nameEn: attrNameEn.trim(),
      nameBn: attrNameBn.trim() || attrNameEn.trim(),
      valueEn: attrValueEn.trim(),
      valueBn: attrValueBn.trim() || attrValueEn.trim(),
    };
    setEditing({
      ...editing,
      attributes: [...(editing.attributes || []), attr],
    });
    setAttrNameEn('');
    setAttrNameBn('');
    setAttrValueEn('');
    setAttrValueBn('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || saving) return;
    if (editing.images.length === 0) {
      showToast(
        lang === 'bn'
          ? 'কমপক্ষে একটি প্রোডাক্ট ছবি আপলোড করুন বা URL দিন।'
          : 'Please upload or add at least one product image.',
        'error'
      );
      return;
    }
    setSaving(true);
    try {
      const cat = categories.find((c) => c.id === editing.categoryId);
      const subCat = editing.subcategoryId
        ? categories.find((c) => c.id === editing.subcategoryId)
        : undefined;

      const validVariantStock: Record<string, number> = {};
      const validVariantPrices: Record<string, number> = {};
      const effectiveSizes = editing.sizes.length > 0 ? editing.sizes : ['Standard'];
      effectiveSizes.forEach((sz) => {
        editing.colors.forEach((col) => {
          const k = `${sz}_${col.nameEn}`;
          validVariantStock[k] = Math.max(0, Number(editing.variantStock?.[k] ?? 0));
          const vp = editing.variantPrices?.[k];
          if (typeof vp === 'number' && vp > 0) {
            validVariantPrices[k] = vp;
          }
        });
      });

      const total = Object.values(validVariantStock).reduce((s, n) => s + Number(n || 0), 0);
      const parsedTags = tagsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);

      const cleanVideos = Array.from(
        new Set([...(editing.videoUrl ? [editing.videoUrl] : []), ...(editing.videos || [])].filter(Boolean))
      );

      const payload: Product = {
        ...editing,
        slug:
          slugifyText(editing.slug || `${editing.nameEn}-${editing.sku || editing.id}`) ||
          editing.id,
        categoryEn: cat?.nameEn || editing.categoryEn,
        categoryBn: cat?.nameBn || editing.categoryBn,
        subcategoryId: subCat?.id || editing.subcategoryId || '',
        subcategoryEn: subCat?.nameEn || editing.subcategoryEn || '',
        subcategoryBn: subCat?.nameBn || editing.subcategoryBn || '',
        tags: parsedTags,
        videos: cleanVideos,
        videoUrl: editing.videoUrl || cleanVideos[0] || '',
        variantStock: validVariantStock,
        variantPrices: validVariantPrices,
        totalStock: total,
      };
      await saveProductAdmin(payload, isNew);
      clearProductDraftStorage();
      showToast(
        lang === 'bn' ? 'পণ্য সফলভাবে সংরক্ষিত হয়েছে' : 'Product saved to Firestore',
        'success'
      );
      setEditing(null);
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

  const handleBulkTogglePublish = async (publish: boolean) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const targets = products.filter((p) => selectedIds.includes(p.id));
      for (const p of targets) {
        await saveProductAdmin({ ...p, isPublished: publish }, false);
      }
      showToast(
        `${publish ? 'Published' : 'Unpublished'} ${targets.length} product(s)`,
        'success'
      );
      setSelectedIds([]);
    } finally {
      setBulkBusy(false);
    }
  };

  const subcategoriesForEditing = editing
    ? categories.filter((c) => c.parentId === editing.categoryId)
    : [];

  const allFilteredSelected =
    filteredProducts.length > 0 && filteredProducts.every((p) => selectedIds.includes(p.id));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">{t.admin.modules.products}</h2>
          <p className="text-xs text-[var(--dhr-muted)]">
            {products.length} total · {products.filter((p) => p.isPublished).length} published
          </p>
        </div>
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

      {/* Unsaved Product Draft Banner */}
      {!editing && savedDraft && (
        <div className="p-3.5 rounded-2xl bg-[var(--dhr-surface)] border border-[var(--dhr-accent)]/40 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="font-bold">Unsaved product draft recovered:</span>{' '}
            <span>{savedDraft.editing.nameEn || savedDraft.editing.sku || 'Untitled Product'}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsNew(savedDraft.isNew);
                setTagsInput(savedDraft.tagsInput || '');
                setEditing(savedDraft.editing);
              }}
              className="px-3 py-1.5 rounded-lg bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] font-semibold cursor-pointer"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={clearProductDraftStorage}
              className="px-3 py-1.5 rounded-lg border border-[var(--dhr-border)] text-[var(--dhr-muted)] font-semibold cursor-pointer"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Product Form */}
      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dhr-border)] pb-3">
            <h3 className="font-semibold text-base">
              {isNew ? 'Create New Product' : `Edit Product: ${editing.nameEn || editing.sku}`}
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAiHelper((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  showAiHelper
                    ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                    : 'bg-[var(--dhr-surface)] text-[var(--dhr-accent)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {showAiHelper
                    ? 'Hide AI Assistant'
                    : lang === 'bn'
                    ? 'DHR AI দিয়ে বর্ণনা লিখুন'
                    : 'AI Generate Descriptions'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearProductDraftStorage();
                  setEditing(null);
                }}
                className="px-3 py-1.5 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold text-[var(--dhr-muted)] cursor-pointer"
              >
                {t.common.cancel}
              </button>
            </div>
          </div>

          {showAiHelper && (
            <DhrAiAssistantPanel
              compact
              lang={lang}
              categories={categories}
              geminiConfigured={serviceHealth?.geminiConfigured ?? null}
              initialProductContext={{
                nameEn: editing.nameEn,
                nameBn: editing.nameBn,
                category: editing.categoryEn,
                brand: editing.brand || 'DHR Bazar',
                price: editing.discountPrice ?? editing.price,
                color: editing.colors.map((c) => c.nameEn).join(', '),
                material: editing.material || '',
                sizes: editing.sizes.join(', '),
              }}
              onUseProductDescription={(ai) => {
                setEditing((prev) =>
                  prev
                    ? {
                        ...prev,
                        nameEn: ai.nameEn || prev.nameEn,
                        nameBn: ai.nameBn || prev.nameBn,
                        shortDescriptionEn: ai.shortDescriptionEn || prev.shortDescriptionEn,
                        shortDescriptionBn: ai.shortDescriptionBn || prev.shortDescriptionBn,
                        descriptionEn: ai.descriptionEn || prev.descriptionEn,
                        descriptionBn: ai.descriptionBn || prev.descriptionBn,
                        seoTitle: ai.seoTitle || prev.seoTitle,
                        seoDescription: ai.seoDescription || prev.seoDescription,
                        tags: ai.tags?.length ? ai.tags : prev.tags,
                      }
                    : prev
                );
                if (ai.tags?.length) {
                  setTagsInput(ai.tags.join(', '));
                }
              }}
              showToast={showToast}
            />
          )}

          {/* Core Identity */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">SKU *</label>
              <input
                required
                value={editing.sku}
                onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Name (English) *</label>
              <input
                required
                value={editing.nameEn}
                onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })}
                placeholder="e.g. Wireless ANC Earbuds / Cotton Polo Shirt"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Name (Bengali) *</label>
              <input
                required
                value={editing.nameBn}
                onChange={(e) => setEditing({ ...editing, nameBn: e.target.value })}
                placeholder="যেমন: ওয়্যারলেস ইয়ারবাডস বা প্রিমিয়াম টি-শার্ট"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
          </div>

          {/* Categories, Brand & Material */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select
                value={editing.categoryId}
                onChange={(e) =>
                  setEditing({ ...editing, categoryId: e.target.value, subcategoryId: '' })
                }
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              >
                {(parentCategories.length > 0 ? parentCategories : categories).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameEn} / {c.nameBn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Subcategory (Optional)</label>
              <select
                value={editing.subcategoryId || ''}
                onChange={(e) => setEditing({ ...editing, subcategoryId: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              >
                <option value="">— None —</option>
                {subcategoriesForEditing.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.nameEn} / {sc.nameBn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Brand</label>
              <input
                value={editing.brand || ''}
                onChange={(e) => setEditing({ ...editing, brand: e.target.value })}
                placeholder="DHR Bazar"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Material / Specification</label>
              <input
                value={editing.material || ''}
                onChange={(e) => setEditing({ ...editing, material: e.target.value })}
                placeholder="e.g. Aluminum Alloy / 100% Cotton / Bluetooth 5.3"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
          </div>

          {/* Pricing & Tags */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Regular Price (৳) *</label>
              <input
                type="number"
                required
                min={0}
                value={editing.price}
                onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Discount Price (৳)</label>
              <input
                type="number"
                min={0}
                value={editing.discountPrice ?? editing.price}
                onChange={(e) => setEditing({ ...editing, discountPrice: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tags (comma separated)</label>
              <input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="electronics, fashion, gadget, gift, dhaka"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
          </div>

          {/* Short & Full Descriptions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Short Description (English)</label>
              <input
                value={editing.shortDescriptionEn || ''}
                onChange={(e) => setEditing({ ...editing, shortDescriptionEn: e.target.value })}
                placeholder="Brief 1-sentence hook..."
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">সংক্ষিপ্ত বর্ণনা (বাংলা)</label>
              <input
                value={editing.shortDescriptionBn || ''}
                onChange={(e) => setEditing({ ...editing, shortDescriptionBn: e.target.value })}
                placeholder="১ লাইনের আকর্ষণীয় বর্ণনা..."
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Full Description (English)</label>
              <textarea
                rows={3}
                value={editing.descriptionEn}
                onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })}
                className="w-full p-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">পূর্ণাঙ্গ বর্ণনা (বাংলা)</label>
              <textarea
                rows={3}
                value={editing.descriptionBn}
                onChange={(e) => setEditing({ ...editing, descriptionBn: e.target.value })}
                className="w-full p-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
          </div>

          {/* SEO Meta & URL Slug */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold">URL Slug</label>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      slug: slugifyText(`${editing.nameEn || 'product'}-${editing.sku || ''}`),
                    })
                  }
                  className="text-[11px] font-semibold text-[var(--dhr-accent)] hover:underline cursor-pointer"
                >
                  Auto-generate
                </button>
              </div>
              <input
                value={editing.slug || ''}
                onChange={(e) => setEditing({ ...editing, slug: slugifyText(e.target.value) })}
                placeholder="product-url-slug"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">SEO Meta Title</label>
              <input
                value={editing.seoTitle || ''}
                onChange={(e) => setEditing({ ...editing, seoTitle: e.target.value })}
                placeholder="SEO title for search engines"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">SEO Meta Description</label>
              <input
                value={editing.seoDescription || ''}
                onChange={(e) => setEditing({ ...editing, seoDescription: e.target.value })}
                placeholder="SEO meta summary (140-160 chars)"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
              />
            </div>
          </div>

          {/* Cloudinary Multi-Image & Video Gallery Uploader */}
          <ProductMediaUploader
            lang={lang}
            images={editing.images}
            onImagesChange={(nextImages) =>
              setEditing((prev) => (prev ? { ...prev, images: nextImages } : prev))
            }
            videos={editing.videos || []}
            onVideosChange={(nextVideos) =>
              setEditing((prev) => (prev ? { ...prev, videos: nextVideos } : prev))
            }
            primaryVideoUrl={editing.videoUrl || ''}
            onPrimaryVideoUrlChange={(url) =>
              setEditing((prev) => (prev ? { ...prev, videoUrl: url } : prev))
            }
            cloudinaryConfigured={serviceHealth?.cloudinaryConfigured ?? null}
            cloudinaryReason={serviceHealth?.cloudinaryReason ?? null}
          />

          {/* Custom Sizes & Colors Managers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-[var(--dhr-surface)]/50 border border-[var(--dhr-border)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold">Sizes (Optional — 0 sizes for Gadgets/Universal)</div>
                <div className="flex flex-wrap gap-1 text-[10px]">
                  <button
                    type="button"
                    onClick={() => applySizePreset([])}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      editing.sizes.length === 0
                        ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] border-transparent'
                        : 'border-[var(--dhr-border)] bg-[var(--dhr-card)]'
                    }`}
                  >
                    No Sizes (Universal)
                  </button>
                  <button
                    type="button"
                    onClick={() => applySizePreset(['S', 'M', 'L', 'XL', 'XXL'])}
                    className="px-2 py-0.5 rounded border border-[var(--dhr-border)] bg-[var(--dhr-card)] cursor-pointer hover:border-[var(--dhr-accent)]"
                  >
                    Apparel (S–XXL)
                  </button>
                  <button
                    type="button"
                    onClick={() => applySizePreset(['38', '40', '42', '44'])}
                    className="px-2 py-0.5 rounded border border-[var(--dhr-border)] bg-[var(--dhr-card)] cursor-pointer hover:border-[var(--dhr-accent)]"
                  >
                    Numeric (38–44)
                  </button>
                </div>
              </div>
              {editing.sizes.length === 0 ? (
                <div className="text-[11px] text-[var(--dhr-muted)] bg-[var(--dhr-card)]/70 px-2.5 py-2 rounded-lg border border-dashed border-[var(--dhr-border)]">
                  One Size / Universal item — customer storefront hides the size selector automatically.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {editing.sizes.map((sz) => (
                    <span
                      key={sz}
                      className="pl-2.5 pr-1 py-1 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <span>{sz}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSize(sz)}
                        className="p-0.5 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  value={newSize}
                  onChange={(e) => setNewSize(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSize();
                    }
                  }}
                  placeholder="Add size or option (e.g. XL, 128GB, 42)"
                  className="flex-1 h-9 px-3 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddSize}
                  className="px-3 h-9 rounded-lg bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold cursor-pointer"
                >
                  + Add Size
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--dhr-surface)]/50 border border-[var(--dhr-border)] space-y-2.5">
              <div className="text-xs font-semibold">Colors (Customisable)</div>
              <div className="flex flex-wrap gap-1.5">
                {editing.colors.map((col) => (
                  <span
                    key={col.nameEn}
                    className="pl-2 pr-1 py-1 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/20"
                      style={{ backgroundColor: col.hex }}
                    />
                    <span>
                      {col.nameEn} · {col.nameBn}
                    </span>
                    {editing.colors.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveColor(col.nameEn)}
                        className="p-0.5 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  value={newColorEn}
                  onChange={(e) => setNewColorEn(e.target.value)}
                  placeholder="Color EN"
                  className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
                <input
                  value={newColorBn}
                  onChange={(e) => setNewColorBn(e.target.value)}
                  placeholder="রং বাংলা"
                  className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={newColorHex}
                    onChange={(e) => setNewColorHex(e.target.value)}
                    className="w-9 h-9 rounded border border-[var(--dhr-border)] cursor-pointer"
                  />
                  <span className="text-[11px] font-mono-tabular text-[var(--dhr-muted)]">
                    {newColorHex}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAddColor}
                  className="h-9 px-3 rounded-lg bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold cursor-pointer"
                >
                  + Add Color
                </button>
              </div>
            </div>
          </div>

          {/* Size x Color Variant Stock & Optional Variant-Specific Price Matrix */}
          <div className="space-y-2.5 p-3.5 rounded-xl bg-[var(--dhr-surface)]/60 border border-[var(--dhr-border)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold">
                {editing.sizes.length > 0
                  ? 'Size × Color Stock & Optional Variant Price (৳)'
                  : 'Stock & Optional Color/Variant Price (৳)'}
              </div>
              <span className="text-[11px] text-[var(--dhr-muted)]">
                Leave variant price blank/0 to use main product price.
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {(editing.sizes.length > 0 ? editing.sizes : ['Standard']).map((sz) =>
                editing.colors.map((col) => {
                  const k = `${sz}_${col.nameEn}`;
                  return (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-2 bg-[var(--dhr-card)] p-2 rounded-lg border border-[var(--dhr-border)] text-xs"
                    >
                      <span className="truncate font-medium flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                          style={{ backgroundColor: col.hex }}
                        />
                        <span className="truncate">
                          {editing.sizes.length === 0 ? 'Default' : sz} / {col.nameEn}
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <label className="text-[10px] text-[var(--dhr-muted)]">Qty</label>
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
                          className="w-14 h-7 px-1 rounded border border-[var(--dhr-border)] text-center tabular-nums"
                        />
                        <label className="text-[10px] text-[var(--dhr-muted)]">৳</label>
                        <input
                          type="number"
                          min={0}
                          placeholder="Auto"
                          value={editing.variantPrices?.[k] || ''}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            const nextPrices = { ...(editing.variantPrices || {}) };
                            if (val > 0) {
                              nextPrices[k] = val;
                            } else {
                              delete nextPrices[k];
                            }
                            setEditing({ ...editing, variantPrices: nextPrices });
                          }}
                          className="w-16 h-7 px-1 rounded border border-[var(--dhr-border)] text-center tabular-nums"
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Custom Attributes */}
          <div className="p-3.5 rounded-xl bg-[var(--dhr-surface)]/40 border border-[var(--dhr-border)] space-y-2.5">
            <div className="text-xs font-semibold">Custom Product Attributes (Optional)</div>
            {(editing.attributes || []).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {(editing.attributes || []).map((attr, idx) => (
                  <span
                    key={`${attr.nameEn}-${idx}`}
                    className="pl-2.5 pr-1.5 py-1 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs inline-flex items-center gap-1.5"
                  >
                    <strong>{attr.nameEn}:</strong> {attr.valueEn}
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          attributes: (editing.attributes || []).filter((_, i) => i !== idx),
                        })
                      }
                      className="text-red-600 hover:bg-red-50 p-0.5 rounded cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <input
                value={attrNameEn}
                onChange={(e) => setAttrNameEn(e.target.value)}
                placeholder="Label (e.g. Fit)"
                className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
              />
              <input
                value={attrValueEn}
                onChange={(e) => setAttrValueEn(e.target.value)}
                placeholder="Value (e.g. Relaxed)"
                className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
              />
              <input
                value={attrNameBn}
                onChange={(e) => setAttrNameBn(e.target.value)}
                placeholder="লেবেল (বাংলা)"
                className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
              />
              <input
                value={attrValueBn}
                onChange={(e) => setAttrValueBn(e.target.value)}
                placeholder="মান (বাংলা)"
                className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
              />
              <button
                type="button"
                onClick={handleAddAttribute}
                className="h-9 px-3 rounded-lg bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-xs font-semibold hover:bg-[var(--dhr-ink)] hover:text-[var(--dhr-canvas)] transition cursor-pointer"
              >
                + Add Attribute
              </button>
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

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {saving ? <ActionButtonLoader inverted label="Saving..." /> : t.common.saveChanges}
            </button>
            <button
              type="button"
              onClick={() => {
                clearProductDraftStorage();
                setEditing(null);
              }}
              className="px-4 py-2.5 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
            >
              {t.common.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Search, Filters & Bulk Actions Bar */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-[var(--dhr-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, SKU, brand..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-medium"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameEn}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
            className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Hidden / Draft</option>
          </select>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--dhr-accent)]">
              {selectedIds.length} selected
            </span>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkTogglePublish(true)}
              className="h-8 px-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold cursor-pointer"
            >
              Publish
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkTogglePublish(false)}
              className="h-8 px-2.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold cursor-pointer"
            >
              Set Draft
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => setConfirmBulkDelete(true)}
              className="h-8 px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-semibold cursor-pointer"
            >
              Delete Selected
            </button>
          </div>
        )}
      </div>

      {/* Products Table */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--dhr-surface)] text-[var(--dhr-muted)]">
            <tr>
              <th className="p-3 w-8">
                <input
                  type="checkbox"
                  aria-label="Select all filtered products"
                  checked={allFilteredSelected}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedIds(filteredProducts.map((p) => p.id));
                    } else {
                      setSelectedIds([]);
                    }
                  }}
                />
              </th>
              <th className="p-3">Product</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Price</th>
              <th className="p-3">Stock</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">{t.common.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--dhr-border)]">
            {filteredProducts.map((p) => {
              const checked = selectedIds.includes(p.id);
              return (
                <tr key={p.id} className="hover:bg-[var(--dhr-surface)]/35">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked
                            ? [...prev, p.id]
                            : prev.filter((id) => id !== p.id)
                        )
                      }
                    />
                  </td>
                  <td className="p-3 flex items-center gap-2.5 min-w-[200px]">
                    <img
                      src={p.images[0] || '/src/assets/images/product_parka_jacket_1795759784851.jpg'}
                      alt={p.nameEn}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover bg-[var(--dhr-surface)] shrink-0"
                    />
                    <div>
                      <div className="font-semibold">{lang === 'bn' ? p.nameBn : p.nameEn}</div>
                      <div className="text-[11px] text-[var(--dhr-muted)]">
                        {p.categoryEn}
                        {p.subcategoryEn ? ` › ${p.subcategoryEn}` : ''}
                        {p.images.length > 1 ? ` · ${p.images.length} imgs` : ''}
                        {p.isDemo ? ' · Demo' : ''}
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
                        p.isPublished
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {p.isPublished ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      <span>{p.isPublished ? t.common.published : t.common.draft}</span>
                    </button>
                  </td>
                  <td className="p-3 text-right space-x-1 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditor(p, false)}
                      className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
                      title="Edit product"
                      aria-label="Edit product"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateProduct(p)}
                      className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
                      title="Duplicate product"
                      aria-label="Duplicate product"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Delete product"
                      aria-label="Delete product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
            {filteredProducts.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-[var(--dhr-muted)]">
                  No products match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Single Delete Confirm */}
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

      {/* Bulk Delete Confirm */}
      {confirmBulkDelete && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <BoxDelAnim className="w-10 h-10" triggerKey={1} forcePlay label="Confirm bulk delete" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-base">
                  Delete {selectedIds.length} Selected Product(s)?
                </h3>
                <p className="text-xs text-[var(--dhr-muted)]">{t.common.confirmDelete}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(false)}
                className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteProductsBulkAdmin(selectedIds);
                  showToast(`Deleted ${selectedIds.length} product(s)`, 'info');
                  setSelectedIds([]);
                  setConfirmBulkDelete(false);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear Demo Confirm */}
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
  const { categories, adminAccount, showToast } = useStore();
  const [editing, setEditing] = useState<Category | null>(null);
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.order - b.order),
    [categories]
  );

  const parentCategories = useMemo(
    () => sortedCategories.filter((c) => !c.parentId),
    [sortedCategories]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedCategories;
    return sortedCategories.filter(
      (c) => c.nameEn.toLowerCase().includes(q) || c.nameBn.toLowerCase().includes(q)
    );
  }, [sortedCategories, search]);

  const startNew = () => {
    setEditing({
      id: `cat-${Date.now()}`,
      nameEn: '',
      nameBn: '',
      slug: '',
      image: '',
      parentId: '',
      descriptionEn: '',
      descriptionBn: '',
      isFeatured: false,
      order: categories.length + 1,
      isActive: true,
    });
  };

  const handleImageUpload = async (file?: File) => {
    if (!file || !editing) return;
    setUploading(true);
    try {
      const url = await uploadProductMedia(file, 'categories');
      setEditing((prev) => (prev ? { ...prev, image: url } : prev));
      showToast('Category image uploaded to Cloudinary!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.nameEn.trim() || !editing.nameBn.trim()) return;
    const payload: Category = {
      ...editing,
      nameEn: editing.nameEn.trim(),
      nameBn: editing.nameBn.trim(),
      slug:
        editing.slug?.trim() ||
        editing.nameEn
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-'),
      parentId: editing.parentId || '',
    };
    await saveCategoryAdmin(payload);
    setEditing(null);
    showToast('Category saved', 'success');
  };

  const moveOrder = async (cat: Category, delta: -1 | 1) => {
    const idx = sortedCategories.findIndex((c) => c.id === cat.id);
    const swapIdx = idx + delta;
    if (swapIdx < 0 || swapIdx >= sortedCategories.length) return;
    const target = sortedCategories[swapIdx];
    await saveCategoryAdmin({ ...cat, order: target.order });
    await saveCategoryAdmin({ ...target, order: cat.order });
    showToast('Category order updated', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">
          Category &amp; Subcategory Management
        </h2>
        <button
          type="button"
          onClick={startNew}
          className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category / Subcategory</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm">
              {categories.some((c) => c.id === editing.id)
                ? `Edit: ${editing.nameEn}`
                : 'New Category / Subcategory'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-[var(--dhr-muted)] underline cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              value={editing.nameEn}
              onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })}
              placeholder="Name (English)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
            <input
              required
              value={editing.nameBn}
              onChange={(e) => setEditing({ ...editing, nameBn: e.target.value })}
              placeholder="নাম (বাংলা)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
            <select
              value={editing.parentId || ''}
              onChange={(e) => setEditing({ ...editing, parentId: e.target.value })}
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            >
              <option value="">Main Category (Top-Level)</option>
              {parentCategories
                .filter((p) => p.id !== editing.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    Subcategory of: {p.nameEn}
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              value={editing.descriptionEn || ''}
              onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })}
              placeholder="Short description (English, optional)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
            />
            <input
              value={editing.descriptionBn || ''}
              onChange={(e) => setEditing({ ...editing, descriptionBn: e.target.value })}
              placeholder="সংক্ষিপ্ত বিবরণ (বাংলা, ঐচ্ছিক)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {editing.image && (
              <img
                src={editing.image}
                alt={editing.nameEn}
                className="w-12 h-12 rounded-xl object-cover border border-[var(--dhr-border)]"
              />
            )}
            <label className="px-3 py-2 rounded-xl bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)]">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload Image (Cloudinary)'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                onChange={(e) => {
                  void handleImageUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
            <input
              value={editing.image || ''}
              onChange={(e) => setEditing({ ...editing, image: e.target.value })}
              placeholder="Or paste Category Image URL"
              className="flex-1 min-w-[200px] h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs font-medium">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.isActive}
                  onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                />
                <span>Active</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isFeatured)}
                  onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })}
                />
                <span>Featured</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={uploading}
              className="px-5 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
            >
              Save Category
            </button>
          </div>
        </form>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="w-3.5 h-3.5 text-[var(--dhr-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search categories..."
          className="w-full h-9 pl-8 pr-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
        />
      </div>

      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl divide-y divide-[var(--dhr-border)]">
        {filtered.map((cat) => {
          const parent = cat.parentId
            ? categories.find((p) => p.id === cat.parentId)
            : null;
          return (
            <div
              key={cat.id}
              className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
            >
              <div className="flex items-center gap-3">
                {cat.image ? (
                  <img
                    src={cat.image}
                    alt={cat.nameEn}
                    className="w-10 h-10 rounded-lg object-cover bg-[var(--dhr-surface)] border border-[var(--dhr-border)]"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-[var(--dhr-surface)] flex items-center justify-center text-xs font-bold text-[var(--dhr-muted)]">
                    {cat.nameEn.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="font-semibold">
                    {parent ? (
                      <span className="text-[11px] font-normal text-[var(--dhr-muted)] mr-1.5">
                        {parent.nameEn} ›
                      </span>
                    ) : null}
                    {cat.nameEn} · <span className="text-[var(--dhr-muted)]">{cat.nameBn}</span>
                  </div>
                  <div className="text-[11px] text-[var(--dhr-muted)]">
                    Order #{cat.order}
                    {cat.isFeatured ? ' · Featured' : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => moveOrder(cat, -1)}
                  className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
                  title="Move up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveOrder(cat, 1)}
                  className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
                  title="Move down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => saveCategoryAdmin({ ...cat, isActive: !cat.isActive })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    cat.isActive
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-[var(--dhr-surface)] text-[var(--dhr-muted)]'
                  }`}
                >
                  {cat.isActive ? 'Active' : 'Disabled'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(cat)}
                  className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
                  title="Edit category"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await moveToRecycleBin({
                      itemType: 'category',
                      originalId: cat.id,
                      titleEn: cat.nameEn,
                      titleBn: cat.nameBn || cat.nameEn,
                      deletedBy: adminAccount?.name || 'Admin',
                      payload: cat as unknown as Record<string, unknown>,
                    });
                    await deleteCategoryAdmin(cat.id);
                    showToast('ক্যাটাগরি রিসাইকেল বিনে সরানো হয়েছে — চাইলে পুনরুদ্ধার করতে পারবেন', 'info');
                  }}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                  title="Delete category"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AdminBannersPanel: React.FC = () => {
  const { banners, adminAccount, showToast } = useStore();
  const [editing, setEditing] = useState<Banner | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<'desktop' | 'mobile' | null>(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  const handleBannerUpload = async (target: 'desktop' | 'mobile', file?: File) => {
    if (!file || !editing) return;
    setUploadingTarget(target);
    setUploadPct(0);
    try {
      const url = await uploadProductMedia(file, 'banners', (pct) => setUploadPct(pct));
      setEditing((prev) =>
        prev
          ? target === 'mobile'
            ? { ...prev, mobileImage: url }
            : { ...prev, image: url }
          : prev
      );
      showToast(
        target === 'mobile'
          ? 'Mobile banner image uploaded to Cloudinary!'
          : 'Desktop banner image uploaded to Cloudinary!',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Banner upload failed', 'error');
    } finally {
      setUploadingTarget(null);
      setUploadPct(0);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || savingBanner) return;
    const desktopClean = editing.image.trim();
    if (!isValidBannerImageUrl(desktopClean)) {
      showToast('Please enter a valid Desktop Banner Image URL (https:// or /...)', 'error');
      return;
    }
    const mobileClean = (editing.mobileImage || '').trim();
    if (mobileClean && !isValidBannerImageUrl(mobileClean)) {
      showToast('Mobile Banner Image URL must start with https://, http://, or /', 'error');
      return;
    }

    const sanitizedBanner: Banner = {
      ...editing,
      titleEn: editing.titleEn.trim(),
      titleBn: editing.titleBn.trim(),
      subtitleEn: editing.subtitleEn.trim(),
      subtitleBn: editing.subtitleBn.trim(),
      ctaTextEn: editing.ctaTextEn.trim(),
      ctaTextBn: editing.ctaTextBn.trim(),
      ctaLink: editing.ctaLink.trim() || '/shop',
      image: desktopClean,
      mobileImage: mobileClean || undefined,
      imagePosition: (editing.imagePosition || '').trim() || 'center',
      mobileImagePosition: (editing.mobileImagePosition || '').trim() || undefined,
      imageFit: editing.imageFit || 'cover',
      aspectRatio: editing.aspectRatio || 'auto',
      overlayColor: (editing.overlayColor || '').trim() || '#0F1E33',
      overlayOpacity:
        typeof editing.overlayOpacity === 'number'
          ? Math.min(95, Math.max(0, editing.overlayOpacity))
          : 78,
    };

    setSavingBanner(true);
    try {
      await saveBannerAdmin(sanitizedBanner);
      broadcastCustomizationPublished();
      setEditing(null);
      showToast('Banner saved & published live!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Banner publish failed', 'error');
    } finally {
      setSavingBanner(false);
    }
  };

  const previewImg = editing
    ? normalizeBannerImageUrl(
        previewDevice === 'mobile' && editing.mobileImage ? editing.mobileImage : editing.image
      )
    : BANNER_FALLBACK_IMAGE;
  const previewPos = editing
    ? previewDevice === 'mobile'
      ? editing.mobileImagePosition || editing.imagePosition || 'center'
      : editing.imagePosition || 'center'
    : 'center';
  const previewFit = editing?.imageFit === 'contain' ? 'object-contain' : 'object-cover';
  const previewOverlayColor = editing?.overlayColor || '#0F1E33';
  const previewOverlayOpacity =
    typeof editing?.overlayOpacity === 'number' ? editing.overlayOpacity : 78;
  const previewLightSurface =
    previewOverlayOpacity >= 15 && isLightColorHex(previewOverlayColor);
  const previewRatio = editing ? aspectRatioToCss(editing.aspectRatio) : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold">Hero Banner Management</h2>
          <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
            Upload separate Desktop &amp; Mobile images, adjust focal crop, aspect ratio, and live gradient contrast.
          </p>
        </div>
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
              mobileImage: '',
              imagePosition: 'center',
              mobileImagePosition: 'center',
              imageFit: 'cover',
              aspectRatio: 'auto',
              overlayColor: '#0F1E33',
              overlayOpacity: 78,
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
          className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 sm:p-5 space-y-5"
        >
          {/* Copy & Link Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                Heading (English) *
              </label>
              <input
                required
                value={editing.titleEn}
                onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })}
                placeholder="Heading (English)"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                শিরোনাম (বাংলা) *
              </label>
              <input
                required
                value={editing.titleBn}
                onChange={(e) => setEditing({ ...editing, titleBn: e.target.value })}
                placeholder="শিরোনাম (বাংলা)"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                Subtitle (English)
              </label>
              <input
                value={editing.subtitleEn}
                onChange={(e) => setEditing({ ...editing, subtitleEn: e.target.value })}
                placeholder="Subtitle (English)"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                উপ-শিরোনাম (বাংলা)
              </label>
              <input
                value={editing.subtitleBn}
                onChange={(e) => setEditing({ ...editing, subtitleBn: e.target.value })}
                placeholder="উপ-শিরোনাম (বাংলা)"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                CTA Button (EN)
              </label>
              <input
                value={editing.ctaTextEn}
                onChange={(e) => setEditing({ ...editing, ctaTextEn: e.target.value })}
                placeholder="CTA Button (EN)"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                বাটন টেক্সট (বাংলা)
              </label>
              <input
                value={editing.ctaTextBn}
                onChange={(e) => setEditing({ ...editing, ctaTextBn: e.target.value })}
                placeholder="বাটন টেক্সট (বাংলা)"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                Target Link
              </label>
              <input
                value={editing.ctaLink}
                onChange={(e) => setEditing({ ...editing, ctaLink: e.target.value })}
                placeholder="Target Link (e.g. /shop or /shop?filter=offers)"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                Slide Order
              </label>
              <input
                type="number"
                value={editing.order}
                onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) })}
                placeholder="Slide Order"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
          </div>

          {/* Desktop & Mobile Image Uploaders */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2.5 p-3.5 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                  <Monitor className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                  <span>Desktop Banner Image *</span>
                </span>
                <label className="px-3 py-1.5 rounded-lg bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingTarget === 'desktop'
                      ? `Uploading ${uploadPct}%...`
                      : 'Upload Desktop'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingTarget !== null}
                    onChange={(e) => {
                      void handleBannerUpload('desktop', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  required
                  value={editing.image}
                  onChange={(e) => setEditing({ ...editing, image: e.target.value })}
                  placeholder="Desktop Banner Image URL (Cloudinary or /...)"
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
                {editing.image && (
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, image: '' })}
                    title="Clear desktop image URL"
                    className="px-2.5 rounded-xl border border-[var(--dhr-border)] text-[var(--dhr-muted)] hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                  Desktop Focal Position
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={
                      BANNER_POSITION_PRESETS.some(
                        (p) => p.value === (editing.imagePosition || 'center')
                      )
                        ? editing.imagePosition || 'center'
                        : 'custom'
                    }
                    onChange={(e) => {
                      if (e.target.value !== 'custom') {
                        setEditing({ ...editing, imagePosition: e.target.value });
                      }
                    }}
                    className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                  >
                    {BANNER_POSITION_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                    <option value="custom">Custom CSS...</option>
                  </select>
                  <input
                    value={editing.imagePosition || 'center'}
                    onChange={(e) => setEditing({ ...editing, imagePosition: e.target.value })}
                    placeholder="e.g. 76% 18% or center"
                    className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2.5 p-3.5 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                  <span>Mobile Banner Image (Optional)</span>
                </span>
                <label className="px-3 py-1.5 rounded-lg bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingTarget === 'mobile'
                      ? `Uploading ${uploadPct}%...`
                      : 'Upload Mobile'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingTarget !== null}
                    onChange={(e) => {
                      void handleBannerUpload('mobile', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  value={editing.mobileImage || ''}
                  onChange={(e) => setEditing({ ...editing, mobileImage: e.target.value })}
                  placeholder="Optional mobile crop URL (falls back to desktop image)"
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
                {editing.mobileImage && (
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, mobileImage: '' })}
                    title="Clear mobile image"
                    className="px-2.5 rounded-xl border border-[var(--dhr-border)] text-[var(--dhr-muted)] hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                  Mobile Focal Position
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={
                      BANNER_POSITION_PRESETS.some(
                        (p) =>
                          p.value ===
                          (editing.mobileImagePosition || editing.imagePosition || 'center')
                      )
                        ? editing.mobileImagePosition || editing.imagePosition || 'center'
                        : 'custom'
                    }
                    onChange={(e) => {
                      if (e.target.value !== 'custom') {
                        setEditing({ ...editing, mobileImagePosition: e.target.value });
                      }
                    }}
                    className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                  >
                    {BANNER_POSITION_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                    <option value="custom">Custom CSS...</option>
                  </select>
                  <input
                    value={editing.mobileImagePosition || ''}
                    onChange={(e) =>
                      setEditing({ ...editing, mobileImagePosition: e.target.value })
                    }
                    placeholder="Inherits desktop if blank"
                    className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Framing, Aspect Ratio & Overlay Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[var(--dhr-surface)]/35 border border-[var(--dhr-border)]">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                Image Fit Mode
              </label>
              <select
                value={editing.imageFit || 'cover'}
                onChange={(e) =>
                  setEditing({ ...editing, imageFit: e.target.value as 'cover' | 'contain' })
                }
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
              >
                <option value="cover">Cover (Full Bleed Hero)</option>
                <option value="contain">Contain (No Crop / Full Artwork)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                Container Aspect Ratio
              </label>
              <select
                value={editing.aspectRatio || 'auto'}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    aspectRatio: e.target.value as Banner['aspectRatio'],
                  })
                }
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
              >
                {BANNER_ASPECT_RATIO_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                Overlay Gradient Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={
                    /^#[0-9a-fA-F]{6}$/.test(editing.overlayColor || '')
                      ? editing.overlayColor
                      : '#0F1E33'
                  }
                  onChange={(e) => setEditing({ ...editing, overlayColor: e.target.value })}
                  className="h-10 w-11 p-1 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] cursor-pointer shrink-0"
                />
                <input
                  value={editing.overlayColor || '#0F1E33'}
                  onChange={(e) => setEditing({ ...editing, overlayColor: e.target.value })}
                  placeholder="#0F1E33 or #EEF5FC"
                  className="flex-1 min-w-0 h-10 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="flex items-center justify-between text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                <span>Overlay Opacity</span>
                <span className="font-mono">{previewOverlayOpacity}%</span>
              </label>
              <div className="flex items-center gap-2 h-10">
                <input
                  type="range"
                  min={0}
                  max={95}
                  value={previewOverlayOpacity}
                  onChange={(e) =>
                    setEditing({ ...editing, overlayOpacity: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--dhr-accent)] cursor-pointer"
                />
                <button
                  type="button"
                  title="Reset visual framing"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      imagePosition: 'center',
                      mobileImagePosition: '',
                      imageFit: 'cover',
                      aspectRatio: 'auto',
                      overlayColor: '#0F1E33',
                      overlayOpacity: 78,
                    })
                  }
                  className="p-2 rounded-lg border border-[var(--dhr-border)] text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Live Desktop / Mobile Preview */}
          <div className="space-y-2.5 p-3.5 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold">Live Hero Preview (Before Saving)</span>
              <div className="inline-flex rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    previewDevice === 'desktop'
                      ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                      : 'text-[var(--dhr-muted)]'
                  }`}
                >
                  <Monitor className="w-3 h-3" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    previewDevice === 'mobile'
                      ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                      : 'text-[var(--dhr-muted)]'
                  }`}
                >
                  <Smartphone className="w-3 h-3" />
                  <span>Mobile</span>
                </button>
              </div>
            </div>

            <div className="flex justify-center">
              <div
                style={{ aspectRatio: previewRatio }}
                className={`relative rounded-2xl overflow-hidden border border-[var(--dhr-border)] bg-[#EEF5FC] transition-all ${
                  previewDevice === 'mobile'
                    ? 'w-[300px] min-h-[220px]'
                    : 'w-full min-h-[220px] sm:min-h-[260px]'
                }`}
              >
                <img
                  src={previewImg}
                  alt="Hero preview"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (e.currentTarget.src !== window.location.origin + BANNER_FALLBACK_IMAGE) {
                      e.currentTarget.src = BANNER_FALLBACK_IMAGE;
                    }
                  }}
                  style={{ objectPosition: previewPos }}
                  className={`absolute inset-0 w-full h-full ${previewFit}`}
                />
                <div
                  aria-hidden="true"
                  style={{
                    background: buildBannerOverlayGradient(
                      previewOverlayColor,
                      previewOverlayOpacity
                    ),
                  }}
                  className="absolute inset-0 pointer-events-none"
                />
                <div className="relative z-10 h-full p-5 sm:p-7 flex flex-col justify-center max-w-md space-y-2">
                  <div
                    className={`text-[10px] font-bold uppercase tracking-[0.28em] ${
                      previewLightSurface ? 'text-[#1E3A5F]' : 'text-white/80'
                    }`}
                  >
                    DHR BAZAR
                  </div>
                  <div
                    className={`font-display text-lg sm:text-2xl font-bold leading-tight whitespace-pre-line ${
                      previewLightSurface ? 'text-[#0F1E33]' : 'text-white'
                    }`}
                  >
                    {editing.titleEn || 'Banner Heading Preview'}
                  </div>
                  {(editing.subtitleEn || editing.subtitleBn) && (
                    <p
                      className={`text-xs line-clamp-2 ${
                        previewLightSurface ? 'text-[#334155]' : 'text-white/90'
                      }`}
                    >
                      {editing.subtitleEn || editing.subtitleBn}
                    </p>
                  )}
                  {(editing.ctaTextEn || editing.ctaTextBn) && (
                    <div className="pt-1">
                      <span
                        className={`inline-flex items-center px-3.5 py-1.5 rounded-full text-[11px] font-semibold ${
                          previewLightSurface
                            ? 'bg-[#0E223D] text-white'
                            : 'bg-white text-[#0E223D]'
                        }`}
                      >
                        {editing.ctaTextEn || editing.ctaTextBn}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={editing.isActive}
                onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                className="w-4 h-4 accent-[var(--dhr-accent)]"
              />
              <span>Publish Slide Live on Storefront</span>
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={uploadingTarget !== null}
                className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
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
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {banners.map((b) => (
          <div
            key={b.id}
            className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="relative h-36 w-full bg-[var(--dhr-surface)] overflow-hidden">
              <img
                src={normalizeBannerImageUrl(b.image)}
                alt={b.titleEn}
                referrerPolicy="no-referrer"
                style={{ objectPosition: b.imagePosition || 'center' }}
                className={`h-full w-full ${b.imageFit === 'contain' ? 'object-contain' : 'object-cover'}`}
              />
              {b.mobileImage && (
                <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-semibold inline-flex items-center gap-1">
                  <Smartphone className="w-3 h-3" />
                  <span>Mobile Crop</span>
                </span>
              )}
            </div>
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{b.titleEn || b.titleBn}</div>
                <div className="text-[11px] text-[var(--dhr-muted)] flex flex-wrap gap-x-2 gap-y-0.5">
                  <span>Order #{b.order}</span>
                  <span>· {b.imageFit === 'contain' ? 'Contain' : 'Cover'}</span>
                  {b.aspectRatio && b.aspectRatio !== 'auto' && <span>· {b.aspectRatio}</span>}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={savingBanner}
                  onClick={async () => {
                    if (savingBanner) return;
                    setSavingBanner(true);
                    try {
                      await saveBannerAdmin({ ...b, isActive: !b.isActive });
                      broadcastCustomizationPublished();
                      showToast(
                        !b.isActive ? 'Banner enabled live!' : 'Banner hidden from storefront.',
                        'success'
                      );
                    } catch (err) {
                      showToast(
                        err instanceof Error ? err.message : 'Failed to update banner status',
                        'error'
                      );
                    } finally {
                      setSavingBanner(false);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[var(--dhr-surface)] text-xs font-semibold cursor-pointer disabled:opacity-50"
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
                  disabled={savingBanner}
                  onClick={async () => {
                    if (savingBanner) return;
                    setSavingBanner(true);
                    try {
                      await moveToRecycleBin({
                        itemType: 'banner',
                        originalId: b.id,
                        titleEn: b.titleEn || 'Banner Slide',
                        titleBn: b.titleBn || b.titleEn || 'ব্যানার স্লাইড',
                        deletedBy: adminAccount?.name || 'Admin',
                        payload: b as unknown as Record<string, unknown>,
                      });
                      await deleteBannerAdmin(b.id);
                      broadcastCustomizationPublished();
                      showToast('ব্যানার রিসাইকেল বিনে সরানো হয়েছে — চাইলে পুনরুদ্ধার করতে পারবেন', 'info');
                    } catch (err) {
                      showToast(
                        err instanceof Error ? err.message : 'ব্যানার সরাতে সমস্যা হয়েছে',
                        'error'
                      );
                    } finally {
                      setSavingBanner(false);
                    }
                  }}
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer disabled:opacity-50"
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
  const { coupons, adminAccount, showToast } = useStore();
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
                onClick={async () => {
                  await moveToRecycleBin({
                    itemType: 'coupon',
                    originalId: c.id,
                    titleEn: c.code,
                    titleBn: `কুপন: ${c.code}`,
                    deletedBy: adminAccount?.name || 'Admin',
                    payload: c as unknown as Record<string, unknown>,
                  });
                  await deleteCouponAdmin(c.id);
                  showToast('কুপন রিসাইকেল বিনে সরানো হয়েছে — চাইলে পুনরুদ্ধার করতে পারবেন', 'info');
                }}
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
                  src={p.images[0] || '/src/assets/images/product_parka_jacket_1795759784851.jpg'}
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
                  const existingKeys = Object.keys(p.variantStock || {});
                  if (existingKeys.length === 0) {
                    const effectiveSizes = p.sizes?.length ? p.sizes : ['Standard'];
                    const effectiveColors = p.colors?.length ? p.colors : [{ nameEn: 'Default', nameBn: 'ডিফল্ট', hex: '#7A4E2D' }];
                    effectiveSizes.forEach((sz) => {
                      effectiveColors.forEach((col) => {
                        boosted[`${sz}_${col.nameEn}`] = (p.totalStock || 0) + 5;
                      });
                    });
                  } else {
                    existingKeys.forEach((k) => {
                      boosted[k] = (p.variantStock[k] || 0) + 5;
                    });
                  }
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
  const { reviews, products, adminAccount, showToast, lang } = useStore();
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const url = await uploadProductMedia(file, 'reviews');
      setReviewImages((prev) => [...prev, url].slice(0, 5));
      showToast('Review photo uploaded!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCreateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !comment.trim()) return;
    await submitProductReview({
      id: `rev-${Date.now()}`,
      productId: productId || products[0]?.id || 'prod-savoy-parka',
      userId: adminAccount?.uid || 'admin-featured',
      authorName: authorName.trim(),
      rating,
      comment: comment.trim(),
      images: reviewImages,
      isApproved: true,
    });
    setAuthorName('');
    setComment('');
    setReviewImages([]);
    setAdding(false);
    showToast('Featured review published', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Reviews &amp; Ratings Moderation</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{adding ? 'Close Form' : 'Add Featured Review'}</span>
          </button>
          {reviews.length > 0 &&
            (confirmClearAll ? (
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
                  {lang === 'bn'
                    ? `নিশ্চিত ডিলিট (${reviews.length})`
                    : `Confirm Clear (${reviews.length})`}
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
                <span>
                  {lang === 'bn'
                    ? `সব রিভিউ মুছুন (${reviews.length})`
                    : `Clear All (${reviews.length})`}
                </span>
              </button>
            ))}
        </div>
      </div>

      {adding && (
        <form
          onSubmit={handleCreateReview}
          className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameEn}
                </option>
              ))}
            </select>
            <input
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Customer Name & City (e.g. Arif · Savar)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
            />
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} Stars
                </option>
              ))}
            </select>
          </div>
          <textarea
            required
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Verified testimonial or review quote..."
            className="w-full p-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
          />
          <div className="flex flex-wrap items-center gap-3">
            <label className="px-3 py-1.5 rounded-lg bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{uploadingPhoto ? 'Uploading...' : 'Add Review Photo'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingPhoto}
                onChange={(e) => {
                  void handlePhotoUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
            {reviewImages.map((img, i) => (
              <div key={img} className="relative w-12 h-12 rounded-lg overflow-hidden border">
                <img src={img} alt="" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setReviewImages((prev) => prev.filter((_, idx) => idx !== i))}
                  className="absolute top-0 right-0 bg-black/70 text-white w-4 h-4 flex items-center justify-center"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
            <button
              type="submit"
              disabled={uploadingPhoto}
              className="ml-auto px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
            >
              Publish Review
            </button>
          </div>
        </form>
      )}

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
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span>{r.authorName}</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-500 text-xs">
                    <Star className="w-3.5 h-3.5 fill-current" /> {r.rating}
                  </span>
                </div>
                <p className="text-xs text-[var(--dhr-muted)]">{r.comment}</p>
                {r.images && r.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {r.images.map((url, idx) => (
                      <img
                        key={`${url}-${idx}`}
                        src={url}
                        alt="Customer review"
                        className="w-14 h-14 rounded-lg object-cover border border-[var(--dhr-border)]"
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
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
