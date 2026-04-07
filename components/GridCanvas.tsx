
import React, { useRef, useState, useEffect, useCallback } from 'react';
import { LevelData, ToolType, Point, WallSegment, Entity, SwitchEntity, MirrorEntity, LightEntity, WireEntity, BoxEntity, PowerSourceEntity, LayerVisibility, PlayerEntity, CreatureEntity, BaitEntity, LevelDoorEntity, InteractableNoteEntity, InteractableTerminalEntity, GoalEntity, BlockerEntity } from '../types';
import { ZoomIn, ZoomOut, Maximize, Zap, Battery, Eye, Skull, LogIn, FileText, Monitor } from 'lucide-react';

const uuid = () => Math.random().toString(36).substring(2, 9);

interface GridCanvasProps {
  level: LevelData;
  tool: ToolType;
  onWallChange: (walls: WallSegment[]) => void;
  onWireChange: (wires: WireEntity[]) => void;
  onEntityAdd: (e: Entity) => void;
  onEntityRemove: (x: number, y: number, type: 'vertex' | 'cell') => void;
  onSelectEntity: (e: Entity | null) => void;
  selectedEntityId: string | null;
  layers: LayerVisibility;
  onEntityUpdate: (e: Entity) => void; 
}

const CELL_SIZE = 60;
const PADDING = 60;
const VERTEX_TOLERANCE = 15;
const EDGE_TOLERANCE = 12;
const MIN_ZOOM = 0.08;
const MAX_ZOOM = 4.5;
const VOID_OVERLAY_FILL = 'rgba(0, 0, 0, 0.55)';

