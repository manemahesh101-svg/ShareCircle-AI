import { useState } from 'react';
import { PackageOpen } from 'lucide-react';
import Button from './Button';

export default function EmptyState({
  icon: Icon = PackageOpen,
  image,
  imageAlt = 'No results illustration',
  title = 'Nothing here yet',
  description = 'There are no items to display right now.',
  actionLabel,
  onAction,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-2xs">
      {image && !imgFailed ? (
        <img
          src={image}
          alt={imageAlt}
          onError={() => setImgFailed(true)}
          className="mb-5 h-36 w-auto max-w-[220px] object-contain rounded-xl"
        />
      ) : (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
          <Icon className="h-7 w-7" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-lg font-bold text-slate-900">{title}</h3>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-slate-500">{description}</p>
      {actionLabel && onAction ? (
        <Button className="mt-6" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
