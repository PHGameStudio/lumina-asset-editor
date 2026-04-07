
import React, { useState, useCallback, useEffect } from 'react';
import { Entity, LevelData, LevelMetadata, ToolType, WallSegment, WireEntity, LayerVisibility } from './types';
import GridCanvas from './components/GridCanvas';
import Sidebar from './components/Sidebar';
import NarrativePanel from './components/NarrativePanel';
import { generateKDL, parseKDL } from './services/kdlService';
import { autoGenerateFloorsFromPlayer } from './services/autoFloorService';

const DEFAULT_METADATA: LevelMetadata = {
  name: 'new_level',
  width: 20,
  height: 20,
};

function App() {
  const [resetKey, setResetKey] = useState(0);
  const [openedLevelPath, setOpenedLevelPath] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [levelData, setLevelData] = useState<LevelData>({
    metadata: { ...DEFAULT_METADATA },
    walls: [],
    wires: [],
    entities: []
  });

  // Optional: auto-load a level on startup via URL query param (?level=...)
  // - "1.1.kdl" or "res://levels/1.1.kdl" (mapped by Vite middleware)
  // - "/abs/path/to/file.kdl" (only allowed if within configured levels dir)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const levelParam = params.get('level');
    if (!levelParam) return;

    setOpenedLevelPath(levelParam);

    (async () => {
      try {
        const res = await fetch(`/__level?path=${encodeURIComponent(levelParam)}`);
        if (!res.ok) {
          console.warn(`[Lumina] Failed to load level (${res.status}): ${await res.text()}`);
          return;
        }
        const content = await res.text();
        const importedData = parseKDL(content);
        // If metadata name is generic, set it from filename for nicer export default.
        if (importedData.metadata?.name === 'imported_level') {
          const file = levelParam.split(/[\\/]/).pop() || levelParam;
          importedData.metadata.name = file.replace(/\.kdl$/i, '');
        }
        setLevelData(importedData);
        setResetKey(prev => prev + 1);
      } catch (err) {
        console.warn('[Lumina] Failed to auto-load level:', err);
      }
    })();
  }, []);

  const [tool, setTool] = useState<ToolType>('select');
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [layers, setLayers] = useState<LayerVisibility>({
    walls: true,
    circuits: true,
    entities: true,
    grid: true,
  });
  const [narrativePackages, setNarrativePackages] = useState<string[]>([]);
  const [selectedNarrativePackageId, setSelectedNarrativePackageId] = useState('');
  const [narrativeContent, setNarrativeContent] = useState('');
  const [narrativeAffect, setNarrativeAffect] = useState('');
  const [narrativeStatus, setNarrativeStatus] = useState('');
  const [isNarrativeLoading, setIsNarrativeLoading] = useState(false);
  const [isNarrativeCreating, setIsNarrativeCreating] = useState(false);
  const [deletingNarrativePackageId, setDeletingNarrativePackageId] = useState('');
  const [isNarrativePanelOpen, setIsNarrativePanelOpen] = useState(false);

  const formatNarrativeError = useCallback((err: any, fallback: string) => {
    const message = err?.message || fallback;
    return message === 'Failed to fetch'
      ? 'Failed to fetch local Narrative API. Restart `npm run dev` or `npm run preview`.'
      : message;
  }, []);

  const refreshNarrativePackages = useCallback(async () => {
    try {
      const res = await fetch('/__narrative/list');
      const data = await res.json().catch(() => ({} as any));
      if (!res.ok) {
        throw new Error(data?.error || `Failed to load packages (${res.status})`);
      }
      setNarrativePackages(Array.isArray(data?.packageIds) ? data.packageIds : []);
    } catch (err: any) {
      setNarrativeStatus(formatNarrativeError(err, 'Failed to load narrative packages'));
    }
  }, [formatNarrativeError]);

  const handleSelectNarrativePackage = useCallback(async (packageId: string) => {
    if (!packageId.trim()) {
      setSelectedNarrativePackageId('');
      setNarrativeContent('');
      setNarrativeAffect('');
      setNarrativeStatus('');
      return;
    }

    setIsNarrativeLoading(true);
    setNarrativeStatus('');
    try {
      const res = await fetch(`/__narrative?package=${encodeURIComponent(packageId)}`);
      const data = await res.json().catch(() => ({} as any));
      if (!res.ok) {
        throw new Error(data?.error || `Failed to load package (${res.status})`);
      }

      setSelectedNarrativePackageId(data?.packageId || packageId);
      setNarrativeContent(typeof data?.content === 'string' ? data.content : '');
      setNarrativeAffect(typeof data?.affect === 'string' ? data.affect : '');
      setNarrativeStatus(`Loaded package: ${data?.packageId || packageId}`);
    } catch (err: any) {
      setNarrativeStatus(formatNarrativeError(err, 'Failed to load package'));
    } finally {
      setIsNarrativeLoading(false);
    }
  }, [formatNarrativeError]);

  const handleCreateNarrativePackage = useCallback(async (requestedPackageId: string) => {
    const packageId = requestedPackageId.trim();
    if (!packageId) {
      setNarrativeStatus('Package name is required');
      return false;
    }

    if (narrativePackages.includes(packageId)) {
      setNarrativeStatus(`Package already exists: ${packageId}`);
      return false;
    }

    setIsNarrativeCreating(true);
    setNarrativeStatus('');
    try {
      const res = await fetch('/__narrative/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageId,
          content: '',
          affect: '',
        }),
      });
      const data = await res.json().catch(() => ({} as any));
      if (!res.ok) {
        throw new Error(data?.error || `Failed to create package (${res.status})`);
      }

      const createdPackageId = data?.packageId || packageId;
      setSelectedNarrativePackageId(createdPackageId);
      setNarrativeContent('');
      setNarrativeAffect('');
      await refreshNarrativePackages();
      setNarrativeStatus(`Created package: ${createdPackageId}`);
      return true;
    } catch (err: any) {
      setNarrativeStatus(formatNarrativeError(err, 'Failed to create package'));
      return false;
    } finally {
      setIsNarrativeCreating(false);
    }
  }, [formatNarrativeError, narrativePackages, refreshNarrativePackages]);

  const handleDeleteNarrativePackage = useCallback(async (packageId: string) => {
    const trimmedPackageId = packageId.trim();
    if (!trimmedPackageId) {
      return false;
    }

    if (!window.confirm(`Delete narrative package "${trimmedPackageId}"?`)) {
      return false;
    }

    setDeletingNarrativePackageId(trimmedPackageId);
    setNarrativeStatus('');
    try {
      const res = await fetch('/__narrative/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageId: trimmedPackageId }),
      });
      const data = await res.json().catch(() => ({} as any));
      if (!res.ok) {
        throw new Error(data?.error || `Failed to delete package (${res.status})`);
      }

      if (selectedNarrativePackageId === trimmedPackageId) {
        setSelectedNarrativePackageId('');
        setNarrativeContent('');
        setNarrativeAffect('');
      }
      await refreshNarrativePackages();
      setNarrativeStatus(`Deleted package: ${data?.packageId || trimmedPackageId}`);
      return true;
    } catch (err: any) {
      setNarrativeStatus(formatNarrativeError(err, 'Failed to delete package'));
      return false;
    } finally {
      setDeletingNarrativePackageId('');
    }
  }, [formatNarrativeError, refreshNarrativePackages, selectedNarrativePackageId]);

  useEffect(() => {
    refreshNarrativePackages();
  }, [refreshNarrativePackages]);

  const handleOpenNarrativePanel = useCallback((packageId?: string) => {
    setIsNarrativePanelOpen(true);
    void refreshNarrativePackages();
    if (packageId?.trim()) {
      void handleSelectNarrativePackage(packageId);
    }
  }, [handleSelectNarrativePackage, refreshNarrativePackages]);

  const handleCloseNarrativePanel = useCallback(() => {
    setIsNarrativePanelOpen(false);
  }, []);

  const handleMetadataChange = (meta: LevelMetadata) => {
    setLevelData(prev => ({ ...prev, metadata: meta }));
  };

  const handleWallChange = (walls: WallSegment[]) => {
    setLevelData(prev => ({ ...prev, walls }));
  };

  const handleWireChange = (wires: WireEntity[]) => {
    setLevelData(prev => ({ ...prev, wires }));
  };

  const handleEntityAdd = (entity: Entity) => {
    setLevelData(prev => {
        let newEntities = [...prev.entities];
        if (entity.type === 'player') newEntities = newEntities.filter(e => e.type !== 'player');
        newEntities.push(entity);
        return { ...prev, entities: newEntities };
    });
    setSelectedEntityId(entity.id);
  };

  const handleEntityRemove = (x: number, y: number, type: 'vertex' | 'cell') => {
    setLevelData(prev => ({
        ...prev,
        entities: prev.entities.filter(e => !(e.x === x && e.y === y))
    }));
    setSelectedEntityId(null);
  };

  const handleDeleteEntityById = (id: string) => {
    setLevelData(prev => ({
        ...prev,
        entities: prev.entities.filter(e => e.id !== id)
    }));
    setSelectedEntityId(null);
  };

  const handleUpdateEntity = (updated: Entity) => {
    setLevelData(prev => ({
        ...prev,
        entities: prev.entities.map(e => e.id === updated.id ? updated : e)
    }));
  };

  const uuid = () => Math.random().toString(36).substring(2, 9);

  const handleGenerateBorder = () => {
    const { width, height } = levelData.metadata;
    const newWalls: WallSegment[] = [];
    for (let x = 0; x < width; x++) {
        newWalls.push({ id: uuid(), p1: { x, y: 0 }, p2: { x: x + 1, y: 0 } });
        newWalls.push({ id: uuid(), p1: { x, y: height }, p2: { x: x + 1, y: height } });
    }
    for (let y = 0; y < height; y++) {
        newWalls.push({ id: uuid(), p1: { x: 0, y }, p2: { x: 0, y: y + 1 } });
        newWalls.push({ id: uuid(), p1: { x: width, y }, p2: { x: width, y: y + 1 } });
    }
    setLevelData(prev => ({ ...prev, walls: [...prev.walls, ...newWalls] }));
  };

  const handleAutoFloor = useCallback(() => {
    const result = autoGenerateFloorsFromPlayer(levelData);
    if ('error' in result) {
      setSaveStatus(result.error);
      return;
    }

    setLevelData(result.level);
    setSaveStatus(`Generated ${result.filledCount} floor cells from player reachability.`);
  }, [levelData]);

  const handleAutoFloorAll = useCallback(async () => {
    if (!window.confirm('Auto-generate floors for all level .kdl files in levels/? This will overwrite their Floor sections.')) {
      return;
    }

    setIsSaving(true);
    setSaveStatus('');
    try {
      const res = await fetch('/__level/auto-floor-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json().catch(() => ({} as any));
      if (!res.ok) {
        setSaveStatus(data?.error || `Batch auto-floor failed (${res.status})`);
        return;
      }

      const updated = typeof data?.updated === 'number' ? data.updated : 0;
      const skipped = typeof data?.skipped === 'number' ? data.skipped : 0;
      setSaveStatus(`Auto-floored ${updated} level files${skipped > 0 ? `, skipped ${skipped}` : ''}.`);
    } catch (err: any) {
      setSaveStatus(err?.message || 'Batch auto-floor failed');
    } finally {
      setIsSaving(false);
    }
  }, []);

  const handleClearAll = useCallback(() => {
    if (window.confirm("确定要清空画布上的所有物品吗？网格尺寸将保留。")) {
      setLevelData(prev => ({
        ...prev,
        walls: [],
        wires: [],
        entities: []
      }));
      setSelectedEntityId(null);
    }
  }, []);

  const handleReset = useCallback(() => {
      if (window.confirm("确定要完全重置关卡吗？网格尺寸和名称也将恢复默认。")) {
          setLevelData({
              metadata: { ...DEFAULT_METADATA },
              walls: [],
              wires: [],
              entities: []
          });
          setSelectedEntityId(null);
          setResetKey(prev => prev + 1);
      }
  }, []);

  const handleSaveLocal = async () => {
    setIsSaving(true);
    setSaveStatus('');
    try {
      const payload: Record<string, unknown> = {
        content: generateKDL(levelData),
      };
      if (openedLevelPath) {
        payload.targetPath = openedLevelPath;
      } else {
        payload.metadataName = levelData.metadata.name;
        payload.overwrite = false;
      }

      const res = await fetch('/__level/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({} as any));

      if (!res.ok) {
        setSaveStatus(data?.error || `Save failed (${res.status})`);
        return;
      }

      setSaveStatus(data?.mode === 'create' ? 'Saved new level file.' : 'Saved to local level file.');
    } catch (err: any) {
      setSaveStatus(err?.message || 'Save failed');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = () => {
    const kdl = generateKDL(levelData);
    const fileName = `${levelData.metadata.name || 'level'}.kdl`;

    // Standard download method is robust in sub-frames/sandboxes
    const blob = new Blob([kdl], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        const content = event.target?.result as string;
        if (content) {
            const importedData = parseKDL(content);
            setLevelData(importedData);
            setOpenedLevelPath(null);
            setSaveStatus('Loaded from local file. Save will create a new level by name.');
            setResetKey(prev => prev + 1);
        }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const selectedEntity = levelData.entities.find(e => e.id === selectedEntityId) || null;

  return (
    <div className="flex h-screen w-screen bg-lumina-bg text-gray-200 font-sans">
      <Sidebar
        tool={tool} setTool={setTool}
        metadata={levelData.metadata} setMetadata={handleMetadataChange}
        selectedEntity={selectedEntity} updateEntity={handleUpdateEntity} deleteEntity={handleDeleteEntityById}
        onSaveLocal={handleSaveLocal} isSaving={isSaving} saveStatus={saveStatus}
        onExport={handleExport} onImport={handleImport} onGenerateBorder={handleGenerateBorder} onAutoFloor={handleAutoFloor} onAutoFloorAll={handleAutoFloorAll} onReset={handleReset} onClearAll={handleClearAll}
        layers={layers} setLayers={setLayers}
        onOpenNarrativePanel={handleOpenNarrativePanel}
      />
      <div className="flex-1 min-w-0 relative flex h-full">
        <GridCanvas 
          key={resetKey}
          level={levelData} tool={tool}
          onWallChange={handleWallChange} onWireChange={handleWireChange}
          onEntityAdd={handleEntityAdd} onEntityRemove={handleEntityRemove}
          onSelectEntity={(e) => setSelectedEntityId(e?.id || null)}
          selectedEntityId={selectedEntityId} layers={layers} onEntityUpdate={handleUpdateEntity}
        />
        {isNarrativePanelOpen ? (
          <NarrativePanel
            onClose={handleCloseNarrativePanel}
            selectedEntity={selectedEntity}
            entities={levelData.entities}
            narrativePackages={narrativePackages}
            selectedNarrativePackageId={selectedNarrativePackageId}
            narrativeContent={narrativeContent}
            narrativeAffect={narrativeAffect}
            narrativeStatus={narrativeStatus}
            isNarrativeLoading={isNarrativeLoading}
            isNarrativeCreating={isNarrativeCreating}
            deletingNarrativePackageId={deletingNarrativePackageId}
            onSelectNarrativePackage={handleSelectNarrativePackage}
            onCreateNarrativePackage={handleCreateNarrativePackage}
            onDeleteNarrativePackage={handleDeleteNarrativePackage}
            onFocusEntity={(entityId) => setSelectedEntityId(entityId)}
          />
        ) : null}
      </div>
    </div>
  );
}

export default App;
