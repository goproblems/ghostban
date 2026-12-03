import {calcHash, findPropertyEnd, getDeduplicatedProps} from './helpers';

import {TreeModel, TNode} from './tree';
import {
  MoveProp,
  SetupProp,
  RootProp,
  GameInfoProp,
  SgfPropBase,
  NodeAnnotationProp,
  MoveAnnotationProp,
  MarkupProp,
  CustomProp,
  ROOT_PROP_LIST,
  MOVE_PROP_LIST,
  SETUP_PROP_LIST,
  MARKUP_PROP_LIST,
  NODE_ANNOTATION_PROP_LIST,
  MOVE_ANNOTATION_PROP_LIST,
  GAME_INFO_PROP_LIST,
  CUSTOM_PROP_LIST,
} from './props';
import {SgfNode} from './types';

const propertyReaders = new Map<
  string,
  (model: SgfNode, values: string[]) => void
>();

for (const token of MOVE_PROP_LIST) {
  propertyReaders.set(token, (model, values) =>
    model.moveProps.push(new MoveProp(token, values[0])),
  );
}
for (const token of SETUP_PROP_LIST) {
  propertyReaders.set(token, (model, values) =>
    model.setupProps.push(
      new SetupProp(
        token,
        values.map(value => value.trim()),
      ),
    ),
  );
}
for (const token of ROOT_PROP_LIST) {
  propertyReaders.set(token, (model, values) =>
    model.rootProps.push(new RootProp(token, values[0])),
  );
}
for (const token of MARKUP_PROP_LIST) {
  propertyReaders.set(token, (model, values) =>
    model.markupProps.push(new MarkupProp(token, values)),
  );
}
for (const token of GAME_INFO_PROP_LIST) {
  propertyReaders.set(token, (model, values) =>
    model.gameInfoProps.push(new GameInfoProp(token, values[0])),
  );
}
for (const token of NODE_ANNOTATION_PROP_LIST) {
  propertyReaders.set(token, (model, values) =>
    model.nodeAnnotationProps.push(new NodeAnnotationProp(token, values[0])),
  );
}
for (const token of MOVE_ANNOTATION_PROP_LIST) {
  propertyReaders.set(token, (model, values) =>
    model.moveAnnotationProps.push(new MoveAnnotationProp(token, values[0])),
  );
}
for (const token of CUSTOM_PROP_LIST) {
  propertyReaders.set(token, (model, values) =>
    model.customProps.push(new CustomProp(token, values[0])),
  );
}

const isIdentifierChar = (code: number) =>
  (code >= 65 && code <= 90) ||
  (code >= 97 && code <= 122) ||
  (code >= 48 && code <= 57) ||
  code === 95;

const skipWhitespace = (sgf: string, start: number) => {
  let index = start;
  while (index < sgf.length && /\s/.test(sgf[index])) index++;
  return index;
};

/**
 * Represents an SGF (Smart Game Format) file.
 */
export class Sgf {
  NEW_NODE = ';';
  BRANCHING = ['(', ')'];
  PROPERTY = ['[', ']'];
  LIST_IDENTITIES = [
    'AW',
    'AB',
    'AE',
    'AR',
    'CR',
    'DD',
    'LB',
    'LN',
    'MA',
    'SL',
    'SQ',
    'TR',
    'VW',
    'TB',
    'TW',
  ];
  NODE_DELIMITERS = [this.NEW_NODE].concat(this.BRANCHING);

  tree: TreeModel = new TreeModel();
  root: TNode | null = null;
  node: TNode | null = null;
  currentNode: TNode | null = null;
  parentNode: TNode | null = null;
  nodeProps: Map<string, string> = new Map();
  nodeMap: Map<string, TNode> = new Map();
  pathMap: Map<string, TNode[]> = new Map();

  /**
   * Constructs a new instance of the Sgf class.
   * @param content The content of the Sgf, either as a string or as a TNode(Root node).
   * @param parseOptions The options for parsing the Sgf content.
   */
  constructor(
    private content?: string | TNode,
    private parseOptions: {
      enableNodeMap?: boolean;
      enablePathMap?: boolean;
      allowCustomProps?: boolean;
    } = {}
  ) {
    if (typeof content === 'string') {
      this.parse(content);
    } else if (typeof content === 'object') {
      this.setRoot(content);
    }
  }

  /**
   * Sets the root node of the SGF tree.
   *
   * @param root The root node to set.
   * @returns The updated SGF instance.
   */
  setRoot(root: TNode) {
    this.root = root;
    return this;
  }

  /**
   * Converts the current SGF tree to an SGF string representation.
   * @returns The SGF string representation of the tree.
   */
  toSgf() {
    return `(${this.nodeToString(this.root)})`;
  }

