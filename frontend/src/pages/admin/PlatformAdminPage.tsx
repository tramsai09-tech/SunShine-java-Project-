import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  Home,
  LayoutDashboard,
  RefreshCw,
  UserPlus,
  Zap,
} from 'lucide-react';
import { api } from '../../lib/api';
import { buildDeterministicLoginEmail } from '../../lib/firebase';
import { useToast } from '../../context/ToastContext';
import type {
  CommunityResponse,
  CommunityStatus,
  CreateManagerRequest,
  MemberResponse,
  PublicStatsResponse,
} from '../../types/api';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorBanner,
  inputClass,
  labelClass,
  Modal,
  Pagination,
  SkeletonRows,
  StatTile,
  StatusBadge,
} from '../../components/ui';
import { PublicStatsBarChart } from '../../components/charts/EnergyCharts';

export type AdminTab = 'DASHBOARD' | 'COMMUNITIES' | 'PENDING';

export function PlatformAdminPage({ activeTab = 'DASHBOARD' }: { activeTab?: AdminTab }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState<CommunityStatus | ''>('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [communities, setCommunities] = useState<CommunityResponse[]>([]);
  const [allCommunitiesSummary, setAllCommunitiesSummary] = useState<CommunityResponse[]>([]);
  const [stats, setStats] = useState<PublicStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mgrTarget, setMgrTarget] = useState<CommunityResponse | null>(null);
  const [mgrForm, setMgrForm] = useState<CreateManagerRequest>({
    name: '',
    username: 'manager',
    email: '',
    phone: '',
    temporaryPassword: '',
  });
  const [provisionedMgr, setProvisionedMgr] = useState<MemberResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const effectiveStatusFilter = activeTab === 'PENDING' ? 'PENDING' : statusFilter || undefined;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, pubStats, allSummary] = await Promise.all([
        api.getPlatformCommunities(effectiveStatusFilter, page, 20),
        api.getPublicStats(),
        api.getPlatformCommunities(undefined, 0, 100),
      ]);
      setCommunities(res.content);
      setTotalPages(res.totalPages);
      setTotalElements(res.totalElements);
      setStats(pubStats);
      setAllCommunitiesSummary(allSummary.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load communities');
    } finally {
      setLoading(false);
    }
  }, [effectiveStatusFilter, page]);

  const statusCounts = useMemo(() => {
    const counts: Record<CommunityStatus, number> = {
      PENDING: 0,
      ACTIVE: 0,
      INACTIVE: 0,
      REJECTED: 0,
    };
    for (const c of allCommunitiesSummary) {
      counts[c.status] = (counts[c.status] || 0) + 1;
    }
    return counts;
  }, [allCommunitiesSummary]);

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).then(
      () => showToast(`${label} copied`, 'success'),
      () => showToast(`Could not copy ${label}`, 'info')
    );
  };

  useEffect(() => {
    load();
  }, [load]);

  const handleApprove = async (id: number) => {
    await api.approveCommunity(id);
    await load();
  };

  const handleStatus = async (id: number, status: CommunityStatus) => {
    await api.updateCommunityStatus(id, status);
    await load();
  };

  const handleCreateManager = async (e: FormEvent) => {
    e.preventDefault();
    if (!mgrTarget) return;
    setSubmitting(true);
    try {
      const created = await api.createCommunityManager(mgrTarget.id, {
        name: mgrForm.name.trim(),
        username: mgrForm.username.trim(),
        email: mgrForm.email?.trim() || undefined,
        phone: mgrForm.phone?.trim() || undefined,
        temporaryPassword: mgrForm.temporaryPassword?.trim() || undefined,
      });
      setProvisionedMgr(created);
    } finally {
      setSubmitting(false);
    }
  };

  const switchTab = (tab: AdminTab) => {
    setPage(0);
    if (tab === 'DASHBOARD') navigate('/app');
    else if (tab === 'COMMUNITIES') navigate('/app/communities');
    else navigate('/app/pending-requests');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {activeTab === 'DASHBOARD'
              ? 'SunShare Admin Dashboard'
              : activeTab === 'COMMUNITIES'
                ? 'Communities Directory'
                : 'Pending Community Requests'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {activeTab === 'DASHBOARD'
              ? 'Platform-wide telemetry, energy verification totals, and community status overview.'
              : activeTab === 'COMMUNITIES'
                ? 'Manage registered communities, lifecycle states, and coordinator accounts.'
                : 'Review and approve or reject incoming community registration applications.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {activeTab === 'COMMUNITIES' && (
            <select
              aria-label="Filter communities by status"
              className={`${inputClass} w-44 h-9 text-xs`}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as CommunityStatus | '');
                setPage(0);
              }}
            >
              <option value="">All Statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          )}
        </div>
      </div>

      {/* 3 Admin Tabs */}
      <div className="inline-flex flex-wrap rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1 gap-1">
        <button
          type="button"
          onClick={() => switchTab('DASHBOARD')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            activeTab === 'DASHBOARD'
              ? 'bg-[#0754C8] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <LayoutDashboard className="w-3.5 h-3.5" />
          Dashboard
        </button>
        <button
          type="button"
          onClick={() => switchTab('COMMUNITIES')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            activeTab === 'COMMUNITIES'
              ? 'bg-[#0754C8] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Communities ({allCommunitiesSummary.length})
        </button>
        <button
          type="button"
          onClick={() => switchTab('PENDING')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            activeTab === 'PENDING'
              ? 'bg-[#0754C8] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          Pending Requests ({statusCounts.PENDING})
        </button>
      </div>

      {activeTab === 'DASHBOARD' && (
        <>
          {/* Platform KPI Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatTile
              label="Active Communities"
              value={stats?.registeredCommunities ?? statusCounts.ACTIVE}
              hint={`${statusCounts.PENDING} pending · ${statusCounts.INACTIVE} inactive`}
              icon={<Building2 className="w-4 h-4" />}
              accent="blue"
            />
            <StatTile
              label="Participating Residences"
              value={stats?.participatingResidences ?? 0}
              hint="Verified flats onboarded"
              icon={<Home className="w-4 h-4" />}
              accent="navy"
            />
            <StatTile
              label="Registered Installations"
              value={stats?.registeredInstallations ?? 0}
              hint="Solar capacity installations"
              icon={<Zap className="w-4 h-4" />}
              accent="green"
            />
            <StatTile
              label="Verified Energy"
              value={Number(stats?.approvedGenerationKwh ?? 0).toLocaleString()}
              unit="kWh gen"
              hint={`${Number(stats?.totalRecordedConsumptionKwh ?? 0).toLocaleString()} kWh recorded consumption`}
              icon={<Activity className="w-4 h-4" />}
              accent="green"
            />
          </div>

          {/* Platform Charts & Status Quick-Filters */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Platform Energy Totals (Verified)</CardTitle>
                <span className="text-xs text-[var(--text-muted)]">Live from TiDB</span>
              </CardHeader>
              <CardBody>
                <PublicStatsBarChart stats={stats} />
              </CardBody>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Community Queue &amp; Status</CardTitle>
                <span className="text-xs font-mono-num text-[var(--text-muted)]">
                  {allCommunitiesSummary.length} total
                </span>
              </CardHeader>
              <CardBody className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      ['PENDING', 'Pending Review', 'bg-amber-50 border-amber-200 text-amber-800'],
                      ['ACTIVE', 'Active', 'bg-emerald-50 border-emerald-200 text-emerald-800'],
                      ['INACTIVE', 'Inactive', 'bg-slate-50 border-slate-200 text-slate-700'],
                      ['REJECTED', 'Rejected', 'bg-red-50 border-red-200 text-red-800'],
                    ] as const
                  ).map(([st, label, cls]) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        if (st === 'PENDING') {
                          switchTab('PENDING');
                        } else {
                          setStatusFilter(st);
                          switchTab('COMMUNITIES');
                        }
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${cls} hover:opacity-90`}
                    >
                      <div className="text-[11px] font-medium opacity-80">{label}</div>
                      <div className="text-xl font-bold font-mono-num mt-0.5">{statusCounts[st]}</div>
                    </button>
                  ))}
                </div>

                {statusCounts.PENDING > 0 && (
                  <div className="p-3 rounded-xl bg-[#EAF3FF] border border-[#BFDBFE] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-[#082C65]">
                      <Clock className="w-4 h-4 text-[#0754C8] shrink-0" />
                      <span>{statusCounts.PENDING} community application(s) awaiting approval</span>
                    </div>
                    <Button size="sm" variant="primary" onClick={() => switchTab('PENDING')}>
                      Review
                    </Button>
                  </div>
                )}
              </CardBody>
            </Card>
          </div>
        </>
      )}

      {activeTab !== 'DASHBOARD' && (
        loading ? (
          <SkeletonRows rows={4} />
        ) : error ? (
          <ErrorBanner message={error} onRetry={load} />
        ) : communities.length === 0 ? (
          <EmptyState
            title={
              activeTab === 'PENDING'
                ? 'No pending community requests'
                : 'No communities match this filter'
            }
            description={
              activeTab === 'PENDING'
                ? 'All incoming community applications have been reviewed.'
                : 'Public community registration applications will appear here.'
            }
          />
        ) : (
          <div className="space-y-3">
            {communities.map((comm) => (
            <Card key={comm.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-[var(--accent-solar)]" />
                  <h2 className="text-base font-semibold">{comm.name}</h2>
                  <StatusBadge status={comm.status} />
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {comm.address}, {comm.city}, {comm.state} · {comm.contactNumber}
                  {comm.contactEmail ? ` · ${comm.contactEmail}` : ''}
                </p>
                <p className="text-[11px] font-mono-num text-[var(--text-muted)]">
                  {comm.approxResidences ?? '—'} residences · {comm.numBlocks ?? '—'} blocks ·
                  Requested {new Date(comm.createdAt).toLocaleDateString()}
                </p>
                {comm.description && (
                  <p className="text-xs text-[var(--text-muted)]">{comm.description}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {comm.status === 'PENDING' && (
                  <>
                    <Button size="sm" variant="solar" onClick={() => handleApprove(comm.id)}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleStatus(comm.id, 'REJECTED')}
                    >
                      Reject
                    </Button>
                  </>
                )}
                {comm.status === 'ACTIVE' && (
                  <>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setMgrTarget(comm);
                        setProvisionedMgr(null);
                        setMgrForm({
                          name: '',
                          username: 'manager',
                          email: '',
                          phone: '',
                          temporaryPassword: '',
                        });
                      }}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Assign Manager
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleStatus(comm.id, 'INACTIVE')}
                    >
                      Deactivate
                    </Button>
                  </>
                )}
                {comm.status === 'INACTIVE' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleStatus(comm.id, 'ACTIVE')}
                  >
                    Reactivate
                  </Button>
                )}
                {comm.status === 'REJECTED' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleApprove(comm.id)}
                  >
                    Approve
                  </Button>
                )}
              </div>
            </Card>
          ))}
          <Pagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            onPageChange={setPage}
          />
        </div>
        )
      )}

      <Modal
        open={Boolean(mgrTarget)}
        title={`Provision Manager · ${mgrTarget?.name ?? ''}`}
        onClose={() => {
          setMgrTarget(null);
          setProvisionedMgr(null);
        }}
      >
        {provisionedMgr ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[var(--accent-emerald-soft)] border border-[#bbf7d0] text-xs space-y-2">
              <p className="font-semibold text-[var(--accent-emerald)]">
                Community Manager Provisioned
              </p>
              <div className="flex items-center justify-between gap-2">
                <p>
                  <strong>Login Email:</strong>{' '}
                  <code className="font-mono-num">{provisionedMgr.loginEmail}</code>
                </p>
                <button
                  type="button"
                  onClick={() => copyText(provisionedMgr.loginEmail, 'Login Email')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/80 border border-[#bbf7d0] text-[11px] hover:bg-white cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  Copy
                </button>
              </div>
              {provisionedMgr.temporaryPassword && (
                <div className="flex items-center justify-between gap-2">
                  <p>
                    <strong>Temporary Password:</strong>{' '}
                    <code className="font-mono-num">{provisionedMgr.temporaryPassword}</code>
                  </p>
                  <button
                    type="button"
                    onClick={() => copyText(provisionedMgr.temporaryPassword || '', 'Temporary Password')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/80 border border-[#bbf7d0] text-[11px] hover:bg-white cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  setMgrTarget(null);
                  setProvisionedMgr(null);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateManager} className="space-y-4">
            <div>
              <label htmlFor="mgr-name" className={labelClass}>
                Full Name *
              </label>
              <input
                id="mgr-name"
                required
                className={inputClass}
                value={mgrForm.name}
                onChange={(e) => setMgrForm({ ...mgrForm, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="mgr-user" className={labelClass}>
                  Username * <span className="font-normal text-[var(--text-muted)]">(handle only, e.g. manager)</span>
                </label>
                <input
                  id="mgr-user"
                  required
                  className={inputClass}
                  value={mgrForm.username}
                  onChange={(e) => setMgrForm({ ...mgrForm, username: e.target.value })}
                  placeholder="manager"
                />
                {mgrTarget && (
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    Login Email:{' '}
                    <code className="font-mono-num text-[var(--text-primary)]">
                      {buildDeterministicLoginEmail({
                        accountRole: 'COMMUNITY_MANAGER',
                        communityName: mgrTarget.name,
                        username: mgrForm.username,
                      })}
                    </code>
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="mgr-pw" className={labelClass}>
                  Temporary Password (optional)
                </label>
                <input
                  id="mgr-pw"
                  className={inputClass}
                  value={mgrForm.temporaryPassword}
                  onChange={(e) => setMgrForm({ ...mgrForm, temporaryPassword: e.target.value })}
                  placeholder="Auto-generated if blank"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="mgr-email" className={labelClass}>
                  Personal Email
                </label>
                <input
                  id="mgr-email"
                  type="email"
                  className={inputClass}
                  value={mgrForm.email}
                  onChange={(e) => setMgrForm({ ...mgrForm, email: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="mgr-phone" className={labelClass}>
                  Phone
                </label>
                <input
                  id="mgr-phone"
                  className={inputClass}
                  value={mgrForm.phone}
                  onChange={(e) => setMgrForm({ ...mgrForm, phone: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setMgrTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="solar" disabled={submitting}>
                {submitting ? 'Provisioning...' : 'Provision Manager'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
