
import React from 'react';
import { ToolType, Entity, LevelMetadata, LightEntity, SwitchEntity, WireEntity, LoadEntity, LayerVisibility, CrateEntity, BatteryEntity, ComparatorEntity } from '../types';
import { 
  MousePointer2, BrickWall, Lightbulb, ToggleRight, DoorOpen, Eraser, Download, Upload, 
  Settings, Trash2, Cable, Cpu, Square, Layers, User, Frame, RotateCcw, Box, Zap, Battery, Eye, ShieldAlert
} from 'lucide-react';

interface SidebarProps {
  tool: ToolType; setTool: (t: ToolType) => void; metadata: LevelMetadata; setMetadata: (m: LevelMetadata) => void;
  selectedEntity: Entity | null; updateEntity: (e: Entity) => void; deleteEntity: (id: string) => void;
  onExport: () => void; onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onGenerateBorder: () => void; onReset: () => void; layers: LayerVisibility; setLayers: (l: LayerVisibility) => void;
  canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  tool, setTool, metadata, setMetadata, selectedEntity, updateEntity, deleteEntity, onExport, onImport, onGenerateBorder, onReset, layers, setLayers,
  canUndo, canRedo, onUndo, onRedo
}) => {
  const categories = [
    {
      title: 'Tools',
      tools: [
        { id: 'select', label: 'Select', icon: <MousePointer2 size={18} /> },
        { id: 'eraser', label: 'Eraser', icon: <Eraser size={18} /> },
      ]
    },
    {
      title: 'Obstacles',
      tools: [
        { id: 'wall', label: 'Wall', icon: <BrickWall size={18} /> },
        { id: 'white_wall', label: 'White Wall', icon: <Square size={18} /> },
        { id: 'crate', label: 'Crate', icon: <Box size={18} /> },
      ]
    },
    {
      title: 'Circuit',
      tools: [
        { id: 'wire', label: 'Wire', icon: <Cable size={18} /> },
        { id: 'switch', label: 'Gate SW', icon: <ToggleRight size={18} /> },
        { id: 'load', label: 'Load', icon: <Cpu size={18} /> },
      ]
    },
    {
      title: 'Power',
      tools: [
        { id: 'pressure_plate', label: 'Plate', icon: <Zap size={18} /> },
        { id: 'emergency_battery', label: 'Battery', icon: <Battery size={18} /> },
        { id: 'optical_comparator', label: 'Eye', icon: <Eye size={18} /> },
      ]
    },
    {
      title: 'Other',
      tools: [
        { id: 'light', label: 'Light', icon: <Lightbulb size={18} /> },
        { id: 'mirror_slash', label: '/', icon: <span className="font-bold">/</span> },
        { id: 'mirror_backslash', label: '\\', icon: <span className="font-bold">\</span> },
        { id: 'player', label: 'Player', icon: <User size={18} /> },
        { id: 'exit', label: 'Goal', icon: <DoorOpen size={18} /> },
        { id: 'mobile_conductive_plate', label: 'Spike', icon: <ShieldAlert size={18} /> },
      ]
    }
  ];

  return (
    <div className="w-80 bg-lumina-panel border-r border-lumina-border flex flex-col h-full overflow-y-auto">
      <div className="p-4 border-b border-lumina-border flex items-center justify-between">
        <h1 className="text-xl font-bold text-lumina-accent">Lumina 4.0</h1>
        <div className="flex gap-2">
            <button onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)" className={`p-1 rounded transition-colors ${canUndo ? 'text-gray-300 hover:text-white hover:bg-gray-700' : 'text-gray-600 cursor-not-allowed'}`}><RotateCcw size={16}/></button>
            <button onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Y)" className={`p-1 rounded transition-colors ${canRedo ? 'text-gray-300 hover:text-white hover:bg-gray-700' : 'text-gray-600 cursor-not-allowed'}`}><RotateCcw size={16} className="transform -scale-x-100"/></button>
            <button onClick={onReset} title="Clear Level" className="p-1 text-gray-400 hover:text-red-400 hover:bg-gray-700 rounded"><Trash2 size={16}/></button>
            <button onClick={onGenerateBorder} title="Gen Border" className="p-1 text-gray-400 hover:text-lumina-accent hover:bg-gray-700 rounded"><Frame size={16}/></button>
        </div>
      </div>
      
      <div className="p-4 border-b border-lumina-border space-y-2">
        <div className="flex items-center justify-between">
            <label className="text-xs text-gray-400">Project Meta</label>
            <span className="text-[10px] bg-lumina-bg px-2 rounded border border-lumina-border text-gray-400 uppercase tracking-widest">KDL V4</span>
        </div>
        <input type="text" value={metadata.name} onChange={e => setMetadata({...metadata, name: e.target.value})} className="w-full bg-lumina-bg border border-lumina-border rounded p-1.5 text-xs text-white focus:border-lumina-accent outline-none"/>
        <div className="flex gap-2 text-xs">
          <div className="w-1/2">
            <label className="text-[10px] text-gray-500 uppercase">Width</label>
            <input type="number" value={metadata.width} onChange={e => setMetadata({...metadata, width: parseInt(e.target.value) || 1})} className="w-full bg-lumina-bg p-1 rounded border border-lumina-border"/>
          </div>
          <div className="w-1/2">
            <label className="text-[10px] text-gray-500 uppercase">Height</label>
            <input type="number" value={metadata.height} onChange={e => setMetadata({...metadata, height: parseInt(e.target.value) || 1})} className="w-full bg-lumina-bg p-1 rounded border border-lumina-border"/>
          </div>
        </div>
      </div>

      <div className="p-4 border-b border-lumina-border space-y-4">
        {categories.map(cat => (
          <div key={cat.title}>
            <h3 className="text-[10px] text-gray-500 uppercase font-bold mb-2 tracking-wider">{cat.title}</h3>
            <div className="grid grid-cols-4 gap-2">
              {cat.tools.map(t => (
                <button 
                  key={t.id} 
                  onClick={() => setTool(t.id)} 
                  className={`p-2 rounded flex flex-col items-center gap-1 text-[8px] transition-all ${tool === t.id ? 'bg-lumina-accent text-lumina-bg scale-105 shadow-lg' : 'bg-lumina-bg hover:bg-gray-700 text-gray-400'}`}
                >
                  {t.icon}<span className="truncate w-full text-center">{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="p-4 flex-1">
        <h2 className="text-xs uppercase text-gray-400 font-bold mb-4 tracking-wider">Properties</h2>
        {selectedEntity ? (
          <div className="space-y-4 text-xs">
            <div className="flex justify-between items-center">
                <span className="font-mono text-gray-300 uppercase bg-lumina-bg px-2 py-1 rounded border border-lumina-border">{selectedEntity.type}</span>
                <button onClick={() => deleteEntity(selectedEntity.id)} className="text-red-400 hover:text-red-300 transition-colors"><Trash2 size={16}/></button>
            </div>
            
            {selectedEntity.type === 'light' && (
              <>
                <div><label className="text-gray-400 block mb-1">Light ID (Must be unique)</label><input type="text" value={(selectedEntity as LightEntity).lightId} onChange={e => updateEntity({...selectedEntity, lightId: e.target.value})} className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white focus:border-lumina-accent outline-none"/></div>
                <div><label className="text-gray-400 block mb-1">Angle Mapping (Vertex)</label>
                  <select value={(selectedEntity as LightEntity).angle} onChange={e => updateEntity({...selectedEntity, angle: e.target.value as any})} className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white">
                    <option value="none">None (Use Manual Load)</option>
                    <option value="nw">NW (x, y)</option>
                    <option value="ne">NE (x+1, y)</option>
                    <option value="sw">SW (x, y+1)</option>
                    <option value="se">SE (x+1, y+1)</option>
                  </select>
                </div>
              </>
            )}

            {selectedEntity.type === 'switch' && (
              <div className="space-y-2">
                <label className="text-gray-400 block mb-1">Initial State</label>
                <button onClick={() => updateEntity({...selectedEntity, on: !(selectedEntity as SwitchEntity).on})} className={`w-full p-2 rounded font-bold transition-all ${(selectedEntity as SwitchEntity).on ? 'bg-green-600/20 text-green-400 border border-green-600' : 'bg-red-600/20 text-red-400 border border-red-600'}`}>
                  {(selectedEntity as SwitchEntity).on ? 'CONDUCTOR (ON)' : 'INSULATOR (OFF)'}
                </button>
                <div className="grid grid-cols-2 gap-1 mt-2">
                    {(['north', 'south', 'east', 'west'] as const).map(dir => (
                        <button key={dir} onClick={() => updateEntity({...selectedEntity, direction: dir} as any)} className={`px-2 py-1 text-[10px] rounded border capitalize ${(selectedEntity as SwitchEntity).direction === dir ? 'bg-lumina-accent text-lumina-bg' : 'bg-lumina-bg text-gray-400'}`}>{dir}</button>
                    ))}
                </div>
              </div>
            )}

            {selectedEntity.type === 'crate' && (
              <label className="flex items-center gap-3 bg-lumina-bg p-2 rounded border border-lumina-border cursor-pointer">
                <input type="checkbox" checked={(selectedEntity as CrateEntity).is_glass} onChange={e => updateEntity({...selectedEntity, is_glass: e.target.checked})} className="w-4 h-4 rounded bg-lumina-panel text-lumina-accent"/> 
                <span className="text-gray-300">Glass (Transparent)</span>
              </label>
            )}

            {('circuitOutput' in selectedEntity) && (
              <div className="space-y-3 p-2 bg-lumina-bg rounded border border-lumina-border">
                <h4 className="text-[10px] text-lumina-accent uppercase font-bold tracking-widest">Sentimental Physics Node</h4>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="text-[9px] text-gray-500">Vertex X</label>
                    <input type="number" value={(selectedEntity as any).circuitOutput?.x || 0} onChange={e => updateEntity({...selectedEntity, circuitOutput: {...((selectedEntity as any).circuitOutput || {x:0,y:0}), x: parseInt(e.target.value)}} as any)} className="w-full bg-lumina-panel p-1 border border-lumina-border rounded"/>
                  </div>
                  <div className="flex-1">
                    <label className="text-[9px] text-gray-500">Vertex Y</label>
                    <input type="number" value={(selectedEntity as any).circuitOutput?.y || 0} onChange={e => updateEntity({...selectedEntity, circuitOutput: {...((selectedEntity as any).circuitOutput || {x:0,y:0}), y: parseInt(e.target.value)}} as any)} className="w-full bg-lumina-panel p-1 border border-lumina-border rounded"/>
                  </div>
                </div>
                {selectedEntity.type === 'emergency_battery' && (
                    <div>
                        <label className="text-[9px] text-gray-500">Light Radius</label>
                        <input type="number" step="0.5" value={(selectedEntity as BatteryEntity).light_radius || 48} onChange={e => updateEntity({...selectedEntity, light_radius: parseFloat(e.target.value)} as any)} className="w-full bg-lumina-panel p-1 border border-lumina-border rounded"/>
                    </div>
                )}
                {selectedEntity.type === 'optical_comparator' && (
                    <div>
                        <label className="text-[9px] text-gray-500">Hold Duration (sec)</label>
                        <input type="number" step="0.1" value={(selectedEntity as ComparatorEntity).activation_duration || 0} onChange={e => updateEntity({...selectedEntity, activation_duration: parseFloat(e.target.value)} as any)} className="w-full bg-lumina-panel p-1 border border-lumina-border rounded"/>
                    </div>
                )}
              </div>
            )}
            
            {selectedEntity.type === 'load' && (
                <div>
                    <label className="text-gray-400 block mb-1">Target Light ID</label>
                    <input type="text" value={(selectedEntity as LoadEntity).lightId} onChange={e => updateEntity({...selectedEntity, lightId: e.target.value})} className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white focus:border-lumina-accent outline-none"/>
                </div>
            )}
          </div>
        ) : (
          <div className="h-40 border border-dashed border-lumina-border rounded flex flex-col items-center justify-center text-gray-600 gap-2 italic">
            <MousePointer2 size={24} />
            <span>Select object to edit KDL</span>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-lumina-border bg-lumina-bg/50 grid grid-cols-2 gap-3">
        <button onClick={onExport} className="p-2.5 bg-lumina-accent text-lumina-bg rounded-lg font-bold text-xs flex items-center justify-center gap-2 hover:bg-sky-400 transition-colors shadow-lg shadow-sky-900/20"><Download size={16}/> Export</button>
        <label className="p-2.5 bg-lumina-panel border border-lumina-border rounded-lg text-xs flex items-center justify-center gap-2 cursor-pointer hover:bg-gray-700 transition-colors text-white font-bold"><Upload size={16}/> Import<input type="file" className="hidden" accept=".kdl" onChange={onImport}/></label>
      </div>
    </div>
  );
};

export default Sidebar;
