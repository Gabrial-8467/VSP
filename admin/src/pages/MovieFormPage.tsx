import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, getApiErrorMessage } from '../lib/api';
import type { ContentItem, MaturityRating } from '../types/api';

const RATINGS: MaturityRating[] = ['G', 'PG', 'PG_13', 'R', 'NC_17'];

export function MovieFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [releaseYear, setReleaseYear] = useState(new Date().getFullYear());
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [maturityRating, setMaturityRating] = useState<MaturityRating>('PG_13');
  const [posterUrl, setPosterUrl] = useState('');
  const [backdropUrl, setBackdropUrl] = useState('');
  const [uploadingField, setUploadingField] = useState<
    'poster' | 'backdrop' | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  const handleImageUpload = async (
    file: File | undefined,
    target: 'poster' | 'backdrop'
  ) => {
    if (!file) return;
    setError(null);
    setUploadingField(target);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result ?? '');
          resolve(result.split(',')[1] ?? '');
        };
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });

      const res = await api.post('/catalog/upload-image', {
        fileName: file.name,
        contentType: file.type,
        dataBase64,
      });
      const url = (res.data?.data?.url ?? '') as string;
      if (target === 'poster') setPosterUrl(url);
      else setBackdropUrl(url);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setUploadingField(null);
    }
  };

  const { data: existing } = useQuery({
    queryKey: ['content', id],
    enabled: isEdit,
    queryFn: async () => {
      const res = await api.get(`/catalog/${id}`);
      return (res.data?.data ?? res.data) as ContentItem;
    },
  });

  useEffect(() => {
    if (!existing) return;
    setTitle(existing.title);
    setSlug(existing.slug);
    setDescription(existing.description);
    setReleaseYear(existing.releaseYear);
    setDurationMinutes(Math.round((existing.durationSeconds ?? 7200) / 60));
    setMaturityRating(existing.maturityRating);
    setPosterUrl(existing.posterUrl ?? '');
    setBackdropUrl(existing.backdropUrl ?? '');
  }, [existing]);

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        slug:
          slug.trim() ||
          title
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-'),
        synopsis: description.trim(),
        releaseYear: Number(releaseYear),
        durationSeconds: Number(durationMinutes) * 60,
        maturityRating,
        ...(posterUrl.trim() ? { posterUrl: posterUrl.trim() } : {}),
        ...(backdropUrl.trim() ? { backdropUrl: backdropUrl.trim() } : {}),
      };

      if (isEdit) {
        await api.patch(`/catalog/${id}`, payload);
      } else {
        await api.post('/catalog/movies', payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
      navigate('/');
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    mutation.mutate();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">
        {isEdit ? 'Edit Movie' : 'Add Movie'}
      </h1>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Title <span className="text-red-500">*</span>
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
              Slug (optional)
            </label>
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="auto-generated-from-title"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-red-500"
            />
          </div>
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

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Release Year <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min={1900}
              max={2100}
              required
              value={releaseYear}
              onChange={(e) => setReleaseYear(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-red-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Duration (mins) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min={1}
              required
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Poster URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={posterUrl}
                onChange={(e) => setPosterUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-red-500"
              />
              <label className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700">
                {uploadingField === 'poster' ? '...' : 'Upload'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    handleImageUpload(e.target.files?.[0], 'poster')
                  }
                />
              </label>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Backdrop URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={backdropUrl}
                onChange={(e) => setBackdropUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-red-500"
              />
              <label className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700">
                {uploadingField === 'backdrop' ? '...' : 'Upload'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    handleImageUpload(e.target.files?.[0], 'backdrop')
                  }
                />
              </label>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Movie'}
          </button>
        </div>
      </form>
    </div>
  );
}
