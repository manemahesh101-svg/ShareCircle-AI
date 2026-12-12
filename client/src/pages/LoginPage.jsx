import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, CircleDot, Lock, Mail, Sparkles } from 'lucide-react';
import { Button, Input } from '../components';
import { useAuth } from '../context/useAuth';

export default function LoginPage() {
  const { login, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/dashboard';

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.email.trim() || !formData.password) {
      setError('Please enter both your email and password.');
      return;
    }

    const result = await login(formData);
    if (!result.success) {
      setError(result.message);
      return;
    }

    navigate(redirectTo, { replace: true });
  };

  return (
    <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg shadow-slate-900/5 lg:grid-cols-12">
        {/* Visual Left Panel */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-7 sm:p-10 lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200/80">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
                <CircleDot className="h-5 w-5" />
              </div>
              <span className="text-lg font-bold tracking-tight text-slate-900">
                ShareCircle <span className="text-indigo-600">AI</span>
              </span>
            </Link>

            <h2 className="mt-6 text-2xl font-extrabold tracking-tight text-slate-900">
              Borrow smarter right in your neighborhood.
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
              Sign in to discover nearby items, run Smart AI Matches, and track all returns cleanly.
            </p>
          </div>

          <div className="my-6 overflow-hidden rounded-2xl border border-indigo-100 bg-white p-3 shadow-xs">
            <img
              src="/images/ui/auth-community.svg"
              alt="Connected community neighborhood sharing network"
              className="w-full h-auto object-contain"
            />
          </div>

          <ul className="space-y-2.5 text-sm font-medium text-slate-700">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>Tracked request approvals & return dates</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>AI-ranked proximity & duration recommendations</span>
            </li>
          </ul>
        </div>

        {/* Right Form Panel */}
        <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-7">
          <div className="mx-auto w-full max-w-md">
            <h1 className="text-[28px] sm:text-[32px] font-extrabold tracking-tight text-slate-900">
              Welcome back
            </h1>
            <p className="mt-1.5 text-[15px] text-slate-500">
              Sign in to manage your ShareCircle AI listings, borrowings, and requests.
            </p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
                >
                  {error}
                </div>
              ) : null}

              <Input
                label="Email Address"
                name="email"
                type="email"
                icon={Mail}
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />

              <Input
                label="Password"
                name="password"
                type="password"
                icon={Lock}
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
              />

              <Button type="submit" loading={loading} className="w-full" size="lg">
                Sign In
              </Button>
            </form>

            <p className="mt-6 text-center text-[15px] text-slate-600">
              New to ShareCircle AI?{' '}
              <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