const GridCanvas: React.FC<GridCanvasProps> = ({ 
  level, tool, onWallChange, onWireChange, onEntityAdd, onEntityRemove, onSelectEntity, selectedEntityId, layers, onEntityUpdate
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 });
  const [isPanning, setIsPanning] = useState(false);
  const [isDraggingOutput, setIsDraggingOutput] = useState(false);
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });
  const [spacePressed, setSpacePressed] = useState(false);
  
  const [hoverCell, setHoverCell] = useState<Point | null>(null);
  const [hoverEdge, setHoverEdge] = useState<{ p1: Point, p2: Point, id: string } | null>(null);

  const hasMoved = useRef(false);
  const { width, height } = level.metadata;
  const clampZoom = (zoom: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));

  const fitToScreen = useCallback(() => {
    if (!containerRef.current) return;
    const { clientWidth, clientHeight } = containerRef.current;
    const cw = width * CELL_SIZE + PADDING * 2, ch = height * CELL_SIZE + PADDING * 2;
    const zoom = clampZoom(Math.min((clientWidth - 40) / cw, (clientHeight - 40) / ch, 1.2));
    setView({ x: (clientWidth - cw * zoom) / 2, y: (clientHeight - ch * zoom) / 2, zoom });
  }, [width, height]);

  useEffect(() => fitToScreen(), [fitToScreen]);
  useEffect(() => {
    const kd = (e: KeyboardEvent) => e.code === 'Space' && setSpacePressed(true);
    const ku = (e: KeyboardEvent) => e.code === 'Space' && setSpacePressed(false);
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  useEffect(() => {
    const endInteractions = () => {
      setIsPanning(false);
      setIsDraggingOutput(false);
    };
    window.addEventListener('mouseup', endInteractions);
    window.addEventListener('blur', endInteractions);
    return () => {
      window.removeEventListener('mouseup', endInteractions);
      window.removeEventListener('blur', endInteractions);
    };
  }, []);

  const zoomAtPoint = useCallback((nextZoom: number, clientX: number, clientY: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clampedZoom = clampZoom(nextZoom);
    setView(prev => {
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      const worldX = (localX - prev.x) / prev.zoom;
      const worldY = (localY - prev.y) / prev.zoom;
      return {
        x: localX - worldX * clampedZoom,
        y: localY - worldY * clampedZoom,
        zoom: clampedZoom,
      };
    });
  }, []);

  const zoomFromCenter = useCallback((factor: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    zoomAtPoint(view.zoom * factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
  }, [view.zoom, zoomAtPoint]);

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

  const getNearestEdge = (x: number, y: number): { id: string, p1: Point, p2: Point } | null => {
    const vx = Math.round(x / CELL_SIZE), vy = Math.floor(y / CELL_SIZE);
    const hx = Math.floor(x / CELL_SIZE), hy = Math.round(y / CELL_SIZE);

    const distToVertical = Math.abs(x - vx * CELL_SIZE);
    const distToHorizontal = Math.abs(y - hy * CELL_SIZE);

    if (distToVertical < EDGE_TOLERANCE && vy >= 0 && vy < height && vx >= 0 && vx <= width) {
      return { id: `v-${vx}-${vy}`, p1: { x: vx, y: vy }, p2: { x: vx, y: vy + 1 } };
    }
    if (distToHorizontal < EDGE_TOLERANCE && hx >= 0 && hx < width && hy >= 0 && hy <= height) {
      return { id: `h-${hx}-${hy}`, p1: { x: hx, y: hy }, p2: { x: hx + 1, y: hy } };
    }
    return null;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const { x, y } = getMousePos(e.clientX, e.clientY);
    
    if (isDraggingOutput && selectedEntityId) {
      const ent = level.entities.find(e => e.id === selectedEntityId);
      if (ent && ('output' in ent || 'input' in ent)) {
        const v = getNearestVertex(x, y);
        if (v) {
            if ('output' in ent) onEntityUpdate({ ...ent, output: v } as any);
            else if ('input' in ent) onEntityUpdate({ ...ent, input: v } as any);
        }
      }
      return;
    }

    if (isPanning) {
      setView(v => ({ ...v, x: v.x + e.clientX - lastMousePos.x, y: v.y + e.clientY - lastMousePos.y }));
      setLastMousePos({ x: e.clientX, y: e.clientY });
      hasMoved.current = true;
      return;
    }
    
    const edge = getNearestEdge(x, y);
    setHoverEdge(edge ? { id: edge.id, p1: edge.p1, p2: edge.p2 } : null);
    const gx = Math.floor(x / CELL_SIZE), gy = Math.floor(y / CELL_SIZE);
    setHoverCell(gx >= 0 && gx < width && gy >= 0 && gy < height ? { x: gx, y: gy } : null);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    hasMoved.current = false;
    const { x, y } = getMousePos(e.clientX, e.clientY);
    
    const selected = level.entities.find(e => e.id === selectedEntityId);
    if (selected) {
      const node = (selected as any).output || (selected as any).input;
      if (node && Math.hypot(x - node.x * CELL_SIZE, y - node.y * CELL_SIZE) < 30) {
        setIsDraggingOutput(true); e.stopPropagation(); return;
      }
    }

    if (e.button === 1 || e.button === 2 || (spacePressed && e.button === 0)) {
      setIsPanning(true); 
      setLastMousePos({ x: e.clientX, y: e.clientY }); 
      hasMoved.current = false; 
      e.preventDefault(); 
    }
  };

  const endPointerInteraction = () => {
    setIsPanning(false);
    setIsDraggingOutput(false);
    hasMoved.current = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const intensity = e.deltaMode === 1 ? 24 : 1;
    const delta = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * intensity;
    const zoomFactor = Math.exp(-delta * 0.0015);
    zoomAtPoint(view.zoom * zoomFactor, e.clientX, e.clientY);
  };

  const handleClick = (e: React.MouseEvent) => {
    if (hasMoved.current || isPanning || spacePressed || isDraggingOutput) return;
    const { x, y } = getMousePos(e.clientX, e.clientY);
    const c = hoverCell;
    const edge = getNearestEdge(x, y);

    if (tool === 'select') {
      const stacked = level.entities.filter(e => e.x === c?.x && e.y === c?.y);
      if (stacked.length === 0) {
        onSelectEntity(null);
        return;
      }
      const currentIndex = stacked.findIndex(entity => entity.id === selectedEntityId);
      const found = currentIndex >= 0 ? stacked[(currentIndex + 1) % stacked.length] : stacked[stacked.length - 1];
      onSelectEntity(found || null);
    } else if (tool === 'eraser') {
      if (edge) {
        onWallChange(level.walls.filter(w => !(w.p1.x === edge.p1.x && w.p1.y === edge.p1.y && w.p2.x === edge.p2.x && w.p2.y === edge.p2.y)));
        onWireChange(level.wires.filter(w => !(w.p1.x === edge.p1.x && w.p1.y === edge.p1.y && w.p2.x === edge.p2.x && w.p2.y === edge.p2.y)));
      }
      if (c) onEntityRemove(c.x, c.y, 'cell');
    } else if (tool === 'wall' && edge) {
      const existingWall = level.walls.find(w => w.p1.x === edge.p1.x && w.p1.y === edge.p1.y && w.p2.x === edge.p2.x && w.p2.y === edge.p2.y);
      if (existingWall) {
        onWallChange(level.walls.filter(w => w.id !== existingWall.id));
      } else {
        onWallChange([...level.walls, { id: uuid(), p1: edge.p1, p2: edge.p2 }]);
      }
    } else if (tool === 'wire' && edge) {
      const existingWire = level.wires.find(w => w.p1.x === edge.p1.x && w.p1.y === edge.p1.y && w.p2.x === edge.p2.x && w.p2.y === edge.p2.y);
      if (existingWire) {
        onWireChange(level.wires.filter(w => w.id !== existingWire.id));
      } else {
        onWireChange([...level.wires, { id: uuid(), p1: edge.p1, p2: edge.p2 }]);
      }
    } else if (tool === 'switch' && edge && c) {
      const existingSwitch = level.entities.find(e => e.type === 'switch' && e.x === c.x && e.y === c.y) as SwitchEntity;
      if (existingSwitch && 
          ((existingSwitch.p1.x === edge.p1.x && existingSwitch.p1.y === edge.p1.y && existingSwitch.p2.x === edge.p2.x && existingSwitch.p2.y === edge.p2.y) ||
           (existingSwitch.p1.x === edge.p2.x && existingSwitch.p1.y === edge.p2.y && existingSwitch.p2.x === edge.p1.x && existingSwitch.p2.y === edge.p1.y))) {
        onEntityRemove(c.x, c.y, 'cell');
      } else {
        onEntityAdd({ id: uuid(), type: 'switch', p1: edge.p1, p2: edge.p2, target: { x: c.x, y: c.y }, isOn: false, x: c.x, y: c.y } as SwitchEntity);
      }
    } else if (c) {
      const id = uuid();
      const existingEntityAtCell = level.entities.find(e => e.x === c.x && e.y === c.y);
      
      // Toggle logic for entity-based tools
      const isSameTool = (ent: Entity, t: ToolType) => {
        if (ent.type === 'box') return t === (ent.is_glass ? 'glass_box' : 'box');
        return ent.type === t;
      };

      if (existingEntityAtCell && isSameTool(existingEntityAtCell, tool)) {
        onEntityRemove(c.x, c.y, 'cell');
        return;
      }

      switch (tool) {
        case 'light': {
          const rx = x - c.x * CELL_SIZE;
          const ry = y - c.y * CELL_SIZE;
          let offset: 'nw'|'ne'|'sw'|'se' = 'nw';
          let input = { x: c.x, y: c.y };
          if (rx >= 30 && ry < 30) { offset = 'ne'; input = { x: c.x + 1, y: c.y }; }
          else if (rx < 30 && ry >= 30) { offset = 'sw'; input = { x: c.x, y: c.y + 1 }; }
          else if (rx >= 30 && ry >= 30) { offset = 'se'; input = { x: c.x + 1, y: c.y + 1 }; }
          onEntityAdd({ id, type: 'light', x: c.x, y: c.y, offset, input } as LightEntity); 
          break;
        }
        case 'mirror': onEntityAdd({ id, type: 'mirror', x: c.x, y: c.y, angle: '/' } as MirrorEntity); break;
        case 'player': onEntityAdd({ id, type: 'player', x: c.x, y: c.y } as PlayerEntity); break;
        case 'goal': onEntityAdd({ id, type: 'goal', x: c.x, y: c.y, sync_id: '' } as GoalEntity); break;
        case 'blocker': onEntityAdd({ id, type: 'blocker', x: c.x, y: c.y, sync_id: '' } as BlockerEntity); break;
        case 'box': onEntityAdd({ id, type: 'box', x: c.x, y: c.y, is_glass: false } as BoxEntity); break;
        case 'glass_box': onEntityAdd({ id, type: 'box', x: c.x, y: c.y, is_glass: true } as BoxEntity); break;
        case 'white_wall': onEntityAdd({ id, type: 'white_wall', x: c.x, y: c.y } as any); break;
        case 'pressure_plate': onEntityAdd({ id, type: 'pressure_plate', x: c.x, y: c.y, output: { x: c.x, y: c.y } } as PowerSourceEntity); break;
        case 'emergency_battery': onEntityAdd({ id, type: 'emergency_battery', x: c.x, y: c.y, output: { x: c.x, y: c.y } } as PowerSourceEntity); break;
        case 'comparator': onEntityAdd({ id, type: 'comparator', x: c.x, y: c.y, output: { x: c.x, y: c.y } } as PowerSourceEntity); break;
        case 'mobile_conductive_plate': onEntityAdd({ id, type: 'mobile_conductive_plate', x: c.x, y: c.y } as any); break;
        case 'floor': onEntityAdd({ id, type: 'floor', x: c.x, y: c.y } as any); break;
        case 'creature': onEntityAdd({ id, type: 'creature', x: c.x, y: c.y } as CreatureEntity); break;
        case 'bait': onEntityAdd({ id, type: 'bait', x: c.x, y: c.y, is_active: false } as BaitEntity); break;
        case 'level_door': onEntityAdd({ id, type: 'level_door', x: c.x, y: c.y, target_level: "res://levels/1.1.kdl", initial_state: "unlocked" } as LevelDoorEntity); break;
        case 'interactable_note': onEntityAdd({ id, type: 'interactable_note', x: c.x, y: c.y, note_id: "new_note", display_title: "New Note", interaction_type: "press" } as InteractableNoteEntity); break;
        case 'interactable_terminal': onEntityAdd({ id, type: 'interactable_terminal', x: c.x, y: c.y, terminal_id: "new_terminal", content_file: "terminals/new_terminal.md", interaction_type: "press" } as InteractableTerminalEntity); break;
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
        let ox = 10, oy = 10;
        if (l.offset === 'ne') ox = 50; else if (l.offset === 'sw') oy = 50; else if (l.offset === 'se') { ox = 50; oy = 50; }
        return (
          <g key={ent.id}>
            {sel && (
              <>
                <line x1={x + ox} y1={y + oy} x2={l.input.x * 60} y2={l.input.y * 60} stroke="#10b981" strokeWidth="2" strokeDasharray="4" opacity="0.5" />
                <circle cx={l.input.x * 60} cy={l.input.y * 60} r={8} fill="#10b981" className="cursor-move" />
              </>
            )}
            <g onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
              <circle cx={x + ox} cy={y + oy} r={12} fill="#fbbf24" opacity="0.2" className="animate-pulse" />
              <circle cx={x + ox} cy={y + oy} r={6} fill="#fbbf24" stroke={sel ? "white" : "none"} strokeWidth="2" />
            </g>
          </g>
        );
      }

      if (ent.type === 'switch') {
        const s = ent as SwitchEntity;
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <line x1={s.p1.x * 60} y1={s.p1.y * 60} x2={s.p2.x * 60} y2={s.p2.y * 60} stroke={s.isOn ? "#22c55e" : "#ef4444"} strokeWidth="6" strokeLinecap="round" />
            <rect x={midX - 10} y={midY - 10} width={20} height={20} fill="#475569" stroke={sel ? "#38bdf8" : "none"} rx="4" />
          </g>
        );
      }

      if (ent.type === 'mirror') {
        const angle = (ent as MirrorEntity).angle;
        let x1, y1, x2, y2;
        if (angle === '/') { x1 = x + 10; y1 = y + 50; x2 = x + 50; y2 = y + 10; }
        else if (angle === '\\') { x1 = x + 10; y1 = y + 10; x2 = x + 50; y2 = y + 50; }
        else if (angle === '0') { x1 = x + 10; y1 = y + 30; x2 = x + 50; y2 = y + 30; }
        else if (angle === '90') { x1 = x + 30; y1 = y + 10; x2 = x + 30; y2 = y + 50; }
        else if (angle === 'nw') { x1 = x; y1 = y; x2 = x + 30; y2 = y + 30; }
        else if (angle === 'ne') { x1 = x + 60; y1 = y; x2 = x + 30; y2 = y + 30; }
        else if (angle === 'sw') { x1 = x; y1 = y + 60; x2 = x + 30; y2 = y + 30; }
        else { x1 = x + 60; y1 = y + 60; x2 = x + 30; y2 = y + 30; }
        return <line key={ent.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke={sel ? "#38bdf8" : "white"} strokeWidth="6" strokeLinecap="round" onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }} />;
      }

      if (ent.type === 'box') {
        const b = ent as BoxEntity;
        return <rect key={ent.id} x={x + 10} y={y + 10} width={40} height={40} fill={b.is_glass ? "rgba(186,230,253,0.3)" : "#78350f"} stroke={sel ? "#38bdf8" : "none"} strokeWidth="2" rx="4" onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }} />;
      }

      if (['pressure_plate', 'emergency_battery', 'comparator'].includes(ent.type)) {
        const p = ent as PowerSourceEntity;
        return (
          <g key={ent.id}>
             {sel && (
              <>
                <line x1={midX} y1={midY} x2={p.output.x * 60} y2={p.output.y * 60} stroke="#f59e0b" strokeWidth="2" strokeDasharray="4" opacity="0.5" />
                <circle cx={p.output.x * 60} cy={p.output.y * 60} r={8} fill="#f59e0b" className="cursor-move" />
              </>
            )}
            <g onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
                <rect x={x + 10} y={y + 10} width={40} height={40} fill="#1e293b" stroke={sel ? "#38bdf8" : "#334155"} strokeWidth="2" rx="8" />
                {ent.type === 'pressure_plate' && <Zap size={20} x={midX-10} y={midY-10} color="#f59e0b" />}
                {ent.type === 'emergency_battery' && <Battery size={20} x={midX-10} y={midY-10} color="#f59e0b" />}
                {ent.type === 'comparator' && <Eye size={20} x={midX-10} y={midY-10} color="#f59e0b" />}
            </g>
          </g>
        );
      }

      if (ent.type === 'creature') {
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <circle cx={midX} cy={midY} r={18} fill="rgba(124, 58, 237, 0.2)" className="animate-pulse" />
            <circle cx={midX} cy={midY} r={12} fill="#7c3aed" stroke={sel ? "white" : "none"} strokeWidth="2" />
            <Skull size={14} x={midX - 7} y={midY - 7} color="white" />
          </g>
        );
      }

      if (ent.type === 'bait') {
        const baitEnt = ent as BaitEntity;
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <circle cx={midX} cy={midY} r={16} fill="rgba(249, 115, 22, 0.2)" className={baitEnt.is_active ? "animate-pulse" : ""} />
            <circle cx={midX} cy={midY} r={10} fill={baitEnt.is_active ? "#f97316" : "#6b7280"} stroke={sel ? "white" : "none"} strokeWidth="2" />
            <circle cx={midX} cy={midY} r={4} fill="white" />
          </g>
        );
      }

      if (ent.type === 'level_door') {
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <rect x={midX - 12} y={midY - 16} width={24} height={32} fill="#facc15" stroke={sel ? "white" : "none"} strokeWidth="2" />
            <path d={`M${midX-14} ${midY-16} L${midX-12} ${midY-16} L${midX-12} ${midY+16} L${midX+12} ${midY+16} L${midX+12} ${midY-16} L${midX+14} ${midY-16} L${midX+14} ${midY+18} L${midX-14} ${midY+18} Z`} fill="#475569" />
            <LogIn size={14} x={midX - 7} y={midY - 7} color="white" opacity="0.8" />
          </g>
        );
      }

      if (ent.type === 'blocker') {
        const blocker = ent as BlockerEntity;
        const hasSync = Boolean(blocker.sync_id?.trim());
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <rect x={midX - 12} y={midY - 12} width={24} height={24} fill="#ef4444" stroke={sel ? "white" : "#7f1d1d"} strokeWidth="2" rx="4" />
            <rect x={midX - 6} y={midY - 12} width={12} height={24} fill="#7f1d1d" rx="2" />
            {hasSync && <circle cx={midX + 12} cy={midY - 12} r={5} fill="#f59e0b" stroke="#111827" strokeWidth="1" />}
          </g>
        );
      }

      if (ent.type === 'interactable_note') {
        const note = ent as InteractableNoteEntity;
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <rect x={x + 8} y={y + 8} width={44} height={44} fill="#fef3c7" stroke={sel ? "#38bdf8" : "#fbbf24"} strokeWidth="2" rx="4" />
            <FileText size={20} x={midX - 10} y={midY - 10} color="#92400e" />
            <text x={midX} y={midY + 20} fontSize="8" fill="#92400e" textAnchor="middle" fontWeight="bold">{note.interaction_type[0].toUpperCase()}</text>
          </g>
        );
      }

      if (ent.type === 'interactable_terminal') {
        const terminal = ent as InteractableTerminalEntity;
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <rect x={x + 6} y={y + 6} width={48} height={48} fill="#1e293b" stroke={sel ? "#38bdf8" : "#0ea5e9"} strokeWidth="2" rx="6" />
            <rect x={x + 10} y={y + 10} width={40} height={28} fill="#0f172a" rx="2" />
            <Monitor size={18} x={midX - 9} y={midY - 12} color="#0ea5e9" />
            <text x={midX} y={midY + 20} fontSize="8" fill="#0ea5e9" textAnchor="middle" fontWeight="bold">{terminal.interaction_type[0].toUpperCase()}</text>
          </g>
        );
      }

      if (ent.type === 'floor') return <rect key={ent.id} x={x} y={y} width={60} height={60} fill="#1e293b" opacity="0.3" pointerEvents="none" />;
      if (ent.type === 'white_wall') return <rect key={ent.id} x={x+2} y={y+2} width={56} height={56} fill="#f8fafc" rx="2" stroke={sel ? "#38bdf8" : "none"} strokeWidth="2" onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }} />;
      if (ent.type === 'player') return <circle key={ent.id} cx={midX} cy={midY} r={14} fill="#3b82f6" stroke={sel ? "white" : "none"} strokeWidth="3" onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }} />;
      if (ent.type === 'goal') {
        const goal = ent as GoalEntity;
        const marker = Boolean(goal.sync_id?.trim());
        return (
          <g key={ent.id} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }}>
            <rect x={x + 12} y={y + 12} width={36} height={36} fill="#34d399" rx="6" stroke={sel ? "white" : "none"} strokeWidth="2" />
            {marker && <circle cx={midX + 14} cy={midY - 14} r={5} fill="#f59e0b" stroke="#064e3b" strokeWidth="1" />}
          </g>
        );
      }
      if (ent.type === 'mobile_conductive_plate') return <rect key={ent.id} x={x+15} y={y+15} width={30} height={30} fill="#ef4444" rx="4" stroke={sel ? "white" : "none"} onClick={(e) => { e.stopPropagation(); onSelectEntity(ent); }} />;

      return null;
    });
  };

  const renderVoidOverlay = () => {
    if (!containerRef.current) return null;

    const floorKeys = new Set(
      level.entities
        .filter((entity) => entity.type === 'floor')
        .map((entity) => `${entity.x},${entity.y}`)
    );

    const viewportWidth = containerRef.current.clientWidth;
    const viewportHeight = containerRef.current.clientHeight;
    const worldLeft = (-view.x) / view.zoom - PADDING;
    const worldTop = (-view.y) / view.zoom - PADDING;
    const worldRight = (viewportWidth - view.x) / view.zoom - PADDING;
    const worldBottom = (viewportHeight - view.y) / view.zoom - PADDING;

    const minCellX = Math.floor(worldLeft / CELL_SIZE) - 1;
    const maxCellX = Math.ceil(worldRight / CELL_SIZE) + 1;
    const minCellY = Math.floor(worldTop / CELL_SIZE) - 1;
    const maxCellY = Math.ceil(worldBottom / CELL_SIZE) + 1;

    const overlays = [];
    for (let cellY = minCellY; cellY <= maxCellY; cellY += 1) {
      for (let cellX = minCellX; cellX <= maxCellX; cellX += 1) {
        if (floorKeys.has(`${cellX},${cellY}`)) continue;
        overlays.push(
          <rect
            key={`void-${cellX}-${cellY}`}
            x={cellX * CELL_SIZE}
            y={cellY * CELL_SIZE}
            width={CELL_SIZE}
            height={CELL_SIZE}
            fill={VOID_OVERLAY_FILL}
            pointerEvents="none"
          />
        );
      }
    }

    return overlays;
  };

  return (
    <div
      ref={containerRef}
      className={`flex-1 h-full overflow-hidden relative bg-lumina-bg ${isPanning ? 'cursor-grabbing' : (spacePressed ? 'cursor-grab' : 'cursor-crosshair')}`}
      onMouseMove={handleMouseMove}
      onMouseDown={handleMouseDown}
      onMouseUp={endPointerInteraction}
      onClick={handleClick}
      onWheel={handleWheel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg width="100%" height="100%">
        <g transform={`translate(${view.x}, ${view.y}) scale(${view.zoom})`}>
          <g transform={`translate(${PADDING}, ${PADDING})`}>
            {renderVoidOverlay()}
            {layers.grid && [...Array(width + 1)].map((_, i) => <line key={`v${i}`} x1={i*60} y1={0} x2={i*60} y2={height*60} stroke="#334155" strokeWidth="1" strokeOpacity="0.8" />)}
            {layers.grid && [...Array(height + 1)].map((_, i) => <line key={`h${i}`} x1={0} y1={i*60} x2={width*60} y2={i*60} stroke="#334155" strokeWidth="1" strokeOpacity="0.8" />)}
            
            {layers.walls && level.walls.map(w => <line key={w.id} x1={w.p1.x*60} y1={w.p1.y*60} x2={w.p2.x*60} y2={w.p2.y*60} stroke="#475569" strokeWidth="6" strokeLinecap="round" />)}
            {layers.circuits && level.wires.map(w => <line key={w.id} x1={w.p1.x*60} y1={w.p1.y*60} x2={w.p2.x*60} y2={w.p2.y*60} stroke="#10b981" strokeWidth="3" strokeLinecap="round" />)}
            
            {renderEntities()}
            
            {tool === 'wall' && hoverEdge && <line x1={hoverEdge.p1.x*60} y1={hoverEdge.p1.y*60} x2={hoverEdge.p2.x*60} y2={hoverEdge.p2.y*60} stroke="#38bdf8" strokeWidth="6" opacity="0.3" strokeLinecap="round" />}
            {tool === 'wire' && hoverEdge && <line x1={hoverEdge.p1.x*60} y1={hoverEdge.p1.y*60} x2={hoverEdge.p2.x*60} y2={hoverEdge.p2.y*60} stroke="#10b981" strokeWidth="6" opacity="0.3" strokeLinecap="round" />}
          </g>
        </g>
      </svg>
      
      <div className="absolute top-4 left-4 rounded-lg bg-slate-900/85 px-3 py-2 text-xs text-slate-200 shadow-lg backdrop-blur">
        <div className="font-semibold text-slate-50">Canvas</div>
        <div>Wheel: Zoom at cursor</div>
        <div>Right/Middle Drag: Pan</div>
        <div>Space + Drag: Pan</div>
      </div>

      <div className="absolute top-4 right-4 rounded-lg bg-slate-900/85 px-3 py-2 text-sm text-slate-100 shadow-lg backdrop-blur">
        {Math.round(view.zoom * 100)}%
      </div>

      <div className="absolute bottom-4 left-4 flex gap-2">
        <button onClick={() => zoomFromCenter(1.2)} className="p-2 bg-lumina-panel rounded text-white shadow-lg hover:bg-gray-700 transition-colors"><ZoomIn size={16} /></button>
        <button onClick={() => zoomFromCenter(1 / 1.2)} className="p-2 bg-lumina-panel rounded text-white shadow-lg hover:bg-gray-700 transition-colors"><ZoomOut size={16} /></button>
        <button onClick={fitToScreen} className="p-2 bg-lumina-panel rounded text-white shadow-lg hover:bg-gray-700 transition-colors"><Maximize size={16} /></button>
      </div>
    </div>
  );
};

export default GridCanvas;
