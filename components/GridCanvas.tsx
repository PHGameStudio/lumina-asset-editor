
import React, { useRef, useState, useEffect, useCallback } from 'react';
import { LevelData, ToolType, Point, WallSegment, Entity, SwitchEntity, MirrorEntity, LightEntity, WireEntity, LoadEntity, CrateEntity, PressurePlateEntity, BatteryEntity, ComparatorEntity, LayerVisibility } from '../types';
// Fixed: Added missing icon imports from lucide-react
import { ZoomIn, ZoomOut, Maximize, Cpu, Battery, Eye, ShieldAlert } from 'lucide-react';

const uuid = () => Math.random().toString(36).substring(2, 9);

interface GridCanvasProps {
  level: LevelData;
  tool: ToolType;
  onWallChange: (walls: WallSegment[]) => void;
  onEntityAdd: (e: Entity) => void;
  onEntityRemove: (x: number, y: number, type: 'vertex' | 'cell') => void;
  onSelectEntity: (e: Entity | null) => void;
  selectedEntityId: string | null;
  layers: LayerVisibility;
  onEntityUpdate: (e: Entity) => void; 
  onUndo: () => void;
  onRedo: () => void;
  onSetTool: (t: ToolType) => void;
}

const CELL_SIZE = 60;
const PADDING = 60;
const VERTEX_TOLERANCE = 15;
const EDGE_TOLERANCE = 12;

