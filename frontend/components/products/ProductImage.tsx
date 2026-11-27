"use client";

import * as React from "react";
import { Tag } from "lucide-react";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  brand?: string;
  modelNumber?: string;
  className?: string;
  imgClassName?: string;
  compact?: boolean;
}

/**
 * Renders a product image (supporting both local /images/* assets and remote CDN URLs)
 * with automatic fallback to a clean branded placeholder if no image exists or loading fails.
 */
export function ProductImage({
  src,
  alt,
  brand,
  modelNumber,
  className = "",
  imgClassName = "",
  compact = false,
}: ProductImageProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const failed = Boolean(src && failedSrc === src);

  if (src && !failed) {
    return (
      <div
        className={`flex items-center justify-center overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800/80 ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className={`h-full w-full object-contain ${imgClassName}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-slate-100 to-slate-50 dark:from-slate-800/80 dark:to-slate-900 ${className}`}
    >
      <div className="text-center px-2">
        <Tag
          className={`mx-auto text-[#2563EB]/70 ${compact ? "h-4 w-4" : "h-7 w-7"}`}
        />
        {!compact && brand && (
          <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {brand}
          </p>
        )}
        {!compact && modelNumber && (
          <p className="mt-0.5 font-mono text-[11px] text-slate-400">{modelNumber}</p>
        )}
      </div>
    </div>
  );
}
