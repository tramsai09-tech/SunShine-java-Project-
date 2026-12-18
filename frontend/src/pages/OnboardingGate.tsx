import { useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { MemberType } from '../types/api';
import { Button, Card, ErrorBanner, inputClass, labelClass } from '../components/ui';

export function OnboardingGate({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, loading, updateInitialPassword, completeOnboardingProfile, logout } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState(user?.name || '');
  const [personalEmail, setPersonalEmail] = useState(user?.personalEmail || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [memberType, setMemberType] = useState<MemberType>(user?.memberType || 'CONSUMER');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-secondary)]">
        Loading SunShare session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.mustChangePassword) {
    const hasMinLen = newPassword.length >= 8;
    const hasUpper = /[A-Z]/.test(newPassword);
    const hasLower = /[a-z]/.test(newPassword);
    const hasDigit = /\d/.test(newPassword);
    const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
    const isStrongPassword = hasMinLen && hasUpper && hasLower && hasDigit && hasSpecial;

    const handlePasswordSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!newPassword.trim()) {
        setError('Please fill in a new password before continuing.');
        return;
      }
      if (!isStrongPassword) {
        setError(
          'Please create a strong password with at least 8 characters, uppercase, lowercase, number, and special character.'
        );
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      setError(null);
      try {
        await updateInitialPassword(newPassword);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not update password');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-4">
        <Card className="max-w-md w-full p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="text-lg font-bold">Create a Strong Password</h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              You signed in with a default/temporary password. Please fill in a strong new password
              to secure your account before accessing {user.communityName || 'SunShare'}.
            </p>
          </div>
          {error && <ErrorBanner message={error} />}
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label htmlFor="new-pw" className={labelClass}>
                New Strong Password *
              </label>
              <input
                id="new-pw"
                type="password"
                required
                minLength={8}
                className={inputClass}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="e.g. Solar@2026!"
              />
            </div>

            <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[11px] space-y-1">
              <p className="font-semibold text-[var(--text-primary)] mb-1">Password requirements:</p>
              <p className={hasMinLen ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-muted)]'}>
                {hasMinLen ? '✓' : '○'} At least 8 characters
              </p>
              <p className={hasUpper ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-muted)]'}>
                {hasUpper ? '✓' : '○'} One uppercase letter (A-Z)
              </p>
              <p className={hasLower ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-muted)]'}>
                {hasLower ? '✓' : '○'} One lowercase letter (a-z)
              </p>
              <p className={hasDigit ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-muted)]'}>
                {hasDigit ? '✓' : '○'} One number (0-9)
              </p>
              <p className={hasSpecial ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-muted)]'}>
                {hasSpecial ? '✓' : '○'} One special character (!@#$...)
              </p>
            </div>

            <div>
              <label htmlFor="confirm-pw" className={labelClass}>
                Confirm Strong Password *
              </label>
              <input
                id="confirm-pw"
                type="password"
                required
                minLength={8}
                className={inputClass}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your strong password"
              />
            </div>
            <div className="flex items-center justify-between pt-2">
              <Button type="button" variant="ghost" onClick={logout}>
                Sign out
              </Button>
              <Button type="submit" variant="solar" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Strong Password'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  if (!user.profileCompleted) {
    const handleProfileSubmit = async (e: FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      setError(null);
      try {
        await completeOnboardingProfile({
          name: name.trim(),
          personalEmail: personalEmail.trim(),
          phone: phone.trim(),
          memberType: user.role === 'MEMBER' ? memberType : undefined,
        });
        if (user.role === 'MEMBER' && memberType === 'PROSUMER') {
          showToast(
            'Profile saved! Add your solar installation below so your Community Admin can approve your Prosumer upgrade.',
            'info'
          );
          navigate('/app/installations', { replace: true });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to complete profile');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-4">
        <Card className="max-w-md w-full p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="text-lg font-bold">Complete Your Profile</h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Confirm your contact details for {user.communityName || 'SunShare'} notifications.
            </p>
          </div>
          {error && <ErrorBanner message={error} />}
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div>
              <label htmlFor="prof-name" className={labelClass}>
                Full Name *
              </label>
              <input
                id="prof-name"
                required
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="prof-email" className={labelClass}>
                Personal Email *
              </label>
              <input
                id="prof-email"
                type="email"
                required
                className={inputClass}
                value={personalEmail}
                onChange={(e) => setPersonalEmail(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="prof-phone" className={labelClass}>
                Phone Number *
              </label>
              <input
                id="prof-phone"
                required
                className={inputClass}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            {user.role === 'MEMBER' && (
              <div>
                <label htmlFor="prof-type" className={labelClass}>
                  Member Type
                </label>
                <select
                  id="prof-type"
                  className={inputClass}
                  value={memberType}
                  onChange={(e) => setMemberType(e.target.value as MemberType)}
                >
                  <option value="CONSUMER">CONSUMER (Grid consumer)</option>
                  <option value="PROSUMER">PROSUMER (Solar generator + consumer)</option>
                </select>
                {memberType === 'PROSUMER' && (
                  <p className="mt-1.5 text-[11px] text-[#0754C8] bg-[#EAF3FF] border border-[#BFDBFE] rounded-lg px-2.5 py-1.5">
                    Selecting <strong>Prosumer</strong> will take you to the{' '}
                    <strong>Installations</strong> page next so you can register your solar
                    installation for Community Admin approval.
                  </p>
                )}
              </div>
            )}
            <div className="flex items-center justify-between pt-2">
              <Button type="button" variant="ghost" onClick={logout}>
                Sign out
              </Button>
              <Button type="submit" variant="solar" disabled={submitting}>
                {submitting ? 'Completing...' : 'Complete Onboarding'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
