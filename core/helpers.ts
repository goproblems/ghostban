import SparkMD5 from 'spark-md5';
import {TNode} from './tree';
import {MoveProp, SgfPropBase} from './props';

export const calcHash = (
  node: TNode | null | undefined,
  moveProps: MoveProp[] = []
): string => {
  let fullname = 'n';
  if (moveProps.length > 0) {
    fullname += `${moveProps[0].token}${moveProps[0].value}`;
  }
  // The parent ID already incorporates the path to that parent.
  return node
    ? SparkMD5.hash(`${node.model.id}=>${fullname}`).slice(0, 16)
    : SparkMD5.hash(fullname).slice(0, 6);
};

export const findPropertyEnd = (sgf: string, start: number) => {
  for (let index = start; index < sgf.length; index++) {
    if (sgf[index] === '\\') index++;
    else if (sgf[index] === ']') return index;
  }
  return -1;
};

export function isCharacterInNode(
  sgf: string,
  n: number,
  nodes = ['C', 'TM', 'GN', 'PC']
): boolean {
  const pattern = new RegExp(`(${nodes.join('|')})\\[([^\\]]*)\\]`, 'g');
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(sgf)) !== null) {
    const contentStart = match.index + match[1].length + 1; // +1 for the '['
    const contentEnd = contentStart + match[2].length;
    if (n >= contentStart && n <= contentEnd) {
      return true;
    }
  }

  return false;
}

type Range = [number, number];

export function buildPropertyValueRanges(
  sgf: string,
  keys?: string[]
): Range[] {
  const ranges: Range[] = [];
  const pattern =
    keys && keys.length > 0
      ? new RegExp(`\\b(${keys.join('|')})\\[`, 'g')
      : /\b([A-Z]+)\[/g;

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(sgf)) !== null) {
    const start = pattern.lastIndex;
    const end = findPropertyEnd(sgf, start);
    if (end < 0) break;
    ranges.push([start, end]);
    pattern.lastIndex = end + 1;
  }

  return ranges;
}

export function isInAnyRange(index: number, ranges: Range[]): boolean {
  // ranges must be sorted
  let left = 0;
  let right = ranges.length - 1;

  while (left <= right) {
    const mid = (left + right) >> 1;
    const [start, end] = ranges[mid];

    if (index < start) {
      right = mid - 1;
    } else if (index > end) {
      left = mid + 1;
    } else {
      return true;
    }
  }

  return false;
}

export const getDeduplicatedProps = (targetProps: SgfPropBase[]) => {
  const unique = new Map<string, SgfPropBase>();
  for (const prop of targetProps) {
    const key = `${prop.token}\0${prop.value}`;
    unique.delete(key);
    unique.set(key, prop);
  }
  return [...unique.values()];
};

export const isMoveNode = (n: TNode) => {
  return n.model.moveProps.length > 0;
};

export const isRootNode = (n: TNode) => {
  return n.model.rootProps.length > 0 || n.isRoot();
};

export const isSetupNode = (n: TNode) => {
  return n.model.setupProps.length > 0;
};

export const getNodeNumber = (n: TNode, parent?: TNode) => {
  const path = n.getPath();
  let movesCount = path.filter(n => isMoveNode(n)).length;
  if (parent) {
    movesCount += parent.getPath().filter(n => isMoveNode(n)).length;
  }
  return movesCount;
};
