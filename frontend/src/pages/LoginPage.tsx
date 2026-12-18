import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { CommunityRegistrationRequest, CommunityResponse, Role } from '../types/api';
import { Button, ErrorBanner, inputClass, labelClass, Modal, textareaClass } from '../components/ui';
import { SunShareLogo } from '../components/SunShareLogo';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const { user, signInWithCredentials } = useAuth();

  const [mode, setMode] = useState<'SIGN_IN' | 'REGISTER'>('SIGN_IN');
  const [communities, setCommunities] = useState<CommunityResponse[]>([]);
  const [accountRole, setAccountRole] = useState<Role>('MEMBER');
  const [communityId, setCommunityId] = useState<string>(searchParams.get('communityId') || '');
  const [loginEmail, setLoginEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [regForm, setRegForm] = useState<CommunityRegistrationRequest>({
    name: '',
    address: '',
    city: '',
    state: '',
    contactNumber: '',
    contactEmail: '',
    description: '',
    approxResidences: undefined,
    numBlocks: undefined,
  });
  const [regCreated, setRegCreated] = useState<CommunityResponse | null>(null);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotStatus, setForgotStatus] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      navigate('/app', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    api.getPublicCommunities()
      .then((data) => {
        setCommunities(data);
        if (data.length > 0) {
          setCommunityId((prev) => prev || String(data[0].id));
        }
      })
      .catch(() => {});
  }, []);

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await signInWithCredentials(loginEmail.trim(), password);
      showToast('Signed in to SunShare', 'success');
      navigate('/app', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterCommunity = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.registerCommunity({
        ...regForm,
        contactEmail: regForm.contactEmail?.trim() || undefined,
        description: regForm.description?.trim() || undefined,
      });
      setRegCreated(created);
      showToast(`Community "${created.name}" registered as PENDING`, 'success');
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setError(
          Object.entries(err.fieldErrors)
            .map(([k, v]) => `${k}: ${v}`)
            .join('; ')
        );
      } else {
        setError(err instanceof Error ? err.message : 'Registration failed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setForgotStatus(null);
    try {
      const res = await api.forgotPassword({
        communityId: Number(communityId),
        username: forgotUsername.trim(),
      });
      setForgotStatus(res.message);
    } catch (err) {
      setForgotStatus(err instanceof Error ? err.message : 'Failed to send reset request');
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Photorealistic Split Panel */}
      <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between p-10 bg-[#082C65] text-white overflow-hidden">
        <img
          src="/images/auth-solar-landscape.jpg"
          alt="Sunlit solar canopy beneath a clear blue sky"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,44,101,0.78) 0%, rgba(7,84,200,0.42) 50%, rgba(8,44,101,0.88) 100%)',
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link to="/">
            <SunShareLogo size={34} lightText />
          </Link>
        </div>

        <div className="relative z-10 space-y-4 max-w-md">
          <p className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/15 backdrop-blur-sm text-xs font-semibold text-[#C9F75D]">
            A brighter future, together.
          </p>
          <h2 className="text-3xl font-extrabold leading-tight text-white">
            Verified renewable energy intelligence for every neighborhood.
          </h2>
          <p className="text-sm text-[#EAF3FF]/90 leading-relaxed">
            Connect with your community microgrid, log generation and grid consumption, and track
            transparent carbon avoidance backed by Firebase ID authentication.
          </p>
        </div>
      </div>

      {/* Right Minimal White Authentication Form */}
      <div className="lg:col-span-7 flex flex-col justify-center px-5 py-10 sm:px-12 lg:px-16 bg-[#F8FAFC] lg:bg-white">
        <div className="max-w-md w-full mx-auto">
          <div className="flex items-center justify-between mb-6">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0754C8]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </Link>
            <div className="lg:hidden">
              <SunShareLogo size={26} />
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('SIGN_IN');
                setError(null);
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                mode === 'SIGN_IN' ? 'bg-white text-[#101828] shadow-xs' : 'text-[#64748B]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('REGISTER');
                setError(null);
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                mode === 'REGISTER' ? 'bg-white text-[#101828] shadow-xs' : 'text-[#64748B]'
              }`}
            >
              Register Community
            </button>
          </div>

          {mode === 'SIGN_IN' ? (
            <>
              <h1 className="text-2xl font-bold text-[#101828]">Sign in to SunShare</h1>
              <p className="mt-1 text-xs text-[#64748B]">
                Authenticated via Firebase ID tokens (sunshare-1b003). Role access is enforced by the
                backend.
              </p>

              <form onSubmit={handleSignIn} className="mt-6 space-y-4">
                {error && <ErrorBanner message={error} />}

                <div>
                  <span className={labelClass}>Portal Role</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['MEMBER', 'Resident'],
                        ['COMMUNITY_MANAGER', 'Coordinator'],
                        ['PLATFORM_ADMIN', 'Admin'],
                      ] as const
                    ).map(([roleVal, label]) => (
                      <button
                        key={roleVal}
                        type="button"
                        onClick={() => setAccountRole(roleVal)}
                        className={`h-9 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                          accountRole === roleVal
                            ? 'bg-[#0754C8] text-white border-[#0754C8]'
                            : 'bg-white text-[#64748B] border-[#E2E8F0] hover:bg-[#EAF3FF]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="login-email" className={labelClass}>Login Email</label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    className={inputClass}
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder={
                      accountRole === 'PLATFORM_ADMIN'
                        ? 'sunshare@Admin.com'
                        : accountRole === 'COMMUNITY_MANAGER'
                          ? 'manager@community.com'
                          : 'ha101@community.com'
                    }
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-password" className="text-xs font-semibold text-[#101828]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotOpen(true)}
                      className="text-xs font-medium text-[#0754C8] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      className={`${inputClass} pr-10`}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#101828] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button type="submit" variant="primary" size="lg" className="w-full" disabled={submitting}>
                  {submitting ? 'Signing in...' : 'Sign In'}
                </Button>
              </form>
            </>
          ) : regCreated ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#16A34A]/25 text-[#16A34A] flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" />
                <div className="text-xs space-y-1 text-[#101828]">
                  <p className="font-bold text-[#16A34A]">
                    Community Application Submitted ({regCreated.status})
                  </p>
                  <p>
                    <strong>{regCreated.name}</strong> is pending Platform Administrator approval.
                    Resident and Coordinator accounts are provisioned only after verification.
                  </p>
                </div>
              </div>
              <Button variant="primary" onClick={() => setRegCreated(null)}>
                Register Another Community
              </Button>
            </div>
          ) : (
            <form onSubmit={handleRegisterCommunity} className="space-y-3.5">
              <div>
                <h1 className="text-2xl font-bold text-[#101828]">Register your community</h1>
                <p className="mt-1 text-xs text-[#64748B]">
                  Submits a `PENDING` onboarding request (`POST /api/platform/communities`). Users
                  cannot self-assign privileged roles.
                </p>
              </div>
              {error && <ErrorBanner message={error} />}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="r-name" className={labelClass}>Community Name *</label>
                  <input
                    id="r-name"
                    required
                    className={inputClass}
                    value={regForm.name}
                    onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="r-addr" className={labelClass}>Address *</label>
                  <input
                    id="r-addr"
                    required
                    className={inputClass}
                    value={regForm.address}
                    onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="r-city" className={labelClass}>City *</label>
                  <input
                    id="r-city"
                    required
                    className={inputClass}
                    value={regForm.city}
                    onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="r-state" className={labelClass}>State *</label>
                  <input
                    id="r-state"
                    required
                    className={inputClass}
                    value={regForm.state}
                    onChange={(e) => setRegForm({ ...regForm, state: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="r-phone" className={labelClass}>Contact Number *</label>
                  <input
                    id="r-phone"
                    required
                    className={inputClass}
                    value={regForm.contactNumber}
                    onChange={(e) => setRegForm({ ...regForm, contactNumber: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="r-email" className={labelClass}>Contact Email</label>
                  <input
                    id="r-email"
                    type="email"
                    className={inputClass}
                    value={regForm.contactEmail}
                    onChange={(e) => setRegForm({ ...regForm, contactEmail: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="r-desc" className={labelClass}>Overview</label>
                  <textarea
                    id="r-desc"
                    rows={2}
                    className={textareaClass}
                    value={regForm.description}
                    onChange={(e) => setRegForm({ ...regForm, description: e.target.value })}
                  />
                </div>
              </div>
              <Button type="submit" variant="lime" size="lg" className="w-full" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Application'}
              </Button>
            </form>
          )}
        </div>
      </div>

      <Modal open={forgotOpen} title="Request Password Reset" onClose={() => setForgotOpen(false)}>
        <form onSubmit={handleForgotSubmit} className="space-y-4">
          <p className="text-xs text-[#64748B]">
            Sends a password reset request notification to your Community Coordinator (`POST
            /api/auth/forgot-password`).
          </p>
          <div>
            <label htmlFor="fp-comm" className={labelClass}>Community</label>
            <select
              id="fp-comm"
              className={inputClass}
              value={communityId}
              onChange={(e) => setCommunityId(e.target.value)}
            >
              {communities.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="fp-user" className={labelClass}>Username (e.g. A-101)</label>
            <input
              id="fp-user"
              required
              className={inputClass}
              value={forgotUsername}
              onChange={(e) => setForgotUsername(e.target.value)}
              placeholder="A-101"
            />
          </div>
          {forgotStatus && (
            <p className="text-xs p-3 rounded-xl bg-[#EAF3FF] text-[#082C65]">{forgotStatus}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setForgotOpen(false)}>Close</Button>
            <Button type="submit" variant="primary">Send Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
