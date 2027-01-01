import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { placeOrderAtomic, redeemRewardPointsForOrder } from '../services/firestoreService';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { CartLottieAnim, CheckboxAnim } from '../components/Animations';
import { useRobotCompanion } from '../context/RobotCompanionContext';
import { ActionButtonLoader, CartPageSkeleton } from '../components/BrandedLoader';
import { Order, PipExpression } from '../types';
import {
  validateBdPhone,
  validateCustomerName,
  validateDetailedAddress,
} from '../utils/checkoutValidation';
import {
  SearchableLocationOption,
  SearchableLocationSelect,
} from '../components/SearchableLocationSelect';
import {
  BdUnionRecord,
  getCityCorporationsForDistrict,
  getPostcodesForDistrict,
  getPostcodesForUpazila,
  getUnionsForUpazila,
} from '../data/bangladeshLocations';

const CUSTOM_AREA_VALUE = '__CUSTOM_AREA__';
const CUSTOM_UNION_VALUE = '__CUSTOM_UNION__';
const CHECKOUT_DRAFT_KEY = 'dhr_checkout_draft_v2';

interface CheckoutDraft {
  customerName: string;
  phone: string;
  altPhone: string;
  email: string;
  divisionId: string;
  districtId: string;
  upazilaId: string;
  unionSelection: string;
  customUnion: string;
  ward: string;
  areaId: string;
  customArea: string;
  postalCode: string;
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
    interactiveExperience,
    user,
    customerProfile,
    clearCart,
    setLastConfirmedOrder,
    navigate,
    showToast,
    settingsLoaded,
    initialDataReady,
    loadingExperience,
  } = useStore();
  const t = useT(lang);
  const showCartSkeleton =
    Boolean(loadingExperience?.enabled) &&
    Boolean(loadingExperience?.skeletonEnabled) &&
    Boolean(loadingExperience?.pageToggles?.cartCheckout);

  const savedDraft = useMemo(() => readCheckoutDraft(), []);

  const [step, setStep] = useState<'form' | 'review'>('form');
  const [couponInput, setCouponInput] = useState('');
  const [useRewardPoints, setUseRewardPoints] = useState(false);

  // Form Fields (restored from sessionStorage if present)
  const [customerName, setCustomerName] = useState(
    savedDraft.customerName || customerProfile?.name || user?.displayName || ''
  );
  const [phone, setPhone] = useState(savedDraft.phone || customerProfile?.phone || '');
  const [altPhone, setAltPhone] = useState(savedDraft.altPhone || '');
  const [email, setEmail] = useState(savedDraft.email || customerProfile?.email || user?.email || '');
  const country = 'Bangladesh';
  const [divisionId, setDivisionId] = useState(savedDraft.divisionId || 'div-dhaka');
  const [districtId, setDistrictId] = useState(savedDraft.districtId || 'dist-dhaka');
  const [upazilaId, setUpazilaId] = useState(savedDraft.upazilaId || 'upz-savar');
  const [unionSelection, setUnionSelection] = useState(savedDraft.unionSelection || '');
  const [customUnion, setCustomUnion] = useState(savedDraft.customUnion || '');
  const [ward, setWard] = useState(savedDraft.ward || '');
  const [areaId, setAreaId] = useState(savedDraft.areaId || 'ar-nabinagar');
  const [customArea, setCustomArea] = useState(savedDraft.customArea || '');
  const [postalCode, setPostalCode] = useState(savedDraft.postalCode || '');
  const [detailedAddress, setDetailedAddress] = useState(savedDraft.detailedAddress || '');
  const [instructions, setInstructions] = useState(savedDraft.instructions || '');
  const [loadedUnions, setLoadedUnions] = useState<BdUnionRecord[]>([]);
  const [unionsLoading, setUnionsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [confirmBtnKey, setConfirmBtnKey] = useState(0);
  const [confirmedBeatOrder, setConfirmedBeatOrder] = useState<Order | null>(null);

  // Field-level smart validation state
  const [nameTouched, setNameTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [addressTouched, setAddressTouched] = useState(false);

  // Input refs for automatic focus on invalid submit
  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const divisionRef = useRef<HTMLButtonElement>(null);
  const districtRef = useRef<HTMLButtonElement>(null);
  const upazilaRef = useRef<HTMLButtonElement>(null);
  const areaRef = useRef<HTMLButtonElement>(null);
  const customAreaRef = useRef<HTMLInputElement>(null);
  const addressRef = useRef<HTMLTextAreaElement>(null);

  // Pip Companion Reactive State (Strictly event-driven, zero automatic timers)
  const [pipExpression, setPipExpression] = useState<PipExpression>('idle');
  const [pipGazeX, setPipGazeX] = useState(0);
  const [pipGazeY, setPipGazeY] = useState(0);
  const [pipMotion, setPipMotion] = useState<'none' | 'nod' | 'shake' | 'rise' | 'jump' | 'wave'>('none');
  const [pipMotionNonce, setPipMotionNonce] = useState(0);
  const [pipMessage, setPipMessage] = useState<string>('');
  const [pipTone, setPipTone] = useState<'neutral' | 'error' | 'success'>('neutral');
  const navTimerRef = useRef<number | null>(null);

  const showPipCheckout =
    interactiveExperience.pipEnabled && interactiveExperience.pageVisibility.checkout;

  const triggerPipMotion = useCallback(
    (
      expr: PipExpression,
      motion: 'none' | 'nod' | 'shake' | 'rise' | 'jump' | 'wave',
      msg?: string,
      tone: 'neutral' | 'error' | 'success' = 'neutral',
      gazeY = 0
    ) => {
      setPipExpression((prev) => (prev === expr ? prev : expr));
      setPipGazeY((prev) => (prev === gazeY ? prev : gazeY));
      if (motion !== 'none') {
        setPipMotion(motion);
        setPipMotionNonce((n) => n + 1);
      } else {
        setPipMotion('none');
      }
      if (msg !== undefined) {
        setPipMessage((prev) => (prev === msg ? prev : msg));
      }
      setPipTone((prev) => (prev === tone ? prev : tone));
    },
    []
  );

  const { updateRobotState, resetRobotState } = useRobotCompanion();

  useEffect(() => {
    const antenna: 'neutral' | 'error' | 'success' | 'active' =
      pipExpression === 'cross' ||
      pipExpression === 'cross-eyed' ||
      pipExpression === 'error' ||
      pipExpression === 'worried'
        ? 'error'
        : pipExpression === 'happy' ||
          pipExpression === 'success' ||
          pipExpression === 'heart' ||
          pipExpression === 'love'
        ? 'success'
        : pipExpression === 'looking' || pipExpression === 'read' || pipExpression === 'loading'
        ? 'active'
        : 'neutral';

    updateRobotState({
      active: true,
      source: 'checkout',
      expression: pipExpression,
      gazeX: pipGazeX,
      gazeY: pipGazeY,
      headMotion: pipMotion,
      motionNonce: pipMotionNonce,
      message: pipMessage,
      tone: pipTone,
      antennaState: antenna,
    });
  }, [
    pipExpression,
    pipGazeX,
    pipGazeY,
    pipMotion,
    pipMotionNonce,
    pipMessage,
    pipTone,
    updateRobotState,
  ]);

  useEffect(() => {
    return () => {
      resetRobotState('checkout');
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, [resetRobotState]);

  // Persist checkout form draft across reloads/network errors
  useEffect(() => {
    try {
      const draft: CheckoutDraft = {
        customerName,
        phone,
        altPhone,
        email,
        divisionId,
        districtId,
        upazilaId,
        unionSelection,
        customUnion,
        ward,
        areaId,
        customArea,
        postalCode,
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
    altPhone,
    email,
    divisionId,
    districtId,
    upazilaId,
    unionSelection,
    customUnion,
    ward,
    areaId,
    customArea,
    postalCode,
    detailedAddress,
    instructions,
  ]);

  // Lazy-load verified unions whenever selected upazila changes
  useEffect(() => {
    let active = true;
    if (!upazilaId) {
      setLoadedUnions([]);
      setUnionsLoading(false);
      return;
    }
    setUnionsLoading(true);
    getUnionsForUpazila(upazilaId)
      .then((list) => {
        if (active) setLoadedUnions(list);
      })
      .finally(() => {
        if (active) setUnionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [upazilaId]);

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
  const districtCityCorps = useMemo(
    () => (selectedDistrict ? getCityCorporationsForDistrict(selectedDistrict.id) : []),
    [selectedDistrict]
  );
  const upazilaPostcodes = useMemo(() => {
    if (selectedUpazila) {
      const exact = getPostcodesForUpazila(selectedUpazila.id);
      if (exact.length > 0) return exact;
    }
    if (selectedDistrict) return getPostcodesForDistrict(selectedDistrict.id);
    return [];
  }, [selectedUpazila, selectedDistrict]);
  const activeAreas = useMemo(
    () => (selectedUpazila?.areas || []).filter((a) => a.isActive),
    [selectedUpazila]
  );
  const selectedAreaObj = useMemo(
    () => activeAreas.find((a) => a.id === areaId),
    [activeAreas, areaId]
  );

  // Build searchable options for each cascading level
  const divisionOptions: SearchableLocationOption[] = useMemo(
    () =>
      activeDivisions.map((d) => ({
        value: d.id,
        labelEn: d.nameEn,
        labelBn: d.nameBn,
      })),
    [activeDivisions]
  );

  const districtOptions: SearchableLocationOption[] = useMemo(
    () =>
      activeDistricts.map((d) => ({
        value: d.id,
        labelEn: d.nameEn,
        labelBn: d.nameBn,
      })),
    [activeDistricts]
  );

  const upazilaOptions: SearchableLocationOption[] = useMemo(
    () =>
      activeUpazilas.map((u) => ({
        value: u.id,
        labelEn: u.nameEn,
        labelBn: u.nameBn,
        badge:
          u.locationType === 'thana'
            ? lang === 'bn'
              ? 'থানা'
              : 'Thana'
            : lang === 'bn'
            ? 'উপজেলা'
            : 'Upazila',
      })),
    [activeUpazilas, lang]
  );

  const unionOrCityOptions: SearchableLocationOption[] = useMemo(() => {
    const cityOpts: SearchableLocationOption[] = districtCityCorps.map((cc) => ({
      value: `cc:${cc.id}`,
      labelEn: cc.nameEn,
      labelBn: cc.nameBn,
      badge: lang === 'bn' ? 'সিটি কর্পো.' : 'City Corp',
    }));
    const unionOpts: SearchableLocationOption[] = loadedUnions.map((un) => ({
      value: `un:${un.id}`,
      labelEn: un.nameEn,
      labelBn: un.nameBn,
      badge: lang === 'bn' ? 'ইউনিয়ন' : 'Union',
    }));
    return [
      ...cityOpts,
      ...unionOpts,
      {
        value: CUSTOM_UNION_VALUE,
        labelEn: 'Enter municipality / union manually',
        labelBn: 'পৌরসভা / ইউনিয়ন নিজে লিখুন',
        badge: lang === 'bn' ? 'ম্যানুয়াল' : 'Manual',
        muted: true,
      },
    ];
  }, [districtCityCorps, loadedUnions, lang]);

  const areaOptions: SearchableLocationOption[] = useMemo(() => {
    const list: SearchableLocationOption[] = activeAreas.map((ar) => ({
      value: ar.id,
      labelEn: ar.nameEn,
      labelBn: ar.nameBn,
    }));
    list.push({
      value: CUSTOM_AREA_VALUE,
      labelEn: "Can't find your area? Enter manually",
      labelBn: 'আপনার এলাকা খুঁজে পাননি? নিজে লিখুন',
      badge: lang === 'bn' ? 'ম্যানুয়াল' : 'Manual',
      muted: true,
    });
    return list;
  }, [activeAreas, lang]);

  const selectedUnionRecord = useMemo(
    () =>
      unionSelection.startsWith('un:')
        ? loadedUnions.find((u) => u.id === unionSelection.slice(3))
        : undefined,
    [unionSelection, loadedUnions]
  );
  const selectedCityCorpRecord = useMemo(
    () =>
      unionSelection.startsWith('cc:')
        ? districtCityCorps.find((cc) => cc.id === unionSelection.slice(3))
        : undefined,
    [unionSelection, districtCityCorps]
  );
  const resolvedUnionOrMunicipality =
    unionSelection === CUSTOM_UNION_VALUE
      ? customUnion.trim()
      : selectedCityCorpRecord
      ? selectedCityCorpRecord.nameEn
      : selectedUnionRecord
      ? selectedUnionRecord.nameEn
      : '';

  const isInsideDhaka =
    selectedDivision?.nameEn.toLowerCase() === 'dhaka' &&
    selectedDistrict?.nameEn.toLowerCase() === 'dhaka';

  const deliveryCharge =
    cart.length === 0
      ? 0
      : isInsideDhaka
      ? settings.delivery.insideDhakaCharge
      : settings.delivery.outsideDhakaCharge;

  const rewardCfg = settings.rewardSettings;
  const availablePoints = Math.max(0, Math.floor(Number(customerProfile?.rewardPoints || 0)));
  const canUseRewards =
    Boolean(user?.uid) &&
    Boolean(rewardCfg?.enabled) &&
    availablePoints >= (rewardCfg?.minRedeemPoints ?? 50) &&
    cartSubtotal > 0;
  const maxRedeemDiscount = canUseRewards
    ? Math.floor((cartSubtotal * (rewardCfg?.maxRedeemPercent ?? 25)) / 100)
    : 0;
  const pointValue = Math.max(0.1, Number(rewardCfg?.pointValueBdt || 1));
  const pointsNeededForMax = Math.floor(maxRedeemDiscount / pointValue);
  const pointsToRedeem =
    useRewardPoints && canUseRewards ? Math.min(availablePoints, pointsNeededForMax) : 0;
  const rewardDiscount = Math.round(pointsToRedeem * pointValue);

  const grandTotal = Math.max(0, cartSubtotal - cartDiscount - rewardDiscount + deliveryCharge);

  const resolvedAreaLabel =
    areaId === CUSTOM_AREA_VALUE
      ? customArea.trim()
      : selectedAreaObj
      ? lang === 'bn'
        ? selectedAreaObj.nameBn
        : selectedAreaObj.nameEn
      : '';

  // Live computed field validations
  const nameValidation = useMemo(() => validateCustomerName(customerName, lang), [customerName, lang]);
  const phoneValidation = useMemo(() => validateBdPhone(phone, lang), [phone, lang]);
  const addressValidation = useMemo(
    () => validateDetailedAddress(detailedAddress, lang),
    [detailedAddress, lang]
  );

  const nameError = nameTouched && !nameValidation.valid ? nameValidation.error : '';
  const phoneError = phoneTouched && !phoneValidation.valid ? phoneValidation.error : '';
  const addressError = addressTouched && !addressValidation.valid ? addressValidation.error : '';

  const computeTypingGazeX = (valLength: number) =>
    Math.max(-0.9, Math.min(0.9, (valLength / 20) * 1.8 - 0.9));

  const checkAnyRemainingInvalidFormat = useCallback(
    (overrides?: {
      name?: string;
      phone?: string;
      address?: string;
      nTouched?: boolean;
      pTouched?: boolean;
      aTouched?: boolean;
    }): { msg: string; type: 'cross-eyed' | 'confused' } | null => {
      const nVal = overrides?.name ?? customerName;
      const pVal = overrides?.phone ?? phone;
      const aVal = overrides?.address ?? detailedAddress;
      const nT = overrides?.nTouched ?? nameTouched;
      const pT = overrides?.pTouched ?? phoneTouched;
      const aT = overrides?.aTouched ?? addressTouched;

      const nCheck = validateCustomerName(nVal, lang);
      const pCheck = validateBdPhone(pVal, lang);
      const aCheck = validateDetailedAddress(aVal, lang);

      if (pT && pVal.trim() && !pCheck.valid) return { msg: pCheck.error, type: 'cross-eyed' };
      if (nT && nVal.trim() && !nCheck.valid) return { msg: nCheck.error, type: 'cross-eyed' };
      if (aT && aVal.trim() && !aCheck.valid) return { msg: aCheck.error, type: 'cross-eyed' };

      if (nT && !nVal.trim()) return { msg: nCheck.error, type: 'confused' };
      if (pT && !pVal.trim()) return { msg: pCheck.error, type: 'confused' };
      if (aT && !aVal.trim()) return { msg: aCheck.error, type: 'confused' };
      return null;
    },
    [customerName, phone, detailedAddress, nameTouched, phoneTouched, addressTouched, lang]
  );

  const handleNameChange = (val: string) => {
    setCustomerName(val);
    setFormError('');
    setPipGazeX(computeTypingGazeX(val.length));
    const res = validateCustomerName(val, lang);
    if (res.valid && val.trim().length >= 2) {
      triggerPipMotion(
        'happy',
        'nod',
        lang === 'bn' ? 'চমৎকার! নাম সঠিক হয়েছে।' : 'Name looks valid ✓',
        'success',
        0.45
      );
    } else if (nameTouched && !res.valid && val.trim().length > 0) {
      triggerPipMotion('cross-eyed', 'shake', res.error, 'error', 0.45);
    } else {
      triggerPipMotion(
        'looking',
        'none',
        lang === 'bn' ? 'নাম পড়ছি...' : 'Reading your name...',
        'neutral',
        0.45
      );
    }
  };

  const handleNameBlur = () => {
    setNameTouched(true);
    setPipGazeX(0);
    if (!customerName.trim()) {
      triggerPipMotion('confused', 'none', nameValidation.error, 'neutral');
      return;
    }
    if (!nameValidation.valid) {
      triggerPipMotion('cross-eyed', 'shake', nameValidation.error, 'error');
      return;
    }
    const otherErr = checkAnyRemainingInvalidFormat({ nTouched: true, name: customerName });
    if (otherErr) {
      triggerPipMotion(otherErr.type, 'none', otherErr.msg, otherErr.type === 'cross-eyed' ? 'error' : 'neutral');
    } else {
      triggerPipMotion(
        'happy',
        'nod',
        lang === 'bn' ? 'নাম যাচাই সম্পন্ন ✓' : 'Name verified ✓',
        'success'
      );
    }
  };

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    setFormError('');
    setPipGazeX(computeTypingGazeX(val.length));
    const res = validateBdPhone(val, lang);
    if (res.valid) {
      triggerPipMotion(
        'happy',
        'nod',
        lang === 'bn' ? 'সঠিক বাংলাদেশী নম্বর ✓' : 'Valid BD mobile ✓',
        'success',
        0.45
      );
    } else if (
      val.trim().length > 0 &&
      (phoneTouched || res.normalized.length >= 11 || /[a-zA-Z]/.test(val))
    ) {
      triggerPipMotion('cross-eyed', 'shake', res.error, 'error', 0.45);
    } else {
      triggerPipMotion(
        'looking',
        'none',
        lang === 'bn' ? '১১ সংখ্যার মোবাইল নম্বর দিন...' : 'Checking BD mobile number...',
        'neutral',
        0.45
      );
    }
  };

  const handlePhoneBlur = () => {
    setPhoneTouched(true);
    setPipGazeX(0);
    if (!phone.trim()) {
      triggerPipMotion('confused', 'none', phoneValidation.error, 'neutral');
      return;
    }
    if (!phoneValidation.valid) {
      triggerPipMotion('cross-eyed', 'shake', phoneValidation.error, 'error');
      return;
    }
    const otherErr = checkAnyRemainingInvalidFormat({ pTouched: true, phone });
    if (otherErr) {
      triggerPipMotion(otherErr.type, 'none', otherErr.msg, otherErr.type === 'cross-eyed' ? 'error' : 'neutral');
    } else {
      triggerPipMotion(
        'happy',
        'nod',
        lang === 'bn' ? 'নম্বরটি সঠিক ✓' : 'Mobile number verified ✓',
        'success'
      );
    }
  };

  const handleAddressChange = (val: string) => {
    setDetailedAddress(val);
    setFormError('');
    setPipGazeX(computeTypingGazeX(val.length));
    const res = validateDetailedAddress(val, lang);
    if (res.valid && val.trim().length >= 6) {
      triggerPipMotion(
        'happy',
        'nod',
        lang === 'bn' ? 'ডেলিভারি ঠিকানা প্রস্তুত ✓' : 'Address looks clear ✓',
        'success',
        0.5
      );
    } else if (addressTouched && !res.valid && val.trim().length > 0) {
      triggerPipMotion('cross-eyed', 'shake', res.error, 'error', 0.5);
    } else {
      triggerPipMotion(
        'looking',
        'none',
        lang === 'bn' ? 'ডেলিভারি ঠিকানা লিখুন...' : 'Reading address...',
        'neutral',
        0.5
      );
    }
  };

  const handleAddressBlur = () => {
    setAddressTouched(true);
    setPipGazeX(0);
    if (!detailedAddress.trim()) {
      triggerPipMotion('confused', 'none', addressValidation.error, 'neutral');
      return;
    }
    if (!addressValidation.valid) {
      triggerPipMotion('cross-eyed', 'shake', addressValidation.error, 'error');
      return;
    }
    const otherErr = checkAnyRemainingInvalidFormat({ aTouched: true, address: detailedAddress });
    if (otherErr) {
      triggerPipMotion(otherErr.type, 'none', otherErr.msg, otherErr.type === 'cross-eyed' ? 'error' : 'neutral');
    } else {
      triggerPipMotion(
        'happy',
        'nod',
        lang === 'bn' ? 'ঠিকানা যাচাই সম্পন্ন ✓' : 'Address verified ✓',
        'success'
      );
    }
  };

  const handleDivisionChange = (nextDivId: string) => {
    setDivisionId(nextDivId);
    setDistrictId('');
    setUpazilaId('');
    setUnionSelection('');
    setCustomUnion('');
    setWard('');
    setAreaId('');
    setCustomArea('');
    setPostalCode('');
    if (!nextDivId) {
      triggerPipMotion('confused', 'none', lang === 'bn' ? 'বিভাগ নির্বাচন করুন!' : 'Please select Division.', 'neutral');
    } else {
      triggerPipMotion('looking', 'none', lang === 'bn' ? 'এখন জেলা নির্বাচন করুন...' : 'Now select District...', 'neutral', 0.45);
    }
  };

  const handleDistrictChange = (nextDistId: string) => {
    setDistrictId(nextDistId);
    setUpazilaId('');
    setUnionSelection('');
    setCustomUnion('');
    setWard('');
    setAreaId('');
    setCustomArea('');
    setPostalCode('');
    if (!nextDistId) {
      triggerPipMotion('confused', 'none', lang === 'bn' ? 'জেলা নির্বাচন করুন!' : 'Please select District.', 'neutral');
    } else {
      triggerPipMotion('looking', 'none', lang === 'bn' ? 'এখন উপজেলা বা থানা দিন...' : 'Now select Upazila...', 'neutral', 0.45);
    }
  };

  const handleUpazilaChange = (nextUpzId: string) => {
    setUpazilaId(nextUpzId);
    setUnionSelection('');
    setCustomUnion('');
    setAreaId('');
    setCustomArea('');
    const matchedCodes = getPostcodesForUpazila(nextUpzId);
    if (matchedCodes.length === 1 && matchedCodes[0].postcode) {
      setPostalCode(matchedCodes[0].postcode);
    } else {
      setPostalCode('');
    }
    if (!nextUpzId) {
      triggerPipMotion('confused', 'none', lang === 'bn' ? 'উপজেলা / থানা নির্বাচন করুন!' : 'Please select Upazila.', 'neutral');
    } else {
      triggerPipMotion('looking', 'none', lang === 'bn' ? 'এখন এলাকা নির্বাচন করুন...' : 'Now select Area...', 'neutral', 0.45);
    }
  };

  const validateAllBeforeSubmit = (): boolean => {
    setNameTouched(true);
    setPhoneTouched(true);
    setAddressTouched(true);

    if (!customerName.trim()) {
      setFormError(nameValidation.error);
      triggerPipMotion('confused', 'shake', nameValidation.error, 'error');
      nameInputRef.current?.focus();
      return false;
    }
    if (!nameValidation.valid) {
      setFormError(nameValidation.error);
      triggerPipMotion('cross-eyed', 'shake', nameValidation.error, 'error');
      nameInputRef.current?.focus();
      return false;
    }
    if (!phone.trim()) {
      setFormError(phoneValidation.error);
      triggerPipMotion('confused', 'shake', phoneValidation.error, 'error');
      phoneInputRef.current?.focus();
      return false;
    }
    if (!phoneValidation.valid) {
      setFormError(phoneValidation.error);
      triggerPipMotion('cross-eyed', 'shake', phoneValidation.error, 'error');
      phoneInputRef.current?.focus();
      return false;
    }
    if (!selectedDivision) {
      const msg = lang === 'bn' ? 'অনুগ্রহ করে বিভাগ নির্বাচন করুন।' : 'Please select Division.';
      setFormError(msg);
      triggerPipMotion('confused', 'shake', msg, 'error');
      divisionRef.current?.focus();
      return false;
    }
    if (!selectedDistrict) {
      const msg = lang === 'bn' ? 'অনুগ্রহ করে জেলা নির্বাচন করুন।' : 'Please select District.';
      setFormError(msg);
      triggerPipMotion('confused', 'shake', msg, 'error');
      districtRef.current?.focus();
      return false;
    }
    if (!selectedUpazila) {
      const msg = lang === 'bn' ? 'অনুগ্রহ করে উপজেলা / থানা নির্বাচন করুন।' : 'Please select Upazila / Thana.';
      setFormError(msg);
      triggerPipMotion('confused', 'shake', msg, 'error');
      upazilaRef.current?.focus();
      return false;
    }
    if (!resolvedAreaLabel) {
      const msg =
        lang === 'bn'
          ? 'আপনার এলাকা নির্বাচন করুন অথবা নিজে লিখুন।'
          : 'Please select your Area or enter your custom locality.';
      setFormError(msg);
      triggerPipMotion('confused', 'shake', msg, 'error');
      if (areaId === CUSTOM_AREA_VALUE) {
        customAreaRef.current?.focus();
      } else {
        areaRef.current?.focus();
      }
      return false;
    }
    if (!detailedAddress.trim()) {
      setFormError(addressValidation.error);
      triggerPipMotion('confused', 'shake', addressValidation.error, 'error');
      addressRef.current?.focus();
      return false;
    }
    if (!addressValidation.valid) {
      setFormError(addressValidation.error);
      triggerPipMotion('cross-eyed', 'shake', addressValidation.error, 'error');
      addressRef.current?.focus();
      return false;
    }
    return true;
  };

  const handleProceedToReview = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmitError('');
    if (!validateAllBeforeSubmit()) return;

    triggerPipMotion(
      'happy',
      'nod',
      lang === 'bn' ? 'সব তথ্য যাচাই সম্পন্ন! অর্ডার রিভিউ করুন।' : 'All details verified! Review your order.',
      'success'
    );
    setStep('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePlaceFinalOrder = async () => {
    if (isSubmitting || cart.length === 0) return;
    if (!validateAllBeforeSubmit()) {
      setStep('form');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');
    triggerPipMotion(
      'loading',
      'rise',
      lang === 'bn' ? 'অর্ডার জমা হচ্ছে, একটু অপেক্ষা করুন...' : 'Submitting your order...',
      'neutral'
    );

    try {
      const cleanPhone = phoneValidation.normalized;
      const phoneLast4 = cleanPhone.slice(-4);
      const rand4 = Math.floor(1000 + Math.random() * 9000);
      const rand6 = Math.floor(100000 + Math.random() * 900000);
      const orderId = `DHR-${Date.now().toString().slice(-6)}-${rand4}`;
      const trackingId = `TRK-${rand6}`;

      const deliveryMethodLabel = isInsideDhaka ? 'Inside Dhaka Standard' : 'Outside Dhaka Courier';
      const savedOrder = await placeOrderAtomic({
        id: orderId,
        trackingId,
        userId: user?.uid,
        isGuest: !user,
        customerName: nameValidation.normalized,
        phone: cleanPhone,
        altPhone: altPhone.trim() || undefined,
        email: email.trim() || undefined,
        phoneLast4,
        country,
        division: selectedDivision?.nameEn || 'Dhaka',
        divisionId: selectedDivision?.id,
        district: selectedDistrict?.nameEn || 'Dhaka',
        districtId: selectedDistrict?.id,
        upazila: selectedUpazila?.nameEn || 'Savar',
        upazilaId: selectedUpazila?.id,
        upazilaType: selectedUpazila?.locationType,
        unionOrMunicipality: resolvedUnionOrMunicipality || undefined,
        unionId: selectedUnionRecord?.id,
        cityCorporationId: selectedCityCorpRecord?.id || selectedUpazila?.cityCorporationId,
        ward: ward.trim() || undefined,
        area: resolvedAreaLabel,
        postalCode: postalCode.trim() || undefined,
        detailedAddress: addressValidation.normalized,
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
        discount: cartDiscount + rewardDiscount,
        couponCode: appliedCoupon?.code,
        deliveryCharge,
        deliveryMethod: deliveryMethodLabel,
        total: grandTotal,
        paymentMethod: 'COD',
        paymentStatus: 'Pending',
      });

      if (user?.uid && pointsToRedeem > 0) {
        redeemRewardPointsForOrder({
          uid: user.uid,
          customerName: nameValidation.normalized,
          currentPoints: availablePoints,
          pointsToRedeem,
          orderId: savedOrder.id,
        }).catch(() => {});
      }

      // ONLY after Firestore confirms order creation -> Pip celebrates with success!
      sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);
      try {
        sessionStorage.setItem('dhr_order_success_anim_id', savedOrder.id);
      } catch {
        // Ignore storage errors
      }
      setLastConfirmedOrder(savedOrder);
      setConfirmedBeatOrder(savedOrder);
      triggerPipMotion(
        'excited',
        'jump',
        lang === 'bn'
          ? `আপনার অর্ডার সফল হয়েছে! (${savedOrder.id})`
          : `Your order was successful! (${savedOrder.id})`,
        'success'
      );

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const delayMs = showPipCheckout && !prefersReduced ? 750 : 0;

      navTimerRef.current = window.setTimeout(() => {
        clearCart();
        navigate('/order-confirmation');
      }, delayMs);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : lang === 'bn'
          ? 'অর্ডার জমা দিতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Could not place your order. Please check your connection and try again.';
      setSubmitError(msg);
      triggerPipMotion('error', 'shake', msg, 'error');
      showToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!settingsLoaded && !initialDataReady && showCartSkeleton) {
    return <CartPageSkeleton />;
  }

  if (cart.length === 0 && !confirmedBeatOrder) {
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
    <main className="dhr-container px-4 md:px-6 py-6 md:py-10 space-y-6">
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

      {/* Brief post-creation confirmation beat before navigation */}
      {confirmedBeatOrder && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex flex-wrap items-center justify-between gap-4 animate-pop-in">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            <div>
              <div className="text-sm font-bold text-emerald-950">
                {lang === 'bn'
                  ? `অর্ডার সফলভাবে গৃহীত হয়েছে! (${confirmedBeatOrder.id})`
                  : `Order confirmed! (${confirmedBeatOrder.id})`}
              </div>
              <div className="text-xs text-emerald-800">
                Tracking ID: <strong className="font-mono-tabular">{confirmedBeatOrder.trackingId}</strong>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (navTimerRef.current !== null) window.clearTimeout(navTimerRef.current);
              clearCart();
              navigate('/order-confirmation');
            }}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
          >
            {lang === 'bn' ? 'অর্ডার বিবরণ দেখুন' : 'View Confirmation'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Address & Payment Form OR Review Panel */}
        <div className="lg:col-span-7 space-y-6">
          {step === 'form' ? (
            <form onSubmit={handleProceedToReview} noValidate className="space-y-6">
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
                {showPipCheckout && pipMessage && (
                  <div className="lg:hidden rounded-xl bg-[#F0F7FF]/95 border border-[#CFE0F5] px-3.5 py-2.5">
                    <div className="text-[11px] font-semibold text-[#1677FF]">
                      DHR Bot · {lang === 'bn' ? 'গ্রাহক তথ্য যাচাই' : 'Order Info Guide'}
                    </div>
                    <p
                      className={`text-xs font-medium mt-0.5 leading-snug ${
                        pipTone === 'error'
                          ? 'text-red-700'
                          : pipTone === 'success'
                          ? 'text-emerald-800'
                          : 'text-[#334155]'
                      }`}
                    >
                      {pipMessage}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Customer Name with Smart Validation */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="chk-name" className="block text-xs font-semibold">
                        {t.checkout.fullName} *
                      </label>
                      {nameTouched && nameValidation.valid && (
                        <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'সঠিক' : 'Valid'}</span>
                        </span>
                      )}
                    </div>
                    <input
                      id="chk-name"
                      ref={nameInputRef}
                      type="text"
                      required
                      aria-invalid={Boolean(nameError)}
                      value={customerName}
                      onFocus={() => {
                        setPipGazeX(computeTypingGazeX(customerName.length));
                        if (nameTouched && customerName.trim() && !nameValidation.valid) {
                          triggerPipMotion('cross-eyed', 'none', nameValidation.error, 'error', 0.45);
                        } else {
                          triggerPipMotion(
                            'looking',
                            'none',
                            lang === 'bn' ? 'আপনার নাম লিখুন...' : 'Type your full name...',
                            'neutral',
                            0.45
                          );
                        }
                      }}
                      onChange={(e) => handleNameChange(e.target.value)}
                      onBlur={handleNameBlur}
                      placeholder={lang === 'bn' ? 'আপনার পূর্ণ নাম (যেমন: রাকিব হাসান)' : 'Your full name'}
                      className={`w-full h-11 px-3.5 rounded-xl text-sm focus:outline-none transition-colors ${
                        nameError
                          ? 'bg-red-50/50 border-2 border-red-400 text-red-900 focus:border-red-500'
                          : nameTouched && nameValidation.valid
                          ? 'bg-[var(--dhr-canvas)] border border-emerald-400 focus:border-emerald-600'
                          : 'bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] focus:border-[var(--dhr-accent)]'
                      }`}
                    />
                    {nameError && (
                      <p role="alert" className="text-[11px] font-medium text-red-600 animate-page-enter">
                        {nameError}
                      </p>
                    )}
                  </div>

                  {/* Bangladesh Mobile Number with Smart Validation */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="chk-phone" className="block text-xs font-semibold">
                        {t.checkout.mobile} *
                      </label>
                      {phoneTouched && phoneValidation.valid && (
                        <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>01XXX</span>
                        </span>
                      )}
                    </div>
                    <input
                      id="chk-phone"
                      ref={phoneInputRef}
                      type="tel"
                      required
                      aria-invalid={Boolean(phoneError)}
                      value={phone}
                      onFocus={() => {
                        setPipGazeX(computeTypingGazeX(phone.length));
                        if (phoneTouched && phone.trim() && !phoneValidation.valid) {
                          triggerPipMotion('cross-eyed', 'none', phoneValidation.error, 'error', 0.45);
                        } else {
                          triggerPipMotion(
                            'looking',
                            'none',
                            lang === 'bn'
                              ? '01XXXXXXXXX বা +8801XXXXXXXXX ফরম্যাটে নম্বর দিন'
                              : 'Accepts 01XXXXXXXXX or +8801XXXXXXXXX',
                            'neutral',
                            0.45
                          );
                        }
                      }}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      onBlur={handlePhoneBlur}
                      placeholder={t.checkout.mobileHint}
                      className={`w-full h-11 px-3.5 rounded-xl text-sm tabular-nums focus:outline-none transition-colors ${
                        phoneError
                          ? 'bg-red-50/50 border-2 border-red-400 text-red-900 focus:border-red-500'
                          : phoneTouched && phoneValidation.valid
                          ? 'bg-[var(--dhr-canvas)] border border-emerald-400 focus:border-emerald-600'
                          : 'bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] focus:border-[var(--dhr-accent)]'
                      }`}
                    />
                    {phoneError && (
                      <p role="alert" className="text-[11px] font-medium text-red-600 animate-page-enter">
                        {phoneError}
                      </p>
                    )}
                  </div>
                  {/* Optional Alternative Phone & Email */}
                  <div className="space-y-1.5">
                    <label htmlFor="chk-alt-phone" className="block text-xs font-semibold">
                      {lang === 'bn' ? 'বিকল্প মোবাইল নম্বর (ঐচ্ছিক)' : 'Alternative Mobile (Optional)'}
                    </label>
                    <input
                      id="chk-alt-phone"
                      type="tel"
                      value={altPhone}
                      onChange={(e) => setAltPhone(e.target.value)}
                      placeholder={lang === 'bn' ? '01XXXXXXXXX (ঐচ্ছিক)' : '01XXXXXXXXX (optional)'}
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm tabular-nums focus:outline-none focus:border-[var(--dhr-accent)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="chk-email" className="block text-xs font-semibold">
                      {lang === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Email Address (Optional)'}
                    </label>
                    <input
                      id="chk-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={lang === 'bn' ? 'name@example.com' : 'name@example.com'}
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm focus:outline-none focus:border-[var(--dhr-accent)]"
                    />
                  </div>
                </div>

                {/* Cascading Bangladesh Location Selector (Complete 8 Divisions / 64 Districts / 497 Upazilas + 18 Metro Thanas) */}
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
                    <label htmlFor="chk-division" className="block text-xs font-semibold">
                      {t.checkout.division} *
                    </label>
                    <SearchableLocationSelect
                      id="chk-division"
                      ref={divisionRef}
                      lang={lang}
                      value={selectedDivision?.id || ''}
                      options={divisionOptions}
                      onFocus={() =>
                        triggerPipMotion('looking', 'none', lang === 'bn' ? 'বিভাগ নির্বাচন করুন...' : 'Select Division...', 'neutral', 0.45)
                      }
                      onChange={handleDivisionChange}
                      placeholder={t.checkout.selectDivision}
                      searchPlaceholder={lang === 'bn' ? 'বিভাগ খুঁজুন (যেমন: চট্টগ্রাম)...' : 'Search division (e.g. Chattogram)...'}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="chk-district" className="block text-xs font-semibold">
                      {t.checkout.district} *
                    </label>
                    <SearchableLocationSelect
                      id="chk-district"
                      ref={districtRef}
                      lang={lang}
                      value={districtId}
                      options={districtOptions}
                      disabled={!selectedDivision}
                      onFocus={() =>
                        triggerPipMotion('looking', 'none', lang === 'bn' ? 'জেলা নির্বাচন করুন...' : 'Select District...', 'neutral', 0.45)
                      }
                      onChange={handleDistrictChange}
                      placeholder={t.checkout.selectDistrict}
                      searchPlaceholder={lang === 'bn' ? 'জেলা খুঁজুন (যেমন: নোয়াখালী)...' : 'Search district (e.g. Noakhali)...'}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="chk-upazila" className="block text-xs font-semibold">
                      {t.checkout.upazila} *
                    </label>
                    <SearchableLocationSelect
                      id="chk-upazila"
                      ref={upazilaRef}
                      lang={lang}
                      value={upazilaId}
                      options={upazilaOptions}
                      disabled={!selectedDistrict}
                      onFocus={() =>
                        triggerPipMotion('looking', 'none', lang === 'bn' ? 'উপজেলা বা থানা নির্বাচন করুন...' : 'Select Upazila / Thana...', 'neutral', 0.45)
                      }
                      onChange={handleUpazilaChange}
                      placeholder={t.checkout.selectUpazila}
                      searchPlaceholder={lang === 'bn' ? 'উপজেলা বা থানা খুঁজুন...' : 'Search upazila or metro thana...'}
                    />
                  </div>

                  {/* Level 5: Union / City Corporation / Municipality (Optional, verified unions lazy-loaded) */}
                  <div className="space-y-1.5">
                    <label htmlFor="chk-union" className="block text-xs font-semibold">
                      {lang === 'bn'
                        ? 'ইউনিয়ন / সিটি কর্পোরেশন / পৌরসভা (ঐচ্ছিক)'
                        : 'Union / City Corp / Municipality (Optional)'}
                    </label>
                    <SearchableLocationSelect
                      id="chk-union"
                      lang={lang}
                      value={unionSelection}
                      options={unionOrCityOptions}
                      disabled={!selectedUpazila}
                      loading={unionsLoading}
                      allowClear
                      onChange={(val) => {
                        setUnionSelection(val);
                        if (val !== CUSTOM_UNION_VALUE) setCustomUnion('');
                      }}
                      placeholder={
                        lang === 'bn' ? 'ইউনিয়ন বা সিটি কর্পোরেশন নির্বাচন করুন' : 'Select union or city corporation'
                      }
                      searchPlaceholder={lang === 'bn' ? 'ইউনিয়ন বা সিটি কর্পোরেশন খুঁজুন...' : 'Search union or city corp...'}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="chk-ward" className="block text-xs font-semibold">
                      {lang === 'bn' ? 'ওয়ার্ড নং (ঐচ্ছিক)' : 'Ward No (Optional)'}
                    </label>
                    <input
                      id="chk-ward"
                      type="text"
                      value={ward}
                      onChange={(e) => setWard(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: ওয়ার্ড ০৫' : 'e.g. Ward 05'}
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm focus:outline-none focus:border-[var(--dhr-accent)]"
                    />
                  </div>

                  {unionSelection === CUSTOM_UNION_VALUE && (
                    <div className="sm:col-span-2 space-y-1.5 animate-pop-in">
                      <label htmlFor="chk-custom-union" className="block text-xs font-semibold text-[var(--dhr-accent)]">
                        {lang === 'bn' ? 'পৌরসভা / ইউনিয়নের নাম লিখুন' : 'Enter Municipality / Union Name'}
                      </label>
                      <input
                        id="chk-custom-union"
                        type="text"
                        value={customUnion}
                        onChange={(e) => setCustomUnion(e.target.value)}
                        placeholder={lang === 'bn' ? 'যেমন: চৌমুহনী পৌরসভা' : 'e.g. Chowmuhani Municipality'}
                        className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-accent)] text-sm focus:outline-none"
                      />
                    </div>
                  )}

                  {/* Level 6: Village / Area / Mohalla (Searchable + Manual Fallback) & Postal Code */}
                  <div className="space-y-1.5">
                    <label htmlFor="chk-area" className="block text-xs font-semibold">
                      {t.checkout.area} *
                    </label>
                    <SearchableLocationSelect
                      id="chk-area"
                      ref={areaRef}
                      lang={lang}
                      value={areaId}
                      options={areaOptions}
                      disabled={!selectedUpazila}
                      onFocus={() =>
                        triggerPipMotion('looking', 'none', lang === 'bn' ? 'আপনার এলাকা বেছে নিন...' : 'Select Area...', 'neutral', 0.45)
                      }
                      onChange={(val) => {
                        setAreaId(val);
                        // Auto-fill postal code when user selects a post-office area like "Name (1344)"
                        const matched = activeAreas.find((a) => a.id === val);
                        const pcMatch = matched?.nameEn.match(/\((\d{4})\)$/);
                        if (pcMatch && pcMatch[1]) {
                          setPostalCode(pcMatch[1]);
                        }
                        if (!val) {
                          triggerPipMotion('confused', 'none', lang === 'bn' ? 'এলাকা নির্বাচন বাকি!' : 'Area selection required!', 'neutral');
                        } else if (val === CUSTOM_AREA_VALUE) {
                          triggerPipMotion('looking', 'none', lang === 'bn' ? 'এলাকার নাম লিখুন...' : 'Type your custom area...', 'neutral', 0.45);
                        } else {
                          const otherErr = checkAnyRemainingInvalidFormat();
                          if (otherErr) {
                            triggerPipMotion(otherErr.type, 'none', otherErr.msg, otherErr.type === 'cross-eyed' ? 'error' : 'neutral');
                          } else {
                            triggerPipMotion('happy', 'nod', lang === 'bn' ? 'এলাকা নির্বাচিত ✓' : 'Area selected ✓', 'success');
                          }
                        }
                      }}
                      placeholder={t.checkout.selectArea}
                      searchPlaceholder={lang === 'bn' ? 'গ্রাম / এলাকা / পোস্ট অফিস খুঁজুন...' : 'Search village, area, or post office...'}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="chk-postcode" className="block text-xs font-semibold">
                      {lang === 'bn' ? 'পোস্টাল কোড (ঐচ্ছিক)' : 'Postal Code (Optional)'}
                    </label>
                    <input
                      id="chk-postcode"
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder={
                        upazilaPostcodes[0]?.postcode
                          ? lang === 'bn'
                            ? `যেমন: ${upazilaPostcodes[0].postcode}`
                            : `e.g. ${upazilaPostcodes[0].postcode}`
                          : lang === 'bn'
                          ? '৪ সংখ্যার পোস্ট কোড'
                          : '4-digit postal code'
                      }
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm tabular-nums focus:outline-none focus:border-[var(--dhr-accent)]"
                    />
                    {upazilaPostcodes.length > 0 && upazilaPostcodes.length <= 6 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {Array.from(new Set(upazilaPostcodes.map((p) => p.postcode))).slice(0, 4).map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => setPostalCode(code)}
                            className={`text-[10px] px-1.5 py-0.5 rounded border tabular-nums cursor-pointer ${
                              postalCode === code
                                ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] border-[var(--dhr-accent)]'
                                : 'bg-[var(--dhr-surface)] border-[var(--dhr-border)] text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
                            }`}
                          >
                            {code}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {areaId === CUSTOM_AREA_VALUE && (
                    <div className="sm:col-span-2 space-y-1.5 animate-pop-in">
                      <label className="block text-xs font-semibold text-[var(--dhr-accent)]">
                        {t.checkout.customAreaLabel} *
                      </label>
                      <input
                        ref={customAreaRef}
                        type="text"
                        required
                        value={customArea}
                        onFocus={() => {
                          setPipGazeX(computeTypingGazeX(customArea.length));
                          triggerPipMotion('looking', 'none', lang === 'bn' ? 'এলাকার নাম লিখুন...' : 'Enter your area name...', 'neutral', 0.45);
                        }}
                        onBlur={() => {
                          setPipGazeX(0);
                          if (!customArea.trim()) {
                            triggerPipMotion('confused', 'none', lang === 'bn' ? 'এলাকার নাম দেওয়া বাকি!' : 'Area name required!', 'neutral');
                          }
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomArea(val);
                          setPipGazeX(computeTypingGazeX(val.length));
                          if (val.trim().length >= 3) {
                            triggerPipMotion('happy', 'none', lang === 'bn' ? 'এলাকা ঠিক আছে ✓' : 'Area noted ✓', 'success', 0.45);
                          }
                        }}
                        placeholder={t.checkout.customAreaPlaceholder}
                        className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-accent)] text-sm focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="chk-address" className="block text-xs font-semibold">
                    {t.checkout.detailedAddress} *
                  </label>
                  <textarea
                    id="chk-address"
                    ref={addressRef}
                    rows={2}
                    required
                    aria-invalid={Boolean(addressError)}
                    value={detailedAddress}
                    onFocus={() => {
                      setPipGazeX(computeTypingGazeX(detailedAddress.length));
                      if (addressTouched && detailedAddress.trim() && !addressValidation.valid) {
                        triggerPipMotion('cross-eyed', 'none', addressValidation.error, 'error', 0.5);
                      } else {
                        triggerPipMotion(
                          'looking',
                          'none',
                          lang === 'bn' ? 'বাসা ও রোড নম্বর লিখুন...' : 'Enter house & road details...',
                          'neutral',
                          0.5
                        );
                      }
                    }}
                    onChange={(e) => handleAddressChange(e.target.value)}
                    onBlur={handleAddressBlur}
                    placeholder={
                      lang === 'bn'
                        ? 'বাসা নং, রোড নং, ব্লক বা পরিচিত ল্যান্ডমার্ক লিখুন...'
                        : 'House no, Road no, Flat, Landmark...'
                    }
                    className={`w-full p-3 rounded-xl text-sm focus:outline-none transition-colors ${
                      addressError
                        ? 'bg-red-50/50 border-2 border-red-400 text-red-900 focus:border-red-500'
                        : addressTouched && addressValidation.valid
                        ? 'bg-[var(--dhr-canvas)] border border-emerald-400 focus:border-emerald-600'
                        : 'bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] focus:border-[var(--dhr-accent)]'
                    }`}
                  />
                  {addressError && (
                    <p role="alert" className="text-[11px] font-medium text-red-600 animate-page-enter">
                      {addressError}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">{t.checkout.instructions}</label>
                  <input
                    type="text"
                    value={instructions}
                    onFocus={() => {
                      setPipGazeX(computeTypingGazeX(instructions.length));
                      triggerPipMotion('looking', 'none', lang === 'bn' ? 'বিশেষ কোনো নির্দেশনা থাকলে লিখুন...' : 'Any delivery instructions...', 'neutral', 0.5);
                    }}
                    onBlur={() => {
                      setPipGazeX(0);
                      const otherErr = checkAnyRemainingInvalidFormat();
                      if (otherErr) {
                        triggerPipMotion(otherErr.type, 'none', otherErr.msg, otherErr.type === 'cross-eyed' ? 'error' : 'neutral');
                      } else if (
                        nameValidation.valid &&
                        phoneValidation.valid &&
                        selectedDivision &&
                        selectedDistrict &&
                        selectedUpazila &&
                        resolvedAreaLabel &&
                        addressValidation.valid
                      ) {
                        triggerPipMotion('happy', 'none', lang === 'bn' ? 'সব তথ্য প্রস্তুত ✓' : 'All details ready ✓', 'success');
                      } else {
                        triggerPipMotion('idle', 'none', '', 'neutral');
                      }
                    }}
                    onChange={(e) => {
                      setInstructions(e.target.value);
                      setPipGazeX(computeTypingGazeX(e.target.value.length));
                    }}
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
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 animate-page-enter"
                >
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
                  onClick={() => {
                    setStep('form');
                    triggerPipMotion('idle', 'none', '', 'neutral');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--dhr-accent)] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t.checkout.backToEdit}</span>
                </button>
              </div>

              {showPipCheckout && (
                <div className="lg:hidden rounded-xl bg-[#F0F7FF] border border-[#CFE0F5] px-3.5 py-2.5">
                  <div className="text-[11px] font-semibold text-[#1677FF]">
                    DHR Bot · {lang === 'bn' ? 'অর্ডার কনফার্মেশন' : 'Order Confirmation'}
                  </div>
                  <p
                    className={`text-xs font-medium mt-0.5 leading-snug ${
                      pipTone === 'error'
                        ? 'text-red-700'
                        : pipTone === 'success'
                        ? 'text-emerald-800'
                        : 'text-[#334155]'
                    }`}
                  >
                    {pipMessage ||
                      (lang === 'bn'
                        ? 'তথ্য যাচাই শেষ — এখন অর্ডার কনফার্ম করুন।'
                        : 'All details verified — ready to place order.')}
                  </p>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/65 border border-[var(--dhr-border)] text-sm space-y-1">
                <div className="font-semibold">
                  {nameValidation.normalized || customerName} ·{' '}
                  <span className="tabular-nums">{phoneValidation.normalized || phone}</span>
                  {altPhone.trim() ? (
                    <span className="text-xs font-normal text-[var(--dhr-muted)] tabular-nums">
                      {' '}
                      / {altPhone.trim()}
                    </span>
                  ) : null}
                </div>
                {email.trim() && (
                  <div className="text-xs text-[var(--dhr-muted)]">{email.trim()}</div>
                )}
                <div className="text-xs text-[var(--dhr-muted)]">
                  {[
                    detailedAddress,
                    resolvedAreaLabel,
                    ward.trim() ? `Ward ${ward.trim()}` : '',
                    resolvedUnionOrMunicipality,
                    selectedUpazila?.nameEn,
                    selectedDistrict?.nameEn,
                    selectedDivision?.nameEn,
                    postalCode.trim() ? `PC ${postalCode.trim()}` : '',
                    country,
                  ]
                    .filter(Boolean)
                    .join(', ')}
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
                  onClick={() => {
                    setStep('form');
                    triggerPipMotion('idle', 'none', '', 'neutral');
                  }}
                  className="sm:w-1/3 h-12 rounded-xl border border-[var(--dhr-border)] text-sm font-semibold hover:bg-[var(--dhr-surface)] cursor-pointer"
                >
                  {t.checkout.backToEdit}
                </button>
                <button
                  type="button"
                  disabled={isSubmitting || Boolean(confirmedBeatOrder)}
                  onClick={() => {
                    setConfirmBtnKey((k) => k + 1);
                    handlePlaceFinalOrder();
                  }}
                  className="sm:w-2/3 h-12 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting ? (
                    <ActionButtonLoader inverted label={t.checkout.placingOrder} />
                  ) : (
                    <>
                      <CheckboxAnim
                        className="w-5 h-5 shrink-0"
                        inverted
                        triggerKey={confirmBtnKey}
                        playOnClick={false}
                        label={t.checkout.confirmPlaceOrder}
                      />
                      <span>{t.checkout.confirmPlaceOrder}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Sticky Pip Companion Card (Desktop) + Live Order Summary */}
        <aside className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
          {showPipCheckout && (
            <div className="hidden lg:block rounded-2xl bg-gradient-to-br from-[#F0F7FF] via-white to-[#EEF5FC] border border-[#D4E4F7] p-4 space-y-1 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1677FF]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>DHR Bot · {lang === 'bn' ? 'স্মার্ট চেকআউট' : 'Smart Validation'}</span>
              </div>
              <p
                className={`text-xs font-medium leading-relaxed ${
                  pipTone === 'error'
                    ? 'text-red-700'
                    : pipTone === 'success'
                    ? 'text-emerald-800'
                    : 'text-[#334155]'
                }`}
              >
                {pipMessage ||
                  (lang === 'bn'
                    ? 'সঠিক নাম, বাংলাদেশী মোবাইল নম্বর ও ডেলিভারি ঠিকানা দিলে আমি যাচাই করে দিচ্ছি।'
                    : 'DHR Bot verifies your name, BD mobile number, and delivery address in real time.')}
              </p>
            </div>
          )}

          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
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
              <div className="flex gap-2 pt-2 border-t border-[var(--dhr-border)] min-w-0">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder={t.cart.couponPlaceholder}
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const res = applyCouponCode(couponInput);
                    showToast(lang === 'bn' ? res.messageBn : res.messageEn, res.ok ? 'success' : 'error');
                    if (res.ok) setCouponInput('');
                  }}
                  className="px-3.5 sm:px-4 h-10 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold shrink-0 cursor-pointer"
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

            {canUseRewards && (
              <label className="flex items-center justify-between gap-2 text-xs px-3 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 cursor-pointer">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={useRewardPoints}
                    onChange={(e) => setUseRewardPoints(e.target.checked)}
                    className="w-4 h-4 accent-amber-600"
                  />
                  <span>
                    {lang === 'bn'
                      ? `রিওয়ার্ড পয়েন্ট ব্যবহার করুন (${availablePoints} উপলব্ধ)`
                      : `Use reward points (${availablePoints} available)`}
                  </span>
                </div>
                {useRewardPoints && rewardDiscount > 0 && (
                  <span className="font-bold tabular-nums">-৳{rewardDiscount.toLocaleString()}</span>
                )}
              </label>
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
              {rewardDiscount > 0 && (
                <div className="flex justify-between text-amber-700">
                  <span>{lang === 'bn' ? 'রিওয়ার্ড ছাড়' : 'Reward Discount'}</span>
                  <span>-৳{rewardDiscount.toLocaleString()}</span>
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
          </div>
        </aside>
      </div>
    </main>
  );
};
