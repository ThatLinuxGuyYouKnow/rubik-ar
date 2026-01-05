import { CubeFace, Color } from './types';

export const FACES_ORDER = [
  CubeFace.FRONT,
  CubeFace.RIGHT,
  CubeFace.BACK,
  CubeFace.LEFT,
  CubeFace.UP,
  CubeFace.DOWN,
];

export const COLOR_MAP: Record<Color, string> = {
  white: '#ffffff',
  yellow: '#facc15', // yellow-400
  red: '#ef4444', // red-500
  orange: '#f97316', // orange-500
  green: '#22c55e', // green-500
  blue: '#3b82f6', // blue-500
  gray: '#3f3f46', // zinc-700 (placeholder)
};

// A dummy scrambled state to simulate a successful scan
export const DUMMY_SCRAMBLED_STATE: Record<CubeFace, Color[][]> = {
  [CubeFace.FRONT]: [
    ['red', 'blue', 'red'],
    ['green', 'green', 'white'],
    ['orange', 'yellow', 'blue']
  ],
  [CubeFace.RIGHT]: [
    ['blue', 'orange', 'yellow'],
    ['red', 'red', 'green'],
    ['white', 'white', 'yellow']
  ],
  [CubeFace.BACK]: [
    ['orange', 'green', 'orange'],
    ['blue', 'blue', 'yellow'],
    ['red', 'white', 'green']
  ],
  [CubeFace.LEFT]: [
    ['green', 'red', 'white'],
    ['orange', 'orange', 'blue'],
    ['yellow', 'red', 'white']
  ],
  [CubeFace.UP]: [
    ['white', 'white', 'blue'],
    ['yellow', 'white', 'red'],
    ['green', 'orange', 'green']
  ],
  [CubeFace.DOWN]: [
    ['yellow', 'yellow', 'green'],
    ['white', 'yellow', 'orange'],
    ['blue', 'blue', 'red']
  ],
};
