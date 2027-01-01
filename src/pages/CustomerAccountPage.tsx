import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  AtSign,
  Bell,
  Coins,
  Eye,
  EyeOff,
  Gift,
  Heart,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_CUSTOMER_AUTH } from '../data/initialData';
import { STATUS_LABELS, useT } from '../i18n/translations';
import {
  fetchCustomerOrders,
  saveCustomerAddress,
  subscribeCustomerNotifications,
  subscribeRewardTransactionsForUser,
  toEpochMs,
} from '../services/firestoreService';
import {
  buildWhatsappRecoveryUrl,
  isValidBdPhoneClient,
  isValidUsernameClient,
  loginCustomerWithMobile,
  normalizeBdPhoneClient,
  registerCustomerAccount,
  sanitizeAuthErrorMessage,
} from '../services/authService';
import { isSuperAdminEmail } from '../firebase';
import { CustomerNotification, Order, PipExpression, RewardTransaction } from '../types';
import { ProductCard } from '../components/ProductCard';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { BoxDelAnim, BoxOpenAnim, CheckboxAnim } from '../components/Animations';
import { useRobotCompanion } from '../context/RobotCompanionContext';
import { ActionButtonLoader, InlineLoader, OrderListSkeleton } from '../components/BrandedLoader';

type AuthViewMode = 'login' | 'signup' | 'forgot';

const GoogleLogoSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.39v3.09A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.39 14.32A7.2 7.2 0 0 1 5.01 12c0-.8.14-1.59.38-2.32V6.59H1.39A12 12 0 0 0 0 12c0 1.94.46 3.77 1.39 5.41l4-3.09Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.39 6.59l4 3.09A7.17 7.17 0 0 1 12 4.75Z"
    />
  </svg>
);

const FacebookLogoSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#1877F2"
      d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07c0 6.02 4.39 11.01 10.13 11.92v-8.43H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.54-4.69 1.31 0 2.69.24 2.69.24v2.97h-1.52c-1.49 0-1.96.93-1.96 1.88v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.08 24 18.09 24 12.07Z"
    />
  </svg>
);

const GitHubLogoSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 fill-[#181717]" aria-hidden="true">
    <path d="M12 0.3C5.37 0.3 0 5.67 0 12.3c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.05-.02-2.06-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.21.08 1.85 1.24 1.85 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.63-5.48 5.92.43.37.81 1.1.81 2.22 0 1.61-.01 2.9-.01 3.3 0 .32.22.7.83.58A12.01 12.01 0 0 0 24 12.3C24 5.67 18.63 0.3 12 0.3Z" />
  </svg>
);

