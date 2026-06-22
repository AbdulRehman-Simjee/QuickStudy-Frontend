import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, X } from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { formatPlanDate, getNextMonthDate, readProExpiresAt } from '../utils/planUtils.js';

const GREEN = '#6F9F6B';

function FeatureItem({ ok, text, light = false }) {
  return (
    <li className="flex items-start gap-2 text-sm">
      {ok ? (
        <Check className={`mt-0.5 h-4 w-4 shrink-0 ${light ? 'text-emerald-200' : 'text-emerald-600'}`} />
      ) : (
        <X className={`mt-0.5 h-4 w-4 shrink-0 ${light ? 'text-red-200' : 'text-red-500'}`} />
      )}
      <span className={light ? 'text-white/95' : 'text-slate-700'}>{text}</span>
    </li>
  );
}

function formatErr(err) {
  const d = err.response?.data?.detail;
  if (typeof d === 'string') return d;
  if (Array.isArray(d) && d[0]?.msg) return d.map((x) => x.msg).join(' ');
  return err.response?.data?.message ?? err.message ?? 'Something went wrong';
}

export function PricingPage() {
  const navigate = useNavigate();
  const { user, updateLocalUser } = useAuth();
  const [planChooserOpen, setPlanChooserOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [institutionalModalOpen, setInstitutionalModalOpen] = useState(false);
  const [cancelPlanConfirmOpen, setCancelPlanConfirmOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [cancellingPlan, setCancellingPlan] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [nameOnCard, setNameOnCard] = useState('');

  const role = String(user?.role ?? '').toLowerCase();
  const isTeacher = role === 'teacher';

  useEffect(() => {
    if (isTeacher) {
      navigate('/dashboard', { replace: true });
    }
  }, [isTeacher, navigate]);

  const plan = useMemo(() => {
    if (user && typeof user === 'object' && user.plan != null) {
      return String(user.plan).toLowerCase();
    }
    try {
      const u = JSON.parse(localStorage.getItem('quickstudy_user'));
      return String(u?.plan ?? 'free').toLowerCase();
    } catch {
      return 'free';
    }
  }, [user]);

  const isPro = plan === 'pro';

  const proExpiresAt = useMemo(() => {
    if (user && typeof user === 'object') return readProExpiresAt(user);
    try {
      const u = JSON.parse(localStorage.getItem('quickstudy_user'));
      return readProExpiresAt(u);
    } catch {
      return null;
    }
  }, [user]);

  const cancellationPending = isPro && Boolean(proExpiresAt);
  const nextMonthDateLabel = formatPlanDate(getNextMonthDate().toISOString());

  const formatCardNumber = (value) => {
    const digits = value.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  };

  const formatExpiry = (value) => {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) {
      if (digits.length === 2 && Number(digits) > 12) {
        return '12';
      }
      return digits;
    }
    let month = digits.slice(0, 2);
    if (Number(month) > 12) month = '12';
    if (Number(month) === 0) month = '01';
    return `${month}/${digits.slice(2)}`;
  };

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!cardNumber.trim() || !expiry.trim() || !cvv.trim() || !nameOnCard.trim()) {
      toast.error('Please fill all payment fields');
      return;
    }

    const cardDigits = cardNumber.replace(/\D/g, '');
    if (cardDigits.length !== 16) {
      toast.error('Card number must be exactly 16 digits');
      return;
    }

    if (cvv.trim().length !== 3) {
      toast.error('CVV must be exactly 3 digits');
      return;
    }

    const nameWordCount = nameOnCard.trim().split(/\s+/).filter(Boolean).length;
    if (nameWordCount < 2) {
      toast.error('Please enter the full name as it appears on the card');
      return;
    }

    setProcessing(true);
    try {
      await api.post('/billing/upgrade', {
        plan: 'pro',
        card_number: cardNumber.trim(),
        expiry: expiry.trim(),
        cvv: cvv.trim(),
        name_on_card: nameOnCard.trim(),
      });

      updateLocalUser({ plan: 'pro', pro_expires_at: null });

      setPaymentModalOpen(false);
      toast.success('🎉 Welcome to Pro! All features unlocked!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.detail ??
        err.response?.data?.message ??
        err.message ??
        'Could not upgrade plan';
      toast.error(typeof msg === 'string' ? msg : 'Could not upgrade plan');
    } finally {
      setProcessing(false);
    }
  };

  const handleCancelPlan = async () => {
    setCancellingPlan(true);
    try {
      const { data } = await api.post('/billing/cancel');
      const expiresAt =
        data?.pro_expires_at ??
        data?.expires_at ??
        getNextMonthDate().toISOString();
      updateLocalUser({ plan: 'pro', pro_expires_at: expiresAt });
      setCancelPlanConfirmOpen(false);
      toast.success(`Plan cancelled. Pro access until ${formatPlanDate(expiresAt)}`);
    } catch (err) {
      toast.error(formatErr(err));
    } finally {
      setCancellingPlan(false);
    }
  };

  if (isTeacher) {
    return null;
  }

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />
      <main className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:px-8">
        <header className="mb-10 text-center">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">Choose Your Plan</h1>
          <p className="mt-2 text-slate-600">Unlock the full power of AI learning</p>
        </header>

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.2)]">
            <h2 className="text-2xl font-bold text-slate-900">Free</h2>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              $0 <span className="text-base font-semibold text-slate-500">/ month</span>
            </p>
            <p className="mt-1 text-sm font-medium text-emerald-800">Includes 5 GB storage for your materials</p>
            <p className="mt-1 text-sm text-slate-600">Perfect for getting started</p>
            <ul className="mt-6 space-y-2.5">
              <FeatureItem ok text="5 GB storage" />
              <FeatureItem ok text="Up to 10 videos/month" />
              <FeatureItem ok text="Max 15 minute videos" />
              <FeatureItem ok text="10 MCQs per video" />
              <FeatureItem ok text="Short summaries" />
              <FeatureItem ok text="10 Flashcards" />
              <FeatureItem ok text="50 chatbot messages/day" />
              <FeatureItem ok text="10 Short questions" />
              <FeatureItem ok={false} text="PDF downloads" />
              <FeatureItem ok={false} text="Detailed summaries" />
              <FeatureItem ok={false} text="Regenerate quiz" />
              <FeatureItem ok={false} text="More videos" />
            </ul>
            <button
              type="button"
              disabled
              className="mt-7 w-full rounded-xl bg-slate-200 px-4 py-3 text-sm font-bold text-slate-600 disabled:cursor-not-allowed"
            >
              {isPro ? 'Downgrade unavailable' : 'Current Plan'}
            </button>
          </article>

          <article
            className="relative rounded-2xl p-7 text-white shadow-[0_10px_35px_-10px_rgba(15,23,42,0.35)]"
            style={{ backgroundColor: GREEN }}
          >
            <span className="absolute -top-3 right-6 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#6F9F6B] shadow-sm">
              ⭐ Most Popular
            </span>
            <h2 className="text-2xl font-bold">Pro</h2>
            <p className="mt-2 text-3xl font-bold">
              $9.99 <span className="text-base font-semibold text-white/90">/ month</span>
            </p>
            <p className="mt-1 text-sm font-semibold text-white">10 GB storage for uploads & generated content</p>
            <p className="mt-1 text-sm text-white/90">For serious learners</p>
            <ul className="mt-6 space-y-2.5">
              <FeatureItem ok light text="10 GB storage" />
              <FeatureItem ok light text="More videos" />
              <FeatureItem ok light text="Extended video length" />
              <FeatureItem ok light text="10 MCQs + Regenerate anytime" />
              <FeatureItem ok light text="Detailed summaries" />
              <FeatureItem ok light text="10 Flashcards + Regenerate" />
              <FeatureItem ok light text="More chatbot messages" />
              <FeatureItem ok light text="10 Short questions + Regenerate" />
              <FeatureItem ok light text="PDF downloads" />
              <FeatureItem ok light text="Priority processing" />
              <FeatureItem ok light text="All future features" />
            </ul>
            {isPro ? (
              <div className="mt-7 space-y-2">
                <button
                  type="button"
                  disabled
                  className="w-full rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#6F9F6B] disabled:cursor-not-allowed"
                >
                  Current Plan ✓
                </button>
                {!cancellationPending ? (
                  <button
                    type="button"
                    onClick={() => setCancelPlanConfirmOpen(true)}
                    className="w-full rounded-xl border border-white/70 bg-transparent px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    Cancel Plan
                  </button>
                ) : null}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPlanChooserOpen(true)}
                className="mt-7 w-full rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#6F9F6B] shadow-sm transition hover:brightness-95"
              >
                Upgrade Now →
              </button>
            )}
          </article>
        </section>
      </main>

      {planChooserOpen ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 px-4 py-8 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-labelledby="plan-type-title"
            aria-modal="true"
            className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="plan-type-title" className="text-center text-xl font-bold text-slate-900">
              Choose Your Plan Type
            </h3>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50/80 p-5 shadow-sm">
                <span className="text-3xl" aria-hidden>
                  👤
                </span>
                <p className="mt-3 text-lg font-bold text-slate-900">Individual</p>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                  For personal learning and self-improvement
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPlanChooserOpen(false);
                    setPaymentModalOpen(true);
                  }}
                  className="mt-5 w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-95"
                  style={{ backgroundColor: GREEN }}
                >
                  Continue
                </button>
              </div>
              <div className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50/80 p-5 shadow-sm">
                <span className="text-3xl" aria-hidden>
                  🎓
                </span>
                <p className="mt-3 text-lg font-bold text-slate-900">Institutional</p>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                  For university students and organizations
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPlanChooserOpen(false);
                    setInstitutionalModalOpen(true);
                  }}
                  className="mt-5 w-full rounded-xl border border-[#6F9F6B] bg-white px-4 py-2.5 text-sm font-bold text-[#6F9F6B] transition hover:bg-emerald-50"
                >
                  Contact Student Affairs
                </button>
              </div>
            </div>
            <button
              type="button"
              className="mt-6 w-full rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              onClick={() => setPlanChooserOpen(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {institutionalModalOpen ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 px-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" role="dialog" aria-modal="true">
            <h3 className="text-lg font-bold text-slate-900">Institutional subscription</h3>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              Please visit your Student Affairs office to subscribe to QuickStudy Pro for your institution.
              Institutional pricing and bulk licenses are available.
            </p>
            <button
              type="button"
              className="mt-6 w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-95"
              style={{ backgroundColor: GREEN }}
              onClick={() => setInstitutionalModalOpen(false)}
            >
              Close
            </button>
          </div>
        </div>
      ) : null}

      {cancelPlanConfirmOpen ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 px-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Cancel Pro plan?</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Are you sure you want to cancel? Your Pro access will continue until{' '}
              <span className="font-semibold text-slate-800">{nextMonthDateLabel}</span>. After that
              you will be on Free plan.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelPlanConfirmOpen(false)}
                disabled={cancellingPlan}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Keep Pro
              </button>
              <button
                type="button"
                onClick={handleCancelPlan}
                disabled={cancellingPlan}
                className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                {cancellingPlan ? 'Cancelling…' : 'Yes, cancel plan'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {paymentModalOpen ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 px-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-xl font-bold text-slate-900">Upgrade to Pro</h3>
            <p className="mt-1 text-sm text-slate-600">$9.99/month — Cancel anytime</p>

            <form className="mt-5 space-y-3" onSubmit={handleSubscribe}>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Card Number
                </label>
                <input
                  type="text"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                  placeholder="1234 5678 9012 3456"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Expiry Date
                  </label>
                  <input
                    type="text"
                    value={expiry}
                    onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                    placeholder="MM/YY"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    CVV
                  </label>
                  <input
                    type="text"
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 3))}
                    placeholder="123"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Name on Card
                </label>
                <input
                  type="text"
                  value={nameOnCard}
                  onChange={(e) => setNameOnCard(e.target.value)}
                  placeholder="Abdul Rehman"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/20"
                />
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={processing}
                  className="w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-95 disabled:opacity-60"
                  style={{ backgroundColor: GREEN }}
                >
                  {processing ? 'Processing...' : 'Subscribe Now →'}
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentModalOpen(false)}
                  disabled={processing}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
