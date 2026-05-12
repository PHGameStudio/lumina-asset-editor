import React, { useRef } from 'react';
import { FolderSync, Import, Layers3, PaintBucket, RotateCcw, Save, SquareStack, Upload } from 'lucide-react';
import { GridMetadata } from '../types';

type BrushMode = 'set' | 'raise' | 'lower';

interface AssetImageOption {
  name: string;
  path: string;
  relativePath: string;
  group: string;
}

interface SidebarProps {
  metadata: GridMetadata;
  currentDepth: number;
  brushMode: BrushMode;
  brushRadius: number;
  stats: {
    minDepth: number;
    maxDepth: number;
    averageDepth: number;
  };
  saveStatus: string;
  assetImages: AssetImageOption[];
  selectedSourceImagePath: string | null;
  overlayOpacity: number;
  onSetCurrentDepth: (value: number) => void;
  onSetBrushMode: (mode: BrushMode) => void;
  onSetBrushRadius: (value: number) => void;
  onResetAll: () => void;
  onFillCurrentDepth: () => void;
  onImportDepthFile: (file: File) => void;
  onExportDepthFile: () => void;
  onSelectSourceImage: (path: string | null) => void;
  onSetOverlayOpacity: (value: number) => void;
  onRefreshAssets: () => void;
}

const QUICK_DEPTHS = [1, 4, 8, 12, 16, 24, 32];
const QUICK_RADII = [0, 1, 2, 3, 4, 6, 8];
const BRUSH_MODES: Array<{ mode: BrushMode; label: string; description: string }> = [
  { mode: 'set', label: 'Set', description: 'Paint exact target depth.' },
  { mode: 'raise', label: '+1', description: 'Raise each painted pixel by one.' },
  { mode: 'lower', label: '-1', description: 'Lower each painted pixel by one.' },
];

