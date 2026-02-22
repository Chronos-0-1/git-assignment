import type React from "react";
import { useEffect, useMemo, useState } from "react";
import {
  acquireAssetBlobUrl,
  releaseAssetBlobUrl,
} from "../offline/offlineStore";
import { imageSrcSetForSizes, imageUrlForSize } from "../lib/imageUrl";

const TRANSPARENT_PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=";

export interface SmartImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "loading" | "decoding"> {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  aspectRatio?: number | string;
  priority?: boolean;
  sizes?: string;
  preferOffline?: boolean;
}

function resolveAspectRatio(input: number | string | undefined) {
  if (typeof input === "number" && Number.isFinite(input) && input > 0) {
    return String(input);
  }
  if (typeof input === "string" && input.trim().length > 0) {
    return input.trim();
  }
  return undefined;
}

export function SmartImage({
  src,
  alt,
  width,
  height,
  aspectRatio,
  priority = false,
  sizes,
  className,
  style,
  fetchPriority,
  preferOffline = false,
  onError,
  srcSet,
  ...rest
}: SmartImageProps) {
  const [fallbackMode, setFallbackMode] = useState<"auto" | "original" | "blank">("auto");
  const [offlineObjectUrl, setOfflineObjectUrl] = useState<string | null>(null);
  const computedAspectRatio = useMemo(() => {
    if (width && height && width > 0 && height > 0) {
      return `${width} / ${height}`;
    }
    return resolveAspectRatio(aspectRatio);
  }, [aspectRatio, height, width]);
  const networkSrc = useMemo(() => {
    if (preferOffline) {
      return src;
    }
    return imageUrlForSize(src, { width });
  }, [preferOffline, src, width]);
  const computedSrcSet = useMemo(() => {
    if (preferOffline || srcSet) {
      return srcSet;
    }
    return imageSrcSetForSizes(src);
  }, [preferOffline, src, srcSet]);
  const resolvedSrc = useMemo(() => {
    if (fallbackMode === "blank") {
      return TRANSPARENT_PIXEL;
    }
    if (fallbackMode === "original") {
      return src;
    }
    return offlineObjectUrl ?? networkSrc;
  }, [fallbackMode, networkSrc, offlineObjectUrl, src]);

  useEffect(() => {
    setFallbackMode("auto");
  }, [networkSrc, src]);

  useEffect(() => {
    if (!preferOffline || !src || typeof window === "undefined") {
      setOfflineObjectUrl(null);
      return;
    }

    let disposed = false;
    let acquired = false;

    void acquireAssetBlobUrl(src)
      .then((value) => {
        if (disposed) {
          if (value) {
            releaseAssetBlobUrl(src);
          }
          return;
        }

        if (value) {
          acquired = true;
          setOfflineObjectUrl(value);
        } else {
          setOfflineObjectUrl(null);
        }
      })
      .catch(() => {
        setOfflineObjectUrl(null);
      });

    return () => {
      disposed = true;
      if (acquired) {
        releaseAssetBlobUrl(src);
      }
    };
  }, [preferOffline, src]);

  return (
    <img
      {...rest}
      src={resolvedSrc}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      srcSet={computedSrcSet}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={fetchPriority ?? (priority ? "high" : "low")}
      className={className}
      style={{
        aspectRatio: computedAspectRatio,
        ...style,
      }}
      onError={(event) => {
        setFallbackMode((prev) => {
          if (prev === "blank") {
            return prev;
          }

          if (prev === "auto") {
            const primary = offlineObjectUrl ?? networkSrc;
            if (primary !== src) {
              return "original";
            }
          }

          return "blank";
        });

        onError?.(event);
      }}
    />
  );
}
