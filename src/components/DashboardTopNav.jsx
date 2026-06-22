import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ChevronDown, LogOut, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { authService } from '../services/authService.js';
import { TOKEN_KEY } from '../services/api.js';
import { resolveAvatarUrl } from '../services/settingsService.js';
import dashLogo from '../assets/dashboard.png';

const navLinkClass = ({ isActive }) =>
  [
    'rounded-lg px-3 py-2 text-sm font-medium transition',
    isActive
      ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80'
      : 'text-slate-600 hover:bg-white/60 hover:text-slate-900',
  ].join(' ');

function userInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function DashboardTopNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const stored = authService.getStoredUser();
  const u = user ?? stored;
  const avatarSrc = resolveAvatarUrl(u?.avatar_url ?? u?.avatarUrl ?? '');
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    setAvatarBroken(false);
  }, [avatarSrc]);

  const displayName = u?.full_name ?? u?.name ?? u?.username ?? 'Learner';
  const emailDisplay = u?.email ?? '—';
  const role = String(u?.role ?? '').toLowerCase();
  const isTeacher = role === 'teacher';
  const plan = String(stored?.plan ?? u?.plan ?? 'free').toLowerCase();
  const isPro = plan === 'pro';

  const teacherDashLinkActive = isTeacher && pathname === '/teacher/dashboard';
  const teacherStudentsLinkActive = isTeacher && pathname === '/teacher/students';

  const handleLogout = () => {
    setUserMenuOpen(false);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('quickstudy_user');
    logout();
    toast.success('Signed out');
    navigate('/login', { replace: true });
  };

  useEffect(() => {
    if (!userMenuOpen) return undefined;
    const onDocClick = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [userMenuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white shadow-sm">
      <div
        className="mx-auto grid min-h-20 max-w-[1400px] items-center gap-3 px-4 sm:px-6 lg:px-8"
        style={{ gridTemplateColumns: '200px 1fr auto' }}
      >
        <Link
          to={isTeacher ? '/teacher/dashboard' : '/dashboard'}
          className="flex items-center"
        >
          <img
            src={dashLogo}
            alt="QuickStudy LMS"
            className="max-w-none"
            style={{ height: '45px', width: 'auto', objectFit: 'contain' }}
          />
        </Link>

        <nav className="hidden md:flex md:items-center md:justify-center gap-1 md:flex-wrap">
          {isTeacher ? (
            <>
              <NavLink
                to="/teacher/dashboard"
                className={() => navLinkClass({ isActive: teacherDashLinkActive })}
              >
                Dashboard
              </NavLink>
              <NavLink to="/videos/upload" className={navLinkClass}>
                Upload
              </NavLink>
              <NavLink to="/videos" className={navLinkClass}>
                My Videos
              </NavLink>
              <NavLink
                to="/teacher/students"
                className={() => navLinkClass({ isActive: teacherStudentsLinkActive })}
              >
                Students
              </NavLink>
              <NavLink to="/progress" className={navLinkClass}>
                Progress
              </NavLink>
            </>
          ) : (
            <>
              <NavLink to="/dashboard" end className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/videos/upload" className={navLinkClass}>
                Upload
              </NavLink>
              <NavLink to="/progress" className={navLinkClass}>
                Progress
              </NavLink>
            </>
          )}
          {!isTeacher ? (
            <NavLink to="/pricing" className={navLinkClass}>
              ⭐ Upgrade
            </NavLink>
          ) : null}
          {!isTeacher && isPro ? (
            <span className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
              ✓ Pro
            </span>
          ) : null}
        </nav>

        <div className="relative flex min-w-0 items-center justify-end" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => setUserMenuOpen((o) => !o)}
            className="flex max-w-full items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-2 shadow-sm transition hover:bg-slate-50 sm:gap-3 sm:pr-3"
            aria-expanded={userMenuOpen}
            aria-haspopup="menu"
          >
            {avatarSrc && !avatarBroken ? (
              <img
                src={avatarSrc}
                alt=""
                className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-white"
                onError={() => setAvatarBroken(true)}
              />
            ) : (
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: '#6F9F6B' }}
                aria-hidden
              >
                {userInitials(displayName)}
              </span>
            )}
            <span className="hidden min-w-0 flex-col text-left sm:flex">
              <span className="max-w-[160px] truncate text-sm font-semibold text-slate-900">{displayName}</span>
              <span className="max-w-[160px] truncate text-xs text-slate-500">{emailDisplay}</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-500 transition sm:h-[18px] sm:w-[18px] ${userMenuOpen ? 'rotate-180' : ''}`}
              aria-hidden
            />
          </button>

          {userMenuOpen ? (
            <div
              className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
              role="menu"
            >
              <Link
                to="/settings"
                role="menuitem"
                onClick={() => setUserMenuOpen(false)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Settings className="h-4 w-4 text-slate-500" />
                Settings
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4 text-slate-500" />
                Logout
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex border-t border-slate-100 px-4 py-2 md:hidden">
        <nav className="flex w-full flex-wrap justify-center gap-1">
          {isTeacher ? (
            <>
              <NavLink
                to="/teacher/dashboard"
                className={() => navLinkClass({ isActive: teacherDashLinkActive })}
              >
                Dashboard
              </NavLink>
              <NavLink to="/videos/upload" className={navLinkClass}>
                Upload
              </NavLink>
              <NavLink to="/videos" className={navLinkClass}>
                My Videos
              </NavLink>
              <NavLink
                to="/teacher/students"
                className={() => navLinkClass({ isActive: teacherStudentsLinkActive })}
              >
                Students
              </NavLink>
              <NavLink to="/progress" className={navLinkClass}>
                Progress
              </NavLink>
            </>
          ) : (
            <>
              <NavLink to="/dashboard" end className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/videos/upload" className={navLinkClass}>
                Upload
              </NavLink>
              <NavLink to="/progress" className={navLinkClass}>
                Progress
              </NavLink>
            </>
          )}
          {!isTeacher ? (
            <NavLink to="/pricing" className={navLinkClass}>
              ⭐ Upgrade
            </NavLink>
          ) : null}
          {!isTeacher && isPro ? (
            <span className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
              ✓ Pro
            </span>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
