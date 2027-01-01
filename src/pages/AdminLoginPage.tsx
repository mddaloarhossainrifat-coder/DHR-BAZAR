import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { signOut } from 'firebase/auth';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import {
  auth,
  isSuperAdminEmail,
  signInStaffWithMobilePassword,
  signInWithGooglePopup,
} from '../firebase';
import { ActionButtonLoader } from '../components/BrandedLoader';
import { useRobotCompanion } from '../context/RobotCompanionContext';

export const AdminLoginPage: React.FC = () => {
  const { lang, navigate, user, authReady, adminAccount, refreshAdminSession } = useStore();
  const { updateRobotState, resetRobotState } = useRobotCompanion();
  const t = useT(lang);

  const [tab, setTab] = useState<'google' | 'mobile'>('google');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    updateRobotState({
      active: true,
      source: 'login',
      expression: loading ? 'loading' : errorMsg ? 'confused' : 'idle',
      message: errorMsg || '',
      tone: errorMsg ? 'error' : 'neutral',
      antennaState: loading ? 'active' : errorMsg ? 'error' : 'neutral',
    });
  }, [loading, errorMsg, updateRobotState]);

  useEffect(() => {
    return () => resetRobotState('login');
  }, [resetRobotState]);

  useEffect(() => {
    if (adminAccount) {
      navigate('/admin');
      return;
    }
    if (authReady && user && isSuperAdminEmail(user.email)) {
      refreshAdminSession(user).then((resolved) => {
        if (resolved) navigate('/admin');
      });
    }
  }, [adminAccount, authReady, user, navigate, refreshAdminSession]);

  const handleGoogleAdmin = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInWithGooglePopup();
      const resolved = await refreshAdminSession(cred.user);
      if (!resolved) {
        if (!isSuperAdminEmail(cred.user.email)) {
          await signOut(auth);
        }
        setErrorMsg(t.admin.unauthorized);
        return;
      }
      navigate('/admin');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google authentication failed.';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg(
          lang === 'bn'
            ? 'গুগল সাইন-ইন পপআপটি বন্ধ করা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Google sign-in popup was closed. Please try again.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleMobileLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInStaffWithMobilePassword(mobile, password);
      const resolved = await refreshAdminSession(cred.user);
      if (!resolved) {
        await signOut(auth);
        setErrorMsg(t.admin.unauthorized);
        return;
      }
      navigate('/admin');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          lang === 'bn'
            ? 'মোবাইল/পাসওয়ার্ড লগইন সক্রিয় করতে Firebase Console-এ Email/Password চালু করুন অথবা Google দিয়ে সাইন ইন করুন।'
            : 'Email/Password sign-in is not yet enabled in Firebase Authentication. Use Google sign-in or enable Email/Password.'
        );
      } else {
        setErrorMsg(
          lang === 'bn'
            ? 'মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয় অথবা অ্যাকাউন্ট নিষ্ক্রিয়।'
            : 'Invalid credentials or inactive admin account.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[82vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-6 md:p-8 space-y-6 shadow-sm">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs font-semibold text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.admin.viewStore}</span>
          </button>
          <ShieldCheck className="w-5 h-5 text-[var(--dhr-accent)]" />
        </div>

        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold">{t.admin.loginTitle}</h1>
          <p className="text-xs text-[var(--dhr-muted)]">{t.admin.loginSubtitle}</p>
        </div>

        {/* Auth Method Switch */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--dhr-surface)]">
          <button
            type="button"
            onClick={() => {
              setTab('google');
              setErrorMsg('');
            }}
            className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              tab === 'google' ? 'bg-[var(--dhr-card)] text-[var(--dhr-ink)] shadow-xs' : 'text-[var(--dhr-muted)]'
            }`}
          >
            {t.admin.googleLoginTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('mobile');
              setErrorMsg('');
            }}
            className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              tab === 'mobile' ? 'bg-[var(--dhr-card)] text-[var(--dhr-ink)] shadow-xs' : 'text-[var(--dhr-muted)]'
            }`}
          >
            {t.admin.mobileLoginTab}
          </button>
        </div>

        {tab === 'google' ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] text-xs text-[var(--dhr-muted)] space-y-1">
              <div className="font-semibold text-[var(--dhr-ink)]">{t.admin.superAdminHint}</div>
              <div>
                {lang === 'bn'
                  ? 'অনুমোদিত Google অ্যাকাউন্ট দিয়ে সরাসরি অ্যাডমিন ড্যাশবোর্ডে প্রবেশ করুন।'
                  : 'Sign in with an authorized Google account to access the dashboard.'}
              </div>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleAdmin}
              className="w-full h-12 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center"
            >
              {loading ? <ActionButtonLoader inverted label={t.common.loading} /> : t.account.googleBtn}
            </button>
          </div>
        ) : (
          <form onSubmit={handleMobileLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold">{t.admin.mobileNumber}</label>
              <input
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold">{t.admin.password}</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <ActionButtonLoader inverted label={t.common.loading} />
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>{t.admin.signInBtn}</span>
                </>
              )}
            </button>
          </form>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
            {errorMsg}
          </div>
        )}
      </div>
    </main>
  );
};