const GridCanvas: React.FC<GridCanvasProps> = ({ 
  level, tool, onWallChange, onEntityAdd, onEntityRemove, onSelectEntity, selectedEntityId, layers, onEntityUpdate,
  onUndo, onRedo, onSetTool
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 });
  const [isPanning, setIsPanning] = useState(false);
  const [isDraggingOutput, setIsDraggingOutput] = useState(false);
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });
  const [spacePressed, setSpacePressed] = useState(false);
  
  const [hoverCell, setHoverCell] = useState<Point | null>(null);
  const [hoverVertex, setHoverVertex] = useState<Point | null>(null);
  const [hoverEdge, setHoverEdge] = useState<WallSegment | null>(null);

  const hasMoved = useRef(false);
  const { width, height } = level.metadata;

  const fitToScreen = useCallback(() => {
    if (!containerRef.current) return;
    const { clientWidth, clientHeight } = containerRef.current;
    const cw = width * CELL_SIZE + PADDING * 2, ch = height * CELL_SIZE + PADDING * 2;
    const zoom = Math.min((clientWidth - 40) / cw, (clientHeight - 40) / ch, 1.2);
    setView({ x: (clientWidth - cw * zoom) / 2, y: (clientHeight - ch * zoom) / 2, zoom });
  }, [width, height]);

  useEffect(() => fitToScreen(), [fitToScreen]);
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(true);
      // Undo/Redo Shortcuts
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
        e.preventDefault();
        onUndo();
      }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') {
        e.preventDefault();
        onRedo();
      }

      // Tool Shortcuts (1-9)
      const toolMap: Record<string, ToolType> = {
        'Digit1': 'select',
        'Digit2': 'eraser',
        'Digit3': 'wall',
        'Digit4': 'wire',
        'Digit5': 'switch',
        'Digit6': 'load',
        'Digit7': 'light',
        'Digit8': 'mirror_slash',
        'Digit9': 'crate'
      };
      if (toolMap[e.code]) {
        onSetTool(toolMap[e.code]);
      }
    };
    const ku = (e: KeyboardEvent) => e.code === 'Space' && setSpacePressed(false);
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, [onUndo, onRedo]);

  const getMousePos = (clientX: number, clientY: number) => {
    const rect = containerRef.current!.getBoundingClientRect();
    return { 
      x: (clientX - rect.left - view.x) / view.zoom - PADDING, 
      y: (clientY - rect.top - view.y) / view.zoom - PADDING 
    };
  };

  const getNearestVertex = (x: number, y: number) => {
    const vx = Math.round(x / CELL_SIZE), vy = Math.round(y / CELL_SIZE);
    if (Math.hypot(x - vx * CELL_SIZE, y - vy * CELL_SIZE) < VERTEX_TOLERANCE && vx >= 0 && vx <= width && vy >= 0 && vy <= height) return { x: vx, y: vy };
    return null;
  };

  const getNearestEdge = (x: number, y: number): { id: string, p1: Point, p2: Point, direction: 'north' | 'east' } | null => {
    const vx = Math.round(x / CELL_SIZE);
    const vy = Math.floor(y / CELL_SIZE);
    const hx = Math.floor(x / CELL_SIZE);
    const hy = Math.round(y / CELL_SIZE);

    const distToVertical = Math.abs(x - vx * CELL_SIZE);
    const distToHorizontal = Math.abs(y - hy * CELL_SIZE);

    if (distToVertical < EDGE_TOLERANCE && vy >= 0 && vy < height && vx >= 0 && vx <= width) {
      return { id: `${vx},${vy}-${vx},${vy+1}`, p1: { x: vx, y: vy }, p2: { x: vx, y: vy + 1 }, direction: 'east' };
    }
    if (distToHorizontal < EDGE_TOLERANCE && hx >= 0 && hx < width && hy >= 0 && hy <= height) {
      return { id: `${hx},${hy}-${hx+1},${hy}`, p1: { x: hx, y: hy }, p2: { x: hx + 1, y: hy }, direction: 'north' };
    }
    return null;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const { x, y } = getMousePos(e.clientX, e.clientY);
    if (isDraggingOutput && selectedEntityId) {
      const ent = level.entities.find(e => e.id === selectedEntityId);
      if (ent && 'circuitOutput' in ent) {
        const v = getNearestVertex(x, y);
        if (v) onEntityUpdate({ ...ent, circuitOutput: v } as any);
      }
      return;
    }
    if (isPanning) {
      setView(v => ({ ...v, x: v.x + e.clientX - lastMousePos.x, y: v.y + e.clientY - lastMousePos.y }));
      setLastMousePos({ x: e.clientX, y: e.clientY });
      hasMoved.current = true;
      return;
    }
    
    setHoverVertex(getNearestVertex(x, y));
    const edge = getNearestEdge(x, y);
    setHoverEdge(edge ? { id: edge.id, p1: edge.p1, p2: edge.p2 } : null);
    
    const gx = Math.floor(x / CELL_SIZE), gy = Math.floor(y / CELL_SIZE);
    setHoverCell(gx >= 0 && gx < width && gy >= 0 && gy < height ? { x: gx, y: gy } : null);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    const { x, y } = getMousePos(e.clientX, e.clientY);
    const selected = level.entities.find(e => e.id === selectedEntityId);
    if (selected && 'circuitOutput' in selected && (selected as any).circuitOutput) {
      const co = (selected as any).circuitOutput;
      if (Math.hypot(x - co.x * CELL_SIZE, y - co.y * CELL_SIZE) < 15) {
        setIsDraggingOutput(true); e.stopPropagation(); return;
      }
    }
    if (e.button === 1 || spacePressed) { 
      setIsPanning(true); 
      setLastMousePos({ x: e.clientX, y: e.clientY }); 
      hasMoved.current = false; 
      e.preventDefault(); 
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    if (hasMoved.current || isPanning || spacePressed) return;
    const { x, y } = getMousePos(e.clientX, e.clientY);
    const v = getNearestVertex(x, y);
    const c = hoverCell;
    const edge = getNearestEdge(x, y);

    if (tool === 'select') {
      let found: any = level.entities.find(e => e.type === 'load' && e.x === v?.x && e.y === v?.y);
      if (!found && edge) {
        found = level.entities.find(e => (e.type === 'wire' || e.type === 'switch') && e.x === edge.p1.x && e.y === edge.p1.y && (e as any).direction === edge.direction);
      }
      if (!found && c) found = level.entities.find(e => e.x === c.x && e.y === c.y);
      onSelectEntity(found || null);
    } else if (tool === 'eraser') {
      if (edge && level.walls.some(w => w.id === edge.id)) {
        onWallChange(level.walls.filter(w => w.id !== edge.id));
      } else if (edge) {
        const ent = level.entities.find(e => (e.type === 'wire' || e.type === 'switch') && e.x === edge.p1.x && e.y === edge.p1.y && (e as any).direction === edge.direction);
        if (ent) onEntityRemove(ent.x, ent.y, 'cell');
      } else if (v) {
        onEntityRemove(v.x, v.y, 'vertex');
      } else if (c) {
        onEntityRemove(c.x, c.y, 'cell');
      }
    } else if (tool === 'wall' && edge) {
      const exists = level.walls.some(w => w.id === edge.id);
      if (exists) onWallChange(level.walls.filter(w => w.id !== edge.id));
      else onWallChange([...level.walls, edge]);
    } else if (tool === 'load' && v) {
      onEntityAdd({ id: uuid(), type: 'load', x: v.x, y: v.y, lightId: 'L1' } as LoadEntity);
    } else if (tool === 'switch' && edge) {
      onEntityAdd({ id: uuid(), type: 'switch', x: edge.p1.x, y: edge.p1.y, direction: edge.direction, on: false } as SwitchEntity);
    } else if (tool === 'wire' && edge) {
      onEntityAdd({ id: uuid(), type: 'wire', x: edge.p1.x, y: edge.p1.y, direction: edge.direction } as WireEntity);
    } else if (c) {
      const id = uuid();
      switch (tool) {
        case 'light': onEntityAdd({ id, type: 'light', x: c.x, y: c.y, lightId: `L${level.entities.length}`, angle: 'none' } as LightEntity); break;
        case 'crate': onEntityAdd({ id, type: 'crate', x: c.x, y: c.y, is_glass: false } as CrateEntity); break;
        case 'pressure_plate': onEntityAdd({ id, type: 'pressure_plate', x: c.x, y: c.y, circuitOutput: { x: c.x, y: c.y } } as PressurePlateEntity); break;
        case 'emergency_battery': onEntityAdd({ id, type: 'emergency_battery', x: c.x, y: c.y, circuitOutput: { x: c.x, y: c.y }, light_radius: 48 } as BatteryEntity); break;
        case 'optical_comparator': onEntityAdd({ id, type: 'optical_comparator', x: c.x, y: c.y, circuitOutput: { x: c.x, y: c.y }, activation_duration: 0 } as ComparatorEntity); break;
        case 'mobile_conductive_plate': onEntityAdd({ id, type: 'mobile_conductive_plate', x: c.x, y: c.y } as any); break;
        case 'mirror_slash': onEntityAdd({ id, type: 'mirror', x: c.x, y: c.y, mirrorType: '/' } as MirrorEntity); break;
        case 'mirror_backslash': onEntityAdd({ id, type: 'mirror', x: c.x, y: c.y, mirrorType: '\\' } as MirrorEntity); break;
        case 'player': onEntityAdd({ id, type: 'player', x: c.x, y: c.y } as any); break;
        case 'exit': onEntityAdd({ id, type: 'exit', x: c.x, y: c.y } as any); break;
        case 'white_wall': onEntityAdd({ id, type: 'white_wall', x: c.x, y: c.y } as any); break;
      }
    }
  };

  const renderEntities = () => {
    if (!layers.entities) return null;
    return level.entities.map(ent => {
      const sel = ent.id === selectedEntityId;
      const x = ent.x * CELL_SIZE, y = ent.y * CELL_SIZE;
      const midX = x + 30, midY = y + 30;

      if (ent.type === 'light') {
        const l = ent as LightEntity;
        let ax = midX, ay = midY;
        if (l.angle === 'nw') { ax = x; ay = y; }
        else if (l.angle === 'ne') { ax = x + 60; ay = y; }
        else if (l.angle === 'sw') { ax = x; ay = y + 60; }
        else if (l.angle === 'se') { ax = x + 60; ay = y + 60; }
        
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <rect x={x+10} y={y+10} width={40} height={40} fill="#1e293b" stroke={sel ? "#38bdf8" : "#475569"} rx="4" />
            <circle cx={midX} cy={midY} r={10} fill="#334155" />
            <circle cx={midX} cy={midY} r={4} fill="#fbbf24" opacity="0.6" />
            {l.angle && l.angle !== 'none' && <circle cx={ax} cy={ay} r={4} fill="#fbbf24" stroke="white" strokeWidth="1" />}
            <text x={midX} y={midY+25} textAnchor="middle" fontSize="10" fill="#fbbf24" fontWeight="bold">{l.lightId}</text>
          </g>
        );
      }

      if (ent.type === 'switch') {
        const s = ent as SwitchEntity;
        let x1 = x, y1 = y, x2 = x, y2 = y;
        if (s.direction === 'north') x2 += 60; else x2 += 0;
        if (s.direction === 'east') y2 += 60; else y2 += 0;
        const midLX = (x1 + x2) / 2, midLY = (y1 + y2) / 2;
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={sel ? "#38bdf8" : (s.on ? "#22c55e" : "#ef4444")} strokeWidth="6" strokeLinecap="round" />
            <rect x={midLX-8} y={midLY-8} width={16} height={16} fill="#475569" stroke="white" rx="2" transform={s.direction === 'east' ? `rotate(90, ${midLX}, ${midLY})` : ''} />
          </g>
        );
      }

      if (ent.type === 'wire') {
        const w = ent as WireEntity;
        let x1 = x, y1 = y, x2 = x, y2 = y;
        if (w.direction === 'north') x2 += 60; else y2 += 60;
        return <line key={ent.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke={sel ? "#38bdf8" : "#10b981"} strokeWidth="4" strokeLinecap="round" onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }} />;
      }

      if (ent.type === 'load') {
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <rect x={x-10} y={y-10} width={20} height={20} fill="#8b5cf6" rx="4" stroke={sel ? "#38bdf8" : "white"} />
            <Cpu size={12} x={x-6} y={y-6} color="white" />
            <text x={x} y={y+22} textAnchor="middle" fontSize="10" fill="#a78bfa" fontWeight="bold">{(ent as LoadEntity).lightId}</text>
          </g>
        );
      }

      if ('circuitOutput' in ent) {
        const co = (ent as any).circuitOutput;
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <rect x={x+8} y={y+8} width={44} height={44} fill="#475569" stroke={sel ? "#38bdf8" : "#334155"} rx="10" />
            {ent.type === 'pressure_plate' && <circle cx={midX} cy={midY} r={12} fill="#fbbf24" stroke="white" />}
            {ent.type === 'emergency_battery' && <Battery size={20} x={midX-10} y={midY-10} color="#fbbf24" />}
            {ent.type === 'optical_comparator' && <Eye size={20} x={midX-10} y={midY-10} color="#fbbf24" />}
            {co && (
              <>
                <line x1={midX} y1={midY} x2={co.x*60} y2={co.y*60} stroke="#f59e0b" strokeWidth="2" strokeDasharray="4" opacity="0.6" />
                {sel && <circle cx={co.x*60} cy={co.y*60} r={6} fill="#f59e0b" stroke="white" className="cursor-move" />}
              </>
            )}
          </g>
        );
      }

      if (ent.type === 'crate') {
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <rect x={x+10} y={y+10} width={40} height={40} fill={(ent as CrateEntity).is_glass ? "rgba(186,230,253,0.3)" : "#78350f"} stroke={sel ? "#38bdf8" : "#451a03"} rx="2" strokeWidth="2" />
            {! (ent as CrateEntity).is_glass && <line x1={x+15} y1={y+15} x2={x+45} y2={y+45} stroke="#451a03" strokeWidth="1" />}
          </g>
        );
      }

      if (ent.type === 'mirror') {
        const mt = (ent as MirrorEntity).mirrorType;
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
             <line x1={x + (mt==='/'?10:50)} y1={y+50} x2={x + (mt==='/'?50:10)} y2={y+10} stroke={sel?"#38bdf8":"white"} strokeWidth="5" strokeLinecap="round" />
             <line x1={x + (mt==='/'?10:50)} y1={y+50} x2={x + (mt==='/'?50:10)} y2={y+10} stroke="#0f172a" strokeWidth="1" strokeDasharray="2" />
          </g>
        );
      }
      
      if (ent.type === 'mobile_conductive_plate') {
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <rect x={x+12} y={y+12} width={36} height={36} fill="#ef4444" rx="4" stroke={sel?"white":"none"} />
            <ShieldAlert size={18} x={midX-9} y={midY-9} color="white" />
          </g>
        );
      }

      if (ent.type === 'player') return <circle key={ent.id} cx={midX} cy={midY} r={14} fill="#3b82f6" stroke={sel ? "white" : "none"} strokeWidth="2" onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }} />;
      if (ent.type === 'exit') return <rect key={ent.id} x={x+15} y={y+15} width={30} height={30} fill="#10b981" rx="6" stroke={sel ? "#38bdf8" : "none"} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }} />;
      if (ent.type === 'white_wall') return <rect key={ent.id} x={x} y={y} width={60} height={60} fill="#e2e8f0" stroke={sel ? "#38bdf8" : "none"} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }} />;
      
      return null;
    });
  };

  const renderGhost = () => {
    if (isDraggingOutput) return null;
    if (tool === 'wall' && hoverEdge) {
      return <line x1={hoverEdge.p1.x*60} y1={hoverEdge.p1.y*60} x2={hoverEdge.p2.x*60} y2={hoverEdge.p2.y*60} stroke="#38bdf8" strokeWidth="8" opacity="0.3" pointerEvents="none" />;
    }
    if (tool === 'load' && hoverVertex) return <circle cx={hoverVertex.x*60} cy={hoverVertex.y*60} r={8} fill="#8b5cf6" opacity="0.5" pointerEvents="none" />;
    if ((tool === 'wire' || tool === 'switch') && hoverEdge) return <line x1={hoverEdge.p1.x*60} y1={hoverEdge.p1.y*60} x2={hoverEdge.p2.x*60} y2={hoverEdge.p2.y*60} stroke="#10b981" strokeWidth="4" opacity="0.5" pointerEvents="none" />;
    if (hoverCell && !['select','wall','eraser','load', 'wire', 'switch'].includes(tool)) {
      return <rect x={hoverCell.x * 60 + 5} y={hoverCell.y * 60 + 5} width={50} height={50} fill="#38bdf8" opacity="0.2" rx="4" pointerEvents="none" />;
    }
    return null;
  };

  return (
    <div ref={containerRef} className="flex-1 bg-lumina-bg overflow-hidden relative" onMouseMove={handleMouseMove} onMouseDown={handleMouseDown} onMouseUp={() => { setIsPanning(false); setIsDraggingOutput(false); }} onClick={handleClick}>
      <svg width="100%" height="100%">
        <g transform={`translate(${view.x}, ${view.y}) scale(${view.zoom})`}>
          <g transform={`translate(${PADDING}, ${PADDING})`}>
            {layers.grid && [...Array(width + 1)].map((_, i) => <line key={`v${i}`} x1={i*60} y1={0} x2={i*60} y2={height*60} stroke="#334155" />)}
            {layers.grid && [...Array(height + 1)].map((_, i) => <line key={`h${i}`} x1={0} y1={i*60} x2={width*60} y2={i*60} stroke="#334155" />)}
            {layers.walls && level.walls.map(w => <line key={w.id} x1={w.p1.x*60} y1={w.p1.y*60} x2={w.p2.x*60} y2={w.p2.y*60} stroke="#94a3b8" strokeWidth="6" strokeLinecap="round" />)}
            {renderEntities()}
            {renderGhost()}
          </g>
        </g>
      </svg>
      <div className="absolute bottom-4 left-4 flex gap-2">
        <button onClick={() => setView(v => ({...v, zoom: v.zoom*1.2}))} className="p-2 bg-lumina-panel rounded text-white shadow-lg"><ZoomIn size={16} /></button>
        <button onClick={() => setView(v => ({...v, zoom: v.zoom/1.2}))} className="p-2 bg-lumina-panel rounded text-white shadow-lg"><ZoomOut size={16} /></button>
        <button onClick={fitToScreen} className="p-2 bg-lumina-panel rounded text-white shadow-lg"><Maximize size={16} /></button>
      </div>
      <div className="absolute top-4 right-4 text-[10px] text-gray-500 bg-lumina-panel/50 px-2 py-1 rounded">
        {width}x{height} | {level.entities.length} entities
      </div>
    </div>
  );
};

export default GridCanvas;
