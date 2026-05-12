import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GridMetadata } from '../types';

type BrushMode = 'set' | 'raise' | 'lower';

interface RelationCanvasProps {
  metadata: GridMetadata;
  depths: number[];
  currentDepth: number;
  brushMode: BrushMode;
  brushRadius: number;
  sourceImageUrl: string | null;
  overlayOpacity: number;
  onPaintDepth: (row: number, col: number) => void;
}

interface HoverCell {
  row: number;
  col: number;
}

interface MappedImageState {
  url: string;
  width: number;
  height: number;
  pixels: Array<{ r: number; g: number; b: number; a: number }>;
}

const COLOR_STOPS = [
  '#0f172a',
  '#1d4ed8',
  '#0891b2',
  '#10b981',
  '#eab308',
  '#f97316',
  '#ef4444',
  '#f8fafc',
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const hexToRgb = (hex: string) => {
  const value = hex.replace('#', '');
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
};

const colorForDepth = (depth: number, maxDepth: number, alpha = 1) => {
  const t = (depth - 1) / Math.max(1, maxDepth - 1);
  const scaled = t * (COLOR_STOPS.length - 1);
  const lowerIndex = Math.floor(scaled);
  const upperIndex = Math.min(COLOR_STOPS.length - 1, lowerIndex + 1);
  const blend = scaled - lowerIndex;
  const lower = hexToRgb(COLOR_STOPS[lowerIndex]);
  const upper = hexToRgb(COLOR_STOPS[upperIndex]);
  return `rgba(${Math.round(lerp(lower.r, upper.r, blend))}, ${Math.round(lerp(lower.g, upper.g, blend))}, ${Math.round(lerp(lower.b, upper.b, blend))}, ${alpha})`;
};

const parseRgb = (color: string) => {
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!match) {
    return { r: 255, g: 255, b: 255 };
  }
  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
  };
};

const mixRgb = (base: { r: number; g: number; b: number }, overlay: { r: number; g: number; b: number }, amount: number) => ({
  r: Math.round(lerp(base.r, overlay.r, amount)),
  g: Math.round(lerp(base.g, overlay.g, amount)),
  b: Math.round(lerp(base.b, overlay.b, amount)),
});

const scaleRgb = (rgb: { r: number; g: number; b: number }, factor: number) => ({
  r: Math.max(0, Math.min(255, Math.round(rgb.r * factor))),
  g: Math.max(0, Math.min(255, Math.round(rgb.g * factor))),
  b: Math.max(0, Math.min(255, Math.round(rgb.b * factor))),
});

