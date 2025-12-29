
export type ToolType = 
  | 'select' | 'wall' | 'light' | 'switch' | 'mirror_slash' | 'mirror_backslash' 
  | 'exit' | 'eraser' | 'wire' | 'load' | 'white_wall' | 'player' 
  | 'crate' | 'pressure_plate' | 'emergency_battery' | 'optical_comparator' 
  | 'mobile_conductive_plate';

export interface Point {
  x: number;
  y: number;
}

export interface LevelMetadata {
  name: string;
  title: string;
  width: number;
  height: number;
}

export interface WallSegment {
  id: string; // Unique ID: "x1,y1-x2,y2"
  p1: Point;
  p2: Point;
}

export interface BaseEntity {
  id: string; // UUID for internal React keys
  x: number;
  y: number;
}

export interface PlayerEntity extends BaseEntity {
  type: 'player';
}

export interface LightEntity extends BaseEntity {
  type: 'light';
  lightId: string;
  angle?: 'nw' | 'ne' | 'sw' | 'se' | 'none';
}

export interface SwitchEntity extends BaseEntity {
  type: 'switch';
  direction: 'north' | 'south' | 'east' | 'west'; 
  on: boolean; // Initial gate state
}

export interface MirrorEntity extends BaseEntity {
  type: 'mirror';
  mirrorType: '/' | '\\';
}

export interface ExitEntity extends BaseEntity {
  type: 'exit';
}

export interface WireEntity extends BaseEntity {
  type: 'wire';
  direction: 'north' | 'south' | 'east' | 'west';
}

export interface LoadEntity extends BaseEntity {
  type: 'load';
  lightId: string;
}

export interface WhiteWallEntity extends BaseEntity {
  type: 'white_wall';
}

export interface CrateEntity extends BaseEntity {
  type: 'crate';
  is_glass?: boolean;
}

export interface PressurePlateEntity extends BaseEntity {
  type: 'pressure_plate';
  circuitOutput: Point; // Vertex coordinate
}

export interface BatteryEntity extends BaseEntity {
  type: 'emergency_battery';
  circuitOutput?: Point; // Vertex coordinate
  light_radius?: number;
}

export interface ComparatorEntity extends BaseEntity {
  type: 'optical_comparator';
  circuitOutput: Point; // Vertex coordinate
  activation_duration?: number;
}

export interface ConductivePlateEntity extends BaseEntity {
  type: 'mobile_conductive_plate';
}

export type Entity = 
  | LightEntity | SwitchEntity | MirrorEntity | ExitEntity | WireEntity 
  | LoadEntity | WhiteWallEntity | PlayerEntity | CrateEntity 
  | PressurePlateEntity | BatteryEntity | ComparatorEntity | ConductivePlateEntity;

export interface LayerVisibility {
  walls: boolean;
  circuits: boolean;
  entities: boolean;
  grid: boolean;
}

export interface LevelData {
  metadata: LevelMetadata;
  walls: WallSegment[];
  entities: Entity[];
}
