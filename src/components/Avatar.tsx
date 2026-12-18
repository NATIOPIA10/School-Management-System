import React, { useEffect, useState } from 'react';

const SAFE_AVATAR_SRC_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export function getInitials(name: string): string {
  const cleaned = name.replace(/^(Dr\.|Prof\.|Ato|W\/ro|W\/t)\s+/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function isSafeAvatarSrc(src: string | null | undefined): src is string {
  return typeof src === 'string' && SAFE_AVATAR_SRC_RE.test(src.trim());
}

interface AvatarProps {
  src?: string | null;
  name: string;
  className?: string;
  alt?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  className = 'h-9 w-9 rounded-xl bg-emerald-700 text-xs font-semibold text-white',
  alt,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  if (!imgFailed && isSafeAvatarSrc(src)) {
    return (
      <img
        src={src}
        alt={alt ?? `${name} profile picture`}
        onError={() => setImgFailed(true)}
        className={`shrink-0 object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center font-display select-none ${className}`}
      aria-label={alt ?? `${name} avatar`}
    >
      {getInitials(name)}
    </div>
  );
};
