import React from 'react';
import { ToolType, Entity, LevelMetadata, LightEntity, SwitchEntity, MirrorEntity, LayerVisibility, LevelDoorEntity, PlayerEntity, InteractableNoteEntity, InteractableTerminalEntity, GoalEntity, BlockerEntity } from '../types';
import {
  MousePointer2, BrickWall, Lightbulb, ToggleRight, DoorOpen, Eraser, Download, Upload, Save,
  Trash2, Cable, Cpu, Square, User, Frame, RotateCcw, Box, Zap, Battery, Eye, ShieldAlert, Layout, Grid3X3, Skull, Target, LogIn, FileText, Monitor, BookOpenText
} from 'lucide-react';

interface SidebarProps {
  tool: ToolType; setTool: (t: ToolType) => void; metadata: LevelMetadata; setMetadata: (m: LevelMetadata) => void;
  selectedEntity: Entity | null; updateEntity: (e: Entity) => void; deleteEntity: (id: string) => void;
  onSaveLocal: () => void; isSaving: boolean; saveStatus: string;
  onExport: () => void; onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onGenerateBorder: () => void; onAutoFloor: () => void; onAutoFloorAll: () => void; onReset: () => void; onClearAll: () => void; layers: LayerVisibility; setLayers: (l: LayerVisibility) => void;
  onOpenNarrativePanel: (packageId?: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  tool, setTool, metadata, setMetadata, selectedEntity, updateEntity, deleteEntity,
  onSaveLocal, isSaving, saveStatus,
  onExport, onImport, onGenerateBorder, onAutoFloor, onAutoFloorAll, onReset, onClearAll, layers, setLayers, onOpenNarrativePanel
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
      title: 'Grids (Structures)',
      tools: [
        { id: 'wall', label: 'Wall', icon: <BrickWall size={18} /> },
        { id: 'wire', label: 'Wire', icon: <Cable size={18} /> },
        { id: 'switch', label: 'Switch', icon: <ToggleRight size={18} /> },
      ]
    },
    {
      title: 'Cells (Dynamics)',
      tools: [
        { id: 'player', label: 'Player', icon: <User size={18} /> },
        { id: 'goal', label: 'Goal', icon: <DoorOpen size={18} /> },
        { id: 'blocker', label: 'Blocker', icon: <ShieldAlert size={18} /> },
        { id: 'light', label: 'Light', icon: <Lightbulb size={18} /> },
        { id: 'mirror', label: 'Mirror', icon: <span className="font-bold">/</span> },
        { id: 'box', label: 'Box', icon: <Box size={18} /> },
        { id: 'glass_box', label: 'Glass', icon: <Box size={18} className="opacity-50" /> },
        { id: 'creature', label: 'Creature', icon: <Skull size={18} /> },
        { id: 'bait', label: 'Bait', icon: <Target size={18} /> },
        { id: 'level_door', label: 'Door', icon: <LogIn size={18} /> },
        { id: 'interactable_note', label: 'Note', icon: <FileText size={18} /> },
        { id: 'interactable_terminal', label: 'Terminal', icon: <Monitor size={18} /> },
      ]
    },
    {
      title: 'Power & Logic',
      tools: [
        { id: 'pressure_plate', label: 'Plate', icon: <Zap size={18} /> },
        { id: 'emergency_battery', label: 'Battery', icon: <Battery size={18} /> },
        { id: 'comparator', label: 'Eye', icon: <Eye size={18} /> },
        { id: 'mobile_conductive_plate', label: 'Trap', icon: <ShieldAlert size={18} /> },
        { id: 'white_wall', label: 'W-Wall', icon: <Square size={18} /> },
        { id: 'floor', label: 'Floor', icon: <Layout size={18} /> },
      ]
    }
  ];

  return (
    <div className="w-80 border-r border-lumina-border flex flex-col h-full overflow-y-auto bg-lumina-panel">
      <div className="p-4 border-b border-lumina-border flex items-center justify-between">
        <div className="flex items-center gap-2">
           <Cpu className="text-lumina-accent" size={20} />
           <h1 className="text-xl font-bold text-lumina-accent">Lumina Editor</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={() => onOpenNarrativePanel()} title="Open Narrative Packages" className="text-gray-400 hover:text-lumina-accent transition-colors"><BookOpenText size={16}/></button>
          <button onClick={onReset} title="Full Factory Reset (Metadata + Content)" className="text-gray-400 hover:text-red-400 transition-colors"><RotateCcw size={16}/></button>
          <button onClick={onGenerateBorder} title="Generate Border Walls" className="text-gray-400 hover:text-lumina-accent transition-colors"><Frame size={16}/></button>
          <button onClick={onAutoFloor} title="Auto fill floors from player reachable area" className="text-gray-400 hover:text-lumina-accent transition-colors"><Layout size={16}/></button>
        </div>
      </div>
      
      <div className="p-4 border-b border-lumina-border space-y-4">
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-[10px] text-gray-400 uppercase tracking-widest block font-bold">Project Name</label>
            <input 
              type="text" 
              value={metadata.name} 
              onChange={e => setMetadata({...metadata, name: e.target.value})} 
              className="w-full bg-lumina-bg border border-lumina-border rounded p-1.5 text-xs text-white outline-none focus:border-lumina-accent transition-all"
            />
          </div>
          
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] text-gray-400 uppercase tracking-widest block font-bold">Grid Width</label>
              <div className="relative">
                <input 
                  type="number" 
                  min="5" 
                  max="100"
                  value={metadata.width} 
                  onChange={e => setMetadata({...metadata, width: Math.max(5, Math.min(100, parseInt(e.target.value) || 5))})} 
                  className="w-full bg-lumina-bg border border-lumina-border rounded p-1.5 pl-7 text-xs text-white outline-none focus:border-lumina-accent transition-all"
                />
                <Grid3X3 size={12} className="absolute left-2 top-2 text-gray-500" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-gray-400 uppercase tracking-widest block font-bold">Grid Height</label>
              <div className="relative">
                <input 
                  type="number" 
                  min="5" 
                  max="100"
                  value={metadata.height} 
                  onChange={e => setMetadata({...metadata, height: Math.max(5, Math.min(100, parseInt(e.target.value) || 5))})} 
                  className="w-full bg-lumina-bg border border-lumina-border rounded p-1.5 pl-7 text-xs text-white outline-none focus:border-lumina-accent transition-all"
                />
                <Grid3X3 size={12} className="absolute left-2 top-2 text-gray-500 rotate-90" />
              </div>
            </div>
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
                  onClick={() => setTool(t.id as any)} 
                  className={`p-2 rounded flex flex-col items-center gap-1 text-[8px] transition-all active:scale-90 ${tool === t.id ? 'bg-lumina-accent text-lumina-bg scale-105 shadow-lg' : 'bg-lumina-bg hover:bg-gray-700 text-gray-400'}`}
                >
                  {t.icon}<span className="truncate w-full text-center">{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        <button 
          onClick={onClearAll}
          className="w-full mt-4 p-2 rounded bg-red-900/20 text-red-400 border border-red-900/40 hover:bg-red-900/60 hover:border-red-500 transition-all text-xs flex items-center justify-center gap-2 font-bold"
        >
          <Trash2 size={16} /> Clear All Objects
        </button>
      </div>

      <div className="p-4 flex-1">
        <h2 className="text-xs uppercase text-gray-400 font-bold mb-4 tracking-wider">Properties</h2>
        {selectedEntity ? (
          <div className="space-y-4 text-xs">
            <div className="flex justify-between items-center bg-lumina-bg p-2 rounded border border-lumina-border">
                <span className="font-mono text-gray-300 uppercase tracking-tighter">{selectedEntity.type} #{selectedEntity.id.slice(0,4)}</span>
                <button onClick={() => deleteEntity(selectedEntity.id)} className="text-red-400 hover:text-red-300 transition-colors"><Trash2 size={16}/></button>
            </div>
            
            {selectedEntity.type === 'light' && (
              <div>
                  <label className="text-gray-400 block mb-1">Offset Position</label>
                  <select value={(selectedEntity as LightEntity).offset} onChange={e => updateEntity({...selectedEntity, offset: e.target.value as any})} className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent">
                      <option value="nw">North West (NW)</option>
                      <option value="ne">North East (NE)</option>
                      <option value="sw">South West (SW)</option>
                      <option value="se">South East (SE)</option>
                  </select>
              </div>
            )}

            {selectedEntity.type === 'mirror' && (
              <div>
                <label className="text-gray-400 block mb-1">Mirror Angle</label>
                <div className="grid grid-cols-4 gap-1">
                    {(['/', '\\', '0', '90', 'nw', 'ne', 'sw', 'se'] as const).map(angle => (
                        <button key={angle} onClick={() => updateEntity({...selectedEntity, angle} as any)} className={`p-1 rounded border text-[10px] transition-all ${ (selectedEntity as MirrorEntity).angle === angle ? 'bg-lumina-accent text-lumina-bg border-lumina-accent' : 'bg-lumina-bg text-gray-400 border-lumina-border hover:border-gray-500' }`}>{angle}</button>
                    ))}
                </div>
              </div>
            )}

            {selectedEntity.type === 'switch' && (
              <div className="space-y-3">
                <button onClick={() => updateEntity({...selectedEntity, isOn: !(selectedEntity as SwitchEntity).isOn})} className={`w-full p-2 rounded font-bold border transition-all ${ (selectedEntity as SwitchEntity).isOn ? 'bg-green-600/20 text-green-400 border-green-600' : 'bg-red-600/20 text-red-400 border-red-600'}`}>
                  { (selectedEntity as SwitchEntity).isOn ? 'Initial: CONDUCT' : 'Initial: OPEN' }
                </button>
                <div>
                  <label className="text-gray-400 block mb-1">Sync ID (Optional)</label>
                  <input
                    type="text"
                    value={(selectedEntity as SwitchEntity).sync_id || ''}
                    onChange={e => updateEntity({...selectedEntity, sync_id: e.target.value})}
                    className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent"
                    placeholder="station_power"
                  />
                  <p className="text-[10px] text-gray-500 mt-1">Cross-level sync identifier</p>
                </div>
              </div>
            )}

            {selectedEntity.type === 'goal' && (
              <div className="space-y-3">
                <div>
                  <label className="text-gray-400 block mb-1">Sync ID (Optional)</label>
                  <input
                    type="text"
                    value={(selectedEntity as GoalEntity).sync_id || ''}
                    onChange={e => updateEntity({...selectedEntity, sync_id: e.target.value})}
                    className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent"
                    placeholder="hub_1_2"
                  />
                  <p className="text-[10px] text-gray-500 mt-1">Triggered Goal will unlock matching Blocker</p>
                </div>
              </div>
            )}

            {selectedEntity.type === 'blocker' && (
              <div className="space-y-3">
                <div>
                  <label className="text-gray-400 block mb-1">Sync ID</label>
                  <input
                    type="text"
                    value={(selectedEntity as BlockerEntity).sync_id || ''}
                    onChange={e => updateEntity({...selectedEntity, sync_id: e.target.value})}
                    className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent"
                    placeholder="hub_1_2"
                  />
                  <p className="text-[10px] text-gray-500 mt-1">Hidden when matching Goal has been triggered</p>
                </div>
              </div>
            )}

            {selectedEntity.type === 'level_door' && (
              <div className="space-y-3">
                <div>
                  <label className="text-gray-400 block mb-1">Target Level Path</label>
                  <input
                    type="text"
                    value={(selectedEntity as LevelDoorEntity).target_level}
                    onChange={e => updateEntity({...selectedEntity, target_level: e.target.value})}
                    className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent"
                    placeholder="res://levels/1.1.kdl"
                  />
                </div>
              </div>
            )}

            {selectedEntity.type === 'player' && (
              <div>
                <label className="text-gray-400 block mb-1">Bait Count</label>
                <input 
                  type="number" 
                  min="0"
                  max="10"
                  value={(selectedEntity as PlayerEntity).bait_count || 0} 
                  onChange={e => updateEntity({...selectedEntity, bait_count: parseInt(e.target.value) || 0})} 
                  className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent"
                  placeholder="0"
                />
              </div>
            )}

            {selectedEntity.type === 'interactable_note' && (
              <div className="space-y-3">
                <div>
                  <label className="text-gray-400 block mb-1">Note ID</label>
                  <input 
                    type="text" 
                    value={(selectedEntity as InteractableNoteEntity).note_id} 
                    onChange={e => updateEntity({...selectedEntity, note_id: e.target.value})} 
                    className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent"
                    placeholder="welcome_note"
                  />
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Display Title</label>
                  <input 
                    type="text" 
                    value={(selectedEntity as InteractableNoteEntity).display_title} 
                    onChange={e => updateEntity({...selectedEntity, display_title: e.target.value})} 
                    className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent"
                    placeholder="Welcome"
                  />
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Interaction Type</label>
                  <select 
                    value={(selectedEntity as InteractableNoteEntity).interaction_type} 
                    onChange={e => updateEntity({...selectedEntity, interaction_type: e.target.value as any})} 
                    className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent"
                  >
                    <option value="touch">Touch</option>
                    <option value="press">Press</option>
                    <option value="both">Both</option>
                  </select>
                </div>
                <button
                  onClick={() => onOpenNarrativePanel((selectedEntity as InteractableNoteEntity).note_id)}
                  className="w-full p-2 rounded bg-lumina-bg border border-lumina-border text-xs text-gray-200 hover:border-lumina-accent hover:text-white transition-all"
                >
                  Analyze Package Links
                </button>
              </div>
            )}

            {selectedEntity.type === 'interactable_terminal' && (
              <div className="space-y-3">
                <div>
                  <label className="text-gray-400 block mb-1">Terminal ID</label>
                  <input 
                    type="text" 
                    value={(selectedEntity as InteractableTerminalEntity).terminal_id} 
                    onChange={e => updateEntity({...selectedEntity, terminal_id: e.target.value})} 
                    className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent"
                    placeholder="lab_terminal_01"
                  />
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Content File (Legacy)</label>
                  <input 
                    type="text" 
                    value={(selectedEntity as InteractableTerminalEntity).content_file} 
                    onChange={e => updateEntity({...selectedEntity, content_file: e.target.value})} 
                    className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent"
                    placeholder="terminals/lab_terminal_01.md"
                  />
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Interaction Type</label>
                  <select 
                    value={(selectedEntity as InteractableTerminalEntity).interaction_type} 
                    onChange={e => updateEntity({...selectedEntity, interaction_type: e.target.value as any})} 
                    className="w-full bg-lumina-bg border border-lumina-border rounded p-2 text-white text-xs outline-none focus:border-lumina-accent"
                  >
                    <option value="touch">Touch</option>
                    <option value="press">Press</option>
                    <option value="both">Both</option>
                  </select>
                </div>
                <button
                  onClick={() => onOpenNarrativePanel((selectedEntity as InteractableTerminalEntity).terminal_id)}
                  className="w-full p-2 rounded bg-lumina-bg border border-lumina-border text-xs text-gray-200 hover:border-lumina-accent hover:text-white transition-all"
                >
                  Analyze Package Links
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="h-40 border border-dashed border-lumina-border rounded flex flex-col items-center justify-center text-gray-600 gap-2 italic text-center px-4">
            <MousePointer2 size={24} />
            <span className="text-[10px]">选择对象进行 KDL 参数编辑</span>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-lumina-border bg-lumina-bg/50 space-y-2">
        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={onSaveLocal}
            disabled={isSaving}
            className="p-2.5 bg-emerald-500 text-lumina-bg rounded-lg font-bold text-xs flex items-center justify-center gap-2 hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-900/20 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Save size={16} /> {isSaving ? 'Saving...' : 'Save'}
          </button>
          <button onClick={onExport} className="p-2.5 bg-lumina-accent text-lumina-bg rounded-lg font-bold text-xs flex items-center justify-center gap-2 hover:bg-sky-400 transition-all shadow-lg shadow-sky-900/20 active:scale-95"><Download size={16}/> Export</button>
          <label className="p-2.5 bg-lumina-panel border border-lumina-border rounded-lg text-xs flex items-center justify-center gap-2 cursor-pointer hover:bg-gray-700 transition-all text-white font-bold active:scale-95"><Upload size={16}/> Import<input type="file" className="hidden" accept=".kdl" onChange={onImport}/></label>
        </div>
        <button onClick={onAutoFloorAll} className="w-full p-2.5 bg-lumina-panel border border-lumina-border rounded-lg text-xs flex items-center justify-center gap-2 hover:bg-gray-700 transition-all text-white font-bold active:scale-95">
          <Layout size={16}/> Auto Floor All Levels
        </button>
        {saveStatus ? <p className="text-[10px] text-gray-400">{saveStatus}</p> : null}
      </div>
    </div>
  );
};

export default Sidebar;