  /**
   * Converts the game tree to SGF format without including analysis data.
   *
   * @returns The SGF representation of the game tree.
   */
  toSgfWithoutAnalysis() {
    const sgf = `(${this.nodeToString(this.root)})`;
    return sgf.replace(/](A\[.*?\])/g, ']');
  }

  /**
   * Parses the given SGF (Smart Game Format) string.
   *
   * @param sgf - The SGF string to parse.
   */
  parse(sgf: string) {
    if (!sgf) return;

    this.root = this.currentNode = this.parentNode = null;
    this.nodeMap.clear();
    this.pathMap.clear();

    let counter = 0;
    let properties: Array<[string, string[]]> = [];
    const stack: TNode[] = [];
    const idOccurrences = new Map<string, number>();

    const appendNode = () => {
      if (properties.length === 0) return;
      const parent = this.currentNode;
      const model: SgfNode = {
        id: '',
        name: '',
        index: counter++,
        number: 0,
        moveProps: [],
        setupProps: [],
        rootProps: [],
        markupProps: [],
        gameInfoProps: [],
        nodeAnnotationProps: [],
        moveAnnotationProps: [],
        customProps: [],
      };
      for (const [token, values] of properties) {
        const read = propertyReaders.get(token);
        if (read) read(model, values);
        else if (this.parseOptions.allowCustomProps && /^[A-Z]+$/.test(token)) {
          model.customProps.push(new CustomProp(token, values[0]));
        }
      }
      properties = [];

      const hash = calcHash(parent, model.moveProps);
      const occurrences = (idOccurrences.get(hash) ?? 0) + 1;
      idOccurrences.set(hash, occurrences);
      model.id = model.name =
        occurrences === 1 ? hash : hash + '-' + occurrences;

      const node = this.tree.parse(model);
      if (parent) {
        parent.addChild(node);
        const rootMove = Number(
          parent.isRoot() && parent.model.moveProps.length > 0,
        );
        model.number =
          parent.model.number + rootMove + Number(model.moveProps.length > 0);
      } else {
        this.root = this.parentNode = node;
      }
      this.currentNode = node;

      if (this.parseOptions.enableNodeMap) this.nodeMap.set(model.id, node);
      if (this.parseOptions.enablePathMap) {
        const path = parent ? this.pathMap.get(parent.model.id) : undefined;
        this.pathMap.set(model.id, path ? [...path, node] : [node]);
      }
    };

    for (let index = 0; index < sgf.length;) {
      const char = sgf[index];
      if (char === ';' || char === '(' || char === ')') {
        appendNode();
        if (char === '(' && this.currentNode) stack.push(this.currentNode);
        if (char === ')' && stack.length > 0) this.currentNode = stack.pop()!;
        index++;
        continue;
      }
      if (!isIdentifierChar(sgf.charCodeAt(index))) {
        // Skip an unattached value when reading old, imperfect SGF.
        if (char === '[') {
          const end = findPropertyEnd(sgf, index + 1);
          index = end < 0 ? sgf.length : end + 1;
        } else {
          index++;
        }
        continue;
      }

      const start = index;
      while (isIdentifierChar(sgf.charCodeAt(index))) index++;
      const token = sgf.slice(start, index);
      index = skipWhitespace(sgf, index);
      const values: string[] = [];
      while (sgf[index] === '[') {
        const end = findPropertyEnd(sgf, index + 1);
        if (end < 0) {
          index = sgf.length;
          break;
        }
        values.push(sgf.slice(index + 1, end));
        index = skipWhitespace(sgf, end + 1);
      }
      if (values.length > 0) properties.push([token, values]);
    }
    appendNode();
  }

  /**
   * Converts a node to a string representation.
   *
   * @param node - The node to convert.
   * @returns The string representation of the node.
   */
  private nodeToString(node: any) {
    let content = '';
    node.walk((n: TNode) => {
      const {
        rootProps,
        moveProps,
        customProps,
        setupProps,
        markupProps,
        nodeAnnotationProps,
        moveAnnotationProps,
        gameInfoProps,
      } = n.model;
      const nodes = [
        ...rootProps,
        ...customProps,
        ...moveProps,
        ...getDeduplicatedProps(setupProps),
        ...getDeduplicatedProps(markupProps),
        ...gameInfoProps,
        ...nodeAnnotationProps,
        ...moveAnnotationProps,
      ];
      content += ';';
      nodes.forEach((n: SgfPropBase) => {
        content += n.toString();
      });
      if (n.children.length > 1) {
        n.children.forEach((child: TNode) => {
          content += `(${this.nodeToString(child)})`;
        });
      }
      return n.children.length < 2;
    });
    return content;
  }
}
