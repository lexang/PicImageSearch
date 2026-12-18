/** 浏览器端图片预压缩工具：减少免费后端上传带宽与上游超时概率。 */

export interface PreparedImage {
  file: File;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  wasCompressed: boolean;
}

const MAX_EDGE = 1280;
const TARGET_MAX_BYTES = 450 * 1024;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function prepareImageForUpload(inputFile: File): Promise<PreparedImage> {
  const previewUrl = URL.createObjectURL(inputFile);

  // GIF 动图直接保留首帧压缩或原样上传（体积小则直传）
  if (inputFile.type === "image/gif" && inputFile.size <= TARGET_MAX_BYTES) {
    return {
      file: inputFile,
      previewUrl,
      originalBytes: inputFile.size,
      compressedBytes: inputFile.size,
      width: 0,
      height: 0,
      wasCompressed: false,
    };
  }

  const bitmap = await loadImageElement(previewUrl);
  const srcWidth = bitmap.naturalWidth || bitmap.width;
  const srcHeight = bitmap.naturalHeight || bitmap.height;

  const scale = Math.min(1, MAX_EDGE / Math.max(srcWidth, srcHeight, 1));
  const dstWidth = Math.max(1, Math.round(srcWidth * scale));
  const dstHeight = Math.max(1, Math.round(srcHeight * scale));

  // 小图且尺寸不大时直接原图上传
  if (scale === 1 && inputFile.size <= TARGET_MAX_BYTES) {
    return {
      file: inputFile,
      previewUrl,
      originalBytes: inputFile.size,
      compressedBytes: inputFile.size,
      width: srcWidth,
      height: srcHeight,
      wasCompressed: false,
    };
  }

  const canvas = document.createElement("canvas");
  canvas.width = dstWidth;
  canvas.height = dstHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return {
      file: inputFile,
      previewUrl,
      originalBytes: inputFile.size,
      compressedBytes: inputFile.size,
      width: srcWidth,
      height: srcHeight,
      wasCompressed: false,
    };
  }

  // 填充白底，避免透明 PNG 转 JPEG 变黑底
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, dstWidth, dstHeight);
  ctx.drawImage(bitmap, 0, 0, dstWidth, dstHeight);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.84)
  );

  if (!blob || (blob.size >= inputFile.size && scale === 1)) {
    return {
      file: inputFile,
      previewUrl,
      originalBytes: inputFile.size,
      compressedBytes: inputFile.size,
      width: srcWidth,
      height: srcHeight,
      wasCompressed: false,
    };
  }

  const baseName = inputFile.name.replace(/\.[^.]+$/, "") || "upload";
  const compressedFile = new File([blob], `${baseName}.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now(),
  });

  return {
    file: compressedFile,
    previewUrl,
    originalBytes: inputFile.size,
    compressedBytes: compressedFile.size,
    width: dstWidth,
    height: dstHeight,
    wasCompressed: true,
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("无法读取该图片，请更换 JPG、PNG 或 WebP 图片。"));
    img.src = src;
  });
}
