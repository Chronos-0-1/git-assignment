import { imageSize } from "image-size";

export interface ImageMeta {
  width?: number;
  height?: number;
}

export function getImageMeta(buffer: Buffer): ImageMeta {
  try {
    const parsed = imageSize(buffer);
    return {
      width: parsed.width,
      height: parsed.height,
    };
  } catch {
    return {};
  }
}