const Sidebar: React.FC<SidebarProps> = ({
  metadata,
  currentDepth,
  brushMode,
  brushRadius,
  stats,
  saveStatus,
  assetImages,
  selectedSourceImagePath,
  overlayOpacity,
  onSetCurrentDepth,
  onSetBrushMode,
  onSetBrushRadius,
  onResetAll,
  onFillCurrentDepth,
  onImportDepthFile,
  onExportDepthFile,
  onSelectSourceImage,
  onSetOverlayOpacity,
  onRefreshAssets,
}) => {
  const importInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <aside className="w-[340px] border-r border-slate-800 bg-[#0d1728] flex flex-col overflow-y-auto">
      <div className="px-5 py-4 border-b border-slate-800">
        <div className="text-cyan-300 text-base font-semibold">Lumina Asset Editor</div>
        <p className="mt-2 text-xs text-slate-400">
          Edit one 32 x 32 depth file, export it as a small JSON sidecar, and trace directly from images in the local asset folders.
        </p>
      </div>

      <div className="px-5 py-4 border-b border-slate-800 space-y-4">
        <div>
          <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Brush Mode</div>
          <div className="grid grid-cols-3 gap-2">
            {BRUSH_MODES.map((entry) => (
              <button
                key={entry.mode}
                type="button"
                onClick={() => onSetBrushMode(entry.mode)}
                className={`rounded-lg border px-2 py-2 text-xs transition ${
                  brushMode == entry.mode
                    ? 'border-cyan-400 bg-cyan-400/10 text-cyan-100'
                    : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500'
                }`}
                title={entry.description}
              >
                {entry.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            {BRUSH_MODES.find((entry) => entry.mode == brushMode)?.description}
          </p>
        </div>

        <div>
          <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Brush Radius</div>
          <div className="rounded-lg border border-slate-700 bg-slate-950/60 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Current radius</span>
              <span className="font-medium text-cyan-100">{brushRadius}</span>
            </div>
            <input
              type="range"
              min={0}
              max={8}
              step={1}
              value={brushRadius}
              onChange={(event) => onSetBrushRadius(Number(event.target.value))}
              className="mt-3 w-full accent-cyan-400"
            />
            <div className="mt-3 grid grid-cols-4 gap-2">
              {QUICK_RADII.map((radius) => (
                <button
                  key={radius}
                  type="button"
                  onClick={() => onSetBrushRadius(radius)}
                  className={`rounded-lg border px-2 py-2 text-xs transition ${
                    brushRadius == radius
                      ? 'border-cyan-400 bg-cyan-400/10 text-cyan-100'
                      : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {radius}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Depth Brush</div>
          <div className="rounded-lg border border-slate-700 bg-slate-950/60 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Current depth</span>
              <span className="font-medium text-cyan-100">{currentDepth}</span>
            </div>
            <input
              type="range"
              min={1}
              max={metadata.maxDepth}
              step={1}
              value={currentDepth}
              onChange={(event) => onSetCurrentDepth(Number(event.target.value))}
              className="mt-3 w-full accent-cyan-400"
              disabled={brushMode != 'set'}
            />
            <input
              type="number"
              min={1}
              max={metadata.maxDepth}
              value={currentDepth}
              onChange={(event) => onSetCurrentDepth(Number(event.target.value))}
              className="mt-3 w-full bg-slate-900/60 border border-slate-700 rounded p-2 text-xs text-white outline-none focus:border-cyan-400 disabled:opacity-50"
              disabled={brushMode != 'set'}
            />
          </div>
        </div>

        <div>
          <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Quick Depths</div>
          <div className="grid grid-cols-4 gap-2">
            {QUICK_DEPTHS.map((depth) => (
              <button
                key={depth}
                type="button"
                onClick={() => onSetCurrentDepth(depth)}
                disabled={brushMode != 'set'}
                className={`rounded-lg border px-2 py-2 text-xs transition disabled:opacity-50 ${
                  currentDepth == depth && brushMode == 'set'
                    ? 'border-cyan-400 bg-cyan-400/10 text-cyan-100'
                    : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500'
                }`}
              >
                {depth}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="px-5 py-4 border-b border-slate-800 space-y-3">
        <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Depth File</div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 hover:border-slate-500 transition flex items-center justify-center gap-2"
          >
            <Import size={14} />
            Import
          </button>
          <button
            type="button"
            onClick={onExportDepthFile}
            className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 hover:border-slate-500 transition flex items-center justify-center gap-2"
          >
            <Upload size={14} />
            Export
          </button>
        </div>
        <input
          ref={importInputRef}
          type="file"
          accept=".json,.depth.json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              onImportDepthFile(file);
            }
            event.currentTarget.value = '';
          }}
        />
      </div>

      <div className="px-5 py-4 border-b border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Source Asset</div>
          <button
            type="button"
            onClick={onRefreshAssets}
            className="text-slate-400 hover:text-cyan-300 transition"
            title="Refresh asset list"
          >
            <FolderSync size={14} />
          </button>
        </div>
        <select
          value={selectedSourceImagePath ?? ''}
          onChange={(event) => onSelectSourceImage(event.target.value || null)}
          className="w-full bg-slate-900/60 border border-slate-700 rounded p-2 text-xs text-white outline-none focus:border-cyan-400"
        >
          <option value="">No reference image</option>
          {assetImages.map((image) => (
            <option key={image.path} value={image.path}>
              [{image.group}] {image.relativePath}
            </option>
          ))}
        </select>
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Overlay opacity</span>
            <span>{Math.round(overlayOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(overlayOpacity * 100)}
            onChange={(event) => onSetOverlayOpacity(Number(event.target.value) / 100)}
            className="w-full accent-cyan-400"
          />
        </div>
      </div>

      <div className="px-5 py-4 border-b border-slate-800 space-y-2 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-slate-400">Canvas</span>
          <span className="font-medium text-slate-100">{metadata.width} x {metadata.height}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-400">Min / Max</span>
          <span className="font-medium text-slate-100">{stats.minDepth} / {stats.maxDepth}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-400">Average</span>
          <span className="font-medium text-slate-100">{stats.averageDepth.toFixed(2)}</span>
        </div>
        <div className="flex items-center gap-2 pt-2 text-xs text-slate-500">
          <Save size={14} />
          <span>{saveStatus}</span>
        </div>
      </div>

      <div className="px-5 py-4 space-y-3">
        <button
          type="button"
          onClick={onFillCurrentDepth}
          disabled={brushMode != 'set'}
          className="w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 hover:border-slate-500 transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <PaintBucket size={14} />
          Fill With Current Depth
        </button>
        <button
          type="button"
          onClick={onResetAll}
          className="w-full rounded-lg border border-rose-900/60 bg-rose-950/40 px-3 py-2 text-sm text-rose-200 hover:border-rose-700 transition flex items-center justify-center gap-2"
        >
          <RotateCcw size={14} />
          Reset To Depth 1
        </button>
        <div className="rounded-lg border border-slate-700 bg-slate-950/50 p-3 text-xs text-slate-400 space-y-1">
          <div className="flex items-center gap-2 text-slate-200 mb-2">
            <SquareStack size={14} />
            <span>Editing model</span>
          </div>
          <div>Click to paint one pixel.</div>
          <div>Drag to paint continuously.</div>
          <div>Brush radius applies a circular footprint on the grid.</div>
          <div>`Set` paints an exact value, `+1` and `-1` sculpt relative height.</div>
          <div>Reference image and relief preview update live.</div>
          <div>Exported file keeps the selected source image path.</div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-slate-950/50 p-3 text-xs text-slate-500 flex items-start gap-2">
          <Layers3 size={14} className="mt-0.5 text-slate-400" />
          <span>{assetImages.length} local asset images available for import as tracing references.</span>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
