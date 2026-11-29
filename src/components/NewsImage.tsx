import { useState } from 'react';
import { Newspaper } from 'lucide-react';

interface NewsImageProps {
  src?: string;
  alt: string;
  aspectClass?: string;
  className?: string;
  priority?: boolean;
  fit?: 'cover' | 'contain';
}

export function NewsImage({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  className = '',
  priority = false,
  fit = 'cover',
}: NewsImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative w-full ${aspectClass} overflow-hidden bg-[#EFEEE9] border border-[#E5E5E0] flex flex-col items-center justify-center p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Newspaper className="w-7 h-7 text-[#8A8880] mb-2" strokeWidth={1.5} />
        <span className="font-serif text-sm text-[#57554E] line-clamp-2 max-w-[24ch]">
          {alt}
        </span>
      </div>
    );
  }

  const isUploadedVerticalGraphic = src.startsWith('/assets/aistudio/');
  const imgFitClass =
    fit === 'contain'
      ? 'object-contain bg-slate-100 dark:bg-slate-900'
      : isUploadedVerticalGraphic
      ? 'object-cover object-top'
      : 'object-cover object-center';

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden ${
        fit === 'contain' ? 'bg-slate-100 dark:bg-slate-900' : 'bg-[#EFEEE9]'
      } ${className}`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}
        className={`w-full h-full ${imgFitClass} transition-transform duration-300 ease-out group-hover:scale-[1.02]`}
      />
    </div>
  );
}
