export enum AppPhase {
  INTRO = 'INTRO',
  SCANNING = 'SCANNING',
  PREVIEW = 'PREVIEW',
  SOLVING = 'SOLVING',
}

export enum CubeFace {
  FRONT = 'Front',
  RIGHT = 'Right',
  BACK = 'Back',
  LEFT = 'Left',
  UP = 'Up',
  DOWN = 'Down',
}

export type Color = 'white' | 'yellow' | 'red' | 'orange' | 'green' | 'blue' | 'gray';

// 3x3 grid of colors
export type FaceGrid = Color[][];

export interface CubeState {
  [CubeFace.FRONT]: FaceGrid;
  [CubeFace.RIGHT]: FaceGrid;
  [CubeFace.BACK]: FaceGrid;
  [CubeFace.LEFT]: FaceGrid;
  [CubeFace.UP]: FaceGrid;
  [CubeFace.DOWN]: FaceGrid;
}

export interface SolveMove {
  move: string;
  description: string;
  rotationAxis: 'x' | 'y' | 'z';
  direction: 1 | -1;
}
