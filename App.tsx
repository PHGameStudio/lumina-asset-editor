
import React, { useState } from 'react';
import { Entity, LevelData, LevelMetadata, ToolType, WallSegment, LayerVisibility, LightEntity, LoadEntity } from './types';
import GridCanvas from './components/GridCanvas';
import Sidebar from './components/Sidebar';
import { generateKDL, parseKDL } from './services/kdlService';

function App() {
  const [levelData, setLevelData] = useState<LevelData>({
    metadata: {
      name: 'new_level',
      title: 'Untitled Level',
      width: 10,
      height: 8,
    },
    walls: [],
    entities: []
  });

  const [history, setHistory] = useState<LevelData[]>([]);
  const [future, setFuture] = useState<LevelData[]>([]);

  const pushToHistory = (newData: LevelData) => {
    setHistory(prev => [...prev, levelData]);
    setFuture([]);
    setLevelData(newData);
  };

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setFuture(f => [levelData, ...f]);
    setHistory(h => h.slice(0, -1));
    setLevelData(prev);
  };

  const redo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setHistory(h => [...h, levelData]);
    setFuture(f => f.slice(1));
    setLevelData(next);
  };

  const [tool, setTool] = useState<ToolType>('select');
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  
  // Layer visibility state
  const [layers, setLayers] = useState<LayerVisibility>({
    walls: true,
    circuits: true,
    entities: true,
    grid: true
  });

  // Metadata update
  const handleMetadataChange = (meta: LevelMetadata) => {
    // If resizing smaller, remove out of bounds entities/walls
    const newWalls = levelData.walls.filter(w => 
        w.p1.x <= meta.width && w.p1.y <= meta.height && 
        w.p2.x <= meta.width && w.p2.y <= meta.height
    );
    const newEntities = levelData.entities.filter(e => 
        e.x <= meta.width && e.y <= meta.height // <= because vertices can be at width/height
    );

    pushToHistory({
        ...levelData,
        metadata: meta,
        walls: newWalls,
        entities: newEntities
    });
  };

  const handleWallChange = (walls: WallSegment[]) => {
    pushToHistory({ ...levelData, walls });
  };

  const handleEntityAdd = (entity: Entity) => {
    let newEntities = [...levelData.entities];
    
    // Uniqueness constraints
    if (entity.type === 'player') {
        newEntities = newEntities.filter(e => e.type !== 'player');
    }
    if (entity.type === 'exit') {
        newEntities = newEntities.filter(e => e.type !== 'exit');
    }
    
    newEntities.push(entity);

    // KDL V4.0: Automatically create load for light with angle
    if (entity.type === 'light') {
        const l = entity as LightEntity;
        if (l.angle && l.angle !== 'none') {
            let lx = l.x, ly = l.y;
            if (l.angle === 'ne') lx += 1;
            else if (l.angle === 'sw') ly += 1;
            else if (l.angle === 'se') { lx += 1; ly += 1; }
            
            newEntities.push({
                id: Math.random().toString(36).substring(2, 9),
                type: 'load',
                x: lx,
                y: ly,
                lightId: l.lightId
            } as LoadEntity);
        }
    }
    
    pushToHistory({
        ...levelData,
        entities: newEntities
    });
    
    setSelectedEntityId(entity.id);
    
    // Do not switch back to select mode for continuous placement tools
    if (entity.type === 'wire' || entity.type === 'white_wall') {
      // Keep tool
    } else {
      setTool('select'); 
    }
  };

  const handleEntityRemove = (x: number, y: number, type: 'vertex' | 'cell') => {
    let toRemove: Entity | undefined;
    
    // Logic to prioritize removal based on what might be selected or context
    // Ideally this is handled by ID, but the canvas interaction sends coordinates.
    // We try to remove vertex entities first if type is vertex.
    if (type === 'vertex') {
        toRemove = levelData.entities.find(e => e.type === 'light' && e.x === x && e.y === y);
        if (!toRemove) {
             toRemove = levelData.entities.find(e => e.type === 'load' && e.x === x && e.y === y);
        }
    } else {
        // For cell entities, we might have multiple (wire + switch). 
        // If one is selected, remove that one.
        if (selectedEntityId) {
             const selected = levelData.entities.find(e => e.id === selectedEntityId);
             if (selected && selected.x === x && selected.y === y) {
                 toRemove = selected;
             }
        }
        
        if (!toRemove) {
            toRemove = levelData.entities.find(e => e.type !== 'light' && e.type !== 'load' && e.x === x && e.y === y);
        }
    }

    if (toRemove) {
        pushToHistory({
            ...levelData,
            entities: levelData.entities.filter(e => e.id !== toRemove!.id)
        });
        if (selectedEntityId === toRemove.id) setSelectedEntityId(null);
    }
  };

  const handleDeleteEntityById = (id: string) => {
    const toDelete = levelData.entities.find(e => e.id === id);
    let newEntities = levelData.entities.filter(e => e.id !== id);

    // KDL V4.0: Also delete associated load if deleting a light
    if (toDelete?.type === 'light') {
        newEntities = newEntities.filter(e => !(e.type === 'load' && (e as LoadEntity).lightId === (toDelete as LightEntity).lightId));
    }

    pushToHistory({
        ...levelData,
        entities: newEntities
    });
    setSelectedEntityId(null);
  };

  const handleUpdateEntity = (updated: Entity) => {
    let newEntities = levelData.entities.map(e => e.id === updated.id ? updated : e);

    // KDL V4.0: Keep load in sync with light
    if (updated.type === 'light') {
        const l = updated as LightEntity;
        // Find existing auto-load
        const loadIdx = newEntities.findIndex(e => e.type === 'load' && (e as LoadEntity).lightId === (levelData.entities.find(prev => prev.id === updated.id) as LightEntity).lightId);
        
        if (l.angle && l.angle !== 'none') {
            let lx = l.x, ly = l.y;
            if (l.angle === 'ne') lx += 1;
            else if (l.angle === 'sw') ly += 1;
            else if (l.angle === 'se') { lx += 1; ly += 1; }

            if (loadIdx !== -1) {
                // Update existing load
                const existingLoad = newEntities[loadIdx] as LoadEntity;
                newEntities[loadIdx] = { ...existingLoad, x: lx, y: ly, lightId: l.lightId };
            } else {
                // Create new load if somehow missing
                newEntities.push({
                    id: Math.random().toString(36).substring(2, 9),
                    type: 'load',
                    x: lx,
                    y: ly,
                    lightId: l.lightId
                } as LoadEntity);
            }
        }
    }

    pushToHistory({
        ...levelData,
        entities: newEntities
    });
  };

  const handleGenerateBorder = () => {
    const { width, height } = levelData.metadata;
    const newWalls = [...levelData.walls];
    const existingIds = new Set(newWalls.map(w => w.id));

    const addWall = (x1: number, y1: number, x2: number, y2: number) => {
        const id = `${x1},${y1}-${x2},${y2}`;
        if (!existingIds.has(id)) {
            newWalls.push({ id, p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } });
            existingIds.add(id);
        }
    };

    // Top & Bottom
    for (let x = 0; x < width; x++) {
        addWall(x, 0, x + 1, 0); 
        addWall(x, height, x + 1, height);
    }

    // Left & Right
    for (let y = 0; y < height; y++) {
        addWall(0, y, 0, y + 1);
        addWall(width, y, width, y + 1);
    }

    pushToHistory({ ...levelData, walls: newWalls });
  };

  const handleReset = () => {
      if (window.confirm("Are you sure you want to clear all walls and entities? This cannot be undone.")) {
          pushToHistory({
              ...levelData,
              walls: [],
              entities: []
          });
          setSelectedEntityId(null);
      }
  };

  const handleExport = () => {
    const kdl = generateKDL(levelData);
    const blob = new Blob([kdl], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${levelData.metadata.name}.kdl`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        const content = event.target?.result as string;
        if (content) {
            const parsed = parseKDL(content);
            setLevelData(parsed);
        }
    };
    reader.readAsText(file);
    e.target.value = ''; // reset
  };

  const selectedEntity = levelData.entities.find(e => e.id === selectedEntityId) || null;

  return (
    <div className="flex h-screen w-screen bg-lumina-bg text-gray-200 font-sans">
      <Sidebar 
        tool={tool}
        setTool={setTool}
        metadata={levelData.metadata}
        setMetadata={handleMetadataChange}
        selectedEntity={selectedEntity}
        updateEntity={handleUpdateEntity}
        deleteEntity={handleDeleteEntityById}
        onExport={handleExport}
        onImport={handleImport}
        onGenerateBorder={handleGenerateBorder}
        onReset={handleReset}
        layers={layers}
        setLayers={setLayers}
        canUndo={history.length > 0}
        canRedo={future.length > 0}
        onUndo={undo}
        onRedo={redo}
      />
      <GridCanvas 
        level={levelData}
        tool={tool}
        onWallChange={handleWallChange}
        onEntityAdd={handleEntityAdd}
        onEntityRemove={handleEntityRemove}
        onSelectEntity={(e) => setSelectedEntityId(e?.id || null)}
        selectedEntityId={selectedEntityId}
        layers={layers}
        onEntityUpdate={handleUpdateEntity}
        onUndo={undo}
        onRedo={redo}
        onSetTool={setTool}
      />
    </div>
  );
}

export default App;
