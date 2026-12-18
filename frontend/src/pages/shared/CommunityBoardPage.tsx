import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Info, Plus, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { CommunityPostResponse, PostCategory, PostStatus } from '../../types/api';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  inputClass,
  labelClass,
  Modal,
  Pagination,
  SkeletonRows,
  StatusBadge,
  textareaClass,
} from '../../components/ui';

const CATEGORIES: Array<'ALL' | PostCategory> = [
  'ALL',
  'SOLAR_INTEREST',
  'GROUP_PURCHASE',
  'AWARENESS',
  'ENERGY_SAVING',
  'SUSTAINABILITY',
];

export function CommunityBoardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isManager = user?.role === 'COMMUNITY_MANAGER';

  const [posts, setPosts] = useState<CommunityPostResponse[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [statusFilter, setStatusFilter] = useState<PostStatus | ''>('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | PostCategory>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<PostCategory>('SOLAR_INTEREST');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getCommunityPosts(statusFilter || undefined, page, 20);
      setPosts(res.content);
      setTotalPages(res.totalPages);
      setTotalElements(res.totalElements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load community posts');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      const matchesCat = categoryFilter === 'ALL' || p.category === categoryFilter;
      const matchesQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [posts, categoryFilter, search]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.createCommunityPost({ title: title.trim(), description: description.trim(), category });
      setOpen(false);
      setTitle('');
      setDescription('');
      showToast(
        isManager ? 'Announcement published to Opportunity Board' : 'Post submitted for Coordinator review',
        'success'
      );
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const handleModerate = async (id: number, status: PostStatus) => {
    await api.moderateCommunityPost(id, status);
    showToast(`Post marked ${status}`, 'info');
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#101828]">Community Opportunity Board</h1>
          <p className="text-sm text-[#64748B]">
            {isManager
              ? 'Publish community announcements and moderate member initiatives.'
              : 'Discover shared solar interest, group purchases, and energy-saving initiatives.'}
          </p>
        </div>
        <Button variant="lime" onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" />
          New Post
        </Button>
      </div>

      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#EAF3FF]/70 border border-[#38BDF8]/35 text-xs text-[#082C65]">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#0754C8]" />
        <span>
          Community collaboration board for shared installations and sustainability programmes.
          SunShare does not conduct electricity trading or financial settlement.
        </span>
      </div>

      {/* Category & Search Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#0754C8] text-white border-[#0754C8]'
                  : 'bg-white text-[#64748B] border-[#E2E8F0] hover:bg-[#EAF3FF]'
              }`}
            >
              {cat.replaceAll('_', ' ')}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search posts"
              placeholder="Search initiatives..."
              className={`${inputClass} pl-9 h-9 text-xs`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {isManager && (
            <select
              aria-label="Filter posts by status"
              className={`${inputClass} w-36 h-9 text-xs`}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as PostStatus | '');
                setPage(0);
              }}
            >
              <option value="">All statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="APPROVED">APPROVED</option>
              <option value="REJECTED">REJECTED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <SkeletonRows rows={4} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : filteredPosts.length === 0 ? (
        <EmptyState
          title="No matching initiatives"
          description="Adjust your filters or publish a new community initiative."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPosts.map((post) => (
              <Card key={post.id} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] font-semibold px-2.5 py-0.5 rounded-lg bg-[#EAF3FF] text-[#0754C8]">
                      {post.category.replaceAll('_', ' ')}
                    </span>
                    <StatusBadge status={post.status} />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#101828]">{post.title}</h3>
                  <p className="mt-2 text-sm text-[#64748B] leading-relaxed">{post.description}</p>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#64748B]">
                    By <strong className="text-[#101828]">{post.authorName}</strong> ·{' '}
                    {new Date(post.createdAt).toLocaleDateString()}
                  </span>
                  {isManager && (
                    <div className="flex items-center gap-1.5">
                      {post.status !== 'APPROVED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleModerate(post.id, 'APPROVED')}
                        >
                          Approve
                        </Button>
                      )}
                      {post.status !== 'REJECTED' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleModerate(post.id, 'REJECTED')}
                        >
                          Reject
                        </Button>
                      )}
                      {post.status !== 'ARCHIVED' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleModerate(post.id, 'ARCHIVED')}
                        >
                          Archive
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            onPageChange={setPage}
          />
        </>
      )}

      <Modal open={open} title="Publish Opportunity Post" onClose={() => setOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="post-cat" className={labelClass}>Category</label>
            <select
              id="post-cat"
              className={inputClass}
              value={category}
              onChange={(e) => setCategory(e.target.value as PostCategory)}
            >
              <option value="SOLAR_INTEREST">SOLAR_INTEREST</option>
              <option value="GROUP_PURCHASE">GROUP_PURCHASE</option>
              <option value="AWARENESS">AWARENESS</option>
              <option value="ENERGY_SAVING">ENERGY_SAVING</option>
              <option value="SUSTAINABILITY">SUSTAINABILITY</option>
            </select>
          </div>
          <div>
            <label htmlFor="post-title" className={labelClass}>Title *</label>
            <input
              id="post-title"
              required
              className={inputClass}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="post-desc" className={labelClass}>Description *</label>
            <textarea
              id="post-desc"
              required
              rows={4}
              className={textareaClass}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="lime" disabled={submitting}>
              {submitting ? 'Submitting...' : isManager ? 'Publish Post' : 'Submit for Review'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
