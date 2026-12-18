import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FileSpreadsheet, KeyRound, Plus, Save, UserPlus } from 'lucide-react';
import { api } from '../../lib/api';
import type {
  AccountStatus,
  CommunityResponse,
  CommunityUpdateRequest,
  CsvImportPreviewResponse,
  MemberResponse,
  MemberType,
  ResidenceResponse,
} from '../../types/api';
import {
  Button,
  Card,
  ErrorBanner,
  inputClass,
  labelClass,
  Modal,
  Pagination,
  SkeletonRows,
  StatusBadge,
  textareaClass,
} from '../../components/ui';

export function ManagerMembersPage() {
  const [section, setSection] = useState<'DIRECTORY' | 'PROFILE'>('DIRECTORY');
  const [residences, setResidences] = useState<ResidenceResponse[]>([]);
  const [members, setMembers] = useState<MemberResponse[]>([]);
  const [membersPage, setMembersPage] = useState(0);
  const [membersTotalPages, setMembersTotalPages] = useState(1);
  const [membersTotal, setMembersTotal] = useState(0);

  const [communityProfile, setCommunityProfile] = useState<CommunityResponse | null>(null);
  const [profileForm, setProfileForm] = useState<CommunityUpdateRequest>({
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
  const [profileSaved, setProfileSaved] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [resModal, setResModal] = useState(false);
  const [blockNumber, setBlockNumber] = useState('');
  const [flatNumber, setFlatNumber] = useState('');
  const [street, setStreet] = useState('');

  const [memModal, setMemModal] = useState(false);
  const [residenceId, setResidenceId] = useState('');
  const [name, setName] = useState('');
  const [memberUsername, setMemberUsername] = useState('');
  const [memberType, setMemberType] = useState<MemberType>('CONSUMER');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [memberDefaultPassword, setMemberDefaultPassword] = useState('SunShare@123');
  const [createdCredential, setCreatedCredential] = useState<MemberResponse | null>(null);

  const [resetTarget, setResetTarget] = useState<MemberResponse | null>(null);
  const [customPassword, setCustomPassword] = useState('');
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const [csvModal, setCsvModal] = useState(false);
  const [bulkMode, setBulkMode] = useState<'CSV' | 'GENERATOR'>('CSV');
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvPreview, setCsvPreview] = useState<CsvImportPreviewResponse | null>(null);
  const [csvLoading, setCsvLoading] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  const [genBlocksText, setGenBlocksText] = useState('');
  const [genNumBlocks, setGenNumBlocks] = useState('4');
  const [genFlatsPerBlock, setGenFlatsPerBlock] = useState('5');
  const [genStartingFlat, setGenStartingFlat] = useState('101');
  const [genDefaultMemberType, setGenDefaultMemberType] = useState<MemberType>('CONSUMER');
  const [genDefaultPassword, setGenDefaultPassword] = useState('SunShare@123');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rPage, mPage, profile] = await Promise.all([
        api.getResidences(0, 100),
        api.getMembers(membersPage, 20),
        api.getCommunityProfile(),
      ]);
      setResidences(rPage.content);
      setMembers(mPage.content);
      setMembersTotalPages(mPage.totalPages);
      setMembersTotal(mPage.totalElements);
      setCommunityProfile(profile);
      setProfileForm({
        name: profile.name,
        address: profile.address,
        city: profile.city,
        state: profile.state,
        contactNumber: profile.contactNumber,
        contactEmail: profile.contactEmail || '',
        description: profile.description || '',
        approxResidences: profile.approxResidences ?? undefined,
        numBlocks: profile.numBlocks ?? undefined,
      });
      if (rPage.content.length > 0) {
        setResidenceId((prev) => prev || String(rPage.content[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load community data');
    } finally {
      setLoading(false);
    }
  }, [membersPage]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileSaved(null);
    const updated = await api.updateCommunityProfile({
      ...profileForm,
      contactEmail: profileForm.contactEmail?.trim() || undefined,
      description: profileForm.description?.trim() || undefined,
    });
    setCommunityProfile(updated);
    setProfileSaved('Community profile updated.');
  };

  const handleAddResidence = async (e: FormEvent) => {
    e.preventDefault();
    await api.createResidence({
      blockNumber: blockNumber.trim(),
      flatNumber: flatNumber.trim(),
      street: street.trim() || undefined,
    });
    setResModal(false);
    setBlockNumber('');
    setFlatNumber('');
    setStreet('');
    await load();
  };

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    const res = await api.createMember({
      residenceId: Number(residenceId),
      name: name.trim(),
      username: memberUsername.trim() || undefined,
      memberType,
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      temporaryPassword: memberDefaultPassword.trim() || undefined,
    });
    setCreatedCredential(res);
    setName('');
    setMemberUsername('');
    setEmail('');
    setPhone('');
    await load();
  };

  const handleAutoResetPassword = async () => {
    if (!resetTarget) return;
    const res = await api.resetMemberPassword(resetTarget.id);
    setResetTarget(null);
    setCreatedCredential(res);
    setMemModal(true);
  };

  const handleCustomResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    const res = await api.resetPassword({ userId: resetTarget.id, newPassword: customPassword });
    setResetMessage(res.message);
    setCustomPassword('');
  };

  const handleCsvRun = async (commit: boolean) => {
    if (!csvFile) return;
    setCsvLoading(true);
    setBulkError(null);
    try {
      const preview = await api.importMembersCsv(csvFile, commit);
      setCsvPreview(preview);
      if (commit) await load();
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : 'Failed to process CSV import.');
    } finally {
      setCsvLoading(false);
    }
  };

  const handleGeneratorRun = async (e: FormEvent) => {
    e.preventDefault();
    setCsvLoading(true);
    setBulkError(null);
    try {
      const blocksList = genBlocksText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.bulkGenerateMembers({
        blocksOrStreets: blocksList.length > 0 ? blocksList : undefined,
        numberOfBlocks: blocksList.length === 0 ? Number(genNumBlocks) || 1 : undefined,
        flatsPerBlock: Number(genFlatsPerBlock) || 1,
        startingFlatNumber: Number(genStartingFlat) || 101,
        defaultMemberType: genDefaultMemberType,
        defaultPassword: genDefaultPassword.trim() || undefined,
      });
      setCsvPreview(res);
      if (res.committed) await load();
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : 'Failed to generate accounts.');
    } finally {
      setCsvLoading(false);
    }
  };

  const downloadCredentialsCsv = () => {
    if (!csvPreview) return;
    const validRows = csvPreview.rows.filter((r) => r.valid);
    const header = 'Block,Flat,MemberType,Username,LoginEmail,TemporaryPassword';
    const lines = validRows.map((r) =>
      [
        r.blockNumber,
        r.flatNumber,
        r.memberType,
        r.generatedUsername,
        r.loginEmail,
        r.temporaryPassword || '',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sunshare-credentials-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {communityProfile?.name || 'Community'} · Management
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Residences, member onboarding, CSV imports, and community profile settings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setSection('DIRECTORY')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                section === 'DIRECTORY'
                  ? 'bg-[var(--bg-inverse)] text-white'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Residences &amp; Members
            </button>
            <button
              type="button"
              onClick={() => setSection('PROFILE')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                section === 'PROFILE'
                  ? 'bg-[var(--bg-inverse)] text-white'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Community Profile
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <SkeletonRows rows={5} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : section === 'PROFILE' ? (
        <Card className="p-6 max-w-2xl">
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Edit Community Profile (`PUT /api/community/profile`)</h2>
              {communityProfile && <StatusBadge status={communityProfile.status} />}
            </div>
            {profileSaved && (
              <p className="text-xs p-3 rounded-lg bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]">
                {profileSaved}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label htmlFor="cp-name" className={labelClass}>Name *</label>
                <input
                  id="cp-name"
                  required
                  className={inputClass}
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="cp-addr" className={labelClass}>Address *</label>
                <input
                  id="cp-addr"
                  required
                  className={inputClass}
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="cp-city" className={labelClass}>City *</label>
                <input
                  id="cp-city"
                  required
                  className={inputClass}
                  value={profileForm.city}
                  onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="cp-state" className={labelClass}>State *</label>
                <input
                  id="cp-state"
                  required
                  className={inputClass}
                  value={profileForm.state}
                  onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="cp-phone" className={labelClass}>Contact Number *</label>
                <input
                  id="cp-phone"
                  required
                  className={inputClass}
                  value={profileForm.contactNumber}
                  onChange={(e) => setProfileForm({ ...profileForm, contactNumber: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="cp-email" className={labelClass}>Contact Email</label>
                <input
                  id="cp-email"
                  type="email"
                  className={inputClass}
                  value={profileForm.contactEmail}
                  onChange={(e) => setProfileForm({ ...profileForm, contactEmail: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="cp-res" className={labelClass}>Approx. Residences</label>
                <input
                  id="cp-res"
                  type="number"
                  className={inputClass}
                  value={profileForm.approxResidences ?? ''}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      approxResidences: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                />
              </div>
              <div>
                <label htmlFor="cp-blocks" className={labelClass}>Blocks</label>
                <input
                  id="cp-blocks"
                  type="number"
                  className={inputClass}
                  value={profileForm.numBlocks ?? ''}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      numBlocks: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="cp-desc" className={labelClass}>Description</label>
                <textarea
                  id="cp-desc"
                  rows={3}
                  className={textareaClass}
                  value={profileForm.description}
                  onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="solar">
                <Save className="w-4 h-4" />
                Save Profile
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setResModal(true)}>
              <Plus className="w-3.5 h-3.5" />
              Add Residence
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setBulkMode('CSV');
                setBulkError(null);
                setCsvPreview(null);
                setCsvFile(null);
                setCsvModal(true);
              }}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              CSV Import
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setBulkMode('GENERATOR');
                setBulkError(null);
                setCsvPreview(null);
                setCsvModal(true);
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Bulk Generate Flats
            </Button>
            <Button
              variant="solar"
              size="sm"
              onClick={() => {
                setCreatedCredential(null);
                setMemModal(true);
              }}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Member
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-4 p-5 space-y-3 h-fit">
              <h2 className="text-sm font-semibold">Residences ({residences.length})</h2>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {residences.map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] flex items-center justify-between"
                  >
                    <div>
                      <p className="font-mono-num text-sm font-semibold">
                        {r.blockNumber}-{r.flatNumber}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {r.street || 'Standard Wing'}
                      </p>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                ))}
              </div>
            </Card>

            <Card className="lg:col-span-8 overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-default)] flex items-center justify-between">
                <h2 className="text-sm font-semibold">Registered Members ({membersTotal})</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] border-b border-[var(--border-default)]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Member &amp; Login Email</th>
                      <th className="py-3 px-4 font-medium">Flat</th>
                      <th className="py-3 px-4 font-medium">Type</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-default)]">
                    {members.map((m) => (
                      <tr key={m.id} className="hover:bg-[var(--bg-canvas)]">
                        <td className="py-3 px-4">
                          <p className="font-medium">{m.name}</p>
                          <p className="text-xs font-mono-num text-[var(--text-muted)]">
                            {m.loginEmail}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono-num text-xs">
                          {m.blockNumber}-{m.flatNumber}
                        </td>
                        <td className="py-3 px-4">
                          {m.memberType && <StatusBadge status={m.memberType} />}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={m.accountStatus} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setResetTarget(m);
                                setCustomPassword('');
                                setResetMessage(null);
                              }}
                              title="Reset password"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </Button>
                            <select
                              aria-label={`Account status for ${m.username}`}
                              className="h-8 px-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium"
                              value={m.accountStatus}
                              onChange={async (e) => {
                                await api.updateMemberStatus(m.id, e.target.value as AccountStatus);
                                await load();
                              }}
                            >
                              <option value="ACTIVE">ACTIVE</option>
                              <option value="INACTIVE">INACTIVE</option>
                              <option value="LOCKED">LOCKED</option>
                            </select>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-4 pb-4">
                <Pagination
                  page={membersPage}
                  totalPages={membersTotalPages}
                  totalElements={membersTotal}
                  onPageChange={setMembersPage}
                />
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Add Residence Modal */}
      <Modal open={resModal} title="Add Residence" onClose={() => setResModal(false)}>
        <form onSubmit={handleAddResidence} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="res-block" className={labelClass}>Block Number *</label>
              <input
                id="res-block"
                required
                className={inputClass}
                value={blockNumber}
                onChange={(e) => setBlockNumber(e.target.value)}
                placeholder="B"
              />
            </div>
            <div>
              <label htmlFor="res-flat" className={labelClass}>Flat Number *</label>
              <input
                id="res-flat"
                required
                className={inputClass}
                value={flatNumber}
                onChange={(e) => setFlatNumber(e.target.value)}
                placeholder="205"
              />
            </div>
          </div>
          <div>
            <label htmlFor="res-street" className={labelClass}>Street / Wing</label>
            <input
              id="res-street"
              className={inputClass}
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="Solar Walk"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setResModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create Residence</Button>
          </div>
        </form>
      </Modal>

      {/* Add Member / Credential Modal */}
      <Modal
        open={memModal}
        title={createdCredential ? 'Provisioned Member Credentials' : 'Provision Community Member'}
        onClose={() => {
          setMemModal(false);
          setCreatedCredential(null);
        }}
      >
        {createdCredential ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[var(--accent-emerald-soft)] border border-[#bbf7d0] text-xs space-y-1.5 text-[var(--text-primary)]">
              <p className="font-semibold text-[var(--accent-emerald)]">
                Credentials Ready ({createdCredential.username})
              </p>
              <p>
                <strong>Login Email:</strong>{' '}
                <code className="font-mono-num">{createdCredential.loginEmail}</code>
              </p>
              <p>
                <strong>Temporary Password:</strong>{' '}
                <code className="font-mono-num">{createdCredential.temporaryPassword || '—'}</code>
              </p>
            </div>
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  setMemModal(false);
                  setCreatedCredential(null);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleAddMember} className="space-y-4">
            <div>
              <label htmlFor="mem-res" className={labelClass}>Residence *</label>
              <select
                id="mem-res"
                required
                className={inputClass}
                value={residenceId}
                onChange={(e) => setResidenceId(e.target.value)}
              >
                {residences.map((r) => (
                  <option key={r.id} value={r.id}>{r.blockNumber}-{r.flatNumber}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mem-name" className={labelClass}>Resident Full Name *</label>
              <input
                id="mem-name"
                required
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="mem-user" className={labelClass}>Username (optional)</label>
              <input
                id="mem-user"
                className={inputClass}
                value={memberUsername}
                onChange={(e) => setMemberUsername(e.target.value)}
                placeholder="Defaults to BLOCK-FLAT (e.g. A-101)"
              />
            </div>
            <div>
              <label htmlFor="mem-type" className={labelClass}>Member Type *</label>
              <select
                id="mem-type"
                className={inputClass}
                value={memberType}
                onChange={(e) => setMemberType(e.target.value as MemberType)}
              >
                <option value="CONSUMER">CONSUMER</option>
                <option value="PROSUMER">PROSUMER</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="mem-email" className={labelClass}>Personal Email</label>
                <input
                  id="mem-email"
                  type="email"
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="mem-phone" className={labelClass}>Phone</label>
                <input
                  id="mem-phone"
                  className={inputClass}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label htmlFor="mem-def-pw" className={labelClass}>
                Default Password (min 6 chars, auto-generated if blank)
              </label>
              <input
                id="mem-def-pw"
                className={inputClass}
                minLength={6}
                value={memberDefaultPassword}
                onChange={(e) => setMemberDefaultPassword(e.target.value)}
                placeholder="SunShare@123"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setMemModal(false)}>Cancel</Button>
              <Button type="submit" variant="solar">Create Member</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Password Reset Modal (supports both PATCH auto-reset & POST /api/auth/reset-password) */}
      <Modal
        open={Boolean(resetTarget)}
        title={`Reset Password · ${resetTarget?.username ?? ''}`}
        onClose={() => setResetTarget(null)}
      >
        <div className="space-y-5">
          <div className="p-3.5 rounded-lg bg-[var(--bg-subtle)] space-y-2">
            <p className="text-xs font-medium">Option 1: Auto-generate temporary password</p>
            <Button size="sm" variant="secondary" onClick={handleAutoResetPassword}>
              Generate Temporary Password (`PATCH .../reset-password`)
            </Button>
          </div>

          <form onSubmit={handleCustomResetPassword} className="space-y-3 border-t border-[var(--border-default)] pt-4">
            <p className="text-xs font-medium">Option 2: Set specific password (`POST /api/auth/reset-password`)</p>
            <div>
              <label htmlFor="custom-pw" className={labelClass}>New Password (min 8 chars)</label>
              <input
                id="custom-pw"
                type="password"
                required
                minLength={8}
                className={inputClass}
                value={customPassword}
                onChange={(e) => setCustomPassword(e.target.value)}
              />
            </div>
            {resetMessage && (
              <p className="text-xs text-[var(--accent-emerald)]">{resetMessage}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setResetTarget(null)}>Close</Button>
              <Button type="submit" variant="primary">Set Password</Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Bulk Member Onboarding Modal (CSV Upload + Blocks/Flats Generator) */}
      <Modal
        open={csvModal}
        title="Bulk Member Onboarding"
        onClose={() => setCsvModal(false)}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="inline-flex rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1">
            <button
              type="button"
              onClick={() => {
                setBulkMode('CSV');
                setBulkError(null);
                setCsvPreview(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                bulkMode === 'CSV'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              1. CSV Upload
            </button>
            <button
              type="button"
              onClick={() => {
                setBulkMode('GENERATOR');
                setBulkError(null);
                setCsvPreview(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                bulkMode === 'GENERATOR'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              2. Blocks &amp; Flats Generator
            </button>
          </div>

          {bulkError && <ErrorBanner message={bulkError} />}

          {bulkMode === 'CSV' ? (
            <>
              <p className="text-xs text-[var(--text-secondary)]">
                Upload a CSV with columns:{' '}
                <code className="font-mono-num">Block,Flat Number,Member Type[,Password]</code> or{' '}
                <code className="font-mono-num">Block,Flat Number,Member Type,Login Email,Password</code>{' '}
                (<code>CONSUMER</code> or <code>PROSUMER</code>). Preview validates rows before committing.
              </p>

              <input
                type="file"
                accept=".csv"
                onChange={(e) => {
                  setCsvFile(e.target.files?.[0] || null);
                  setCsvPreview(null);
                  setBulkError(null);
                }}
                className="block w-full text-xs text-[var(--text-secondary)] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-[var(--border-default)] file:text-xs file:font-medium file:bg-[var(--bg-subtle)]"
              />

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  disabled={!csvFile || csvLoading}
                  onClick={() => handleCsvRun(false)}
                >
                  Preview CSV
                </Button>
                {csvPreview && !csvPreview.committed && csvPreview.validRows > 0 && (
                  <Button variant="solar" disabled={csvLoading} onClick={() => handleCsvRun(true)}>
                    Commit {csvPreview.validRows} Valid Row(s)
                  </Button>
                )}
              </div>
            </>
          ) : (
            <form onSubmit={handleGeneratorRun} className="space-y-3">
              <p className="text-xs text-[var(--text-secondary)]">
                Automatically generate flat residences and login accounts formatted as{' '}
                <code className="font-mono-num">h&lt;block&gt;&lt;flat&gt;@&lt;community&gt;.com</code> in both
                TiDB and Firebase Auth.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Custom Blocks / Streets (optional, comma-separated)</label>
                  <input
                    className={inputClass}
                    placeholder="e.g. A, B, C, D or North, South"
                    value={genBlocksText}
                    onChange={(e) => setGenBlocksText(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass}>Number of Blocks (used if custom is empty)</label>
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={26}
                    disabled={genBlocksText.trim().length > 0}
                    value={genNumBlocks}
                    onChange={(e) => setGenNumBlocks(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass}>Flats per Block</label>
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={genFlatsPerBlock}
                    onChange={(e) => setGenFlatsPerBlock(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass}>Starting Flat Number</label>
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    required
                    value={genStartingFlat}
                    onChange={(e) => setGenStartingFlat(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass}>Default Member Type</label>
                  <select
                    value={genDefaultMemberType}
                    onChange={(e) => setGenDefaultMemberType(e.target.value as MemberType)}
                    className={inputClass}
                  >
                    <option value="CONSUMER">CONSUMER</option>
                    <option value="PROSUMER">PROSUMER</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Default Password (min 6 chars, auto if blank)</label>
                  <input
                    className={inputClass}
                    minLength={6}
                    value={genDefaultPassword}
                    onChange={(e) => setGenDefaultPassword(e.target.value)}
                    placeholder="SunShare@123"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Button type="submit" variant="solar" disabled={csvLoading}>
                  {csvLoading ? 'Generating...' : 'Generate Accounts'}
                </Button>
              </div>
            </form>
          )}

          {csvPreview && (
            <div className="space-y-3">
              <div className="text-xs font-mono-num flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[var(--bg-subtle)]">
                <div className="flex flex-wrap gap-4">
                  <span>Total: {csvPreview.totalRows}</span>
                  <span className="text-[var(--accent-emerald)]">Valid: {csvPreview.validRows}</span>
                  <span className="text-[var(--status-danger)]">Invalid: {csvPreview.invalidRows}</span>
                  <span>Committed: {String(csvPreview.committed)}</span>
                </div>
                {csvPreview.committed && csvPreview.validRows > 0 && (
                  <Button type="button" variant="secondary" onClick={downloadCredentialsCsv}>
                    Download Credentials CSV
                  </Button>
                )}
              </div>
              <div className="max-h-60 overflow-y-auto border border-[var(--border-default)] rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-default)]">
                    <tr>
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">Flat</th>
                      <th className="py-2 px-3">Type</th>
                      <th className="py-2 px-3">Login Email</th>
                      <th className="py-2 px-3">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-default)] font-mono-num">
                    {csvPreview.rows.map((row) => (
                      <tr key={row.rowNumber}>
                        <td className="py-2 px-3">{row.rowNumber}</td>
                        <td className="py-2 px-3">{row.blockNumber}-{row.flatNumber}</td>
                        <td className="py-2 px-3">{row.memberType}</td>
                        <td className="py-2 px-3">{row.loginEmail}</td>
                        <td className="py-2 px-3">
                          {row.valid ? (
                            <span className="text-[var(--accent-emerald)]">
                              OK {row.temporaryPassword ? `(${row.temporaryPassword})` : ''}
                            </span>
                          ) : (
                            <span className="text-[var(--status-danger)]">{row.errorMessage}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