export const CustomerAccountPage: React.FC = () => {
  const {
    lang,
    user,
    authReady,
    isCustomerPreview,
    customerProfile,
    adminAccount,
    signInCustomerGoogle,
    refreshCustomerProfile,
    refreshAdminSession,
    logout,
    products,
    wishlistIds,
    queryParams,
    navigate,
    showToast,
    settings,
    interactiveExperience,
  } = useStore();
  const t = useT(lang);
  const { updateRobotState, resetRobotState } = useRobotCompanion();
  const authCfg = settings.customerAuth || DEFAULT_CUSTOMER_AUTH;

  const rawRedirect = queryParams.get('redirect') || '';
  const safeRedirect =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '';

  const [authView, setAuthView] = useState<AuthViewMode>('login');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Login Form State
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Sign Up Form State
  const [signupName, setSignupName] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [showSignupPass, setShowSignupPass] = useState(false);
  const [showSignupConfirmPass, setShowSignupConfirmPass] = useState(false);

  // Forgot Password Form State
  const [recoveryInput, setRecoveryInput] = useState('');
  const [recoveryReady, setRecoveryReady] = useState(false);

  // Pip Login Companion State (Strict event-driven; zero password values stored, zero random timers)
  const [loginPipExpr, setLoginPipExpr] = useState<PipExpression>('idle');
  const [loginPipGazeX, setLoginPipGazeX] = useState(0);
  const [loginPipGazeY, setLoginPipGazeY] = useState(0);
  const [loginPipMotion, setLoginPipMotion] = useState<'none' | 'nod' | 'shake' | 'rise' | 'jump' | 'wave'>('none');
  const [loginPipNonce, setLoginPipNonce] = useState(0);
  const [loginPipMsgEn, setLoginPipMsgEn] = useState('');
  const [loginPipMsgBn, setLoginPipMsgBn] = useState('');
  const [loginPipTone, setLoginPipTone] = useState<'neutral' | 'error' | 'success'>('neutral');

  // Track touched invalid states so crossed-eyes persist until corrected
  const [loginPhoneTouched, setLoginPhoneTouched] = useState(false);
  const [signupTouched, setSignupTouched] = useState({
    name: false,
    phone: false,
    username: false,
    password: false,
    confirm: false,
  });

  const triggerAuthPip = (
    expr: PipExpression,
    motion: 'none' | 'nod' | 'shake' | 'rise' | 'jump' | 'wave' = 'none',
    msgBn = '',
    msgEn = '',
    tone: 'neutral' | 'error' | 'success' = 'neutral',
    gazeY = 0
  ) => {
    setLoginPipExpr((prev) => (prev === expr ? prev : expr));
    setLoginPipGazeY((prev) => (prev === gazeY ? prev : gazeY));
    if (motion !== 'none' && (loginPipExpr !== expr || loginPipMsgEn !== msgEn)) {
      setLoginPipMotion(motion);
      setLoginPipNonce((n) => n + 1);
    } else if (motion === 'none') {
      setLoginPipMotion('none');
    }
    setLoginPipMsgBn((prev) => (prev === msgBn ? prev : msgBn));
    setLoginPipMsgEn((prev) => (prev === msgEn ? prev : msgEn));
    setLoginPipTone((prev) => (prev === tone ? prev : tone));
  };

  const restoreAuthRestingPip = (view: AuthViewMode) => {
    if (view === 'login') {
      const trimmedPhone = loginPhone.trim();
      const validPhone = isValidBdPhoneClient(normalizeBdPhoneClient(trimmedPhone));
      if (trimmedPhone && !validPhone && loginPhoneTouched) {
        triggerAuthPip(
          'cross-eyed',
          'none',
          'সঠিক 01XXXXXXXXX নম্বর দিন!',
          'Enter valid 01XXXXXXXXX number!',
          'error'
        );
        return;
      }
      if (validPhone && loginPassword.length >= 6) {
        triggerAuthPip(
          'happy',
          'none',
          'তথ্য সঠিক — সাইন ইন করতে পারেন ✓',
          'Credentials look valid ✓',
          'success'
        );
        return;
      }
      triggerAuthPip('idle', 'none', '', '', 'neutral');
      return;
    }

    if (view === 'signup') {
      const cleanName = signupName.trim();
      const validPhone = isValidBdPhoneClient(normalizeBdPhoneClient(signupPhone));
      const cleanUser = signupUsername.trim().toLowerCase();
      const validUser = isValidUsernameClient(cleanUser);

      if (signupTouched.phone && signupPhone.trim() && !validPhone) {
        triggerAuthPip('cross-eyed', 'none', 'সঠিক 01XXXXXXXXX নম্বর দিন!', 'Invalid mobile format!', 'error');
        return;
      }
      if (signupTouched.name && cleanName && cleanName.length < 2) {
        triggerAuthPip('cross-eyed', 'none', 'নাম কমপক্ষে ২ অক্ষরের দিন!', 'Name is too short!', 'error');
        return;
      }
      if (signupTouched.username && cleanUser && !validUser) {
        triggerAuthPip('cross-eyed', 'none', 'ইউজারনেম সঠিক ফরম্যাটে নেই!', 'Invalid username format!', 'error');
        return;
      }
      if (signupTouched.password && signupPassword && signupPassword.length < 6) {
        triggerAuthPip('cross-eyed', 'none', 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন!', 'Password too short!', 'error');
        return;
      }
      if (signupTouched.confirm && signupConfirmPassword && signupConfirmPassword !== signupPassword) {
        triggerAuthPip('cross-eyed', 'none', 'পাসওয়ার্ড মিলছে না!', 'Passwords do not match!', 'error');
        return;
      }
      if (
        cleanName.length >= 2 &&
        validPhone &&
        validUser &&
        signupPassword.length >= 6 &&
        signupConfirmPassword === signupPassword
      ) {
        triggerAuthPip('happy', 'none', 'সব তথ্য সঠিক ✓', 'All signup details valid ✓', 'success');
        return;
      }
      triggerAuthPip('idle', 'none', '', '', 'neutral');
      return;
    }

    triggerAuthPip('idle', 'none', '', '', 'neutral');
  };

  // Signed-in Dashboard State
  const [tab, setTab] = useState<'orders' | 'wishlist' | 'addresses' | 'benefits' | 'notifications'>('orders');
  const [rewardTxs, setRewardTxs] = useState<RewardTransaction[]>([]);
  const [custNotifications, setCustNotifications] = useState<CustomerNotification[]>([]);

  useEffect(() => {
    if (!user?.uid) {
      setRewardTxs([]);
      setCustNotifications([]);
      return;
    }
    const unsubRewards = subscribeRewardTransactionsForUser(user.uid, setRewardTxs);
    const unsubNotifs = subscribeCustomerNotifications(user.uid, setCustNotifications);
    return () => {
      unsubRewards();
      unsubNotifs();
    };
  }, [user?.uid]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [newLabel, setNewLabel] = useState('Home');
  const [newPhone, setNewPhone] = useState('');
  const [newAddressText, setNewAddressText] = useState('');

  useEffect(() => {
    if (isCustomerPreview || !authReady) return;
    if (adminAccount?.role === 'super_admin' || isSuperAdminEmail(user?.email)) {
      navigate('/admin');
    }
  }, [isCustomerPreview, authReady, adminAccount, user, navigate]);

  useEffect(() => {
    if (isCustomerPreview || !user || isSuperAdminEmail(user.email)) return;
    setLoadingOrders(true);
    fetchCustomerOrders(user.uid)
      .then((list) => setMyOrders(list))
      .catch(() => {})
      .finally(() => setLoadingOrders(false));
  }, [isCustomerPreview, user]);

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  const switchView = (next: AuthViewMode) => {
    setAuthView(next);
    setAuthError('');
    setRecoveryReady(false);
    setLoginPhoneTouched(false);
    setSignupTouched({
      name: false,
      phone: false,
      username: false,
      password: false,
      confirm: false,
    });
    triggerAuthPip('idle', 'none', '', '', 'neutral');
  };

  const handleGoogleSignIn = async () => {
    if (!authCfg.googleLoginEnabled || authBusy) return;
    setAuthError('');
    setAuthBusy(true);
    triggerAuthPip(
      'loading',
      'rise',
      'Google অ্যাকাউন্ট যাচাই হচ্ছে...',
      'Verifying Google sign in...',
      'neutral'
    );
    try {
      const signedUser = await signInCustomerGoogle();
      if (signedUser && isSuperAdminEmail(signedUser.email) && !isCustomerPreview) {
        await refreshAdminSession(signedUser);
        navigate('/admin');
        return;
      }
      if (signedUser) {
        await refreshCustomerProfile(signedUser);
        triggerAuthPip(
          'success',
          'rise',
          'স্বাগতম! সাইন ইন সফল হয়েছে',
          'Welcome! Signed in successfully',
          'success'
        );
        showToast('সফলভাবে সাইন ইন সম্পন্ন হয়েছে।', 'success');
        if (safeRedirect) {
          navigate(safeRedirect);
        }
      }
    } catch (err) {
      const cleanMsg = sanitizeAuthErrorMessage(
        err,
        'Google দিয়ে সাইন ইন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
      if (cleanMsg) {
        setAuthError(cleanMsg);
        triggerAuthPip('error', 'shake', cleanMsg, cleanMsg, 'error');
        showToast(cleanMsg, 'error');
      } else {
        triggerAuthPip('confused', 'none', 'সাইন ইন বাতিল হয়েছে', 'Sign in cancelled', 'neutral');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleMobileLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authCfg.mobileLoginEnabled || authBusy) return;
    setAuthError('');
    setLoginPhoneTouched(true);

    if (!loginPhone.trim()) {
      const msg = 'অনুগ্রহ করে আপনার মোবাইল নম্বর লিখুন।';
      setAuthError(msg);
      triggerAuthPip('confused', 'shake', msg, 'Mobile number is required.', 'error');
      return;
    }
    const normalizedPhone = normalizeBdPhoneClient(loginPhone);
    if (!isValidBdPhoneClient(normalizedPhone)) {
      const msg = 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01XXXXXXXXX)।';
      setAuthError(msg);
      triggerAuthPip('cross-eyed', 'shake', msg, 'Invalid BD mobile number.', 'error');
      return;
    }
    if (!loginPassword) {
      const msg = 'অনুগ্রহ করে আপনার পাসওয়ার্ড লিখুন।';
      setAuthError(msg);
      triggerAuthPip('confused', 'shake', msg, 'Please enter your password.', 'error');
      return;
    }

    setAuthBusy(true);
    triggerAuthPip(
      'loading',
      'rise',
      'অ্যাকাউন্টে প্রবেশ করা হচ্ছে...',
      'Signing into your account...',
      'neutral'
    );
    try {
      await loginCustomerWithMobile(normalizedPhone, loginPassword);
      await refreshCustomerProfile();
      triggerAuthPip(
        'success',
        'rise',
        'স্বাগতম! সাইন ইন সফল হয়েছে',
        'Welcome back! Signed in',
        'success'
      );
      showToast('স্বাগতম! আপনার অ্যাকাউন্টে প্রবেশ সম্পন্ন হয়েছে।', 'success');
      if (safeRedirect) {
        navigate(safeRedirect);
      }
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'AUTH_PROVIDER_DISABLED') {
        const bnMsg = authCfg.googleLoginEnabled
          ? 'মোবাইল + পাসওয়ার্ড লগইন বর্তমানে বন্ধ আছে (Firebase Console-এ Email/Password চালু করুন)। এখন Google দিয়ে সাইন ইন করতে পারেন।'
          : 'মোবাইল + পাসওয়ার্ড লগইন সক্রিয় করতে Firebase Console-এ Email/Password চালু থাকা প্রয়োজন।';
        const enMsg = authCfg.googleLoginEnabled
          ? 'Mobile/password login requires enabling Email/Password in Firebase Console. You can sign in with Google right now.'
          : 'Enable Email/Password in Firebase Console to activate mobile/password login.';
        setAuthError(lang === 'bn' ? bnMsg : enMsg);
        triggerAuthPip('confused', 'shake', bnMsg, enMsg, 'error');
      } else {
        const cleanMsg = sanitizeAuthErrorMessage(err, 'মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।');
        setAuthError(cleanMsg);
        triggerAuthPip('error', 'shake', cleanMsg, cleanMsg, 'error');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authCfg.registrationEnabled || authBusy) return;
    setAuthError('');
    setSignupTouched({ name: true, phone: true, username: true, password: true, confirm: true });

    const fullName = signupName.trim();
    const normalizedPhone = normalizeBdPhoneClient(signupPhone);
    const cleanUsername = signupUsername.trim().toLowerCase();

    if (!fullName) {
      const msg = 'অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন।';
      setAuthError(msg);
      triggerAuthPip('confused', 'shake', msg, 'Full name is required.', 'error');
      return;
    }
    if (fullName.length < 2) {
      const msg = 'নাম কমপক্ষে ২ অক্ষরের হতে হবে।';
      setAuthError(msg);
      triggerAuthPip('cross-eyed', 'shake', msg, 'Please enter a valid full name.', 'error');
      return;
    }
    if (!signupPhone.trim()) {
      const msg = 'অনুগ্রহ করে আপনার মোবাইল নম্বর লিখুন।';
      setAuthError(msg);
      triggerAuthPip('confused', 'shake', msg, 'Mobile number is required.', 'error');
      return;
    }
    if (!isValidBdPhoneClient(normalizedPhone)) {
      const msg = 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01XXXXXXXXX)।';
      setAuthError(msg);
      triggerAuthPip('cross-eyed', 'shake', msg, 'Enter a valid 11-digit BD number.', 'error');
      return;
    }
    if (!cleanUsername) {
      const msg = 'অনুগ্রহ করে একটি ইউজারনেম দিন।';
      setAuthError(msg);
      triggerAuthPip('confused', 'shake', msg, 'Username is required.', 'error');
      return;
    }
    if (!isValidUsernameClient(cleanUsername)) {
      const msg = 'ইউজারনেমে ৩–৩০ অক্ষরের ইংরেজি বর্ণ, সংখ্যা, ডট বা আন্ডারস্কোর দিন।';
      setAuthError(msg);
      triggerAuthPip('cross-eyed', 'shake', msg, 'Invalid username format.', 'error');
      return;
    }
    if (!signupPassword) {
      const msg = 'অনুগ্রহ করে একটি পাসওয়ার্ড দিন।';
      setAuthError(msg);
      triggerAuthPip('confused', 'shake', msg, 'Password is required.', 'error');
      return;
    }
    if (signupPassword.length < 6) {
      const msg = 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
      setAuthError(msg);
      triggerAuthPip('cross-eyed', 'shake', msg, 'Password must be at least 6 characters.', 'error');
      return;
    }
    if (!signupConfirmPassword) {
      const msg = 'অনুগ্রহ করে পাসওয়ার্ড নিশ্চিত করুন।';
      setAuthError(msg);
      triggerAuthPip('confused', 'shake', msg, 'Please confirm your password.', 'error');
      return;
    }
    if (signupPassword !== signupConfirmPassword) {
      const msg = 'পাসওয়ার্ড এবং নিশ্চিতকরণ পাসওয়ার্ড মিলছে না।';
      setAuthError(msg);
      triggerAuthPip('cross-eyed', 'shake', msg, 'Passwords do not match.', 'error');
      return;
    }

    setAuthBusy(true);
    triggerAuthPip(
      'loading',
      'rise',
      'নতুন অ্যাকাউন্ট তৈরি হচ্ছে...',
      'Creating your DHR Bazar account...',
      'neutral'
    );
    try {
      await registerCustomerAccount({
        fullName,
        phone: normalizedPhone,
        username: cleanUsername,
        password: signupPassword,
        confirmPassword: signupConfirmPassword,
      });
      await refreshCustomerProfile();
      triggerAuthPip(
        'success',
        'rise',
        'অভিনন্দন! অ্যাকাউন্ট তৈরি সফল হয়েছে',
        'Congratulations! Account created',
        'success'
      );
      showToast('অভিনন্দন! আপনার নতুন DHR Bazar অ্যাকাউন্ট তৈরি হয়েছে।', 'success');
      if (safeRedirect) {
        navigate(safeRedirect);
      }
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'AUTH_PROVIDER_DISABLED') {
        const bnMsg = authCfg.googleLoginEnabled
          ? 'মোবাইল + পাসওয়ার্ড রেজিস্ট্রেশন বর্তমানে বন্ধ আছে (Firebase Console-এ Email/Password চালু করুন)। এখন Google দিয়ে সাইন ইন করতে পারেন।'
          : 'মোবাইল + পাসওয়ার্ড রেজিস্ট্রেশন সক্রিয় করতে Firebase Console-এ Email/Password চালু থাকা প্রয়োজন।';
        const enMsg = authCfg.googleLoginEnabled
          ? 'Mobile/password signup requires enabling Email/Password in Firebase Console. You can sign in with Google right now.'
          : 'Enable Email/Password in Firebase Console to activate mobile/password signup.';
        setAuthError(lang === 'bn' ? bnMsg : enMsg);
        triggerAuthPip('confused', 'shake', bnMsg, enMsg, 'error');
      } else {
        const cleanMsg = sanitizeAuthErrorMessage(
          err,
          'অ্যাকাউন্ট তৈরি করা যায়নি। অনুগ্রহ করে তথ্য যাচাই করে আবার চেষ্টা করুন।'
        );
        setAuthError(cleanMsg);
        triggerAuthPip('error', 'shake', cleanMsg, cleanMsg, 'error');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRecoverySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const trimmed = recoveryInput.trim();
    if (!trimmed) {
      const msg = 'অনুগ্রহ করে আপনার ইউজারনেম অথবা মোবাইল নম্বর লিখুন।';
      setAuthError(msg);
      triggerAuthPip('confused', 'shake', msg, 'Please enter your username or mobile.', 'error');
      return;
    }
    if (trimmed.length < 3) {
      const msg = 'সঠিক ইউজারনেম অথবা মোবাইল নম্বর লিখুন।';
      setAuthError(msg);
      triggerAuthPip('cross-eyed', 'shake', msg, 'Enter a valid username or mobile number.', 'error');
      return;
    }
    setRecoveryReady(true);
    triggerAuthPip(
      'happy',
      'nod',
      'WhatsApp-এ আমাদের সাথে যোগাযোগ করুন!',
      'Reach us on WhatsApp for recovery!',
      'success'
    );
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !customerProfile || !newAddressText.trim()) return;
    const updated = {
      ...customerProfile,
      phone: newPhone.trim() || customerProfile.phone,
      savedAddresses: [
        ...(customerProfile.savedAddresses || []),
        {
          id: `addr-${Date.now()}`,
          label: newLabel.trim() || 'Home',
          customerName: customerProfile.name,
          phone: newPhone.trim() || customerProfile.phone || '',
          division: 'Dhaka',
          district: 'Dhaka',
          upazila: 'Savar',
          area: 'Custom',
          detailedAddress: newAddressText.trim(),
        },
      ],
    };
    await saveCustomerAddress(user.uid, updated);
    setNewAddressText('');
    showToast(lang === 'bn' ? 'ঠিকানা সংরক্ষিত হয়েছে' : 'Address saved', 'success');
  };

  const resolvedLoginPipExpr: PipExpression = authBusy ? 'loading' : loginPipExpr;
  const resolvedPipCaption =
    authError ||
    (lang === 'bn' ? loginPipMsgBn : loginPipMsgEn) ||
    (lang === 'bn'
      ? authView === 'signup'
        ? 'আপনার তথ্য দিয়ে সহজেই অ্যাকাউন্ট খুলুন।'
        : authView === 'forgot'
        ? 'ইউজারনেম বা মোবাইল নম্বর দিন।'
        : 'মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে নিরাপদে প্রবেশ করুন।'
      : authView === 'signup'
      ? 'Fill in your details to create your account.'
      : authView === 'forgot'
      ? 'Enter your username or mobile number.'
      : 'Sign in securely with mobile and password.');

  const isAuthViewActive = isCustomerPreview || !user;
  useEffect(() => {
    if (!isAuthViewActive) {
      resetRobotState('login');
      return;
    }
    const rawMsg = authError || (lang === 'bn' ? loginPipMsgBn : loginPipMsgEn);
    updateRobotState({
      active: true,
      source: 'login',
      expression: resolvedLoginPipExpr,
      gazeX: loginPipGazeX,
      gazeY: loginPipGazeY,
      headMotion: loginPipMotion,
      motionNonce: loginPipNonce,
      message: rawMsg,
      tone: authError ? 'error' : loginPipTone,
      antennaState:
        resolvedLoginPipExpr === 'cross-eyed' || resolvedLoginPipExpr === 'error'
          ? 'error'
          : resolvedLoginPipExpr === 'happy' || resolvedLoginPipExpr === 'success'
          ? 'success'
          : resolvedLoginPipExpr === 'looking' || resolvedLoginPipExpr === 'loading'
          ? 'active'
          : 'neutral',
    });
  }, [
    isAuthViewActive,
    resolvedLoginPipExpr,
    loginPipGazeX,
    loginPipGazeY,
    loginPipMotion,
    loginPipNonce,
    loginPipMsgBn,
    loginPipMsgEn,
    loginPipTone,
    authError,
    lang,
    updateRobotState,
    resetRobotState,
  ]);

  useEffect(() => {
    return () => resetRobotState('login');
  }, [resetRobotState]);

  // Logged-Out Authentication Views (Login, Sign Up, Forgot Password)
  if (isCustomerPreview || !user) {
    const hasAnySocial =
      authCfg.googleLoginEnabled ||
      authCfg.facebookDisplayEnabled ||
      authCfg.githubDisplayEnabled;
    const recoveryWhatsapp =
      authCfg.recoveryWhatsappNumber || settings.contact.whatsapp || '01983541753';

    return (
      <main className="min-h-[72vh] bg-gradient-to-b from-[#F0F6FD] via-[#F9FCFF] to-white px-4 py-8 sm:py-12">
        <div className="max-w-5xl mx-auto space-y-5">
          <Breadcrumbs items={[{ label: t.account.title }]} />

          {authView === 'login' && (
            <section className="rounded-3xl bg-white/88 backdrop-blur-xl border border-[#DCE8F5] shadow-[0_14px_42px_rgba(14,34,61,0.08)] overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left Column: Mobile Number + Password + Pip Login Companion */}
                <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 space-y-5">
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-[#1677FF]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>DHR Bazar</span>
                    </span>
                    <h1 className="font-display text-2xl sm:text-[26px] font-bold text-[#0F1E33] leading-snug">
                      আপনার অ্যাকাউন্টে প্রবেশ করুন
                    </h1>
                    <p className="text-xs sm:text-sm text-[#5A6B82]">
                      অর্ডার ট্র্যাকিং, সেভড ঠিকানা ও উইশলিস্ট সিঙ্ক করতে সাইন ইন করুন।
                    </p>
                  </div>

                  {interactiveExperience.pipEnabled && (
                    <div className="rounded-2xl bg-gradient-to-r from-[#F0F7FF] via-[#F7FBFF] to-white border border-[#DCE8F5] px-4 py-3">
                      <div className="text-[11px] font-semibold text-[#1677FF]">
                        DHR Bot
                      </div>
                      <p
                        className={`text-xs font-medium leading-snug mt-0.5 ${
                          authError || loginPipTone === 'error'
                            ? 'text-red-700'
                            : loginPipTone === 'success'
                            ? 'text-emerald-800'
                            : 'text-[#334155]'
                        }`}
                      >
                        {resolvedPipCaption}
                      </p>
                    </div>
                  )}

                  {authError && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  {authCfg.mobileLoginEnabled ? (
                    <form onSubmit={handleMobileLoginSubmit} noValidate className="space-y-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="login-mobile"
                          className="block text-xs sm:text-sm font-semibold text-[#0F1E33]"
                        >
                          মোবাইল নম্বর
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="login-mobile"
                            type="tel"
                            autoComplete="tel"
                            required
                            value={loginPhone}
                            onFocus={() => {
                              setAuthError('');
                              setLoginPipGazeX(
                                Math.max(-0.9, Math.min(0.9, (loginPhone.length / 14) * 1.8 - 0.9))
                              );
                              if (loginPhoneTouched && loginPhone.trim() && !isValidBdPhoneClient(normalizeBdPhoneClient(loginPhone))) {
                                triggerAuthPip(
                                  'cross-eyed',
                                  'none',
                                  'সঠিক 01XXXXXXXXX নম্বর দিন!',
                                  'Enter valid 01XXXXXXXXX number!',
                                  'error',
                                  0.45
                                );
                              } else {
                                triggerAuthPip(
                                  'looking',
                                  'none',
                                  '১১ সংখ্যার মোবাইল নম্বর দিন...',
                                  'Checking your BD mobile number...',
                                  'neutral',
                                  0.45
                                );
                              }
                            }}
                            onChange={(e) => {
                              const v = e.target.value;
                              setLoginPhone(v);
                              setAuthError('');
                              setLoginPipGazeX(
                                Math.max(-0.9, Math.min(0.9, (v.length / 14) * 1.8 - 0.9))
                              );
                              const normalized = normalizeBdPhoneClient(v);
                              if (isValidBdPhoneClient(normalized)) {
                                triggerAuthPip(
                                  'happy',
                                  'nod',
                                  'সঠিক বাংলাদেশি নম্বর ✓',
                                  'Valid BD mobile number ✓',
                                  'success',
                                  0.45
                                );
                              } else if (
                                v.trim().length >= 11 ||
                                /[a-zA-Z]/.test(v) ||
                                (loginPhoneTouched && v.trim().length > 0)
                              ) {
                                triggerAuthPip(
                                  'cross-eyed',
                                  'shake',
                                  'সঠিক 01XXXXXXXXX নম্বর দিন!',
                                  'Enter valid 01XXXXXXXXX number!',
                                  'error',
                                  0.45
                                );
                              } else {
                                triggerAuthPip(
                                  'looking',
                                  'none',
                                  'নম্বর পড়া হচ্ছে...',
                                  'Reading mobile number...',
                                  'neutral',
                                  0.45
                                );
                              }
                            }}
                            onBlur={() => {
                              setLoginPhoneTouched(true);
                              setLoginPipGazeX(0);
                              const trimmed = loginPhone.trim();
                              if (!trimmed) {
                                triggerAuthPip(
                                  'confused',
                                  'none',
                                  'মোবাইল নম্বর দেওয়া বাকি আছে!',
                                  'Mobile number is required!',
                                  'neutral'
                                );
                              } else if (!isValidBdPhoneClient(normalizeBdPhoneClient(trimmed))) {
                                triggerAuthPip(
                                  'cross-eyed',
                                  'shake',
                                  'সঠিক 01XXXXXXXXX নম্বর দিন!',
                                  'Enter valid 01XXXXXXXXX number!',
                                  'error'
                                );
                              } else {
                                triggerAuthPip(
                                  'happy',
                                  'nod',
                                  'সঠিক বাংলাদেশি নম্বর ✓',
                                  'Valid BD mobile number ✓',
                                  'success'
                                );
                              }
                            }}
                            placeholder="01XXXXXXXXX"
                            className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#D4E2F0] bg-[#F8FBFF] text-sm text-[#0F1E33] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#1677FF] transition-colors tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="login-password"
                          className="block text-xs sm:text-sm font-semibold text-[#0F1E33]"
                        >
                          পাসওয়ার্ড
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="login-password"
                            type={showLoginPass ? 'text' : 'password'}
                            autoComplete="current-password"
                            required
                            value={loginPassword}
                            onFocus={() => {
                              setAuthError('');
                              setLoginPipGazeX(0);
                              if (showLoginPass) {
                                triggerAuthPip(
                                  'looking',
                                  'none',
                                  'পাসওয়ার্ড দেখা যাচ্ছে — নিরাপদে রাখুন!',
                                  'Password visible — keep it safe!',
                                  'neutral',
                                  0.4
                                );
                              } else {
                                triggerAuthPip(
                                  'covering-eyes',
                                  'none',
                                  'পাসওয়ার্ডটি গোপন রাখছি!',
                                  'Your password is safe!',
                                  'neutral'
                                );
                              }
                            }}
                            onBlur={() => {
                              restoreAuthRestingPip('login');
                            }}
                            onChange={(e) => {
                              setLoginPassword(e.target.value);
                              setAuthError('');
                              if (showLoginPass) {
                                triggerAuthPip(
                                  'looking',
                                  'none',
                                  'পাসওয়ার্ড দেখা যাচ্ছে — নিরাপদে রাখুন!',
                                  'Password visible — keep it safe!',
                                  'neutral',
                                  0.4
                                );
                              } else {
                                triggerAuthPip(
                                  'covering-eyes',
                                  'none',
                                  'পাসওয়ার্ডটি গোপন রাখছি!',
                                  'Your password is safe!',
                                  'neutral'
                                );
                              }
                            }}
                            placeholder="আপনার পাসওয়ার্ড লিখুন"
                            className="w-full h-11 pl-10 pr-11 rounded-xl border border-[#D4E2F0] bg-[#F8FBFF] text-sm text-[#0F1E33] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#1677FF] transition-colors"
                          />
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setShowLoginPass((v) => {
                                const next = !v;
                                if (next) {
                                  triggerAuthPip(
                                    'surprised',
                                    'nod',
                                    'পাসওয়ার্ড দেখা যাচ্ছে — নিরাপদে রাখুন!',
                                    'Password visible — keep it safe!',
                                    'neutral'
                                  );
                                } else {
                                  triggerAuthPip(
                                    'covering-eyes',
                                    'none',
                                    'পাসওয়ার্ডটি গোপন রাখছি!',
                                    'Your password is safe!',
                                    'neutral'
                                  );
                                }
                                return next;
                              });
                            }}
                            aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F1E33] cursor-pointer"
                          >
                            {showLoginPass ? (
                              <EyeOff className="w-4 h-4 dhr-icon" />
                            ) : (
                              <Eye className="w-4 h-4 dhr-icon" />
                            )}
                          </button>
                        </div>

                        <div className="flex justify-end pt-0.5">
                          <button
                            type="button"
                            onClick={() => switchView('forgot')}
                            className="text-xs font-semibold text-[#1677FF] hover:underline cursor-pointer"
                          >
                            পাসওয়ার্ড ভুলে গেছেন?
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2.5 pt-1">
                        <button
                          type="submit"
                          disabled={authBusy || isCustomerPreview}
                          className="w-full h-11 rounded-xl bg-[#0E223D] hover:bg-[#16345C] text-white text-sm font-semibold shadow-sm active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                        >
                          {authBusy ? (
                            <ActionButtonLoader inverted label="প্রবেশ করা হচ্ছে..." />
                          ) : (
                            'সাইন ইন'
                          )}
                        </button>

                        {authCfg.registrationEnabled && (
                          <button
                            type="button"
                            onClick={() => switchView('signup')}
                            className="w-full h-11 rounded-xl border border-[#CBDDF0] bg-[#F4F9FF] hover:bg-[#E7F2FE] text-[#0E223D] text-sm font-semibold transition-colors cursor-pointer"
                          >
                            নতুন অ্যাকাউন্ট তৈরি করুন
                          </button>
                        )}
                      </div>
                    </form>
                  ) : (
                    <div className="p-4 rounded-2xl bg-[#F4F8FD] border border-[#D4E2F0] text-xs sm:text-sm text-[#475569] space-y-2">
                      <p className="font-semibold text-[#0F1E33]">
                        মোবাইল নম্বর ও পাসওয়ার্ড সাইন ইন বর্তমানে বন্ধ রয়েছে।
                      </p>
                      <p>অনুগ্রহ করে পাশের সোশ্যাল মিডিয়া অপশন দিয়ে প্রবেশ করুন।</p>
                      {authCfg.registrationEnabled && (
                        <button
                          type="button"
                          onClick={() => switchView('signup')}
                          className="mt-2 px-4 py-2 rounded-xl border border-[#CBDDF0] bg-white text-[#0E223D] text-xs font-semibold cursor-pointer"
                        >
                          নতুন অ্যাকাউন্ট তৈরি করুন
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Column: Social Login Options */}
                {hasAnySocial && (
                  <div className="lg:col-span-5 bg-gradient-to-br from-[#EDF5FE] to-[#E1EEFC] border-t lg:border-t-0 lg:border-l border-[#DCE8F5] p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-5">
                    <div className="space-y-1">
                      <h2 className="text-base sm:text-lg font-bold text-[#0F1E33]">
                        অথবা সোশ্যাল মিডিয়া দিয়ে প্রবেশ করুন
                      </h2>
                      <p className="text-xs text-[#52657D]">
                        এক ক্লিকে নিরাপদ ও দ্রুত সাইন ইন সুবিধা।
                      </p>
                    </div>

                    <div className="space-y-3">
                      {authCfg.googleLoginEnabled && (
                        <button
                          type="button"
                          disabled={authBusy || isCustomerPreview}
                          onClick={handleGoogleSignIn}
                          className="w-full h-12 px-4 rounded-xl bg-white border border-[#D0DFEE] hover:border-[#1677FF] shadow-xs flex items-center justify-center gap-3 text-sm font-semibold text-[#0F1E33] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                        >
                          <GoogleLogoSvg />
                          <span>Google দিয়ে চালিয়ে যান</span>
                        </button>
                      )}

                      {authCfg.facebookDisplayEnabled && (
                        <button
                          type="button"
                          onClick={() => showToast('Facebook Login শীঘ্রই চালু হবে।', 'info')}
                          className="w-full h-12 px-4 rounded-xl bg-white/90 border border-[#D4E2F0] hover:bg-white flex items-center justify-between gap-2 text-sm font-semibold text-[#1E293B] transition-colors cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-3 min-w-0">
                            <FacebookLogoSvg />
                            <span className="truncate">Facebook দিয়ে চালিয়ে যান</span>
                          </span>
                          <span className="text-[10px] font-semibold text-[#1677FF] bg-[#EBF4FF] px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
                            শীঘ্রই আসছে
                          </span>
                        </button>
                      )}

                      {authCfg.githubDisplayEnabled && (
                        <button
                          type="button"
                          onClick={() => showToast('GitHub Login শীঘ্রই চালু হবে।', 'info')}
                          className="w-full h-12 px-4 rounded-xl bg-white/90 border border-[#D4E2F0] hover:bg-white flex items-center justify-between gap-2 text-sm font-semibold text-[#1E293B] transition-colors cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-3 min-w-0">
                            <GitHubLogoSvg />
                            <span className="truncate">GitHub দিয়ে চালিয়ে যান</span>
                          </span>
                          <span className="text-[10px] font-semibold text-[#475569] bg-slate-100 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
                            শীঘ্রই আসছে
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {authView === 'signup' && (
            <section className="max-w-lg mx-auto rounded-3xl bg-white/90 backdrop-blur-xl border border-[#DCE8F5] shadow-[0_14px_42px_rgba(14,34,61,0.08)] p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1677FF] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>সাইন ইন-এ ফিরে যান</span>
                </button>
                <span className="text-[11px] font-semibold text-[#64748B]">DHR Bazar</span>
              </div>

              <div className="space-y-1">
                <h1 className="font-display text-2xl font-bold text-[#0F1E33]">
                  নতুন অ্যাকাউন্ট তৈরি করুন
                </h1>
                <p className="text-xs sm:text-sm text-[#5A6B82]">
                  দ্রুত চেকআউট ও অর্ডার আপডেট পেতে আপনার তথ্য দিয়ে অ্যাকাউন্ট খুলুন।
                </p>
              </div>

              {interactiveExperience.pipEnabled && (
                <div className="rounded-2xl bg-gradient-to-r from-[#F0F7FF] via-[#F7FBFF] to-white border border-[#DCE8F5] px-4 py-3">
                  <div className="text-[11px] font-semibold text-[#1677FF]">
                    DHR Bot
                  </div>
                  <p
                    className={`text-xs font-medium leading-snug mt-0.5 ${
                      authError || loginPipTone === 'error'
                        ? 'text-red-700'
                        : loginPipTone === 'success'
                        ? 'text-emerald-800'
                        : 'text-[#334155]'
                    }`}
                  >
                    {resolvedPipCaption}
                  </p>
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              {authCfg.registrationEnabled ? (
                <form onSubmit={handleSignUpSubmit} noValidate className="space-y-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="signup-name"
                      className="block text-xs font-semibold text-[#0F1E33]"
                    >
                      সম্পূর্ণ নাম *
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="signup-name"
                        type="text"
                        required
                        value={signupName}
                        onFocus={() => {
                          setLoginPipGazeX(
                            Math.max(-0.9, Math.min(0.9, (signupName.length / 20) * 1.8 - 0.9))
                          );
                          if (signupTouched.name && signupName.trim() && signupName.trim().length < 2) {
                            triggerAuthPip('cross-eyed', 'none', 'নাম কমপক্ষে ২ অক্ষরের দিন!', 'Name is too short!', 'error', 0.45);
                          } else {
                            triggerAuthPip('looking', 'none', 'সম্পূর্ণ নাম দিন...', 'Typing your full name...', 'neutral', 0.45);
                          }
                        }}
                        onBlur={() => {
                          setSignupTouched((p) => ({ ...p, name: true }));
                          setLoginPipGazeX(0);
                          if (!signupName.trim()) {
                            triggerAuthPip('confused', 'none', 'আপনার সম্পূর্ণ নাম লিখুন!', 'Full name is required!', 'neutral');
                          } else if (signupName.trim().length < 2) {
                            triggerAuthPip('cross-eyed', 'shake', 'নাম আরও পরিষ্কারভাবে দিন!', 'Name is too short!', 'error');
                          } else {
                            triggerAuthPip('happy', 'nod', 'নাম সুন্দর ✓', 'Looks great ✓', 'success');
                          }
                        }}
                        onChange={(e) => {
                          const v = e.target.value;
                          setSignupName(v);
                          setAuthError('');
                          setLoginPipGazeX(
                            Math.max(-0.9, Math.min(0.9, (v.length / 20) * 1.8 - 0.9))
                          );
                          if (v.trim().length >= 3) {
                            triggerAuthPip('happy', 'none', 'নাম সঠিক ✓', 'Name looks good ✓', 'success', 0.45);
                          } else if (signupTouched.name && v.trim().length > 0) {
                            triggerAuthPip('cross-eyed', 'shake', 'নাম কমপক্ষে ২ অক্ষরের দিন!', 'Name is too short!', 'error', 0.45);
                          } else {
                            triggerAuthPip('looking', 'none', 'নাম পড়া হচ্ছে...', 'Reading name...', 'neutral', 0.45);
                          }
                        }}
                        placeholder="আপনার সম্পূর্ণ নাম লিখুন"
                        className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#D4E2F0] bg-[#F8FBFF] text-sm text-[#0F1E33] focus:bg-white focus:outline-none focus:border-[#1677FF]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="signup-phone"
                      className="block text-xs font-semibold text-[#0F1E33]"
                    >
                      মোবাইল নম্বর *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="signup-phone"
                        type="tel"
                        required
                        value={signupPhone}
                        onFocus={() => {
                          setLoginPipGazeX(
                            Math.max(-0.9, Math.min(0.9, (signupPhone.length / 14) * 1.8 - 0.9))
                          );
                          if (signupTouched.phone && signupPhone.trim() && !isValidBdPhoneClient(normalizeBdPhoneClient(signupPhone))) {
                            triggerAuthPip('cross-eyed', 'none', 'সঠিক 01XXXXXXXXX নম্বর দিন!', 'Invalid mobile format!', 'error', 0.45);
                          } else {
                            triggerAuthPip(
                              'looking',
                              'none',
                              '১১ সংখ্যার মোবাইল নম্বর দিন...',
                              'Checking mobile format...',
                              'neutral',
                              0.45
                            );
                          }
                        }}
                        onBlur={() => {
                          setSignupTouched((p) => ({ ...p, phone: true }));
                          setLoginPipGazeX(0);
                          if (!signupPhone.trim()) {
                            triggerAuthPip('confused', 'none', 'মোবাইল নম্বর দেওয়া বাকি আছে!', 'Mobile number is required!', 'neutral');
                          } else if (!isValidBdPhoneClient(normalizeBdPhoneClient(signupPhone))) {
                            triggerAuthPip('cross-eyed', 'shake', 'সঠিক 01XXXXXXXXX নম্বর দিন!', 'Invalid mobile format!', 'error');
                          } else {
                            triggerAuthPip('happy', 'nod', 'সঠিক নম্বর ✓', 'Valid mobile number ✓', 'success');
                          }
                        }}
                        onChange={(e) => {
                          const v = e.target.value;
                          setSignupPhone(v);
                          setAuthError('');
                          setLoginPipGazeX(Math.max(-0.9, Math.min(0.9, (v.length / 14) * 1.8 - 0.9)));
                          if (isValidBdPhoneClient(normalizeBdPhoneClient(v))) {
                            triggerAuthPip('happy', 'nod', 'সঠিক নম্বর ✓', 'Valid mobile number ✓', 'success', 0.45);
                          } else if (v.trim().length >= 11 || /[a-zA-Z]/.test(v) || (signupTouched.phone && v.trim().length > 0)) {
                            triggerAuthPip('cross-eyed', 'shake', 'সঠিক 01XXXXXXXXX নম্বর দিন!', 'Invalid BD phone!', 'error', 0.45);
                          } else {
                            triggerAuthPip('looking', 'none', 'নম্বর পড়া হচ্ছে...', 'Reading phone...', 'neutral', 0.45);
                          }
                        }}
                        placeholder="01XXXXXXXXX"
                        className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#D4E2F0] bg-[#F8FBFF] text-sm text-[#0F1E33] tabular-nums focus:bg-white focus:outline-none focus:border-[#1677FF]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="signup-username"
                      className="block text-xs font-semibold text-[#0F1E33]"
                    >
                      ইউজারনেম *
                    </label>
                    <div className="relative">
                      <AtSign className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="signup-username"
                        type="text"
                        required
                        value={signupUsername}
                        onFocus={() => {
                          setLoginPipGazeX(
                            Math.max(-0.9, Math.min(0.9, (signupUsername.length / 18) * 1.8 - 0.9))
                          );
                          const clean = signupUsername.trim().toLowerCase();
                          if (signupTouched.username && clean && !isValidUsernameClient(clean)) {
                            triggerAuthPip('cross-eyed', 'none', 'ইউজারনেম সঠিক ফরম্যাটে নেই!', 'Invalid username format!', 'error', 0.45);
                          } else {
                            triggerAuthPip(
                              'looking',
                              'none',
                              'ছোট ইউজারনেম লিখুন (যেমন: rifat.bd)',
                              'Choose a clean username...',
                              'neutral',
                              0.45
                            );
                          }
                        }}
                        onBlur={() => {
                          setSignupTouched((p) => ({ ...p, username: true }));
                          setLoginPipGazeX(0);
                          const clean = signupUsername.trim().toLowerCase();
                          if (!clean) {
                            triggerAuthPip('confused', 'none', 'ইউজারনেম দেওয়া বাকি আছে!', 'Username is required!', 'neutral');
                          } else if (!isValidUsernameClient(clean)) {
                            triggerAuthPip('cross-eyed', 'shake', 'ইউজারনেম সঠিক ফরম্যাটে নেই!', 'Invalid username format!', 'error');
                          } else {
                            triggerAuthPip('happy', 'nod', 'ইউজারনেম চমৎকার ✓', 'Username looks good ✓', 'success');
                          }
                        }}
                        onChange={(e) => {
                          const v = e.target.value;
                          setSignupUsername(v);
                          setAuthError('');
                          setLoginPipGazeX(
                            Math.max(-0.9, Math.min(0.9, (v.length / 18) * 1.8 - 0.9))
                          );
                          const clean = v.trim().toLowerCase();
                          if (clean.length >= 3) {
                            if (isValidUsernameClient(clean)) {
                              triggerAuthPip('happy', 'none', 'ইউজারনেম গ্রহণযোগ্য ✓', 'Username accepted ✓', 'success', 0.45);
                            } else {
                              triggerAuthPip('cross-eyed', 'shake', 'শুধু ইংরেজি অক্ষর, সংখ্যা বা ডট ব্যবহার করুন', 'Letters, numbers or dots only', 'error', 0.45);
                            }
                          } else if (signupTouched.username && clean.length > 0) {
                            triggerAuthPip('cross-eyed', 'shake', 'কমপক্ষে ৩ অক্ষরের ইউজারনেম দিন!', 'Username min 3 characters', 'error', 0.45);
                          } else {
                            triggerAuthPip('looking', 'none', 'ইউজারনেম পড়া হচ্ছে...', 'Reading username...', 'neutral', 0.45);
                          }
                        }}
                        placeholder="যেমন: rifat.bd"
                        className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#D4E2F0] bg-[#F8FBFF] text-sm text-[#0F1E33] focus:bg-white focus:outline-none focus:border-[#1677FF]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="signup-password"
                      className="block text-xs font-semibold text-[#0F1E33]"
                    >
                      পাসওয়ার্ড *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="signup-password"
                        type={showSignupPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={signupPassword}
                        onFocus={() => {
                          setLoginPipGazeX(0);
                          if (showSignupPass) {
                            triggerAuthPip(
                              'looking',
                              'none',
                              'পাসওয়ার্ড দেখা যাচ্ছে — কমপক্ষে ৬ অক্ষর দিন!',
                              'Password visible — min 6 chars!',
                              'neutral',
                              0.4
                            );
                          } else {
                            triggerAuthPip(
                              'covering-eyes',
                              'none',
                              'পাসওয়ার্ডটি গোপন রাখছি — কমপক্ষে ৬ অক্ষর!',
                              'Your password is safe — min 6 chars!',
                              'neutral'
                            );
                          }
                        }}
                        onBlur={() => {
                          setSignupTouched((p) => ({ ...p, password: true }));
                          if (!signupPassword) {
                            triggerAuthPip('confused', 'none', 'পাসওয়ার্ড দেওয়া বাকি আছে!', 'Password is required!', 'neutral');
                          } else if (signupPassword.length < 6) {
                            triggerAuthPip('cross-eyed', 'shake', 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে!', 'Password too short!', 'error');
                          } else {
                            restoreAuthRestingPip('signup');
                          }
                        }}
                        onChange={(e) => {
                          setSignupPassword(e.target.value);
                          setAuthError('');
                          if (showSignupPass) {
                            triggerAuthPip(
                              'looking',
                              'none',
                              'পাসওয়ার্ড দেখা যাচ্ছে — নিরাপদে রাখুন!',
                              'Password visible — keep it safe!',
                              'neutral',
                              0.4
                            );
                          } else {
                            triggerAuthPip(
                              'covering-eyes',
                              'none',
                              'পাসওয়ার্ডটি গোপন রাখছি — কমপক্ষে ৬ অক্ষর!',
                              'Your password is safe — min 6 chars!',
                              'neutral'
                            );
                          }
                        }}
                        placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
                        className="w-full h-11 pl-10 pr-11 rounded-xl border border-[#D4E2F0] bg-[#F8FBFF] text-sm text-[#0F1E33] focus:bg-white focus:outline-none focus:border-[#1677FF]"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setShowSignupPass((v) => {
                            const next = !v;
                            if (next) {
                              triggerAuthPip(
                                'surprised',
                                'nod',
                                'পাসওয়ার্ড দেখা যাচ্ছে — নিরাপদে রাখুন!',
                                'Password visible — keep it safe!',
                                'neutral'
                              );
                            } else {
                              triggerAuthPip(
                                'covering-eyes',
                                'none',
                                'পাসওয়ার্ডটি গোপন রাখছি!',
                                'Your password is safe!',
                                'neutral'
                              );
                            }
                            return next;
                          });
                        }}
                        aria-label={showSignupPass ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F1E33] cursor-pointer"
                      >
                        {showSignupPass ? (
                          <EyeOff className="w-4 h-4 dhr-icon" />
                        ) : (
                          <Eye className="w-4 h-4 dhr-icon" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="signup-confirm-password"
                      className="block text-xs font-semibold text-[#0F1E33]"
                    >
                      পাসওয়ার্ড নিশ্চিত করুন *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="signup-confirm-password"
                        type={showSignupConfirmPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={signupConfirmPassword}
                        onFocus={() => {
                          setLoginPipGazeX(0);
                          if (signupConfirmPassword && signupConfirmPassword !== signupPassword && signupConfirmPassword.length >= signupPassword.length) {
                            triggerAuthPip('cross-eyed', 'shake', 'পাসওয়ার্ড মিলছে না!', 'Passwords mismatch!', 'error');
                          } else if (showSignupConfirmPass) {
                            triggerAuthPip(
                              'looking',
                              'none',
                              'পাসওয়ার্ড দেখা যাচ্ছে — আবার মিলিয়ে দিন!',
                              'Password visible — confirm it!',
                              'neutral',
                              0.4
                            );
                          } else {
                            triggerAuthPip(
                              'covering-eyes',
                              'none',
                              'পাসওয়ার্ডটি গোপন রাখছি — আবার মিলিয়ে দিন!',
                              'Your password is safe — confirm it!',
                              'neutral'
                            );
                          }
                        }}
                        onBlur={() => {
                          setSignupTouched((p) => ({ ...p, confirm: true }));
                          if (!signupConfirmPassword) {
                            triggerAuthPip('confused', 'none', 'পাসওয়ার্ড নিশ্চিত করা বাকি আছে!', 'Please confirm your password!', 'neutral');
                          } else if (signupConfirmPassword !== signupPassword) {
                            triggerAuthPip('cross-eyed', 'shake', 'দুটি পাসওয়ার্ড মিলছে না!', 'Passwords do not match!', 'error');
                          } else {
                            triggerAuthPip('happy', 'nod', 'পাসওয়ার্ড মিলেছে ✓', 'Passwords match ✓', 'success');
                          }
                        }}
                        onChange={(e) => {
                          const v = e.target.value;
                          setSignupConfirmPassword(v);
                          setAuthError('');
                          if (v.length >= signupPassword.length && v !== signupPassword) {
                            triggerAuthPip('cross-eyed', 'shake', 'পাসওয়ার্ড মিলছে না!', 'Passwords mismatch!', 'error');
                          } else if (v && v === signupPassword) {
                            triggerAuthPip('happy', 'nod', 'পাসওয়ার্ড মিলেছে ✓', 'Passwords match ✓', 'success');
                          } else if (showSignupConfirmPass) {
                            triggerAuthPip(
                              'looking',
                              'none',
                              'পাসওয়ার্ড দেখা যাচ্ছে — আবার মিলিয়ে দিন!',
                              'Password visible — confirm it!',
                              'neutral',
                              0.4
                            );
                          } else {
                            triggerAuthPip(
                              'covering-eyes',
                              'none',
                              'পাসওয়ার্ডটি গোপন রাখছি — আবার মিলিয়ে দিন!',
                              'Your password is safe — confirm it!',
                              'neutral'
                            );
                          }
                        }}
                        placeholder="পুনরায় পাসওয়ার্ডটি লিখুন"
                        className="w-full h-11 pl-10 pr-11 rounded-xl border border-[#D4E2F0] bg-[#F8FBFF] text-sm text-[#0F1E33] focus:bg-white focus:outline-none focus:border-[#1677FF]"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setShowSignupConfirmPass((v) => {
                            const next = !v;
                            if (next) {
                              triggerAuthPip(
                                'surprised',
                                'nod',
                                'পাসওয়ার্ড দেখা যাচ্ছে — নিরাপদে রাখুন!',
                                'Password visible — keep it safe!',
                                'neutral'
                              );
                            } else {
                              triggerAuthPip(
                                'covering-eyes',
                                'none',
                                'পাসওয়ার্ডটি গোপন রাখছি!',
                                'Your password is safe!',
                                'neutral'
                              );
                            }
                            return next;
                          });
                        }}
                        aria-label={showSignupConfirmPass ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F1E33] cursor-pointer"
                      >
                        {showSignupConfirmPass ? (
                          <EyeOff className="w-4 h-4 dhr-icon" />
                        ) : (
                          <Eye className="w-4 h-4 dhr-icon" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy || isCustomerPreview}
                    className="w-full h-11 mt-2 rounded-xl bg-[#0E223D] hover:bg-[#16345C] text-white text-sm font-semibold shadow-sm active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                  >
                    {authBusy ? (
                      <ActionButtonLoader inverted label="অ্যাকাউন্ট তৈরি হচ্ছে..." />
                    ) : (
                      'অ্যাকাউন্ট তৈরি করুন'
                    )}
                  </button>
                </form>
              ) : (
                <div className="p-4 rounded-2xl bg-[#F4F8FD] border border-[#D4E2F0] text-xs sm:text-sm text-[#475569]">
                  নতুন অ্যাকাউন্ট রেজিস্ট্রেশন বর্তমানে বন্ধ রয়েছে।
                </div>
              )}

              <div className="pt-2 border-t border-[#E6EFF8] text-center text-xs text-[#5A6B82]">
                ইতোমধ্যে অ্যাকাউন্ট আছে?{' '}
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="font-semibold text-[#1677FF] hover:underline cursor-pointer"
                >
                  সাইন ইন করুন
                </button>
              </div>
            </section>
          )}

          {authView === 'forgot' && (
            <section className="max-w-lg mx-auto rounded-3xl bg-white border border-[#DCE8F5] shadow-[0_14px_42px_rgba(14,34,61,0.08)] p-6 sm:p-8 space-y-5">
              <button
                type="button"
                onClick={() => switchView('login')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1677FF] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>সাইন ইন-এ ফিরে যান</span>
              </button>

              <div className="space-y-1">
                <h1 className="font-display text-2xl font-bold text-[#0F1E33]">
                  অ্যাকাউন্ট পুনরুদ্ধার
                </h1>
                <p className="text-xs sm:text-sm text-[#5A6B82]">
                  আপনার নিবন্ধিত ইউজারনেম অথবা মোবাইল নম্বর লিখুন।
                </p>
              </div>

              {interactiveExperience.pipEnabled && (
                <div className="rounded-2xl bg-gradient-to-r from-[#F0F7FF] via-[#F7FBFF] to-white border border-[#DCE8F5] px-4 py-3">
                  <div className="text-[11px] font-semibold text-[#1677FF]">
                    DHR Bot
                  </div>
                  <p
                    className={`text-xs font-medium leading-snug mt-0.5 ${
                      authError || loginPipTone === 'error'
                        ? 'text-red-700'
                        : loginPipTone === 'success'
                        ? 'text-emerald-800'
                        : 'text-[#334155]'
                    }`}
                  >
                    {resolvedPipCaption}
                  </p>
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <form onSubmit={handleRecoverySubmit} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="recovery-identifier"
                    className="block text-xs font-semibold text-[#0F1E33]"
                  >
                    ইউজারনেম অথবা মোবাইল নম্বর
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="recovery-identifier"
                      type="text"
                      required
                      value={recoveryInput}
                      onFocus={() => {
                        setLoginPipGazeX(
                          Math.max(-0.9, Math.min(0.9, (recoveryInput.length / 18) * 1.8 - 0.9))
                        );
                        triggerAuthPip(
                          'looking',
                          'none',
                          'ইউজারনেম বা মোবাইল নম্বর লিখুন...',
                          'Enter your username or mobile...',
                          'neutral',
                          0.45
                        );
                      }}
                      onBlur={() => {
                        setLoginPipGazeX(0);
                        const trimmed = recoveryInput.trim();
                        if (!trimmed) {
                          triggerAuthPip('confused', 'none', 'তথ্য দেওয়া বাকি আছে!', 'Please enter your ID!', 'neutral');
                        } else if (trimmed.length < 3) {
                          triggerAuthPip('cross-eyed', 'shake', 'সঠিক ইউজারনেম বা নম্বর দিন!', 'Identifier too short!', 'error');
                        } else {
                          triggerAuthPip('happy', 'nod', 'এখন এগিয়ে যেতে পারেন ✓', 'Ready to proceed ✓', 'success');
                        }
                      }}
                      onChange={(e) => {
                        const v = e.target.value;
                        setRecoveryInput(v);
                        setAuthError('');
                        setLoginPipGazeX(
                          Math.max(-0.9, Math.min(0.9, (v.length / 18) * 1.8 - 0.9))
                        );
                        if (recoveryReady) setRecoveryReady(false);
                        if (v.trim().length >= 3) {
                          triggerAuthPip('happy', 'none', 'তথ্য গ্রহণযোগ্য ✓', 'Looks good ✓', 'success', 0.45);
                        } else {
                          triggerAuthPip('looking', 'none', 'তথ্য পড়া হচ্ছে...', 'Reading input...', 'neutral', 0.45);
                        }
                      }}
                      placeholder="আপনার ইউজারনেম বা 01XXXXXXXXX"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#D4E2F0] bg-[#F8FBFF] text-sm text-[#0F1E33] focus:bg-white focus:outline-none focus:border-[#1677FF]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-[#0E223D] hover:bg-[#16345C] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  এগিয়ে যান
                </button>
              </form>

              {recoveryReady && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[#EBF5FF] border border-[#C6E0FA] space-y-3">
                  <p className="text-sm font-semibold text-[#0F1E33] leading-relaxed">
                    আপনার অ্যাকাউন্ট পুনরুদ্ধারের জন্য আমাদের সাথে যোগাযোগ করুন।
                  </p>
                  <a
                    href={buildWhatsappRecoveryUrl(recoveryWhatsapp, recoveryInput)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>যোগাযোগ করুন</span>
                  </a>
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    );
  }

  const displayEmail =
    user.email && !user.email.toLowerCase().endsWith('@customer.dhrbazar.app')
      ? user.email
      : '';
  const displaySubtitle = [
    customerProfile?.username ? `@${customerProfile.username}` : '',
    customerProfile?.phone || '',
    displayEmail,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <main className="dhr-container px-3 sm:px-4 md:px-6 py-6 md:py-10 space-y-6 min-w-0">
      <Breadcrumbs items={[{ label: t.account.title }]} />
      {/* Header Profile Card */}
      <div className="bg-[var(--dhr-surface)] border border-[var(--dhr-border)] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl md:text-2xl font-bold break-words">
            {customerProfile?.name || user.displayName || t.account.title}
          </h1>
          <p className="text-xs text-[var(--dhr-muted)] mt-0.5 break-all">{displaySubtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-50 hover:text-red-700 active:scale-95 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.account.signOut}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[var(--dhr-surface)] rounded-xl overflow-x-auto no-scrollbar">
        {[
          { key: 'orders', label: t.account.ordersTab, icon: Package },
          { key: 'wishlist', label: `${t.account.wishlistTab} (${wishlistProducts.length})`, icon: Heart },
          { key: 'addresses', label: t.account.addressesTab, icon: MapPin },
          {
            key: 'benefits',
            label: `${lang === 'bn' ? 'রিওয়ার্ড পয়েন্ট' : 'Rewards'} (${Math.max(0, Number(customerProfile?.rewardPoints || 0))})`,
            icon: Gift,
          },
          {
            key: 'notifications',
            label: `${lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'} (${custNotifications.length})`,
            icon: Bell,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.key
                  ? 'bg-[var(--dhr-card)] text-[var(--dhr-ink)] shadow-xs'
                  : 'text-[var(--dhr-muted)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'orders' && (
        <div className="space-y-3">
          {loadingOrders ? (
            settings.loadingExperience?.enabled &&
            settings.loadingExperience?.skeletonEnabled &&
            settings.loadingExperience?.pageToggles?.accountOrders ? (
              <OrderListSkeleton count={3} />
            ) : (
              <InlineLoader label={t.common.loading} />
            )
          ) : myOrders.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-3">
              <BoxOpenAnim className="w-14 h-14 mx-auto" label="No orders yet" />
              <p className="text-sm text-[var(--dhr-muted)]">{t.account.noOrders}</p>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-5 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
              >
                {t.cart.continueShopping}
              </button>
            </div>
          ) : (
            myOrders.map((ord) => (
              <div
                key={ord.id}
                className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  {ord.status === 'Cancelled' ? (
                    <BoxDelAnim className="w-10 h-10 shrink-0" label={`Order ${ord.id} cancelled`} />
                  ) : ord.status === 'Delivered' ? (
                    <CheckboxAnim className="w-10 h-10 shrink-0" label={`Order ${ord.id} delivered`} />
                  ) : (
                    <BoxOpenAnim className="w-10 h-10 shrink-0" label={`Order ${ord.id}`} />
                  )}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[var(--dhr-muted)]">
                      <span className="font-mono-tabular font-bold text-[var(--dhr-ink)]">{ord.id}</span>
                      <span>·</span>
                      <span className="font-mono-tabular">{ord.trackingId}</span>
                    </div>
                    <div className="text-sm font-semibold">
                      {STATUS_LABELS[ord.status][lang]} · ৳{ord.total.toLocaleString()}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/track?id=${encodeURIComponent(ord.trackingId)}`)}
                  className="px-4 py-2 rounded-xl bg-[var(--dhr-surface)] text-xs font-semibold hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] transition-colors cursor-pointer"
                >
                  {t.nav.track}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wishlist' && (
        <div>
          {wishlistProducts.length === 0 ? (
            <p className="text-sm text-[var(--dhr-muted)]">{t.account.noWishlist}</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4">
              {wishlistProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            {(customerProfile?.savedAddresses || []).length === 0 ? (
              <p className="text-sm text-[var(--dhr-muted)]">{t.account.noAddresses}</p>
            ) : (
              customerProfile?.savedAddresses.map((addr) => (
                <div
                  key={addr.id}
                  className="p-4 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-1 text-sm"
                >
                  <div className="font-semibold">{addr.label}</div>
                  <div className="text-xs text-[var(--dhr-muted)]">{addr.detailedAddress}</div>
                  <div className="text-xs tabular-nums">{addr.phone}</div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSaveAddress}
            className="p-5 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-3"
          >
            <h3 className="font-semibold text-sm">{t.account.addAddress}</h3>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Label (Home / Office)"
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <input
              type="tel"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <textarea
              rows={2}
              value={newAddressText}
              onChange={(e) => setNewAddressText(e.target.value)}
              placeholder={t.checkout.detailedAddress}
              required
              className="w-full p-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
            >
              {t.common.saveChanges}
            </button>
          </form>
        </div>
      )}

      {tab === 'benefits' && (
        <div className="space-y-4">
          <div className="p-6 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold">
                {lang === 'bn' ? 'রিওয়ার্ড পয়েন্ট ব্যালেন্স' : 'Reward Points Balance'}
              </h2>
              <p className="text-sm text-[var(--dhr-muted)] leading-relaxed">{t.account.benefitsDesc}</p>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-5 py-3 text-amber-900 shrink-0">
              <div className="text-[11px] font-semibold">
                {lang === 'bn' ? 'ব্যবহারযোগ্য পয়েন্ট' : 'Available Points'}
              </div>
              <div className="text-2xl font-bold tabular-nums flex items-center gap-1.5">
                <Coins className="w-5 h-5" />
                {Math.max(0, Number(customerProfile?.rewardPoints || 0)).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-3">
            <h3 className="text-sm font-bold text-[var(--dhr-ink)]">
              {lang === 'bn' ? 'পয়েন্ট ইতিহাস' : 'Points History'}
            </h3>
            {rewardTxs.length === 0 ? (
              <p className="text-xs text-[var(--dhr-muted)] py-4 text-center">
                {lang === 'bn' ? 'এখনো কোনো পয়েন্ট লেনদেন হয়নি।' : 'No reward transactions yet.'}
              </p>
            ) : (
              <div className="divide-y divide-[var(--dhr-border)]/70">
                {rewardTxs.map((tx) => (
                  <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--dhr-ink)] truncate">{tx.reason}</div>
                      <div className="text-[11px] text-[var(--dhr-muted)]">
                        {toEpochMs(tx.createdAt) ? new Date(toEpochMs(tx.createdAt)).toLocaleString() : 'Just now'}
                      </div>
                    </div>
                    <span className={`font-bold tabular-nums shrink-0 ${tx.delta >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                      {tx.delta >= 0 ? `+${tx.delta}` : tx.delta} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="p-5 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-3">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Bell className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>{lang === 'bn' ? 'আপনার নোটিফিকেশন' : 'Your Notifications'}</span>
          </h2>
          {custNotifications.length === 0 ? (
            <p className="text-sm text-[var(--dhr-muted)] py-6 text-center">
              {lang === 'bn' ? 'কোনো নতুন নোটিফিকেশন নেই।' : 'No notifications right now.'}
            </p>
          ) : (
            <div className="divide-y divide-[var(--dhr-border)]/70">
              {custNotifications.map((n) => (
                <div key={n.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[var(--dhr-ink)]">
                      {lang === 'bn' ? n.titleBn : n.titleEn}
                    </span>
                    <span className="text-[10px] text-[var(--dhr-muted)] shrink-0">
                      {toEpochMs(n.createdAt) ? new Date(toEpochMs(n.createdAt)).toLocaleDateString() : 'Today'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
                    {lang === 'bn' ? n.messageBn : n.messageEn}
                  </p>
                  {n.link && (
                    <button
                      type="button"
                      onClick={() => navigate(n.link!)}
                      className="text-xs font-semibold text-[var(--dhr-accent)] hover:underline cursor-pointer"
                    >
                      {lang === 'bn' ? 'বিস্তারিত দেখুন →' : 'View details →'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
};
