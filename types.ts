export interface GridMetadata {
  width: number;
  height: number;
  maxDepth: number;
}

export interface DraftDocument {
  version: 1;
  metadata: GridMetadata;
  depths: number[];
  updatedAt: string;
  sourceImagePath: string | null;
}