const rgbToCss = (rgb: { r: number; g: number; b: number }, alpha = 1) => `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;

const RelationCanvas: React.FC<RelationCanvasProps> = ({ metadata, depths, currentDepth, brushMode, brushRadius, sourceImageUrl, overlayOpacity, onPaintDepth }) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPainting, setIsPainting] = useState(false);
  const [hoverCell, setHoverCell] = useState<HoverCell | null>(null);
  const [mappedImage, setMappedImage] = useState<MappedImageState | null>(null);

  useEffect(() => {
    const endPaint = () => setIsPainting(false);
    window.addEventListener('mouseup', endPaint);
    window.addEventListener('blur', endPaint);
    return () => {
      window.removeEventListener('mouseup', endPaint);
      window.removeEventListener('blur', endPaint);
    };
  }, []);

  const gridCells = useMemo(() => {
    return Array.from({ length: metadata.width * metadata.height }, (_, index) => {
      const row = Math.floor(index / metadata.width);
      const col = index % metadata.width;
      const depth = depths[index] ?? 1;
      return {
        index,
        row,
        col,
        depth,
      };
    });
  }, [depths, metadata.height, metadata.width]);

  useEffect(() => {
    if (!sourceImageUrl) {
      setMappedImage(null);
      return;
    }

    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled) {
        return;
      }

      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = metadata.width;
      sampleCanvas.height = metadata.height;
      const sampleContext = sampleCanvas.getContext('2d');
      if (!sampleContext) {
        setMappedImage(null);
        return;
      }

      sampleContext.imageSmoothingEnabled = true;
      sampleContext.clearRect(0, 0, metadata.width, metadata.height);
      sampleContext.drawImage(image, 0, 0, metadata.width, metadata.height);
      const imageData = sampleContext.getImageData(0, 0, metadata.width, metadata.height);
      const pixels = Array.from({ length: metadata.width * metadata.height }, (_, index) => {
        const offset = index * 4;
        return {
          r: imageData.data[offset] ?? 0,
          g: imageData.data[offset + 1] ?? 0,
          b: imageData.data[offset + 2] ?? 0,
          a: imageData.data[offset + 3] ?? 255,
        };
      });

      setMappedImage({
        url: sampleCanvas.toDataURL('image/png'),
        width: metadata.width,
        height: metadata.height,
        pixels,
      });
    };
    image.onerror = () => {
      if (!cancelled) {
        setMappedImage(null);
      }
    };
    image.src = sourceImageUrl;

    return () => {
      cancelled = true;
    };
  }, [metadata.height, metadata.width, sourceImageUrl]);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }

    const width = 300;
    const height = 300;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#08111f';
    context.fillRect(0, 0, width, height);

    const tileW = Math.min(8, Math.floor(width / (metadata.width + metadata.height)));
    const tileH = Math.max(3, Math.floor(tileW / 2));
    const heightScale = 3;
    const isoWidth = (metadata.width + metadata.height) * tileW;
    const isoHeight = (metadata.width + metadata.height) * tileH + metadata.maxDepth * heightScale;
    const originX = width / 2;
    const originY = Math.max(24, Math.floor((height - isoHeight) / 2) + metadata.maxDepth * heightScale);

    const sorted = [...gridCells].sort((a, b) => a.row + a.col - (b.row + b.col) || a.col - b.col);

    for (const cell of sorted) {
      const baseX = originX + (cell.col - cell.row) * tileW;
      const baseY = originY + (cell.col + cell.row) * tileH;
      const elevation = cell.depth * heightScale;
      const topY = baseY - elevation;
      const depthColor = parseRgb(colorForDepth(cell.depth, metadata.maxDepth, 1));
      const pixelColor = mappedImage?.pixels[cell.index];
      const textureColor = pixelColor
        ? mixRgb(depthColor, { r: pixelColor.r, g: pixelColor.g, b: pixelColor.b }, overlayOpacity)
        : depthColor;
      const leftColor = scaleRgb(textureColor, 0.72);
      const rightColor = scaleRgb(textureColor, 0.88);
      const outlineColor = rgbToCss(scaleRgb(textureColor, 0.55), 0.7);

      context.beginPath();
      context.moveTo(baseX, topY - tileH);
      context.lineTo(baseX + tileW, topY);
      context.lineTo(baseX, topY + tileH);
      context.lineTo(baseX - tileW, topY);
      context.closePath();
      context.fillStyle = rgbToCss(textureColor);
      context.fill();
      context.strokeStyle = outlineColor;
      context.lineWidth = 0.7;
      context.stroke();

      context.beginPath();
      context.moveTo(baseX - tileW, topY);
      context.lineTo(baseX, topY + tileH);
      context.lineTo(baseX, baseY + tileH);
      context.lineTo(baseX - tileW, baseY);
      context.closePath();
      context.fillStyle = rgbToCss(leftColor);
      context.fill();

      context.beginPath();
      context.moveTo(baseX + tileW, topY);
      context.lineTo(baseX, topY + tileH);
      context.lineTo(baseX, baseY + tileH);
      context.lineTo(baseX + tileW, baseY);
      context.closePath();
      context.fillStyle = rgbToCss(rightColor);
      context.fill();

      if (hoverCell?.row === cell.row && hoverCell.col === cell.col) {
        context.beginPath();
        context.moveTo(baseX, topY - tileH);
        context.lineTo(baseX + tileW, topY);
        context.lineTo(baseX, topY + tileH);
        context.lineTo(baseX - tileW, topY);
        context.closePath();
        context.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        context.lineWidth = 1.6;
        context.stroke();
      }
    }

    context.fillStyle = 'rgba(148, 163, 184, 0.88)';
    context.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    context.textAlign = 'left';
    context.fillText(mappedImage ? 'Preview: textured relief' : 'Preview: depth relief', 12, height - 12);
  }, [gridCells, hoverCell, mappedImage, metadata.height, metadata.maxDepth, metadata.width, overlayOpacity]);

  const brushLabel = brushMode == 'set' ? `Set ${currentDepth}` : brushMode == 'raise' ? '+1' : '-1';

  return (
    <main className="flex-1 min-w-0 bg-[#08111f] flex">
      <div className="flex-1 min-w-0 flex flex-col border-r border-slate-800">
        <div className="px-5 py-4 border-b border-slate-800">
          <div className="text-sm font-semibold text-slate-100">Depth Map</div>
          <div className="text-xs text-slate-400">
            Paint heights directly on a 32 x 32 grid. Current brush: {brushLabel}, radius {brushRadius}.
          </div>
        </div>

        <div className="flex-1 overflow-auto p-5">
          <div className="w-fit mx-auto space-y-3">
            <div className="relative rounded-lg border border-slate-800 bg-slate-950/40 p-[1px] overflow-hidden">
              <div
                className="relative grid gap-[1px] bg-slate-900"
                style={{
                  gridTemplateColumns: `repeat(${metadata.width}, minmax(18px, 20px))`,
                  backgroundImage: mappedImage ? `url(${mappedImage.url})` : undefined,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                  imageRendering: 'pixelated',
                }}
              >
                {gridCells.map((cell) => {
                  const rowDelta = hoverCell ? cell.row - hoverCell.row : 0;
                  const colDelta = hoverCell ? cell.col - hoverCell.col : 0;
                  const inBrushFootprint = hoverCell ? rowDelta * rowDelta + colDelta * colDelta <= brushRadius * brushRadius : false;
                  const isHovered = hoverCell?.row == cell.row && hoverCell?.col == cell.col;
                  return (
                    <button
                      key={`${cell.row}-${cell.col}`}
                      type="button"
                      title={`(${cell.col}, ${cell.row}) depth ${cell.depth}`}
                      className={`aspect-square w-[20px] border-0 p-0 transition ${isHovered ? 'outline outline-2 outline-white outline-offset-0 z-20' : inBrushFootprint ? 'outline outline-1 outline-cyan-200/70 outline-offset-0 z-10' : ''}`}
                      style={{
                        backgroundColor: colorForDepth(cell.depth, metadata.maxDepth, mappedImage ? 1 - overlayOpacity * 0.75 : 1),
                      }}
                      onMouseDown={() => {
                        setIsPainting(true);
                        onPaintDepth(cell.row, cell.col);
                      }}
                      onMouseEnter={() => {
                        setHoverCell({ row: cell.row, col: cell.col });
                        if (isPainting) {
                          onPaintDepth(cell.row, cell.col);
                        }
                      }}
                      onMouseLeave={() => {
                        if (hoverCell?.row == cell.row && hoverCell?.col == cell.col) {
                          setHoverCell(null);
                        }
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <aside className="w-[340px] flex-shrink-0 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-800">
          <div className="text-sm font-semibold text-slate-100">Preview</div>
          <div className="text-xs text-slate-400">
            Reference image and live relief preview for the same depth file.
          </div>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
            {mappedImage ? (
              <img
                src={mappedImage.url}
                alt="Mapped source asset"
                className="block w-full rounded border border-slate-800"
                style={{ imageRendering: 'pixelated' }}
              />
            ) : (
              <div className="text-xs text-slate-500">No source image selected.</div>
            )}
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
            <canvas ref={previewCanvasRef} className="block mx-auto rounded" />
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-xs text-slate-400">
            {hoverCell ? (
              <>
                <div>Pixel: ({hoverCell.col}, {hoverCell.row})</div>
                <div>Depth: {depths[hoverCell.row * metadata.width + hoverCell.col]}</div>
                <div>Brush radius: {brushRadius}</div>
              </>
            ) : (
              <div>Hover a pixel to inspect its depth.</div>
            )}
          </div>
        </div>
      </aside>
    </main>
  );
};

export default RelationCanvas;
