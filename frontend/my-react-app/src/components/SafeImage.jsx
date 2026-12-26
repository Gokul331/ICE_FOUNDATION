import { useState } from 'react';

function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'LevelUp Campus',
  loading = 'lazy',
  fetchPriority,
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0b1f44] via-[#173d82] to-[#2459dc] text-white/90 p-4 text-center ${className}`}
      >
        <img
          src="/favicon-192.png"
          alt="LevelUp Crest"
          loading="lazy"
          decoding="async"
          className="w-12 h-12 mb-2.5 rounded-xl ring-1 ring-amber-400/30 shadow-md object-contain"
        />
        <span className="text-xs font-medium tracking-tight text-white/85 line-clamp-2 max-w-[180px]">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export default SafeImage;
