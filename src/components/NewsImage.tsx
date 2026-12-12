import { useEffect, useState } from 'react';
import { Newspaper } from 'lucide-react';

interface NewsImageProps {
  src?: string;
  alt: string;
  aspectClass?: string;
  className?: string;
  priority?: boolean;
  fit?: 'cover' | 'contain';
  focalPoint?: string;
  width?: number;
  height?: number;
}

export function NewsImage({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  className = '',
  priority = false,
  fit = 'cover',
  focalPoint,
  width = 1200,
  height = 675,
}: NewsImageProps) {
  const [failed, setFailed] = useState(false);

  // Reset failed state whenever `src` changes so updated/replaced photos always render immediately
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`relative w-full ${aspectClass} overflow-hidden bg-[#EFEEE9] dark:bg-slate-800 border border-[#E5E5E0] dark:border-slate-700 flex flex-col items-center justify-center p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Newspaper className="w-7 h-7 text-[#8A8880] dark:text-slate-400 mb-2" strokeWidth={1.5} />
        <span className="font-serif text-sm text-[#57554E] dark:text-slate-300 line-clamp-2 max-w-[24ch]">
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
        fit === 'contain' ? 'bg-slate-100 dark:bg-slate-900' : 'bg-[#EFEEE9] dark:bg-slate-800'
      } ${className}`}
    >
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        style={focalPoint && fit === 'cover' ? { objectPosition: focalPoint } : undefined}
        onError={() => setFailed(true)}
        className={`w-full h-full ${imgFitClass} transition-transform duration-300 ease-out group-hover:scale-[1.02]`}
      />
    </div>
  );
}
