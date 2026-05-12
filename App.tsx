import React, { useEffect, useMemo, useState } from 'react';
import Sidebar from './components/Sidebar';
import RelationCanvas from './components/RelationCanvas';
import { DraftDocument, GridMetadata } from './types';

type BrushMode = 'set' | 'raise' | 'lower';

interface AssetImageOption {
  name: string;
  path: string;
  relativePath: string;
  group: string;
}

const LOCAL_STORAGE_KEY = 'lumina-asset-editor::depth-map';
const DEFAULT_METADATA: GridMetadata = {
  width: 32,
  height: 32,
  maxDepth: 32,
};
const DEFAULT_DEPTH = 1;
const DEFAULT_BRUSH_RADIUS = 0;

const createDefaultDepths = () => Array.from({ length: DEFAULT_METADATA.width * DEFAULT_METADATA.height }, () => DEFAULT_DEPTH);

const clampDepth = (value: number, maxDepth: number) => Math.max(1, Math.min(maxDepth, Math.floor(value) || 1));
const clampBrushRadius = (value: number) => Math.max(0, Math.min(8, Math.floor(value) || 0));

const normalizeDepths = (depths: unknown): number[] => {
  const input = Array.isArray(depths) ? depths : [];
  return createDefaultDepths().map((fallback, index) => clampDepth(Number(input[index] ?? fallback), DEFAULT_METADATA.maxDepth));
};

const createEmptyDocument = (): DraftDocument => ({
  version: 1,
  metadata: DEFAULT_METADATA,
  depths: createDefaultDepths(),
  updatedAt: new Date().toISOString(),
  sourceImagePath: null,
});

