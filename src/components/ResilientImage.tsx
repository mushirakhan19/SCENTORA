import { useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackSubtitle?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'SCENTORA',
  fallbackSubtitle = 'Temporary mood frame',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-mist p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="font-serif text-3xl tracking-[0.12em] text-forest">
          {fallbackTitle}
        </span>
        <span className="mt-2 text-xs text-muted">{fallbackSubtitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
