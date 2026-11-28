import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { placeOrderAtomic } from '../services/firestoreService';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { CartLottieAnim, CheckboxAnim } from '../components/Animations';

const CUSTOM_AREA_VALUE = '__CUSTOM_AREA__';
const CHECKOUT_DRAFT_KEY = 'dhr_checkout_draft_v1';

interface CheckoutDraft {
  customerName: string;
  phone: string;
  divisionId: string;
  districtId: string;
  upazilaId: string;
  areaId: string;
  customArea: string;
  detailedAddress: string;
  instructions: string;
}

function readCheckoutDraft(): Partial<CheckoutDraft> {
  try {
    const raw = sessionStorage.getItem(CHECKOUT_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Partial<CheckoutDraft>) : {};
  } catch {
    return {};
  }
}

export const CartAndCheckoutPage: React.FC = () => {
  const {
    lang,
    cart,
    updateCartQty,
    removeFromCart,
    cartSubtotal,
    cartDiscount,
    appliedCoupon,
    applyCouponCode,
    removeCoupon,
    locations,
    settings,
    user,
    customerProfile,
    clearCart,
    setLastConfirmedOrder,
    navigate,
    showToast,
  } = useStore();
  const t = useT(lang);

  const savedDraft = useMemo(() => readCheckoutDraft(), []);

  const [step, setStep] = useState<'form' | 'review'>('form');
  const [couponInput, setCouponInput] = useState('');

  // Form Fields (restored from sessionStorage if present)
  const [customerName, setCustomerName] = useState(
    savedDraft.customerName || customerProfile?.name || user?.displayName || ''
  );
  const [phone, setPhone] = useState(savedDraft.phone || customerProfile?.phone || '');
  const country = 'Bangladesh';
  const [divisionId, setDivisionId] = useState(savedDraft.divisionId || 'div-dhaka');
  const [districtId, setDistrictId] = useState(savedDraft.districtId || 'dist-dhaka');
  const [upazilaId, setUpazilaId] = useState(savedDraft.upazilaId || 'upz-savar');
  const [areaId, setAreaId] = useState(savedDraft.areaId || 'ar-nabinagar');
  const [customArea, setCustomArea] = useState(savedDraft.customArea || '');
  const [detailedAddress, setDetailedAddress] = useState(savedDraft.detailedAddress || '');
  const [instructions, setInstructions] = useState(savedDraft.instructions || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [confirmBtnKey, setConfirmBtnKey] = useState(0);

  // Persist checkout form draft across reloads/network errors
  useEffect(() => {
    try {
      const draft: CheckoutDraft = {
        customerName,
        phone,
        divisionId,
        districtId,
        upazilaId,
        areaId,
        customArea,
        detailedAddress,
        instructions,
      };
      sessionStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // sessionStorage blocked
    }
  }, [
    customerName,
    phone,
    divisionId,
    districtId,
    upazilaId,
    areaId,
    customArea,
    detailedAddress,
    instructions,
  ]);

  const activeDivisions = useMemo(() => locations.filter((d) => d.isActive), [locations]);
  const selectedDivision = useMemo(
    () => activeDivisions.find((d) => d.id === divisionId) || activeDivisions[0],
    [activeDivisions, divisionId]
  );
  const activeDistricts = useMemo(
    () => (selectedDivision?.districts || []).filter((d) => d.isActive),
    [selectedDivision]
  );
  const selectedDistrict = useMemo(
    () => activeDistricts.find((d) => d.id === districtId),
    [activeDistricts, districtId]
  );
  const activeUpazilas = useMemo(
    () => (selectedDistrict?.upazilas || []).filter((u) => u.isActive),
    [selectedDistrict]
  );
  const selectedUpazila = useMemo(
    () => activeUpazilas.find((u) => u.id === upazilaId),
    [activeUpazilas, upazilaId]
  );
  const activeAreas = useMemo(
    () => (selectedUpazila?.areas || []).filter((a) => a.isActive),
    [selectedUpazila]
  );
  const selectedAreaObj = useMemo(
    () => activeAreas.find((a) => a.id === areaId),
    [activeAreas, areaId]
  );

  const isInsideDhaka =
    selectedDivision?.nameEn.toLowerCase() === 'dhaka' &&
    selectedDistrict?.nameEn.toLowerCase() === 'dhaka';

  const deliveryCharge =
    cart.length === 0
      ? 0
      : isInsideDhaka
      ? settings.delivery.insideDhakaCharge
      : settings.delivery.outsideDhakaCharge;

  const grandTotal = Math.max(0, cartSubtotal - cartDiscount + deliveryCharge);

  const resolvedAreaLabel =
    areaId === CUSTOM_AREA_VALUE
      ? customArea.trim()
      : selectedAreaObj
      ? lang === 'bn'
        ? selectedAreaObj.nameBn
        : selectedAreaObj.nameEn
      : '';

  const handleDivisionChange = (nextDivId: string) => {
    setDivisionId(nextDivId);
    setDistrictId('');
    setUpazilaId('');
    setAreaId('');
    setCustomArea('');
  };

  const handleDistrictChange = (nextDistId: string) => {
    setDistrictId(nextDistId);
    setUpazilaId('');
    setAreaId('');
    setCustomArea('');
  };

  const handleUpazilaChange = (nextUpzId: string) => {
    setUpazilaId(nextUpzId);
    setAreaId('');
    setCustomArea('');
  };

  const handleProceedToReview = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmitError('');
    const digits = phone.replace(/[^0-9]/g, '');
    if (customerName.trim().length < 2) {
      setFormError(lang === 'bn' ? 'সঠিক নাম লিখুন।' : 'Please enter your full name.');
      return;
    }
    if (digits.length < 11) {
      setFormError(
        lang === 'bn'
          ? 'সঠিক ১১ সংখ্যার বাংলাদেশী মোবাইল নম্বর দিন।'
          : 'Please enter a valid 11-digit Bangladesh mobile number.'
      );
      return;
    }
    if (!selectedDivision || !selectedDistrict || !selectedUpazila) {
      setFormError(
        lang === 'bn'
          ? 'বিভাগ, জেলা এবং উপজেলা নির্বাচন করুন।'
          : 'Please select Division, District, and Upazila / Thana.'
      );
      return;
    }
    if (!resolvedAreaLabel) {
      setFormError(
        lang === 'bn'
          ? 'আপনার এলাকা নির্বাচন করুন অথবা নিজে লিখুন।'
          : 'Please select your Area or enter your custom locality.'
      );
      return;
    }
    if (detailedAddress.trim().length < 4) {
      setFormError(
        lang === 'bn'
          ? 'বিস্তারিত বাসা ও রোড নম্বর লিখুন।'
          : 'Please enter your detailed house/road address.'
      );
      return;
    }
    setStep('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePlaceFinalOrder = async () => {
    if (isSubmitting || cart.length === 0) return;
    setIsSubmitting(true);
    setSubmitError('');
    try {
      const cleanPhone = phone.replace(/[^0-9]/g, '');
      const phoneLast4 = cleanPhone.slice(-4);
      const rand4 = Math.floor(1000 + Math.random() * 9000);
      const rand6 = Math.floor(100000 + Math.random() * 900000);
      const orderId = `DHR-${Date.now().toString().slice(-6)}-${rand4}`;
      const trackingId = `TRK-${rand6}`;

      const savedOrder = await placeOrderAtomic({
        id: orderId,
        trackingId,
        userId: user?.uid,
        isGuest: !user,
        customerName: customerName.trim(),
        phone: cleanPhone,
        phoneLast4,
        country,
        division: selectedDivision?.nameEn || 'Dhaka',
        district: selectedDistrict?.nameEn || 'Dhaka',
        upazila: selectedUpazila?.nameEn || 'Savar',
        area: resolvedAreaLabel,
        detailedAddress: detailedAddress.trim(),
        instructions: instructions.trim() || undefined,
        items: cart.map((c) => ({
          productId: c.productId,
          sku: c.sku,
          nameEn: c.nameEn,
          nameBn: c.nameBn,
          size: c.size,
          color: c.color,
          quantity: c.quantity,
          unitPrice: c.unitPrice,
          image: c.image,
        })),
        subtotal: cartSubtotal,
        discount: cartDiscount,
        couponCode: appliedCoupon?.code,
        deliveryCharge,
        total: grandTotal,
        paymentMethod: 'COD',
      });

      sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);
      try {
        sessionStorage.setItem('dhr_order_success_anim_id', savedOrder.id);
      } catch {
        // Ignore storage errors; checkout proceeds normally
      }
      setLastConfirmedOrder(savedOrder);
      clearCart();
      navigate('/order-confirmation');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : lang === 'bn'
          ? 'অর্ডার জমা দিতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Could not place your order. Please check your connection and try again.';
      setSubmitError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="flex justify-center">
          <Breadcrumbs items={[{ label: t.checkout.title }]} />
        </div>
        <div className="w-20 h-20 mx-auto rounded-2xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] flex items-center justify-center">
          <CartLottieAnim className="w-12 h-12" label={t.cart.empty} />
        </div>
        <h1 className="font-display text-2xl font-bold">{t.cart.empty}</h1>
        <p className="text-sm text-[var(--dhr-muted)]">{t.cart.emptyHint}</p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-6 py-3 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold cursor-pointer"
        >
          {t.cart.continueShopping}
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-10 space-y-6">
      <Breadcrumbs items={[{ label: t.nav.shop, path: '/shop' }, { label: t.checkout.title }]} />

      {/* Header & Step Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--dhr-border)] pb-4">
        <h1 className="font-display text-2xl md:text-3xl font-bold">{t.checkout.title}</h1>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span
            className={`px-3 py-1.5 rounded-lg ${
              step === 'form'
                ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                : 'bg-[var(--dhr-surface)] text-[var(--dhr-ink)]'
            }`}
          >
            {t.checkout.stepAddress}
          </span>
          <span
            className={`px-3 py-1.5 rounded-lg ${
              step === 'review'
                ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                : 'bg-[var(--dhr-surface)] text-[var(--dhr-muted)]'
            }`}
          >
            {t.checkout.stepReview}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Address & Payment Form OR Review Panel */}
        <div className="lg:col-span-7 space-y-6">
          {step === 'form' ? (
            <form onSubmit={handleProceedToReview} className="space-y-6">
              <div className="p-3.5 rounded-xl bg-[var(--dhr-surface)]/80 border border-[var(--dhr-border)] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[var(--dhr-accent)]" />
                  <span>
                    {user
                      ? `${t.checkout.loggedInAs}: ${user.displayName || user.email}`
                      : t.checkout.guestMode}
                  </span>
                </div>
              </div>

              <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold">{t.checkout.fullName} *</label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm focus:outline-none focus:border-[var(--dhr-accent)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold">{t.checkout.mobile} *</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={t.checkout.mobileHint}
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm tabular-nums focus:outline-none focus:border-[var(--dhr-accent)]"
                    />
                  </div>
                </div>

                {/* Cascading Bangladesh Location Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--dhr-border)]">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold">{t.checkout.country}</label>
                    <select
                      value={country}
                      disabled
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-sm font-medium"
                    >
                      <option value="Bangladesh">Bangladesh (বাংলাদেশ)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold">{t.checkout.division} *</label>
                    <select
                      value={divisionId}
                      onChange={(e) => handleDivisionChange(e.target.value)}
                      required
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm"
                    >
                      <option value="">{t.checkout.selectDivision}</option>
                      {activeDivisions.map((div) => (
                        <option key={div.id} value={div.id}>
                          {lang === 'bn' ? `${div.nameBn} (${div.nameEn})` : div.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold">{t.checkout.district} *</label>
                    <select
                      value={districtId}
                      onChange={(e) => handleDistrictChange(e.target.value)}
                      required
                      disabled={!selectedDivision}
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm disabled:opacity-50"
                    >
                      <option value="">{t.checkout.selectDistrict}</option>
                      {activeDistricts.map((dist) => (
                        <option key={dist.id} value={dist.id}>
                          {lang === 'bn' ? `${dist.nameBn} (${dist.nameEn})` : dist.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold">{t.checkout.upazila} *</label>
                    <select
                      value={upazilaId}
                      onChange={(e) => handleUpazilaChange(e.target.value)}
                      required
                      disabled={!selectedDistrict}
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm disabled:opacity-50"
                    >
                      <option value="">{t.checkout.selectUpazila}</option>
                      {activeUpazilas.map((upz) => (
                        <option key={upz.id} value={upz.id}>
                          {lang === 'bn' ? `${upz.nameBn} (${upz.nameEn})` : upz.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="block text-xs font-semibold">{t.checkout.area} *</label>
                    <select
                      value={areaId}
                      onChange={(e) => setAreaId(e.target.value)}
                      required
                      disabled={!selectedUpazila}
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm disabled:opacity-50"
                    >
                      <option value="">{t.checkout.selectArea}</option>
                      {activeAreas.map((ar) => (
                        <option key={ar.id} value={ar.id}>
                          {lang === 'bn' ? `${ar.nameBn} (${ar.nameEn})` : ar.nameEn}
                        </option>
                      ))}
                      <option value={CUSTOM_AREA_VALUE}>
                        আপনার এলাকা খুঁজে পাননি? / Can&apos;t find your area?
                      </option>
                    </select>
                  </div>

                  {areaId === CUSTOM_AREA_VALUE && (
                    <div className="sm:col-span-2 space-y-1.5 animate-pop-in">
                      <label className="block text-xs font-semibold text-[var(--dhr-accent)]">
                        {t.checkout.customAreaLabel} *
                      </label>
                      <input
                        type="text"
                        required
                        value={customArea}
                        onChange={(e) => setCustomArea(e.target.value)}
                        placeholder={t.checkout.customAreaPlaceholder}
                        className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-accent)] text-sm focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">{t.checkout.detailedAddress} *</label>
                  <textarea
                    rows={2}
                    required
                    value={detailedAddress}
                    onChange={(e) => setDetailedAddress(e.target.value)}
                    className="w-full p-3 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm focus:outline-none focus:border-[var(--dhr-accent)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">{t.checkout.instructions}</label>
                  <input
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm focus:outline-none focus:border-[var(--dhr-accent)]"
                  />
                </div>
              </div>

              {/* Payment Method Selector */}
              <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
                <h2 className="font-display text-base font-bold">{t.checkout.paymentMethod}</h2>
                <div className="space-y-2.5">
                  <label className="flex items-start gap-3 p-3.5 rounded-xl border-2 border-[var(--dhr-accent)] bg-[var(--dhr-surface)]/45 cursor-pointer">
                    <input type="radio" name="payment" checked readOnly className="mt-1 accent-[var(--dhr-accent)]" />
                    <div className="flex-1">
                      <div className="text-sm font-semibold">{t.checkout.codTitle}</div>
                      <p className="text-xs text-[var(--dhr-muted)] mt-0.5">{t.checkout.codDesc}</p>
                    </div>
                  </label>

                  <div
                    aria-disabled="true"
                    className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)]/30 opacity-60 cursor-not-allowed select-none"
                  >
                    <div className="flex items-center gap-3">
                      <input type="radio" disabled className="cursor-not-allowed" />
                      <div>
                        <div className="text-sm font-semibold">bKash (বিকাশ)</div>
                        <div className="text-[11px] text-[var(--dhr-muted)]">{t.checkout.comingSoon}</div>
                      </div>
                    </div>
                    <Lock className="w-4 h-4 text-[var(--dhr-muted)]" />
                  </div>

                  <div
                    aria-disabled="true"
                    className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)]/30 opacity-60 cursor-not-allowed select-none"
                  >
                    <div className="flex items-center gap-3">
                      <input type="radio" disabled className="cursor-not-allowed" />
                      <div>
                        <div className="text-sm font-semibold">Nagad (নগদ)</div>
                        <div className="text-[11px] text-[var(--dhr-muted)]">{t.checkout.comingSoon}</div>
                      </div>
                    </div>
                    <Lock className="w-4 h-4 text-[var(--dhr-muted)]" />
                  </div>
                </div>
              </div>

              {formError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="w-full h-12 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] font-semibold text-sm hover:opacity-95 transition-opacity cursor-pointer"
              >
                {t.checkout.reviewOrderBtn}
              </button>
            </form>
          ) : (
            <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 md:p-6 space-y-5 animate-pop-in">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-xl font-bold">{t.checkout.orderReviewTitle}</h2>
                  <p className="text-xs text-[var(--dhr-muted)] mt-0.5">{t.checkout.editItemsHint}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--dhr-accent)] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t.checkout.backToEdit}</span>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/65 border border-[var(--dhr-border)] text-sm space-y-1">
                <div className="font-semibold">
                  {customerName} · <span className="tabular-nums">{phone}</span>
                </div>
                <div className="text-xs text-[var(--dhr-muted)]">
                  {detailedAddress}, {resolvedAreaLabel}, {selectedUpazila?.nameEn},{' '}
                  {selectedDistrict?.nameEn}, {selectedDivision?.nameEn}, {country}
                </div>
                {instructions && (
                  <div className="text-xs text-[var(--dhr-muted)] pt-1">Note: {instructions}</div>
                )}
                <div className="text-xs font-semibold text-[var(--dhr-accent)] pt-1">
                  {t.checkout.paymentMethod}: {t.checkout.codTitle}
                </div>
              </div>

              <div className="divide-y divide-[var(--dhr-border)]">
                {cart.map((item) => {
                  const showSize = item.size && item.size !== 'Standard';
                  return (
                    <div key={item.key} className="py-3 flex items-center gap-3">
                      <img
                        src={item.image}
                        alt={lang === 'bn' ? item.nameBn : item.nameEn}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-lg object-cover bg-[var(--dhr-surface)] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">
                          {lang === 'bn' ? item.nameBn : item.nameEn}
                        </p>
                        <p className="text-xs text-[var(--dhr-muted)]">
                          {showSize ? `${item.size} · ` : ''}
                          {item.color} · ৳{item.unitPrice.toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center border border-[var(--dhr-border)] rounded-lg">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.key, item.quantity - 1)}
                            className="w-7 h-7 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.key, item.quantity + 1)}
                            className="w-7 h-7 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.key)}
                          className="p-1.5 text-[var(--dhr-muted)] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {submitError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                    <span>{submitError}</span>
                  </div>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handlePlaceFinalOrder}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}</span>
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="sm:w-1/3 h-12 rounded-xl border border-[var(--dhr-border)] text-sm font-semibold hover:bg-[var(--dhr-surface)] cursor-pointer"
                >
                  {t.checkout.backToEdit}
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setConfirmBtnKey((k) => k + 1);
                    handlePlaceFinalOrder();
                  }}
                  className="sm:w-2/3 h-12 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 cursor-pointer"
                >
                  <CheckboxAnim
                    className="w-5 h-5 shrink-0"
                    inverted
                    triggerKey={confirmBtnKey}
                    playOnClick={false}
                    label={t.checkout.confirmPlaceOrder}
                  />
                  <span>
                    {isSubmitting ? t.checkout.placingOrder : t.checkout.confirmPlaceOrder}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Live Order Summary */}
        <aside className="lg:col-span-5 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4 lg:sticky lg:top-24">
          <div className="flex items-center gap-2">
            <CartLottieAnim className="w-6 h-6 shrink-0" label={t.cart.title} />
            <h2 className="font-display text-lg font-bold">{t.cart.title}</h2>
          </div>
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => {
              const showSize = item.size && item.size !== 'Standard';
              return (
                <div key={item.key} className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={item.image}
                      alt={item.nameEn}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover bg-[var(--dhr-surface)] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold truncate">
                        {lang === 'bn' ? item.nameBn : item.nameEn}
                      </p>
                      <p className="text-xs text-[var(--dhr-muted)]">
                        {showSize ? `${item.size} · ` : ''}
                        {item.color} × {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="font-semibold tabular-nums shrink-0">
                    ৳{(item.unitPrice * item.quantity).toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>

          {!appliedCoupon ? (
            <div className="flex gap-2 pt-2 border-t border-[var(--dhr-border)]">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder={t.cart.couponPlaceholder}
                className="flex-1 h-10 px-3 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const res = applyCouponCode(couponInput);
                  showToast(lang === 'bn' ? res.messageBn : res.messageEn, res.ok ? 'success' : 'error');
                  if (res.ok) setCouponInput('');
                }}
                className="px-4 h-10 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold cursor-pointer"
              >
                {t.cart.applyCoupon}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
              <span>
                {appliedCoupon.code} (-৳{cartDiscount.toLocaleString()})
              </span>
              <button type="button" onClick={removeCoupon} className="underline font-semibold cursor-pointer">
                {t.cart.removeCoupon}
              </button>
            </div>
          )}

          <div className="space-y-2 pt-3 border-t border-[var(--dhr-border)] text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-[var(--dhr-muted)]">{t.cart.subtotal}</span>
              <span>৳{cartSubtotal.toLocaleString()}</span>
            </div>
            {cartDiscount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>{t.cart.discount}</span>
                <span>-৳{cartDiscount.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between items-center">
              <span className="text-[var(--dhr-muted)] inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" />
                <span>
                  {t.cart.deliveryCharge} (
                  {isInsideDhaka ? t.checkout.insideDhakaLabel : t.checkout.outsideDhakaLabel})
                </span>
              </span>
              <span>৳{deliveryCharge.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-base font-bold pt-2 border-t border-[var(--dhr-border)]">
              <span>{t.cart.total}</span>
              <span>৳{grandTotal.toLocaleString()}</span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
};