function App() {
  const [currentDepth, setCurrentDepth] = useState(DEFAULT_DEPTH);
  const [brushMode, setBrushMode] = useState<BrushMode>('set');
  const [brushRadius, setBrushRadius] = useState(DEFAULT_BRUSH_RADIUS);
  const [documentState, setDocumentState] = useState<DraftDocument>(createEmptyDocument);
  const [saveStatus, setSaveStatus] = useState('Local draft ready');
  const [assetImages, setAssetImages] = useState<AssetImageOption[]>([]);
  const [overlayOpacity, setOverlayOpacity] = useState(0.35);

  const refreshAssetImages = async () => {
    try {
      const response = await fetch('/__asset/images');
      if (!response.ok) {
        throw new Error(await response.text());
      }
      const payload = await response.json();
      setAssetImages(Array.isArray(payload.images) ? payload.images : []);
    } catch (error) {
      console.warn('[Lumina Asset Editor] Failed to fetch asset images:', error);
    }
  };

  useEffect(() => {
    try {
      const rawDraft = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft) as Partial<DraftDocument>;
        setDocumentState({
          version: 1,
          metadata: DEFAULT_METADATA,
          depths: normalizeDepths(parsed.depths),
          updatedAt: typeof parsed.updatedAt == 'string' ? parsed.updatedAt : new Date().toISOString(),
          sourceImagePath: typeof parsed.sourceImagePath == 'string' ? parsed.sourceImagePath : null,
        });
        setSaveStatus('Recovered local draft');
      }
    } catch {
      setSaveStatus('Ignored invalid local draft');
    }
    void refreshAssetImages();
  }, []);

  useEffect(() => {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(documentState));
    setSaveStatus(`Autosaved locally at ${new Date(documentState.updatedAt).toLocaleTimeString()}`);
  }, [documentState]);

  const stats = useMemo(() => {
    let minDepth = Number.POSITIVE_INFINITY;
    let maxDepth = Number.NEGATIVE_INFINITY;
    let total = 0;
    for (const depth of documentState.depths) {
      minDepth = Math.min(minDepth, depth);
      maxDepth = Math.max(maxDepth, depth);
      total += depth;
    }
    return {
      minDepth,
      maxDepth,
      averageDepth: total / documentState.depths.length,
    };
  }, [documentState.depths]);

  const sourceImageUrl = useMemo(() => {
    if (!documentState.sourceImagePath) {
      return null;
    }
    return `/__asset/image?path=${encodeURIComponent(documentState.sourceImagePath)}`;
  }, [documentState.sourceImagePath]);

  const updateDocument = (partial: Partial<DraftDocument>) => {
    setDocumentState((previous) => ({
      ...previous,
      ...partial,
      metadata: DEFAULT_METADATA,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handlePaintDepth = (row: number, col: number) => {
    const next = [...documentState.depths];
    let changed = false;

    for (let rowOffset = -brushRadius; rowOffset <= brushRadius; rowOffset += 1) {
      for (let colOffset = -brushRadius; colOffset <= brushRadius; colOffset += 1) {
        if (rowOffset * rowOffset + colOffset * colOffset > brushRadius * brushRadius) {
          continue;
        }
        const targetRow = row + rowOffset;
        const targetCol = col + colOffset;
        if (targetRow < 0 || targetRow >= DEFAULT_METADATA.height || targetCol < 0 || targetCol >= DEFAULT_METADATA.width) {
          continue;
        }
        const index = targetRow * DEFAULT_METADATA.width + targetCol;
        const previousDepth = next[index];
        const targetDepth =
          brushMode == 'set'
            ? clampDepth(currentDepth, DEFAULT_METADATA.maxDepth)
            : brushMode == 'raise'
              ? clampDepth(previousDepth + 1, DEFAULT_METADATA.maxDepth)
              : clampDepth(previousDepth - 1, DEFAULT_METADATA.maxDepth);
        if (previousDepth != targetDepth) {
          next[index] = targetDepth;
          changed = true;
        }
      }
    }

    if (!changed) {
      return;
    }
    updateDocument({ depths: next });
  };

  const handleResetAll = () => {
    updateDocument({ depths: createDefaultDepths() });
  };

  const handleFillCurrentDepth = () => {
    updateDocument({ depths: documentState.depths.map(() => currentDepth) });
  };

  const handleImportDepthFile = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as Partial<DraftDocument>;
      updateDocument({
        depths: normalizeDepths(parsed.depths),
        sourceImagePath: typeof parsed.sourceImagePath == 'string' ? parsed.sourceImagePath : null,
      });
      setSaveStatus(`Imported ${file.name}`);
    } catch (error) {
      console.warn('[Lumina Asset Editor] Failed to import depth file:', error);
      setSaveStatus(`Failed to import ${file.name}`);
    }
  };

  const handleExportDepthFile = () => {
    const payload: DraftDocument = {
      version: 1,
      metadata: DEFAULT_METADATA,
      depths: documentState.depths,
      updatedAt: new Date().toISOString(),
      sourceImagePath: documentState.sourceImagePath,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'depth-map.depth.json';
    anchor.click();
    URL.revokeObjectURL(url);
    setSaveStatus('Exported depth-map.depth.json');
  };

  const handleSelectSourceImage = (path: string | null) => {
    updateDocument({ sourceImagePath: path });
  };

  return (
    <div className="h-screen bg-[#08111f] text-slate-100 flex">
      <Sidebar
        metadata={documentState.metadata}
        currentDepth={currentDepth}
        brushMode={brushMode}
        brushRadius={brushRadius}
        stats={stats}
        saveStatus={saveStatus}
        assetImages={assetImages}
        selectedSourceImagePath={documentState.sourceImagePath}
        overlayOpacity={overlayOpacity}
        onSetCurrentDepth={(value) => setCurrentDepth(clampDepth(value, DEFAULT_METADATA.maxDepth))}
        onSetBrushMode={setBrushMode}
        onSetBrushRadius={(value) => setBrushRadius(clampBrushRadius(value))}
        onResetAll={handleResetAll}
        onFillCurrentDepth={handleFillCurrentDepth}
        onImportDepthFile={handleImportDepthFile}
        onExportDepthFile={handleExportDepthFile}
        onSelectSourceImage={handleSelectSourceImage}
        onSetOverlayOpacity={setOverlayOpacity}
        onRefreshAssets={() => void refreshAssetImages()}
      />
      <RelationCanvas
        metadata={documentState.metadata}
        depths={documentState.depths}
        currentDepth={currentDepth}
        brushMode={brushMode}
        brushRadius={brushRadius}
        sourceImageUrl={sourceImageUrl}
        overlayOpacity={overlayOpacity}
        onPaintDepth={handlePaintDepth}
      />
    </div>
  );
}

export default App;
