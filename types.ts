
export type ToolType = 
  | 'select' | 'wall' | 'light' | 'switch' | 'mirror' 
  | 'goal' | 'eraser' | 'wire' | 'white_wall' | 'player' 
  | 'box' | 'glass_box' | 'pressure_plate' | 'emergency_battery' | 'comparator' 
  | 'mobile_conductive_plate' | 'floor' | 'creature' | 'bait' | 'level_door' | 'blocker'
  | 'interactable_note' | 'interactable_terminal';

export interface Point {
  x: number;
  y: number;
}

export interface LevelMetadata {
  name: string;
  width: number;
  height: number;
}

export interface WallSegment {
  id: string;
  p1: Point;
  p2: Point;
}

export interface BaseEntity {
  id: string;
  x: number;
  y: number;
}

export interface PlayerEntity extends BaseEntity {
  type: 'player';
  bait_count?: number;
}

export interface GoalEntity extends BaseEntity {
  type: 'goal';
  sync_id?: string;
}

export interface BlockerEntity extends BaseEntity {
  type: 'blocker';
  sync_id?: string;
}

export interface LightEntity extends BaseEntity {
  type: 'light';
  offset: 'nw' | 'ne' | 'sw' | 'se';
  input: Point; // Vertex coordinate
}

export interface SwitchEntity extends BaseEntity {
  type: 'switch';
  p1: Point; // Start vertex
  p2: Point; // End vertex
  target: Point; // Interaction cell
  isOn: boolean;
  sync_id?: string; // Optional cross-level sync identifier (v1.8)
}

export interface MirrorEntity extends BaseEntity {
  type: 'mirror';
  angle: '/' | '\\' | '0' | '90' | 'nw' | 'ne' | 'sw' | 'se';
}

export interface WireEntity {
  id: string;
  p1: Point;
  p2: Point;
}

export interface WhiteWallEntity extends BaseEntity {
  type: 'white_wall';
}

export interface BoxEntity extends BaseEntity {
  type: 'box';
  is_glass: boolean;
}

export interface PowerSourceEntity extends BaseEntity {
  type: 'pressure_plate' | 'emergency_battery' | 'comparator';
  output: Point; // Vertex coordinate
}

export interface ConductivePlateEntity extends BaseEntity {
  type: 'mobile_conductive_plate';
}

export interface FloorEntity extends BaseEntity {
  type: 'floor';
}

export interface CreatureEntity extends BaseEntity {
  type: 'creature';
}

export interface BaitEntity extends BaseEntity {
  type: 'bait';
  is_active?: boolean;
}

export interface LevelDoorEntity extends BaseEntity {
  type: 'level_door';
  target_level: string;
  initial_state: 'unlocked';
}

export interface InteractableNoteEntity extends BaseEntity {
  type: 'interactable_note';
  note_id: string;
  display_title: string;
  interaction_type: 'touch' | 'press' | 'both';
}

export interface InteractableTerminalEntity extends BaseEntity {
  type: 'interactable_terminal';
  terminal_id: string;
  content_file: string;
  interaction_type: 'touch' | 'press' | 'both';
}

export type Entity = 
  | PlayerEntity | GoalEntity | LightEntity | SwitchEntity | MirrorEntity 
  | WhiteWallEntity | BoxEntity | PowerSourceEntity | ConductivePlateEntity | FloorEntity | CreatureEntity | BaitEntity | LevelDoorEntity
  | BlockerEntity | InteractableNoteEntity | InteractableTerminalEntity;

export interface LayerVisibility {
  walls: boolean;
  circuits: boolean;
  entities: boolean;
  grid: boolean;
}

export interface LevelData {
  metadata: LevelMetadata;
  walls: WallSegment[];
  wires: WireEntity[];
  entities: Entity[];
}
