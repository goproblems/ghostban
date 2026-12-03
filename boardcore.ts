import {SGF_LETTERS} from './const';

const cloneMatrix = (mat: number[][]) => mat.map(row => [...row]);

// TODO: Duplicate with helpers.ts to avoid circular dependency
export const sgfToPos = (str: string) => {
  const ki = str[0] === 'B' ? 1 : -1;
  const tempStr = /\[(.*)\]/.exec(str);
  if (tempStr) {
    const pos = tempStr[1];
    const x = SGF_LETTERS.indexOf(pos[0]);
    const y = SGF_LETTERS.indexOf(pos[1]);
    return {x, y, ki};
  }
  return {x: -1, y: -1, ki: 0};
};

const neighbors = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

// Point indexes use the board's column-major layout.
const groupWithoutLiberties = (
  mat: number[][],
  x: number,
  y: number,
  color: number,
  visited: Uint8Array,
  stopAtLiberty = false,
) => {
  const height = mat[0].length;
  const group = [x * height + y];
  visited[group[0]] = 1;
  let hasLiberty = false;
  for (let index = 0; index < group.length; index++) {
    const point = group[index];
    const col = Math.floor(point / height);
    const row = point % height;
    for (const [dx, dy] of neighbors) {
      const nx = col + dx;
      const ny = row + dy;
      const value = mat[nx]?.[ny];
      if (value === 0) {
        if (stopAtLiberty) return null;
        hasLiberty = true;
      } else if (value === color) {
        const next = nx * height + ny;
        if (!visited[next]) {
          visited[next] = 1;
          group.push(next);
        }
      }
    }
  }
  return hasLiberty ? null : group;
};

const captureAdjacent = (
  mat: number[][],
  x: number,
  y: number,
  color: number,
) => {
  const captured: number[] = [];
  const height = mat[0]?.length ?? 0;
  let visited: Uint8Array | undefined;
  for (const [dx, dy] of neighbors) {
    const nx = x + dx;
    const ny = y + dy;
    if (mat[nx]?.[ny] !== color) continue;
    const point = nx * height + ny;
    visited ??= new Uint8Array(mat.length * height);
    if (visited[point]) continue;
    const group = groupWithoutLiberties(mat, nx, ny, color, visited);
    if (group) {
      for (const index of group) captured.push(index);
    }
  }

  // Test every neighboring group on the same position before removing stones.
  for (const index of captured) {
    mat[Math.floor(index / height)][index % height] = 0;
  }
  return captured;
};

export const execCapture = (
  mat: number[][],
  i: number,
  j: number,
  ki: number
) => {
  captureAdjacent(mat, i, j, ki);
  return mat;
};

export const placeStone = (
  mat: number[][],
  x: number,
  y: number,
  color: number,
) => {
  mat[x][y] = color;
  return captureAdjacent(mat, x, y, -color);
};

/**
 * Compare if two board states are completely identical
 */
export const boardStatesEqual = (
  board1: number[][],
  board2: number[][]
): boolean => {
  if (board1.length !== board2.length) return false;

  for (let i = 0; i < board1.length; i++) {
    if (board1[i].length !== board2[i].length) return false;
    for (let j = 0; j < board1[i].length; j++) {
      if (board1[i][j] !== board2[i][j]) return false;
    }
  }

  return true;
};

/**
 * Simulate the board state after making a move at specified position (including captures)
 */
export const simulateMoveWithCapture = (
  mat: number[][],
  i: number,
  j: number,
  ki: number
): number[][] => {
  const newMat = cloneMatrix(mat);
  placeStone(newMat, i, j, ki);
  return newMat;
};

export const tryMove = (
  mat: number[][],
  i: number,
  j: number,
  ki: number,
  previousBoardState?: number[][] | null,
) => {
  if (!ki || mat[i]?.[j] !== 0) return null;
  const next = cloneMatrix(mat);
  const captured = placeStone(next, i, j, ki);

  if (previousBoardState && boardStatesEqual(next, previousBoardState))
    return null;
  if (
    captured.length === 0 &&
    !neighbors.some(([dx, dy]) => next[i + dx]?.[j + dy] === 0)
  ) {
    const visited = new Uint8Array(next.length * next[0].length);
    if (groupWithoutLiberties(next, i, j, ki, visited, true)) return null;
  }
  return {mat: next, captured};
};

export const canMove = (
  mat: number[][],
  i: number,
  j: number,
  ki: number,
  previousBoardState?: number[][] | null
) => tryMove(mat, i, j, ki, previousBoardState) !== null;

export const showKi = (
  array: number[][],
  steps: string[],
  isCaptured = true
) => {
  let newMat = cloneMatrix(array);
  let hasMoved = false;
  steps.forEach(str => {
    const {
      x,
      y,
      ki,
    }: {
      x: number;
      y: number;
      ki: number;
    } = sgfToPos(str);
    if (isCaptured) {
      const move = tryMove(newMat, x, y, ki);
      if (move) {
        newMat = move.mat;
        hasMoved = true;
      }
    } else {
      newMat[x][y] = ki;
      hasMoved = true;
    }
  });

  return {
    arrangement: newMat,
    hasMoved,
  };
};
