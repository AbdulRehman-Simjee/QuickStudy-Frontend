import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Cropper from 'react-easy-crop';
import 'react-easy-crop/react-easy-crop.css';
import { Check, ChevronRight, Eye, EyeOff, Loader2, RotateCw, X } from 'lucide-react';
import { DashboardTopNav } from '../components/DashboardTopNav.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { authService } from '../services/authService.js';
import { api } from '../services/api.js';
import { resolveAvatarUrl, settingsService } from '../services/settingsService.js';
import { getCroppedImg } from '../utils/cropImage.js';
import { formatPlanDate, getNextMonthDate, readProExpiresAt } from '../utils/planUtils.js';

const GREEN = '#6F9F6B';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const MENU = [
  { id: 'profile', label: 'Profile' },
  { id: 'security', label: 'Security' },
  { id: 'account', label: 'Account' },
];

function initialsFromName(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatMemberSince(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function formatErr(err) {
  const d = err.response?.data?.detail;
  if (typeof d === 'string') return d;
  if (Array.isArray(d) && d[0]?.msg) return d.map((x) => x.msg).join(' ');
  return err.response?.data?.message ?? err.message ?? 'Something went wrong';
}

export function SettingsPage() {
  const navigate = useNavigate();
  const { logout, updateLocalUser } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [loadingProfile, setLoadingProfile] = useState(true);

  const [profile, setProfile] = useState({
    full_name: '',
    email: '',
    role: 'student',
    plan: 'free',
    pro_expires_at: null,
    member_since: null,
    avatar_url: '',
  });
  const [fullNameInput, setFullNameInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [cancelPlanConfirmOpen, setCancelPlanConfirmOpen] = useState(false);
  const [cancellingPlan, setCancellingPlan] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [reactivatingPlan, setReactivatingPlan] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [nameOnCard, setNameOnCard] = useState('');

  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState('');
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [cropZoom, setCropZoom] = useState(1);
  const [cropRotation, setCropRotation] = useState(0);
  const croppedAreaPixelsRef = useRef(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [viewPhotoOpen, setViewPhotoOpen] = useState(false);
  const [removePhotoConfirmOpen, setRemovePhotoConfirmOpen] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);

  const fileInputRef = useRef(null);
  const avatarMenuRef = useRef(null);

  const resetCropEditor = useCallback(() => {
    setCropModalOpen(false);
    setCropImageSrc('');
    setCrop({ x: 0, y: 0 });
    setCropZoom(1);
    setCropRotation(0);
    croppedAreaPixelsRef.current = null;
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const loadProfile = useCallback(async () => {
    setLoadingProfile(true);
    try {
      const p = await settingsService.getProfile();
      const stored = authService.getStoredUser() ?? {};
      const merged = {
        ...p,
        email: p.email || stored.email || '',
        full_name: p.full_name || stored.full_name || stored.name || '',
        avatar_url:
          (p.avatar_url && String(p.avatar_url).trim()) ||
          resolveAvatarUrl(stored.avatar_url ?? stored.avatarUrl ?? ''),
      };
      setProfile((prev) => ({ ...prev, ...merged }));
      setFullNameInput(merged.full_name);
    } catch {
      const u = authService.getStoredUser() ?? {};
      const fallback = {
        full_name: String(u.full_name ?? u.name ?? '').trim(),
        email: String(u.email ?? ''),
        role: String(u.role ?? 'student').toLowerCase(),
        plan: String(u.plan ?? 'free').toLowerCase(),
        pro_expires_at: readProExpiresAt(u),
        member_since: u.created_at ?? u.member_since ?? null,
        avatar_url: resolveAvatarUrl(u.avatar_url ?? u.avatarUrl ?? ''),
      };
      setProfile(fallback);
      setFullNameInput(fallback.full_name);
      toast.error('Could not load settings from server. Showing saved profile.');
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (!avatarMenuOpen) return undefined;
    const onDoc = (e) => {
      if (avatarMenuRef.current && !avatarMenuRef.current.contains(e.target)) {
        setAvatarMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [avatarMenuOpen]);

  const roleLabel = profile.role === 'teacher' ? 'Teacher' : 'Student';
  const isPro = profile.plan === 'pro';
  const proExpiresAt = readProExpiresAt(profile);
  const cancellationPending = isPro && Boolean(proExpiresAt);
  const nextMonthDateLabel = formatPlanDate(getNextMonthDate().toISOString());
  const newPwdOkLen = newPassword.length >= 8;

  const formatCardNumber = (value) => {
    const digits = value.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  };

  const formatExpiry = (value) => {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  };

  const syncPlanLocal = (partial) => {
    setProfile((prev) => ({ ...prev, ...partial }));
    updateLocalUser(partial);
  };

  const handleCancelPlan = async () => {
    setCancellingPlan(true);
    try {
      const { data } = await api.post('/billing/cancel');
      const expiresAt =
        data?.pro_expires_at ??
        data?.expires_at ??
        getNextMonthDate().toISOString();
      syncPlanLocal({ plan: 'pro', pro_expires_at: expiresAt });
      setCancelPlanConfirmOpen(false);
      toast.success(`Plan cancelled. Pro access until ${formatPlanDate(expiresAt)}`);
    } catch (err) {
      toast.error(formatErr(err));
    } finally {
      setCancellingPlan(false);
    }
  };

  const handleReactivatePlan = async (e) => {
    e.preventDefault();
    if (!cardNumber.trim() || !expiry.trim() || !cvv.trim() || !nameOnCard.trim()) {
      toast.error('Please fill all payment fields');
      return;
    }
    setReactivatingPlan(true);
    try {
      await api.post('/billing/upgrade', {
        plan: 'pro',
        card_number: cardNumber.trim(),
        expiry: expiry.trim(),
        cvv: cvv.trim(),
        name_on_card: nameOnCard.trim(),
      });
      syncPlanLocal({ plan: 'pro', pro_expires_at: null });
      setPaymentModalOpen(false);
      setCardNumber('');
      setExpiry('');
      setCvv('');
      setNameOnCard('');
      toast.success('Pro plan reactivated!');
    } catch (err) {
      toast.error(formatErr(err));
    } finally {
      setReactivatingPlan(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const next = fullNameInput.trim();
    if (!next) {
      toast.error('Full name cannot be empty');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await settingsService.patchProfile({ full_name: next });
      const merged = {
        full_name: updated?.full_name ?? next,
        email: updated?.email ?? profile.email,
        role: updated?.role ?? profile.role,
        plan: updated?.plan ?? profile.plan,
        member_since: updated?.member_since ?? profile.member_since,
        avatar_url:
          updated?.avatar_url && String(updated.avatar_url).trim()
            ? updated.avatar_url
            : profile.avatar_url,
      };
      setProfile((prev) => ({ ...prev, ...merged }));
      updateLocalUser({
        full_name: merged.full_name,
        email: merged.email || undefined,
        role: merged.role,
        plan: merged.plan,
      });
      toast.success('Profile saved successfully.');
    } catch (err) {
      toast.error(formatErr(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (!newPwdOkLen) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setUpdatingPassword(true);
    try {
      await settingsService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(formatErr(err));
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await settingsService.deleteAccount();
      toast.success('Your account has been deleted.');
      setDeleteConfirmOpen(false);
      logout();
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(formatErr(err));
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleAvatarFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      toast.error('Please choose a JPG, PNG, or WebP image.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') return;
      setCropImageSrc(result);
      setCrop({ x: 0, y: 0 });
      setCropZoom(1);
      setCropRotation(0);
      croppedAreaPixelsRef.current = null;
      setCropModalOpen(true);
      setAvatarMenuOpen(false);
    };
    reader.onerror = () => {
      toast.error('Could not read that image.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const saveCroppedPhoto = async () => {
    const px = croppedAreaPixelsRef.current;
    if (!cropImageSrc || !px) {
      toast.error('Adjust your photo, then try again.');
      return;
    }
    setUploadingPhoto(true);
    try {
      const blob = await getCroppedImg(cropImageSrc, px, cropRotation);
      const file = new File([blob], 'profile-picture.jpg', { type: 'image/jpeg' });
      let nextUrl = await settingsService.patchProfilePicture(file);
      if (!nextUrl) {
        const fresh = await settingsService.getProfile();
        nextUrl = fresh.avatar_url || '';
      }
      setProfile((prev) => ({ ...prev, avatar_url: nextUrl }));
      updateLocalUser({ avatar_url: nextUrl });
      resetCropEditor();
      toast.success('Profile picture updated!');
    } catch (err) {
      toast.error(formatErr(err));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const openViewPhoto = () => {
    setAvatarMenuOpen(false);
    const saved = profile.avatar_url?.trim();
    if (!saved) {
      toast('No profile photo yet. Your initials are shown instead.', { duration: 3500 });
      return;
    }
    setViewPhotoOpen(true);
  };

  const handleConfirmRemovePhoto = async () => {
    const hasSaved = Boolean(profile.avatar_url?.trim());
    if (!hasSaved && cropImageSrc) {
      resetCropEditor();
      setRemovePhotoConfirmOpen(false);
      toast.success('Photo discarded');
      return;
    }
    if (!hasSaved) {
      setRemovePhotoConfirmOpen(false);
      return;
    }
    setRemovingPhoto(true);
    try {
      await settingsService.deleteProfilePicture();
      resetCropEditor();
      setProfile((prev) => ({ ...prev, avatar_url: '' }));
      updateLocalUser({ avatar_url: '' });
      setRemovePhotoConfirmOpen(false);
      toast.success('Profile picture removed');
    } catch (err) {
      toast.error(formatErr(err));
    } finally {
      setRemovingPhoto(false);
    }
  };

  const pwdInputClass =
    'w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/25';

  function renderMainPanel() {
    if (loadingProfile) {
      return (
        <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-100 bg-white p-8 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)]">
          <Loader2 className="h-8 w-8 animate-spin text-[#6F9F6B]" />
          <p className="text-sm text-slate-600">Loading settings…</p>
        </div>
      );
    }

    if (activeTab === 'profile') {
      return (
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
          <h2 className="text-xl font-bold text-slate-900">Profile Settings</h2>
          <form onSubmit={handleSaveProfile} className="mt-8 space-y-6">
            <div className="flex flex-col items-center sm:flex-row sm:items-start sm:gap-8">
              <div ref={avatarMenuRef} className="relative shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  aria-hidden
                  onChange={handleAvatarFileChange}
                />
                <button
                  type="button"
                  onClick={() => setAvatarMenuOpen((o) => !o)}
                  className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full text-2xl font-bold text-white shadow-md ring-2 ring-transparent transition hover:ring-[#6F9F6B]/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6F9F6B]"
                  style={{ backgroundColor: GREEN }}
                  aria-expanded={avatarMenuOpen}
                  aria-haspopup="menu"
                  aria-label="Profile photo options"
                >
                  {profile.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span aria-hidden>{initialsFromName(fullNameInput || profile.full_name)}</span>
                  )}
                </button>
                {avatarMenuOpen ? (
                  <div
                    role="menu"
                    className="absolute left-1/2 top-full z-50 mt-2 w-[220px] -translate-x-1/2 overflow-hidden rounded-xl border border-slate-200/90 bg-white py-1 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5 sm:left-0 sm:translate-x-0"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-slate-50"
                      onClick={() => {
                        setAvatarMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                    >
                      <span aria-hidden className="text-lg">
                        📷
                      </span>
                      Upload Photo
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-slate-50"
                      onClick={openViewPhoto}
                    >
                      <span aria-hidden className="text-lg">
                        👁️
                      </span>
                      View Photo
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={!profile.avatar_url?.trim() && !cropImageSrc}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                      onClick={() => {
                        setAvatarMenuOpen(false);
                        setRemovePhotoConfirmOpen(true);
                      }}
                    >
                      <span aria-hidden className="text-lg">
                        🗑️
                      </span>
                      Remove Photo
                    </button>
                  </div>
                ) : null}
              </div>
              <div className="mt-6 w-full max-w-md space-y-5 sm:mt-0">
                <div>
                  <label htmlFor="settings-full-name" className="block text-sm font-medium text-slate-800">
                    Full Name
                  </label>
                  <input
                    id="settings-full-name"
                    type="text"
                    value={fullNameInput}
                    onChange={(e) => setFullNameInput(e.target.value)}
                    autoComplete="name"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/25"
                  />
                </div>
                <div>
                  <label htmlFor="settings-email" className="block text-sm font-medium text-slate-500">
                    Email
                  </label>
                  <input
                    id="settings-email"
                    type="email"
                    value={profile.email}
                    readOnly
                    disabled
                    className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <span
                    className={[
                      'inline-flex rounded-full px-3 py-1 text-xs font-semibold text-white',
                      profile.role === 'teacher' ? 'bg-blue-600' : 'bg-emerald-600',
                    ].join(' ')}
                  >
                    {roleLabel}
                  </span>
                  <span
                    className={[
                      'inline-flex rounded-full px-3 py-1 text-xs font-semibold text-white',
                      isPro ? 'bg-emerald-600' : 'bg-slate-500',
                    ].join(' ')}
                  >
                    {isPro ? 'Pro' : 'Free'}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex h-11 min-w-[140px] items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold text-white shadow-md transition hover:brightness-95 disabled:opacity-60"
              style={{ backgroundColor: GREEN }}
            >
              {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save Changes
            </button>
          </form>
        </div>
      );
    }

    if (activeTab === 'security') {
      return (
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
          <h2 className="text-xl font-bold text-slate-900">Change Password</h2>
          <form onSubmit={handleChangePassword} className="mt-8 max-w-md space-y-5">
            {[
              {
                id: 'current-password',
                label: 'Current Password',
                value: currentPassword,
                set: setCurrentPassword,
                show: showCurrentPassword,
                setShow: setShowCurrentPassword,
                autoComplete: 'current-password',
              },
              {
                id: 'new-password',
                label: 'New Password',
                value: newPassword,
                set: setNewPassword,
                show: showNewPassword,
                setShow: setShowNewPassword,
                autoComplete: 'new-password',
              },
              {
                id: 'confirm-password',
                label: 'Confirm New Password',
                value: confirmPassword,
                set: setConfirmPassword,
                show: showConfirmPassword,
                setShow: setShowConfirmPassword,
                autoComplete: 'new-password',
              },
            ].map((field) => (
              <div key={field.id}>
                <label htmlFor={field.id} className="block text-sm font-medium text-slate-800">
                  {field.label}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id={field.id}
                    type={field.show ? 'text' : 'password'}
                    value={field.value}
                    onChange={(e) => field.set(e.target.value)}
                    autoComplete={field.autoComplete}
                    className={pwdInputClass}
                  />
                  <button
                    type="button"
                    onClick={() => field.setShow((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                    aria-label={field.show ? 'Hide password' : 'Show password'}
                  >
                    {field.show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            ))}
            <div className="rounded-lg border border-slate-100 bg-slate-50 px-4 py-3 text-sm">
              <p className="font-medium text-slate-700">Password requirements</p>
              <ul className="mt-2 space-y-1.5">
                <li className="flex items-center gap-2 text-slate-600">
                  <span
                    className={[
                      'flex h-5 w-5 items-center justify-center rounded-full',
                      newPwdOkLen ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-400',
                    ].join(' ')}
                  >
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                  Min 8 characters
                </li>
              </ul>
            </div>
            <button
              type="submit"
              disabled={updatingPassword}
              className="inline-flex h-11 min-w-[160px] items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold text-white shadow-md transition hover:brightness-95 disabled:opacity-60"
              style={{ backgroundColor: GREEN }}
            >
              {updatingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Update Password
            </button>
          </form>
        </div>
      );
    }

    return (
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.08)] sm:p-8">
        <h2 className="text-xl font-bold text-slate-900">Account Information</h2>
        <dl className="mt-6 max-w-md space-y-4 text-sm">
          <div className="flex justify-between gap-4 border-b border-slate-100 pb-3">
            <dt className="text-slate-500">Member since</dt>
            <dd className="font-medium text-slate-900">{formatMemberSince(profile.member_since)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-slate-100 pb-3">
            <dt className="text-slate-500">Email</dt>
            <dd className="max-w-[60%] truncate text-right font-medium text-slate-900">{profile.email}</dd>
          </div>
        </dl>

        <div className="mt-10 rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6">
          <h3 className="text-lg font-bold text-slate-900">Subscription</h3>
          {isPro ? (
            <div className="mt-4 space-y-3">
              <p className="text-sm font-semibold text-emerald-700">✓ Pro Plan — Active</p>
              {cancellationPending ? (
                <>
                  <p className="text-sm leading-relaxed text-amber-800">
                    ⚠️ Cancellation pending — Pro access until:{' '}
                    <span className="font-semibold">{formatPlanDate(proExpiresAt)}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setPaymentModalOpen(true)}
                    className="inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold text-white shadow-md transition hover:brightness-95"
                    style={{ backgroundColor: GREEN }}
                  >
                    Reactivate Plan
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setCancelPlanConfirmOpen(true)}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-red-300 bg-white px-4 text-sm font-semibold text-red-700 transition hover:bg-red-50"
                >
                  Cancel Plan
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <p className="text-sm font-semibold text-slate-700">Free Plan</p>
              <Link
                to="/pricing"
                className="text-sm font-semibold text-[#6F9F6B] hover:underline"
              >
                Upgrade to Pro
              </Link>
            </div>
          )}
        </div>

        <div className="mt-10 rounded-2xl border-2 border-red-200 bg-red-50/50 p-5 sm:p-6">
          <h3 className="text-lg font-bold text-red-800">Danger Zone</h3>
          <p className="mt-2 text-sm text-red-700/90">This will delete all your data</p>
          <button
            type="button"
            onClick={() => setDeleteConfirmOpen(true)}
            className="mt-4 rounded-lg border border-red-300 bg-white px-4 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-50"
          >
            Delete Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#F5F5F5] font-inter">
      <DashboardTopNav />
      <main className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Settings</h1>
          <p className="mt-1 text-sm text-slate-600">Manage your profile, security, and account.</p>
        </div>

        <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
          <nav className="shrink-0 lg:w-52">
            <ul className="space-y-1 rounded-2xl border border-slate-100 bg-white p-2 shadow-sm">
              {MENU.map((item) => {
                const active = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={[
                        'flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-semibold transition',
                        active
                          ? 'bg-emerald-50 text-[#6F9F6B] ring-1 ring-[#6F9F6B]/30'
                          : 'text-slate-700 hover:bg-slate-50',
                      ].join(' ')}
                    >
                      {item.label}
                      {active ? <ChevronRight className="h-4 w-4 opacity-70" /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="min-w-0 flex-1">{renderMainPanel()}</div>
        </div>
      </main>

      {cropModalOpen && cropImageSrc ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="crop-modal-title"
        >
          <div
            className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 id="crop-modal-title" className="text-lg font-bold text-slate-900">
                Edit photo
              </h2>
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={resetCropEditor}
                className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-5 pt-5">
              <div className="relative h-[min(52vh,380px)] w-full overflow-hidden rounded-xl bg-[#0f172a]">
                <Cropper
                  image={cropImageSrc}
                  crop={crop}
                  zoom={cropZoom}
                  rotation={cropRotation}
                  aspect={1}
                  cropShape="round"
                  showGrid={false}
                  restrictPosition
                  minZoom={1}
                  maxZoom={3}
                  zoomWithScroll={false}
                  objectFit="cover"
                  onCropChange={setCrop}
                  onZoomChange={setCropZoom}
                  onCropComplete={(_, areaPixels) => {
                    croppedAreaPixelsRef.current = areaPixels;
                  }}
                  style={{
                    containerStyle: {
                      width: '100%',
                      height: '100%',
                      backgroundColor: '#0f172a',
                    },
                  }}
                />
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <span>Zoom</span>
                    <span className="tabular-nums text-slate-700">{cropZoom.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.01}
                    value={cropZoom}
                    onChange={(ev) => setCropZoom(Number(ev.target.value))}
                    className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-[#6F9F6B]"
                    aria-label="Zoom"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setCropRotation((r) => (r + 90) % 360)}
                  disabled={uploadingPhoto}
                  aria-label="Rotate photo 90 degrees"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  <RotateCw className="h-4 w-4 text-[#6F9F6B]" aria-hidden />
                  Rotate
                </button>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-4">
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={resetCropEditor}
                className="inline-flex min-h-11 min-w-[100px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={saveCroppedPhoto}
                className="inline-flex min-h-11 min-w-[120px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-md transition hover:brightness-95 disabled:opacity-60"
                style={{ backgroundColor: GREEN }}
              >
                {uploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save Photo
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {viewPhotoOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Profile photo"
          onClick={() => setViewPhotoOpen(false)}
        >
          <div
            className="relative max-h-[90vh] max-w-[min(92vw,720px)] rounded-2xl bg-slate-900 p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setViewPhotoOpen(false)}
              className="absolute right-3 top-3 rounded-full bg-white/15 p-2 text-white backdrop-blur-sm transition hover:bg-white/25"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Your profile"
                className="max-h-[85vh] max-w-full rounded-xl object-contain"
              />
            ) : null}
          </div>
        </div>
      ) : null}

      {removePhotoConfirmOpen ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 px-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl ring-1 ring-slate-900/5">
            <h3 className="text-lg font-bold text-slate-900">Remove profile photo?</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {cropImageSrc && !profile.avatar_url?.trim()
                ? 'Discard this unsaved photo?'
                : 'Your avatar will show your initials again. You can upload a new photo anytime.'}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRemovePhotoConfirmOpen(false)}
                disabled={removingPhoto}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemovePhoto}
                disabled={removingPhoto}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {removingPhoto ? 'Removing…' : 'Remove photo'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {cancelPlanConfirmOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4">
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
            <h3 className="text-xl font-bold text-slate-900">Reactivate Pro</h3>
            <p className="mt-1 text-sm text-slate-600">$9.99/month — Resume your subscription</p>
            <form className="mt-5 space-y-3" onSubmit={handleReactivatePlan}>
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
                  disabled={reactivatingPlan}
                  className="w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-95 disabled:opacity-60"
                  style={{ backgroundColor: GREEN }}
                >
                  {reactivatingPlan ? 'Processing…' : 'Reactivate Plan →'}
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentModalOpen(false)}
                  disabled={reactivatingPlan}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {deleteConfirmOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Delete account?</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              This will permanently delete your account and all associated data. This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                disabled={deletingAccount}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deletingAccount}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deletingAccount ? 'Deleting…' : 'Yes, delete my account'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
