interface StatusBadgeProps {
  status: string;
}

const STATUS_STYLES: Record<string, string> = {
  PUBLISHED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  READY: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  DRAFT: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  PROCESSING: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  UPLOADING: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  ARCHIVED: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
  FAILED: 'bg-red-500/15 text-red-400 border-red-500/30',
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const style =
    STATUS_STYLES[status] ?? 'bg-zinc-800 text-zinc-300 border-zinc-700';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      {status}
    </span>
  );
}
