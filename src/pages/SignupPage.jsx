import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Play, FileText, Layers, Loader2, Languages } from 'lucide-react';
import { authService } from '../services/authService.js';
import logo from '../assets/logo.png';

const GREEN_MID = '#6F9F6B';
const GREEN_DARK = '#588157';
const GREEN_LIGHT = '#9CB9A1';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FULL_NAME_REGEX = /^[a-zA-Z\s.]+$/;

function formatSignupError(err) {
  const detail = err.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => (typeof item === 'string' ? item : item?.msg ?? JSON.stringify(item)))
      .join(', ');
  }
  const msg = err.response?.data?.message;
  if (typeof msg === 'string') return msg;
  if (err.message) return err.message;
  return 'Could not create account';
}

const features = [
  {
    icon: Play,
    title: 'Smart Video Analysis',
    description: 'AI-powered analysis of lecture content',
  },
  {
    icon: FileText,
    title: 'Automatic Summaries',
    description: 'Get concise summaries of key concepts',
  },
  {
    icon: Layers,
    title: 'Interactive Quizzes',
    description: 'Test your knowledge with AI-generated questions',
  },
  {
    icon: Languages,
    title: 'Multilingual Support',
    description: 'Accurate transcription in English, Urdu, and Hindi',
  },
];

const inputClass =
  'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/25';

const passwordInputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#6F9F6B] focus:ring-2 focus:ring-[#6F9F6B]/25';

export function SignupPage() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [role, setRole] = useState('student');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const normalizedFullName = fullName.trim();
    const normalizedEmail = email.trim();

    if (!FULL_NAME_REGEX.test(normalizedFullName)) {
      toast.error('Name should only contain letters');
      return;
    }

    const nameWordCount = normalizedFullName.split(/\s+/).filter(Boolean).length;
    if (nameWordCount < 2) {
      toast.error('Please enter your full name (first and last name)');
      return;
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      toast.error('Please enter a valid email address');
      return;
    }

    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setSubmitting(true);
    try {
      await authService.signup({
        full_name: normalizedFullName,
        email: normalizedEmail,
        password,
        role,
      });
      toast.success('Account created successfully. Please sign in.');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(formatSignupError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen min-h-[100dvh] flex-col font-inter lg:flex-row">
      <aside
        className="relative flex min-h-[min(100dvh,720px)] w-full flex-col justify-between pt-12 pl-10 pr-8 sm:pt-14 sm:pl-16 sm:pr-12 lg:min-h-screen lg:w-1/2 lg:pl-20 lg:pr-14 xl:pl-24 xl:pr-16"
        style={{
          background: `linear-gradient(145deg, ${GREEN_DARK} 0%, ${GREEN_MID} 48%, ${GREEN_LIGHT} 100%)`,
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col justify-center py-8 lg:py-12">
          <div className="max-w-xl">
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-[2.25rem] xl:text-4xl">
              Transform Videos into Interactive Learning
            </h1>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-white/95 sm:mt-6 sm:text-base lg:text-[0.9375rem] lg:leading-7">
              Upload lecture videos and let AI generate comprehensive summaries, interactive quizzes,
              and flashcards to enhance your learning experience.
            </p>

            <ul className="mt-12 space-y-7 sm:mt-14 sm:space-y-8 lg:mt-16 lg:space-y-9">
              {features.map(({ icon: Icon, title, description }) => (
                <li key={title} className="flex gap-5 sm:gap-6">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/20 shadow-sm backdrop-blur-sm sm:h-12 sm:w-12"
                    aria-hidden
                  >
                    <Icon className="h-5 w-5 text-white sm:h-[1.375rem] sm:w-[1.375rem]" strokeWidth={2} />
                  </div>
                  <div className="min-w-0 pt-0.5">
                    <p className="text-base font-semibold text-white sm:text-[1.0625rem]">{title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-white/85">{description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mt-auto shrink-0 pb-8 text-center text-xs text-white/75 sm:pb-10 lg:text-left">
          © 2026 AI VideoLearn. Empowering students worldwide.
        </p>
      </aside>

      <div className="relative flex w-full flex-1 flex-col items-center justify-center overflow-y-auto bg-white px-5 min-h-[100dvh] sm:px-8 lg:min-h-screen lg:w-1/2 lg:px-10 xl:px-12">
        <header className="pointer-events-none absolute right-0 top-0 z-10 flex justify-end pr-5 pt-5 sm:pr-8 sm:pt-7 lg:pr-10 lg:pt-8 xl:pr-12">
          <img
            src={logo}
            alt="QuickStudy LMS"
            className="pointer-events-auto h-36 w-auto object-contain sm:h-40"
          />
        </header>

        <div className="flex w-full max-w-[420px] flex-col justify-center py-28 sm:py-32">
          <div className="w-full rounded-2xl border border-slate-100 bg-white p-7 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.12)] sm:p-8 sm:shadow-[0_25px_60px_-15px_rgba(15,23,42,0.14)]">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Create Account</h2>
            <p className="mt-1.5 text-sm text-slate-600">Start your learning journey today</p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div>
                <label htmlFor="signup-full-name" className="block text-sm font-medium text-slate-800">
                  Full Name
                </label>
                <input
                  id="signup-full-name"
                  name="full_name"
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputClass}
                  placeholder="Your full name"
                />
              </div>
              <div>
                <label htmlFor="signup-email" className="block text-sm font-medium text-slate-800">
                  Email Address
                </label>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="quickstudylms@iqra.edu.pk"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="signup-password" className="block text-sm font-medium text-slate-800">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="signup-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={passwordInputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 outline-none transition hover:bg-slate-100 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-[#6F9F6B]/40"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="signup-confirm-password" className="block text-sm font-medium text-slate-800">
                  Confirm Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="signup-confirm-password"
                    name="confirm_password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={passwordInputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 outline-none transition hover:bg-slate-100 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-[#6F9F6B]/40"
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="signup-role" className="block text-sm font-medium text-slate-800">
                  Role
                </label>
                <select
                  id="signup-role"
                  name="role"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className={`${inputClass} cursor-pointer appearance-none bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat pr-10`}
                  style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2364748b'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`,
                  }}
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white shadow-md transition hover:brightness-95 active:brightness-90 disabled:cursor-not-allowed disabled:opacity-65"
                style={{ backgroundColor: GREEN_MID }}
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                Create Account
              </button>

              <p className="pt-1 text-center text-sm text-slate-600">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-semibold transition hover:opacity-90"
                  style={{ color: GREEN_MID }}
                >
                  Sign in
                </Link>
              </p>
            </form>
          </div>
        </div>

        <footer className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 px-5 pb-6 text-center sm:px-8 lg:px-10">
          <p className="pointer-events-auto text-xs leading-relaxed text-slate-500">
            By creating an account, you agree to our{' '}
            <a href="#" className="font-medium text-slate-600 underline-offset-2 hover:underline">
              Terms of Service
            </a>{' '}
            and{' '}
            <a href="#" className="font-medium text-slate-600 underline-offset-2 hover:underline">
              Privacy Policy
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
}
