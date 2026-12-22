import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Eye, EyeOff, Plus, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { VideoUploadModal } from '../components/VideoUploadModal';
import { api, getApiErrorMessage } from '../lib/api';
import type { ContentItem, ContentType } from '../types/api';

export function CatalogPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ContentType>('ALL');
  const [uploadTarget, setUploadTarget] = useState<ContentItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: items = [], isLoading, error } = useQuery({
    queryKey: ['catalog'],
    queryFn: async () => {
      const res = await api.get('/catalog/admin');
      return (res.data?.data ?? []) as ContentItem[];
    },
  });

  const togglePublish = useMutation({
    mutationFn: async (item: ContentItem) => {
      const action = item.status === 'PUBLISHED' ? 'unpublish' : 'publish';
      await api.post(`/catalog/${item.id}/${action}`);
    },
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
  });

  const archiveItem = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/catalog/${id}`);
    },
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
  });

  const filtered = items.filter((item) => {
    const matchesType = typeFilter === 'ALL' || item.type === typeFilter;
    const matchesSearch =
      !search.trim() ||
      item.title.toLowerCase().includes(search.trim().toLowerCase());
    return matchesType && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Catalog</h1>
          <p className="text-sm text-zinc-400">
            Manage movies, series, video uploads, and publishing.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/movies/new"
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500"
          >
            <Plus className="h-4 w-4" />
            Add Movie
          </Link>
          <Link
            to="/series/new"
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-semibold text-zinc-100 hover:bg-zinc-800"
          >
            <Plus className="h-4 w-4" />
            Add Series
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title..."
          className="w-full max-w-xs rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-zinc-100 outline-none focus:border-red-500"
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | ContentType)}
          className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-red-500"
        >
          <option value="ALL">All Types</option>
          <option value="MOVIE">Movies</option>
          <option value="SERIES">Series</option>
        </select>
      </div>

      {(error || actionError) && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {actionError || getApiErrorMessage(error)}
        </div>
      )}

      {isLoading ? (
        <div className="py-12 text-center text-sm text-zinc-400">
          Loading catalog...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 py-12 text-center text-sm text-zinc-400">
          No catalog items found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/40">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-800 bg-zinc-900/80 text-xs uppercase text-zinc-400">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Year</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-zinc-900/60">
                  <td className="px-4 py-3 font-medium text-zinc-100">
                    {item.title}
                  </td>
                  <td className="px-4 py-3 text-zinc-400">{item.type}</td>
                  <td className="px-4 py-3 text-zinc-400">
                    {item.releaseYear}
                  </td>
                  <td className="px-4 py-3 text-zinc-400">
                    {item.maturityRating}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {item.type === 'MOVIE' && (
                        <button
                          type="button"
                          onClick={() => setUploadTarget(item)}
                          title="Upload Video"
                          className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-sky-400"
                        >
                          <Upload className="h-4 w-4" />
                        </button>
                      )}
                      <Link
                        to={
                          item.type === 'MOVIE'
                            ? `/movies/${item.id}/edit`
                            : `/series/${item.id}`
                        }
                        title="Edit"
                        className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                      >
                        <Edit className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => togglePublish.mutate(item)}
                        title={
                          item.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'
                        }
                        className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-emerald-400"
                      >
                        {item.status === 'PUBLISHED' ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Archive "${item.title}"?`)) {
                            archiveItem.mutate(item.id);
                          }
                        }}
                        title="Archive"
                        className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {uploadTarget && (
        <VideoUploadModal
          contentId={uploadTarget.id}
          title={uploadTarget.title}
          onClose={() => setUploadTarget(null)}
        />
      )}
    </div>
  );
}
