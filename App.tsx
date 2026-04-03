
import React, { useState, useCallback, useEffect } from 'react';
import { Entity, LevelData, LevelMetadata, ToolType, WallSegment, WireEntity, LayerVisibility } from './types';
import GridCanvas from './components/GridCanvas';
import Sidebar from './components/Sidebar';
import { generateKDL, parseKDL } from './services/kdlService';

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
        if (entity.type === 'goal') newEntities = newEntities.filter(e => e.type !== 'goal');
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
        onExport={handleExport} onImport={handleImport} onGenerateBorder={handleGenerateBorder} onReset={handleReset} onClearAll={handleClearAll}
        layers={layers} setLayers={setLayers}
      />
      <GridCanvas 
        key={resetKey}
        level={levelData} tool={tool}
        onWallChange={handleWallChange} onWireChange={handleWireChange}
        onEntityAdd={handleEntityAdd} onEntityRemove={handleEntityRemove}
        onSelectEntity={(e) => setSelectedEntityId(e?.id || null)}
        selectedEntityId={selectedEntityId} layers={layers} onEntityUpdate={handleUpdateEntity}
      />
    </div>
  );
}

export default App;
