import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Upload } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { VideoUploadModal } from '../components/VideoUploadModal';
import { api, getApiErrorMessage } from '../lib/api';
import type { ContentItem, MaturityRating, SeasonItem } from '../types/api';

const RATINGS: MaturityRating[] = ['G', 'PG', 'PG_13', 'R', 'NC_17'];

export function SeriesDetailPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [releaseYear, setReleaseYear] = useState(new Date().getFullYear());
  const [maturityRating, setMaturityRating] = useState<MaturityRating>('PG_13');
  const [error, setError] = useState<string | null>(null);

  const [seasonNumber, setSeasonNumber] = useState(1);
  const [epSeasonId, setEpSeasonId] = useState('');
  const [epNumber, setEpNumber] = useState(1);
  const [epTitle, setEpTitle] = useState('');
  const [uploadEp, setUploadEp] = useState<{ id: string; title: string } | null>(
    null
  );

  const { data: series } = useQuery({
    queryKey: ['series', id],
    enabled: !isNew,
    queryFn: async () => {
      const res = await api.get(`/catalog/${id}`);
      return (res.data?.data ?? res.data) as ContentItem & {
        seasons?: SeasonItem[];
      };
    },
  });

  const createSeries = useMutation({
    mutationFn: async () => {
      const res = await api.post('/catalog/series', {
        title: title.trim(),
        slug: title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-'),
        synopsis: description.trim(),
        releaseYear: Number(releaseYear),
        maturityRating,
      });
      return (res.data?.data ?? res.data) as ContentItem;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
      navigate(`/series/${created.id}`, { replace: true });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const addSeason = useMutation({
    mutationFn: async () => {
      await api.post(`/catalog/series/${id}/seasons`, {
        seasonNumber: Number(seasonNumber),
      });
    },
    onSuccess: () => {
      setSeasonNumber((n) => n + 1);
      queryClient.invalidateQueries({ queryKey: ['series', id] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const addEpisode = useMutation({
    mutationFn: async () => {
      await api.post(`/catalog/seasons/${epSeasonId}/episodes`, {
        episodeNumber: Number(epNumber),
        title: epTitle.trim(),
      });
    },
    onSuccess: () => {
      setEpTitle('');
      setEpNumber((n) => n + 1);
      queryClient.invalidateQueries({ queryKey: ['series', id] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  if (isNew) {
    const handleSubmit = (e: FormEvent) => {
      e.preventDefault();
      setError(null);
      createSeries.mutate();
    };

    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-2xl font-bold">Add Series</h1>
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-6"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Series Title <span className="text-red-500">*</span>
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-red-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-red-500"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Release Year <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                value={releaseYear}
                onChange={(e) => setReleaseYear(Number(e.target.value))}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-red-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Maturity Rating <span className="text-red-500">*</span>
              </label>
              <select
                value={maturityRating}
                onChange={(e) =>
                  setMaturityRating(e.target.value as MaturityRating)
                }
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-red-500"
              >
                {RATINGS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createSeries.isPending}
              className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
            >
              {createSeries.isPending ? 'Creating...' : 'Create Series'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{series?.title ?? 'Series'}</h1>
        <p className="text-sm text-zinc-400">{series?.description}</p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <div>
          <label className="mb-1 block text-xs text-zinc-400">
            New Season #
          </label>
          <input
            type="number"
            min={1}
            value={seasonNumber}
            onChange={(e) => setSeasonNumber(Number(e.target.value))}
            className="w-28 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
          />
        </div>
        <button
          type="button"
          onClick={() => addSeason.mutate()}
          disabled={addSeason.isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-100 hover:bg-zinc-700"
        >
          <Plus className="h-4 w-4" />
          Add Season
        </button>
      </div>

      {(series?.seasons?.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Season</label>
            <select
              value={epSeasonId}
              onChange={(e) => setEpSeasonId(e.target.value)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
            >
              <option value="">Select season</option>
              {series?.seasons?.map((s) => (
                <option key={s.id} value={s.id}>
                  Season {s.seasonNumber}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Ep #</label>
            <input
              type="number"
              min={1}
              value={epNumber}
              onChange={(e) => setEpNumber(Number(e.target.value))}
              className="w-20 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-xs text-zinc-400">
              Episode Title <span className="text-red-500">*</span>
            </label>
            <input
              value={epTitle}
              onChange={(e) => setEpTitle(e.target.value)}
              placeholder="Episode title"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
            />
          </div>
          <button
            type="button"
            disabled={!epSeasonId || !epTitle.trim() || addEpisode.isPending}
            onClick={() => addEpisode.mutate()}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add Episode
          </button>
        </div>
      )}

      <div className="space-y-4">
        {series?.seasons?.map((season) => (
          <div
            key={season.id}
            className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
          >
            <h3 className="mb-3 font-semibold">
              Season {season.seasonNumber}
            </h3>
            {season.episodes?.length ? (
              <div className="divide-y divide-zinc-800/70">
                {season.episodes.map((ep) => (
                  <div
                    key={ep.id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <span>
                      <span className="mr-2 text-zinc-500">
                        E{ep.episodeNumber}
                      </span>
                      {ep.title}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setUploadEp({
                          id: ep.id,
                          title: `S${season.seasonNumber}E${ep.episodeNumber} — ${ep.title}`,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded bg-zinc-800 px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload Video
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">No episodes yet.</p>
            )}
          </div>
        ))}
      </div>

      {uploadEp && (
        <VideoUploadModal
          episodeId={uploadEp.id}
          title={uploadEp.title}
          onClose={() => setUploadEp(null)}
        />
      )}
    </div>
  );
}
