import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  CircleDot,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Button, Input } from '../components';
import { useAuth } from '../context/useAuth';

export default function RegisterPage() {
  const { register, loading } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    city: '',
    area: '',
  });
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim() || formData.name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!formData.email.trim()) {
      setError('Please enter a valid email address.');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Password and confirm password do not match.');
      return;
    }
    if (!formData.city.trim() || !formData.area.trim()) {
      setError('Please enter your city and neighborhood area for local matching.');
      return;
    }

    const result = await register(formData);
    if (!result.success) {
      setError(result.message);
      return;
    }

    navigate('/dashboard', { replace: true });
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
              Join your trusted local sharing circle.
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
              Create your free neighbor account in less than a minute. Exact street addresses
              always remain private.
            </p>
          </div>

          <div className="my-6 overflow-hidden rounded-2xl border border-indigo-100 bg-white p-3 shadow-xs">
            <img
              src="/images/ui/auth-community.svg"
              alt="Neighborhood items shared locally"
              className="w-full h-auto object-contain"
            />
          </div>

          <ul className="space-y-2.5 text-sm font-medium text-slate-700">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>Share idle items with nearby neighbors</span>
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>Verified 5-star exchange ratings</span>
            </li>
          </ul>
        </div>

        {/* Right Form Panel */}
        <div className="p-7 sm:p-10 lg:col-span-7">
          <div className="mx-auto w-full max-w-lg">
            <h1 className="text-[28px] sm:text-[32px] font-extrabold tracking-tight text-slate-900">
              Create your account
            </h1>
            <p className="mt-1.5 text-[15px] text-slate-500">
              Connect with neighbors nearby to borrow and lend everyday items.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
                >
                  {error}
                </div>
              ) : null}

              <Input
                label="Full Name"
                name="name"
                icon={User}
                placeholder="Aarav Mehta"
                value={formData.name}
                onChange={handleChange}
                autoComplete="name"
                required
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Email Address"
                  name="email"
                  type="email"
                  icon={Mail}
                  placeholder="aarav@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  autoComplete="email"
                  required
                />
                <Input
                  label="Phone (Optional)"
                  name="phone"
                  type="tel"
                  icon={Phone}
                  placeholder="+91 98204 55120"
                  value={formData.phone}
                  onChange={handleChange}
                  autoComplete="tel"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Password"
                  name="password"
                  type="password"
                  icon={Lock}
                  placeholder="Min. 6 characters"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  required
                />
                <Input
                  label="Confirm Password"
                  name="confirmPassword"
                  type="password"
                  icon={Lock}
                  placeholder="Re-enter password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="City"
                  name="city"
                  icon={Building2}
                  placeholder="Bengaluru"
                  value={formData.city}
                  onChange={handleChange}
                  required
                />
                <Input
                  label="Neighborhood / Area"
                  name="area"
                  icon={MapPin}
                  placeholder="Indiranagar"
                  value={formData.area}
                  onChange={handleChange}
                  required
                />
              </div>

              <Button type="submit" loading={loading} className="w-full mt-2" size="lg">
                Create Account
              </Button>
            </form>

            <p className="mt-6 text-center text-[15px] text-slate-600">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
