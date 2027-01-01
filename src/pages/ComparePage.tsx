import React from 'react';
import { ArrowLeft, Scale, ShoppingCart, Star, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { Product } from '../types';

export const ComparePage: React.FC = () => {
  const { lang, products, compareIds, toggleCompare, clearCompare, navigate, addToCart, showToast } =
    useStore();
  const t = useT(lang);

  const selectedProducts = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  const handleAdd = (product: Product) => {
    const defaultSize = product.sizes?.[0] || 'Standard';
    const defaultColor = product.colors?.[0]?.nameEn || 'Default';
    const defaultColorHex = product.colors?.[0]?.hex || '#1F1A16';
    addToCart({
      key: `${product.id}_${defaultSize}_${defaultColor}`,
      productId: product.id,
      sku: product.sku,
      nameEn: product.nameEn,
      nameBn: product.nameBn,
      image: product.images[0] || '',
      size: defaultSize,
      color: defaultColor,
      colorHex: defaultColorHex,
      unitPrice: product.discountPrice ?? product.price,
      quantity: 1,
      maxStock: Math.max(1, product.totalStock || 1),
    });
    showToast(t.product.addedToBag, 'success');
  };

  return (
    <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--dhr-border)] pb-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'শপে ফিরুন' : 'Back to Shop'}</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2.5 text-[var(--dhr-ink)]">
            <Scale className="w-6 h-6 text-[var(--dhr-accent)]" />
            <span>{lang === 'bn' ? 'পণ্য তুলনা করুন' : 'Compare Products'}</span>
          </h1>
        </div>

        {selectedProducts.length > 0 && (
          <button
            type="button"
            onClick={clearCompare}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'সব মুছুন' : 'Clear All'}</span>
          </button>
        )}
      </div>

      {selectedProducts.length === 0 ? (
        <div className="rounded-2xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] p-10 text-center space-y-4">
          <Scale className="w-10 h-10 mx-auto text-[var(--dhr-muted)] opacity-60" />
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-[var(--dhr-ink)]">
              {lang === 'bn' ? 'তুলনার জন্য কোনো পণ্য নির্বাচিত নেই' : 'No products selected to compare'}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--dhr-muted)]">
              {lang === 'bn'
                ? 'যেকোনো পণ্যের কার্ডে থাকা তুলনা আইকনে ক্লিক করে সর্বোচ্চ ৪টি পণ্য পাশাপাশি তুলনা করুন।'
                : 'Tap the Compare icon on any product card to compare up to 4 items side by side.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
          >
            {lang === 'bn' ? 'পণ্য দেখুন' : 'Browse Products'}
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--dhr-border)] bg-[var(--dhr-card)]">
          <table className="w-full min-w-[640px] text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--dhr-border)]">
                <th className="w-40 p-4 text-left font-semibold text-[var(--dhr-muted)] align-top">
                  {lang === 'bn' ? 'বৈশিষ্ট্য' : 'Attribute'}
                </th>
                {selectedProducts.map((p) => (
                  <th key={p.id} className="p-4 align-top text-left border-l border-[var(--dhr-border)] min-w-[180px]">
                    <div className="relative space-y-2">
                      <button
                        type="button"
                        onClick={() => toggleCompare(p.id)}
                        aria-label="Remove from comparison"
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-white/90 border border-black/10 flex items-center justify-center text-slate-700 hover:text-red-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/product/${p.slug || p.id}`)}
                        className="block w-full aspect-[4/3] rounded-xl overflow-hidden bg-[var(--dhr-surface)] cursor-pointer"
                      >
                        <img
                          src={p.images[0] || '/brand/dhr-bazar-logo.png'}
                          alt={lang === 'bn' ? p.nameBn : p.nameEn}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/product/${p.slug || p.id}`)}
                        className="font-bold text-[var(--dhr-ink)] hover:underline text-left line-clamp-2 cursor-pointer"
                      >
                        {lang === 'bn' ? p.nameBn : p.nameEn}
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--dhr-border)]">
              <tr>
                <td className="p-3.5 font-semibold text-[var(--dhr-muted)]">{lang === 'bn' ? 'মূল্য' : 'Price'}</td>
                {selectedProducts.map((p) => {
                  const eff = p.discountPrice ?? p.price;
                  const hasDisc = p.discountPrice !== undefined && p.discountPrice < p.price;
                  return (
                    <td key={p.id} className="p-3.5 border-l border-[var(--dhr-border)] tabular-nums">
                      <span className="font-bold text-base text-[var(--dhr-ink)]">৳{eff.toLocaleString()}</span>
                      {hasDisc && (
                        <span className="ml-2 text-xs text-[var(--dhr-muted)] line-through">
                          ৳{p.price.toLocaleString()}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold text-[var(--dhr-muted)]">{lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}</td>
                {selectedProducts.map((p) => (
                  <td key={p.id} className="p-3.5 border-l border-[var(--dhr-border)]">
                    {lang === 'bn' ? p.categoryBn : p.categoryEn}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold text-[var(--dhr-muted)]">SKU</td>
                {selectedProducts.map((p) => (
                  <td key={p.id} className="p-3.5 border-l border-[var(--dhr-border)] font-mono-tabular">
                    {p.sku}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold text-[var(--dhr-muted)]">{lang === 'bn' ? 'রেটিং' : 'Rating'}</td>
                {selectedProducts.map((p) => (
                  <td key={p.id} className="p-3.5 border-l border-[var(--dhr-border)] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <strong>{p.rating.toFixed(1)}</strong>
                      <span className="text-[var(--dhr-muted)]">({p.reviewCount})</span>
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold text-[var(--dhr-muted)]">{lang === 'bn' ? 'স্টক' : 'Availability'}</td>
                {selectedProducts.map((p) => (
                  <td key={p.id} className="p-3.5 border-l border-[var(--dhr-border)]">
                    {p.totalStock > 0 ? (
                      <span className="text-emerald-700 font-semibold tabular-nums">
                        {lang === 'bn' ? `স্টকে আছে (${p.totalStock})` : `In Stock (${p.totalStock})`}
                      </span>
                    ) : (
                      <span className="text-red-600 font-semibold">
                        {lang === 'bn' ? 'স্টক শেষ' : 'Out of Stock'}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold text-[var(--dhr-muted)]">{lang === 'bn' ? 'সাইজ' : 'Sizes'}</td>
                {selectedProducts.map((p) => (
                  <td key={p.id} className="p-3.5 border-l border-[var(--dhr-border)]">
                    {(p.sizes || []).length > 0 ? p.sizes.join(', ') : 'Standard'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold text-[var(--dhr-muted)]">{lang === 'bn' ? 'ব্র্যান্ড' : 'Brand'}</td>
                {selectedProducts.map((p) => (
                  <td key={p.id} className="p-3.5 border-l border-[var(--dhr-border)]">
                    {p.brand || '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-semibold text-[var(--dhr-muted)]">{lang === 'bn' ? 'অ্যাকশন' : 'Action'}</td>
                {selectedProducts.map((p) => (
                  <td key={p.id} className="p-3.5 border-l border-[var(--dhr-border)]">
                    <button
                      type="button"
                      disabled={p.totalStock <= 0}
                      onClick={() => handleAdd(p)}
                      className="w-full h-9 rounded-lg bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] hover:opacity-90 disabled:opacity-40 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>{p.totalStock <= 0 ? t.product.outOfStock : t.product.addToCart}</span>
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
};
