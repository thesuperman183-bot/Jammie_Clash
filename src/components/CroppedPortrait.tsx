import React, { useEffect, useRef, useState } from 'react';

interface CroppedPortraitProps {
  src: string;
  crop: { sx: number; sy: number; sw: number; sh: number };
  alt: string;
  className?: string;
}

/**
 * Extracts a crisp cropped portrait directly from the uploaded reference PNGs
 * so the HUD and Power Cards preserve the exact hand-crafted character artwork.
 */
export const CroppedPortrait: React.FC<CroppedPortraitProps> = ({
  src,
  crop,
  alt,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active || !canvasRef.current) return;
      const canvas = canvasRef.current;
      canvas.width = crop.sw;
      canvas.height = crop.sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        img,
        crop.sx,
        crop.sy,
        crop.sw,
        crop.sh,
        0,
        0,
        canvas.width,
        canvas.height
      );
      setLoaded(true);
    };
    img.src = src;
    return () => {
      active = false;
    };
  }, [src, crop.sx, crop.sy, crop.sw, crop.sh]);

  return (
    <div className={`relative overflow-hidden bg-[#8D1626] ${className}`}>
      <canvas
        ref={canvasRef}
        aria-label={alt}
        role="img"
        className={`w-full h-full object-cover transition-opacity duration-150 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center text-xs font-display text-[#FFF5EB]/80">
          {alt.slice(0, 2).toUpperCase()}
        </div>
      )}
    </div>
  );
};
