import { useState } from 'react';
import { User, Mail, Lock, Save, Calendar, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Toast from '../components/ui/Toast.jsx';

export default function Profile() {
  const { user, updateProfile, updatePassword } = useAuth();

  // Profile form state
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Toast state
  const [toast, setToast] = useState(null);

  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '—';

  async function handleProfileSubmit(e) {
    e.preventDefault();
    setProfileError('');

    if (!name.trim()) {
      setProfileError('Name is required');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setProfileError('Please enter a valid email address');
      return;
    }

    setProfileLoading(true);
    try {
      await updateProfile({ name: name.trim(), email: email.trim() });
      setToast({ message: 'Profile updated successfully!', type: 'success' });
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update profile';
      setProfileError(msg);
      setToast({ message: msg, type: 'error' });
    } finally {
      setProfileLoading(false);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    setPasswordError('');

    if (!currentPassword) {
      setPasswordError('Current password is required');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match');
      return;
    }

    setPasswordLoading(true);
    try {
      await updatePassword({ currentPassword, newPassword });
      setToast({ message: 'Password changed successfully!', type: 'success' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to change password';
      setPasswordError(msg);
      setToast({ message: msg, type: 'error' });
    } finally {
      setPasswordLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="font-heading text-3xl font-bold uppercase tracking-wide text-white sm:text-4xl">
          Profile & Settings
        </h1>
        <p className="mt-1 text-text-secondary">
          Manage your account details and security
        </p>
      </div>

      {/* Account Info */}
      <Card className="border-brand-red/20">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-red font-heading text-2xl font-bold text-white shadow-[0_0_16px_rgba(227,30,36,0.3)]">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">{user?.name}</h2>
            <p className="text-sm text-text-muted">{user?.email}</p>
          </div>
          <div className="ml-auto hidden items-center gap-2 rounded-lg bg-brand-card px-3 py-2 sm:flex">
            <Calendar size={14} className="text-text-muted" />
            <span className="text-xs text-text-muted">Member since {memberSince}</span>
          </div>
        </div>
      </Card>

      {/* Profile Update Form */}
      <Card>
        <div className="mb-5 flex items-center gap-2">
          <User size={18} className="text-brand-red" />
          <h3 className="font-heading text-lg font-bold uppercase tracking-wide text-white">
            Profile Information
          </h3>
        </div>

        <form onSubmit={handleProfileSubmit} className="space-y-4">
          {profileError && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger">
              {profileError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">
              Full Name
            </label>
            <div className="relative">
              <User
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-brand-border bg-brand-black py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-text-muted focus:border-brand-red/50 focus:outline-none focus:ring-1 focus:ring-brand-red/30"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">
              Email Address
            </label>
            <div className="relative">
              <Mail
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-brand-border bg-brand-black py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-text-muted focus:border-brand-red/50 focus:outline-none focus:ring-1 focus:ring-brand-red/30"
              />
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" variant="primary" disabled={profileLoading}>
              {profileLoading ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={16} />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        </form>
      </Card>

      {/* Change Password Form */}
      <Card>
        <div className="mb-5 flex items-center gap-2">
          <Shield size={18} className="text-brand-red" />
          <h3 className="font-heading text-lg font-bold uppercase tracking-wide text-white">
            Change Password
          </h3>
        </div>

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          {passwordError && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger">
              {passwordError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">
              Current Password
            </label>
            <div className="relative">
              <Lock
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full rounded-lg border border-brand-border bg-brand-black py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-text-muted focus:border-brand-red/50 focus:outline-none focus:ring-1 focus:ring-brand-red/30"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">
              New Password
            </label>
            <div className="relative">
              <Lock
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-lg border border-brand-border bg-brand-black py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-text-muted focus:border-brand-red/50 focus:outline-none focus:ring-1 focus:ring-brand-red/30"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">
              Confirm New Password
            </label>
            <div className="relative">
              <Lock
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-lg border border-brand-border bg-brand-black py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-text-muted focus:border-brand-red/50 focus:outline-none focus:ring-1 focus:ring-brand-red/30"
              />
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" variant="secondary" disabled={passwordLoading}>
              {passwordLoading ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-text-primary border-t-transparent" />
                  Updating...
                </>
              ) : (
                <>
                  <Lock size={16} />
                  Change Password
                </>
              )}
            </Button>
          </div>
        </form>
      </Card>

      {/* Toast */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
