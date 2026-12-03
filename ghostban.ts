import {
  calcVisibleArea,
  reverseOffset,
  zeros,
  empty,
  a1ToPos,
  a1ToIndex,
  offsetA1Move,
  canMove,
} from './helper';
import {
  A1_LETTERS,
  A1_NUMBERS,
  DEFAULT_OPTIONS,
  MAX_BOARD_SIZE,
  THEME_RESOURCES,
  BASE_THEME_CONFIG,
} from './const';
import {
  Cursor,
  Markup,
  Theme,
  Ki,
  Analysis,
  GhostBanOptions,
  GhostBanOptionsParams,
  Center,
  AnalysisPointTheme,
  Effect,
  ThemeOptions,
  ThemeConfig,
  ThemePropertyKey,
  ThemeContext,
  CustomMarkupRenderer,
} from './types';

import {ImageStone, FlatStone} from './stones';
import AnalysisPoint from './stones/AnalysisPoint';

import {
  CircleMarkup,
  CrossMarkup,
  TextMarkup,
  SquareMarkup,
  TriangleMarkup,
  GreenPlusMarkup,
  RedCrossMarkup,
  YellowTriangleMarkup,
  NodeMarkup,
  ActiveNodeMarkup,
  CircleSolidMarkup,
  HighlightMarkup,
} from './markups';
import {BanEffect} from './effects';

const getThemeResources = (
  theme: Theme,
  themeResources: any,
  boardSize: number = 512
) => {
  const resources = themeResources[theme];
  if (!resources) return null;

  // If board size < 256 and microRes exists, use microRes resources
  if (boardSize < 256 && resources.microRes) {
    return {
      board: resources.microRes.board || resources.board,
      blacks:
        resources.microRes.blacks?.length > 0
          ? resources.microRes.blacks
          : resources.blacks,
      whites:
        resources.microRes.whites?.length > 0
          ? resources.microRes.whites
          : resources.whites,
    };
  }

  // If board size < 512 and lowRes exists, use lowRes resources
  if (boardSize < 512 && resources.lowRes) {
    return {
      board: resources.lowRes.board || resources.board,
      blacks:
        resources.lowRes.blacks?.length > 0
          ? resources.lowRes.blacks
          : resources.blacks,
      whites:
        resources.lowRes.whites?.length > 0
          ? resources.lowRes.whites
          : resources.whites,
    };
  }

  // Otherwise use regular resources
  return {
    board: resources.board,
    blacks: resources.blacks,
    whites: resources.whites,
  };
};

// Get all theme resources for preloading (all resolutions)
const getAllThemeResources = (theme: Theme, themeResources: any) => {
  const resources = themeResources[theme];
  if (!resources) return [];

  const allImages: string[] = [];

  // Add regular resolution resources
  if (resources.board) allImages.push(resources.board);
  if (resources.blacks) allImages.push(...resources.blacks);
  if (resources.whites) allImages.push(...resources.whites);

  // Add lowRes resources if they exist
  if (resources.lowRes) {
    if (resources.lowRes.board) allImages.push(resources.lowRes.board);
    if (resources.lowRes.blacks) allImages.push(...resources.lowRes.blacks);
    if (resources.lowRes.whites) allImages.push(...resources.lowRes.whites);
  }

  // Add microRes resources if they exist
  if (resources.microRes) {
    if (resources.microRes.board) allImages.push(resources.microRes.board);
    if (resources.microRes.blacks) allImages.push(...resources.microRes.blacks);
    if (resources.microRes.whites) allImages.push(...resources.microRes.whites);
  }

  // Remove duplicates
  return Array.from(new Set(allImages));
};

const images: {
  [key: string]: HTMLImageElement;
} = {};

// Helper function to set high-quality image smoothing for canvas context
const setImageSmoothingQuality = (
  ctx: CanvasRenderingContext2D | null | undefined
) => {
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }
};

function isMobileDevice() {
  return /Mobi|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
}

function preload(
  urls: string[],
  done: () => void,
  onImageLoaded?: (url: string) => void
) {
  let loaded = 0;
  const imageLoaded = () => {
    loaded++;
    if (loaded === urls.length) {
      done();
    }
  };
  for (let i = 0; i < urls.length; i++) {
    if (!images[urls[i]]) {
      images[urls[i]] = new Image();
      images[urls[i]].src = urls[i];
      images[urls[i]].onload = function () {
        imageLoaded();
        // Callback when single image load completes
        if (onImageLoaded) {
          onImageLoaded(urls[i]);
        }
      };
      images[urls[i]].onerror = function () {
        imageLoaded();
      };
    } else if (images[urls[i]].complete) {
      // Image already loaded
      imageLoaded();
    }
  }
}

let dpr = 1.0;
if (typeof window !== 'undefined') {
  dpr = window.devicePixelRatio || 1.0;
}

const DEFAULT_THEME_OPTIONS: ThemeOptions = {
  default: BASE_THEME_CONFIG,
  [Theme.Flat]: {
    boardBackgroundColor: '#e6bb85',
  },
  [Theme.Warm]: {
    boardBackgroundColor: '#C18B50',
  },
  [Theme.Dark]: {
    activeColor: '#9CA3AF',
    inactiveColor: '#666666',
    boardLineColor: '#9CA3AF',
    boardBackgroundColor: '#2B3035',
  },
  [Theme.YunziMonkeyDark]: {
    activeColor: '#A1C9AF',
    inactiveColor: '#A1C9AF',
    boardLineColor: '#A1C9AF',
    flatBlackColor: '#0E2019',
    flatBlackColorAlt: '#021D11',
    flatWhiteColor: '#A2C8B4',
    flatWhiteColorAlt: '#AFCBBC',
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    stoneRatio: 0.5115,
  },
  [Theme.HighContrast]: {
    // High contrast theme, friendly for all types of color blindness
    boardBackgroundColor: '#F5F5DC', // Beige background, gentle on eyes
    boardLineColor: '#2F4F4F', // Dark slate gray lines for high contrast
    activeColor: '#2F4F4F',
    inactiveColor: '#808080',

    // Stone colors: traditional black and white for maximum contrast and color blind friendliness
    flatBlackColor: '#000000', // Pure black - universally accessible
    flatBlackColorAlt: '#1A1A1A', // Very dark gray variant
    flatWhiteColor: '#FFFFFF', // Pure white - maximum contrast with black
    flatWhiteColorAlt: '#F8F8F8', // Very light gray variant

    // Node and markup colors - using colorblind-friendly colors that avoid red-green combinations
    positiveNodeColor: '#0284C7', // Blue (positive) - safe for all color blindness types
    negativeNodeColor: '#EA580C', // Orange (negative) - distinguishable from blue for all users
    neutralNodeColor: '#7C2D12', // Brown (neutral) - alternative to problematic colors
    defaultNodeColor: '#4B5563', // Dark gray
    warningNodeColor: '#FBBF24', // Bright yellow warning

    // Highlight and shadow
    highlightColor: '#FDE047', // Bright yellow highlight
    shadowColor: '#374151', // Dark gray shadow
  },
};

export class GhostBan {
  defaultOptions: GhostBanOptions = {
    boardSize: 19,
    dynamicPadding: false,
    padding: 10,
    extent: 3,
    interactive: false,
    coordinate: true,
    theme: Theme.BlackAndWhite,
    analysisPointTheme: AnalysisPointTheme.Default,
    background: false,
    showAnalysis: false,
    showOwnership: false,
    adaptiveBoardLine: true,
    themeOptions: DEFAULT_THEME_OPTIONS,
    themeResources: THEME_RESOURCES,
    moveSound: false,
    adaptiveStarSize: true,
    mobileIndicatorOffset: 0,
  };
  options: GhostBanOptions;
  dom: HTMLElement | undefined;
  canvas?: HTMLCanvasElement;
  board?: HTMLCanvasElement;
  analysisCanvas?: HTMLCanvasElement;
  cursorCanvas?: HTMLCanvasElement;
  markupCanvas?: HTMLCanvasElement;
  effectCanvas?: HTMLCanvasElement;
  ownershipCanvas?: HTMLCanvasElement;
  moveSoundAudio?: HTMLAudioElement;
  turn: Ki;
  private cursor: Cursor = Cursor.None;
  private cursorValue: string = '';
  private touchMoving = false;
  private touchStartPoint: DOMPoint = new DOMPoint();
  public cursorPosition: [number, number];
  public actualCursorPosition: [number, number];
  public cursorPoint: DOMPoint = new DOMPoint();
  public actualCursorPoint: DOMPoint = new DOMPoint();
  public mat: number[][];
  public markup: string[][];
  public visibleAreaMat: number[][] | undefined;
  public preventMoveMat: number[][];
  public effectMat: string[][];
  private previousBoardState: number[][] | null = null;
  maxhv: number;
  transMat: DOMMatrix;
  analysis: Analysis | null;
  visibleArea: number[][];
  nodeMarkupStyles: {
    [key: string]: {
      color: string;
      lineDash: number[];
    };
  } = {};
  private customMarkupRenderers: Record<string, CustomMarkupRenderer> = {};

  constructor(options: GhostBanOptionsParams = {}) {
    this.options = {
      ...this.defaultOptions,
      ...options,
      themeOptions: {
        ...this.defaultOptions.themeOptions,
        ...(options.themeOptions || {}),
      },
    };
    this.customMarkupRenderers = {
      ...this.getDefaultCustomMarkupRenderers(),
      ...(options.customMarkupRenderers || {}),
    };
    const size = this.options.boardSize;
    this.mat = zeros([size, size]);
    this.preventMoveMat = zeros([size, size]);
    this.markup = empty([size, size]);
    this.effectMat = empty([size, size]);
    this.turn = Ki.Black;
    this.cursorPosition = [-1, -1];
    this.actualCursorPosition = [-1, -1];
    this.maxhv = size;
    this.transMat = new DOMMatrix();
    this.analysis = null;
    this.visibleArea = [
      [0, size - 1],
      [0, size - 1],
    ];

    this.updateNodeMarkupStyles();
  }

  private getThemeProperty<T extends keyof ThemeConfig>(
    propertyKey: T
  ): ThemeConfig[T];
  private getThemeProperty(propertyKey: ThemePropertyKey): string | number;
  private getThemeProperty<T extends keyof ThemeConfig>(
    propertyKey: T | ThemePropertyKey
  ): ThemeConfig[T] | string | number {
    const key =
      typeof propertyKey === 'string' ? propertyKey : (propertyKey as string);
    const currentTheme = this.options.theme;
    const themeConfig = this.options.themeOptions[currentTheme] || {};
    const defaultConfig = this.options.themeOptions.default || {};

    const result = (themeConfig[key as keyof ThemeConfig] ||
      defaultConfig[key as keyof ThemeConfig]) as ThemeConfig[T];

    return result;
  }

  /**
   * Create theme context for markup components
   */
  private createThemeContext(): ThemeContext {
    return {
      theme: this.options.theme,
      themeOptions: this.options.themeOptions,
    };
  }

  private getDefaultCustomMarkupRenderers(): Record<
    string,
    CustomMarkupRenderer
  > {
    return {
      [Markup.GreenPlus]: ({ctx, x, y, s, ki, themeContext}) => {
        const markup = new GreenPlusMarkup(ctx, x, y, s, ki, themeContext);
        markup.draw();
      },
      [Markup.RedCross]: ({ctx, x, y, s, ki, themeContext}) => {
        const markup = new RedCrossMarkup(ctx, x, y, s, ki, themeContext);
        markup.draw();
      },
      [Markup.YellowTriangle]: ({ctx, x, y, s, ki, themeContext}) => {
        const markup = new YellowTriangleMarkup(ctx, x, y, s, ki, themeContext);
        markup.draw();
      },
    };
  }

  registerCustomMarkup(name: string, renderer: CustomMarkupRenderer) {
    this.customMarkupRenderers[name] = renderer;
  }

  unregisterCustomMarkup(name: string) {
    delete this.customMarkupRenderers[name];
  }

  setCustomMarkups(renderers: Record<string, CustomMarkupRenderer>) {
    this.customMarkupRenderers = {
      ...renderers,
    };
  }

  private updateNodeMarkupStyles() {
    const defaultDashedLineDash = [8, 6];
    const defaultDottedLineDash = [4, 4];

    this.nodeMarkupStyles = {
      [Markup.PositiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.PositiveNodeColor),
        lineDash: [],
      },
      [Markup.NegativeNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NegativeNodeColor),
        lineDash: [],
      },
      [Markup.NeutralNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NeutralNodeColor),
        lineDash: [],
      },
      [Markup.DefaultNode]: {
        color: this.getThemeProperty(ThemePropertyKey.DefaultNodeColor),
        lineDash: [],
      },
      [Markup.WarningNode]: {
        color: this.getThemeProperty(ThemePropertyKey.WarningNodeColor),
        lineDash: [],
      },
      [Markup.PositiveDashedNode]: {
        color: this.getThemeProperty(ThemePropertyKey.PositiveNodeColor),
        lineDash: defaultDashedLineDash,
      },
      [Markup.NegativeDashedNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NegativeNodeColor),
        lineDash: defaultDashedLineDash,
      },
      [Markup.NeutralDashedNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NeutralNodeColor),
        lineDash: defaultDashedLineDash,
      },
      [Markup.DefaultDashedNode]: {
        color: this.getThemeProperty(ThemePropertyKey.DefaultNodeColor),
        lineDash: defaultDashedLineDash,
      },
      [Markup.WarningDashedNode]: {
        color: this.getThemeProperty(ThemePropertyKey.WarningNodeColor),
        lineDash: defaultDashedLineDash,
      },
      [Markup.PositiveDottedNode]: {
        color: this.getThemeProperty(ThemePropertyKey.PositiveNodeColor),
        lineDash: defaultDottedLineDash,
      },
      [Markup.NegativeDottedNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NegativeNodeColor),
        lineDash: defaultDottedLineDash,
      },
      [Markup.NeutralDottedNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NeutralNodeColor),
        lineDash: defaultDottedLineDash,
      },
      [Markup.DefaultDottedNode]: {
        color: this.getThemeProperty(ThemePropertyKey.DefaultNodeColor),
        lineDash: defaultDottedLineDash,
      },
      [Markup.WarningDottedNode]: {
        color: this.getThemeProperty(ThemePropertyKey.WarningNodeColor),
        lineDash: defaultDottedLineDash,
      },
      [Markup.PositiveActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.PositiveNodeColor),
        lineDash: [],
      },
      [Markup.NegativeActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NegativeNodeColor),
        lineDash: [],
      },
      [Markup.NeutralActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NeutralNodeColor),
        lineDash: [],
      },
      [Markup.DefaultActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.DefaultNodeColor),
        lineDash: [],
      },
      [Markup.WarningActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.WarningNodeColor),
        lineDash: [],
      },
      [Markup.PositiveDashedActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.PositiveNodeColor),
        lineDash: defaultDashedLineDash,
      },
      [Markup.NegativeDashedActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NegativeNodeColor),
        lineDash: defaultDashedLineDash,
      },
      [Markup.NeutralDashedActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NeutralNodeColor),
        lineDash: defaultDashedLineDash,
      },
      [Markup.DefaultDashedActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.DefaultNodeColor),
        lineDash: defaultDashedLineDash,
      },
      [Markup.WarningDashedActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.WarningNodeColor),
        lineDash: defaultDashedLineDash,
      },
      [Markup.PositiveDottedActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.PositiveNodeColor),
        lineDash: defaultDottedLineDash,
      },
      [Markup.NegativeDottedActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NegativeNodeColor),
        lineDash: defaultDottedLineDash,
      },
      [Markup.NeutralDottedActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.NeutralNodeColor),
        lineDash: defaultDottedLineDash,
      },
      [Markup.DefaultDottedActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.DefaultNodeColor),
        lineDash: defaultDottedLineDash,
      },
      [Markup.WarningDottedActiveNode]: {
        color: this.getThemeProperty(ThemePropertyKey.WarningNodeColor),
        lineDash: defaultDottedLineDash,
      },
    };
  }

  setTurn(turn: Ki) {
    this.turn = turn;
  }

  setPreviousBoardState(boardState: number[][] | null) {
    this.previousBoardState = boardState;
  }

  getPreviousBoardState(): number[][] | null {
    return this.previousBoardState;
  }

  /**
   * Record current board state as history state for ko rule checking in next move
   */
  recordCurrentBoardState() {
    this.previousBoardState = this.mat.map(row => [...row]);
  }

  setBoardSize(size: number) {
    this.options.boardSize = Math.min(size, MAX_BOARD_SIZE);
  }

  resize() {
    if (
      !this.canvas ||
      !this.cursorCanvas ||
      !this.dom ||
      !this.board ||
      !this.markupCanvas ||
      !this.ownershipCanvas ||
      !this.analysisCanvas ||
      !this.effectCanvas
    )
      return;

    const canvases = [
      this.board,
      this.canvas,
      this.markupCanvas,
      this.ownershipCanvas,
      this.cursorCanvas,
      this.analysisCanvas,
      this.effectCanvas,
    ];

    const {size} = this.options;
    const {clientWidth} = this.dom;

    canvases.forEach(canvas => {
      if (size) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      } else {
        canvas.style.width = clientWidth + 'px';
        canvas.style.height = clientWidth + 'px';
        canvas.width = Math.floor(clientWidth * dpr);
        canvas.height = Math.floor(clientWidth * dpr);
      }
    });

    this.render();
  }

  private createCanvas(id: string, pointerEvents = true): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    canvas.id = id;
    if (!pointerEvents) {
      canvas.style.pointerEvents = 'none';
    }
    return canvas;
  }

  init(dom: HTMLElement) {
    const size = this.options.boardSize;
    this.mat = zeros([size, size]);
    this.markup = empty([size, size]);
    this.transMat = new DOMMatrix();

    this.board = this.createCanvas('ghostban-board');
    this.canvas = this.createCanvas('ghostban-canvas');
    this.ownershipCanvas = this.createCanvas('ghostban-ownership', false);
    this.markupCanvas = this.createCanvas('ghostban-markup', false);
    this.analysisCanvas = this.createCanvas('ghostban-analysis', false);
    this.cursorCanvas = this.createCanvas('ghostban-cursor');
    this.effectCanvas = this.createCanvas('ghostban-effect', false);

    this.dom = dom;
    dom.innerHTML = '';
    dom.appendChild(this.board);
    dom.appendChild(this.canvas);
    dom.appendChild(this.ownershipCanvas);
    dom.appendChild(this.markupCanvas);
    dom.appendChild(this.analysisCanvas);
    dom.appendChild(this.cursorCanvas);
    dom.appendChild(this.effectCanvas);

    this.resize();
    this.renderInteractive();

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => {
        this.resize();
      });
    }
  }

  setOptions(options: GhostBanOptionsParams) {
    const previousShowAnalysis = this.options.showAnalysis;
    const previousShowOwnership = this.options.showOwnership;

    this.options = {
      ...this.options,
      ...options,
      themeOptions: {
        ...this.options.themeOptions,
        ...(options.themeOptions || {}),
      },
    };
    this.updateNodeMarkupStyles();
    this.renderInteractive();

    if (previousShowAnalysis && !this.options.showAnalysis) {
      this.clearAnalysisCanvas();
    }

    if (previousShowOwnership && !this.options.showOwnership) {
      this.clearOwnershipCanvas();
    }

    if (!previousShowAnalysis && this.options.showAnalysis && this.analysis) {
      this.drawAnalysis();
    }

    if (!previousShowOwnership && this.options.showOwnership && this.analysis) {
      this.drawOwnership();
    }
  }

  setMat(mat: number[][]) {
    this.mat = mat;
    if (!this.visibleAreaMat) {
      this.visibleAreaMat = mat;
    }
  }

  setVisibleAreaMat(mat: number[][]) {
    this.visibleAreaMat = mat;
  }

  setPreventMoveMat(mat: number[][]) {
    this.preventMoveMat = mat;
  }

  setEffectMat(mat: string[][]) {
    this.effectMat = mat;
  }

  setMarkup(markup: string[][]) {
    this.markup = markup;
  }

  setCursor(cursor: Cursor, value = '') {
    this.cursor = cursor;
    this.cursorValue = value;
  }

  setCursorWithRender = (domPoint: DOMPoint, offsetY = 0) => {
    const {padding} = this.options;
    const {space} = this.calcSpaceAndPadding();
    const point = this.transMat.inverse().transformPoint(domPoint);
    const idx = Math.round((point.x - padding + space / 2) / space);
    const idy = Math.round((point.y - padding + space / 2) / space) + offsetY;
    const xx = idx * space;
    const yy = idy * space;
    const pointOnCanvas = new DOMPoint(xx, yy);
    const p = this.transMat.transformPoint(pointOnCanvas);
    this.actualCursorPoint = p;
    this.actualCursorPosition = [idx - 1, idy - 1];

    if (this.preventMoveMat?.[idx - 1]?.[idy - 1] === 1) {
      this.cursorPosition = [-1, -1];
      this.cursorPoint = new DOMPoint();
      this.drawCursor();
      return;
    }

    this.cursorPoint = p;
    this.cursorPosition = [idx - 1, idy - 1];
    this.drawCursor();

    if (isMobileDevice()) this.drawBoard();
  };

  private onMouseMove = (e: MouseEvent) => {
    const canvas = this.cursorCanvas;
    if (!canvas) return;

    e.preventDefault();
    const point = new DOMPoint(e.offsetX * dpr, e.offsetY * dpr);
    this.setCursorWithRender(point);
  };

  private calcTouchPoint = (e: TouchEvent) => {
    let point = new DOMPoint();
    const canvas = this.cursorCanvas;
    if (!canvas) return point;
    const rect = canvas.getBoundingClientRect();
    const touches = e.changedTouches;
    point = new DOMPoint(
      (touches[0].clientX - rect.left) * dpr,
      (touches[0].clientY - rect.top) * dpr
    );
    return point;
  };

  private onTouchStart = (e: TouchEvent) => {
    const canvas = this.cursorCanvas;
    if (!canvas) return;

    e.preventDefault();
    this.touchMoving = true;
    const point = this.calcTouchPoint(e);
    this.touchStartPoint = point;
    this.setCursorWithRender(point);
  };

  private onTouchMove = (e: TouchEvent) => {
    const canvas = this.cursorCanvas;
    if (!canvas) return;

    e.preventDefault();
    this.touchMoving = true;
    const point = this.calcTouchPoint(e);
    let offset = 0;
    let distance = 10;
    if (
      Math.abs(point.x - this.touchStartPoint.x) > distance ||
      Math.abs(point.y - this.touchStartPoint.y) > distance
    ) {
      offset = this.options.mobileIndicatorOffset;
    }
    this.setCursorWithRender(point, offset);
  };

  private onTouchEnd = () => {
    this.touchMoving = false;
  };

  renderInteractive() {
    const canvas = this.cursorCanvas;
    if (!canvas) return;

    canvas.removeEventListener('mousemove', this.onMouseMove);
    canvas.removeEventListener('mouseout', this.onMouseMove);
    canvas.removeEventListener('touchstart', this.onTouchStart);
    canvas.removeEventListener('touchmove', this.onTouchMove);
    canvas.removeEventListener('touchend', this.onTouchEnd);

    if (this.options.interactive) {
      canvas.addEventListener('mousemove', this.onMouseMove);
      canvas.addEventListener('mouseout', this.onMouseMove);
      canvas.addEventListener('touchstart', this.onTouchStart);
      canvas.addEventListener('touchmove', this.onTouchMove);
      canvas.addEventListener('touchend', this.onTouchEnd);
    }
  }

  setAnalysis(analysis: Analysis | null) {
    this.analysis = analysis;
    if (!analysis) {
      this.clearAnalysisCanvas();
      this.clearOwnershipCanvas();
      return;
    }
    if (this.options.showAnalysis) this.drawAnalysis(analysis);
    if (this.options.showOwnership) this.drawOwnership();
  }

  setTheme(theme: Theme, options: Partial<GhostBanOptionsParams> = {}) {
    const {themeResources} = this.options;
    if (!themeResources[theme]) return;

    // Get all theme resources for preloading (all resolutions)
    const allThemeImages = getAllThemeResources(theme, themeResources);

    this.options.theme = theme;
    this.options = {
      ...this.options,
      theme,
      ...options,
      themeOptions: {
        ...this.options.themeOptions,
        ...(options.themeOptions || {}),
      },
    };
    this.updateNodeMarkupStyles();

    // Redraw callback after image loading completes
    const onImageLoaded = (url: string) => {
      this.drawBoard();
      this.drawStones();
    };

    // Preload all theme resources (all resolutions)
    preload(
      allThemeImages,
      () => {
        this.drawBoard();
        this.render();
      },
      onImageLoaded
    );

    this.drawBoard();
    this.render();
  }

  calcCenter = (): Center => {
    const {visibleArea} = this;
    const {boardSize} = this.options;

    if (
      (visibleArea[0][0] === 0 && visibleArea[0][1] === boardSize - 1) ||
      (visibleArea[1][0] === 0 && visibleArea[1][1] === boardSize - 1)
    ) {
      return Center.Center;
    }

    if (visibleArea[0][0] === 0) {
      if (visibleArea[1][0] === 0) return Center.TopLeft;
      else if (visibleArea[1][1] === boardSize - 1) return Center.BottomLeft;
      else return Center.Left;
    } else if (visibleArea[0][1] === boardSize - 1) {
      if (visibleArea[1][0] === 0) return Center.TopRight;
      else if (visibleArea[1][1] === boardSize - 1) return Center.BottomRight;
      else return Center.Right;
    } else {
      if (visibleArea[1][0] === 0) return Center.Top;
      else if (visibleArea[1][1] === boardSize - 1) return Center.Bottom;
      else return Center.Center;
    }
  };

  calcDynamicPadding(visibleAreaSize: number) {
    const {coordinate} = this.options;

    const {canvas} = this;
    if (!canvas) return;
    const padding = canvas.width / (visibleAreaSize + 2) / 2;
    const paddingWithoutCoordinate = canvas.width / (visibleAreaSize + 2) / 4;

    this.options.padding = coordinate ? padding : paddingWithoutCoordinate;
  }

  zoomBoard(zoom = false) {
    const {
      canvas,
      analysisCanvas,
      ownershipCanvas,
      board,
      cursorCanvas,
      markupCanvas,
      effectCanvas,
    } = this;
    if (!canvas) return;
    const {boardSize, extent, padding, dynamicPadding} = this.options;
    const boardLineExtent = this.getThemeProperty(
      ThemePropertyKey.BoardLineExtent
    );
    const zoomedVisibleArea = calcVisibleArea(
      this.visibleAreaMat,
      extent,
      false
    );
    const ctx = canvas?.getContext('2d');
    const boardCtx = board?.getContext('2d');
    const cursorCtx = cursorCanvas?.getContext('2d');
    const markupCtx = markupCanvas?.getContext('2d');
    const analysisCtx = analysisCanvas?.getContext('2d');
    const effectCtx = effectCanvas?.getContext('2d');
    const ownershipCtx = ownershipCanvas?.getContext('2d');
    const visibleArea = zoom
      ? zoomedVisibleArea
      : [
          [0, boardSize - 1],
          [0, boardSize - 1],
        ];

    this.visibleArea = visibleArea;
    const visibleAreaSize = Math.max(
      visibleArea[0][1] - visibleArea[0][0],
      visibleArea[1][1] - visibleArea[1][0]
    );

    if (dynamicPadding) {
      this.calcDynamicPadding(visibleAreaSize);
    } else {
      this.options.padding = DEFAULT_OPTIONS.padding;
    }

    if (zoom) {
      const {space} = this.calcSpaceAndPadding();
      const center = this.calcCenter();

      if (dynamicPadding) {
        this.calcDynamicPadding(visibleAreaSize);
      } else {
        this.options.padding = DEFAULT_OPTIONS.padding;
      }

      let extraVisibleSize = boardLineExtent * 2 + 1;

      if (
        center === Center.TopRight ||
        center === Center.TopLeft ||
        center === Center.BottomRight ||
        center === Center.BottomLeft
      ) {
        extraVisibleSize = boardLineExtent + 0.5;
      }
      let zoomedBoardSize = visibleAreaSize + extraVisibleSize;

      if (zoomedBoardSize < boardSize) {
        let scale = (canvas.width - padding * 2) / (zoomedBoardSize * space);

        let offsetX =
          visibleArea[0][0] * space * scale +
          padding * scale -
          padding -
          (space * extraVisibleSize * scale) / 2 +
          (space * scale) / 2;

        let offsetY =
          visibleArea[1][0] * space * scale +
          padding * scale -
          padding -
          (space * extraVisibleSize * scale) / 2 +
          (space * scale) / 2;

        this.transMat = new DOMMatrix();
        this.transMat.translateSelf(-offsetX, -offsetY);
        this.transMat.scaleSelf(scale, scale);
        ctx?.setTransform(this.transMat);
        boardCtx?.setTransform(this.transMat);
        analysisCtx?.setTransform(this.transMat);
        cursorCtx?.setTransform(this.transMat);
        markupCtx?.setTransform(this.transMat);
        effectCtx?.setTransform(this.transMat);
        ownershipCtx?.setTransform(this.transMat);
      } else {
        this.resetTransform();
      }
    } else {
      this.resetTransform();
    }
  }

  calcBoardVisibleArea(zoom = false) {
    this.zoomBoard(this.options.zoom);
  }

  resetTransform() {
    const {
      canvas,
      analysisCanvas,
      ownershipCanvas,
      board,
      cursorCanvas,
      markupCanvas,
      effectCanvas,
    } = this;
    const ctx = canvas?.getContext('2d');
    const boardCtx = board?.getContext('2d');
    const cursorCtx = cursorCanvas?.getContext('2d');
    const markupCtx = markupCanvas?.getContext('2d');
    const analysisCtx = analysisCanvas?.getContext('2d');
    const effectCtx = effectCanvas?.getContext('2d');
    const ownershipCtx = ownershipCanvas?.getContext('2d');
    this.transMat = new DOMMatrix();
    ctx?.resetTransform();
    boardCtx?.resetTransform();
    analysisCtx?.resetTransform();
    cursorCtx?.resetTransform();
    markupCtx?.resetTransform();
    effectCtx?.resetTransform();
    ownershipCtx?.resetTransform();
  }

  render() {
    const {mat} = this;
    if (this.mat && mat[0]) this.options.boardSize = mat[0].length;

    this.zoomBoard(this.options.zoom);
    this.zoomBoard(this.options.zoom);
    this.clearAllCanvas();
    this.drawBoard();
    this.drawStones();
    this.drawMarkup();
    if (this.options.showOwnership) this.drawOwnership();
    this.drawCursor();
    if (this.options.showAnalysis) this.drawAnalysis();
  }

  renderInOneCanvas(canvas = this.canvas) {
    this.clearAllCanvas();
    this.drawBoard(canvas, false);
    this.drawStones(this.mat, canvas, false);
    this.drawMarkup(this.mat, this.markup, canvas, false);
  }

  clearAllCanvas = () => {
    this.clearCanvas(this.board);
    this.clearCanvas();
    this.clearCanvas(this.markupCanvas);
    this.clearOwnershipCanvas();
    this.clearCanvas(this.effectCanvas);
    this.clearCursorCanvas();
    this.clearAnalysisCanvas();
  };

  clearBoard = () => {
    if (!this.board) return;
    const ctx = this.board.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    }
  };

  clearCanvas = (canvas = this.canvas) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
  };

  clearMarkupCanvas = () => {
    if (!this.markupCanvas) return;
    const ctx = this.markupCanvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.markupCanvas.width, this.markupCanvas.height);
      ctx.restore();
    }
  };

  clearCursorCanvas = () => {
    if (!this.cursorCanvas) return;
    const size = this.options.boardSize;
    const ctx = this.cursorCanvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.cursorCanvas.width, this.cursorCanvas.height);
      ctx.restore();
    }
  };

  clearAnalysisCanvas = () => {
    if (!this.analysisCanvas) return;
    const ctx = this.analysisCanvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(
        0,
        0,
        this.analysisCanvas.width,
        this.analysisCanvas.height
      );
      ctx.restore();
    }
  };

  drawAnalysis = (analysis = this.analysis) => {
    const canvas = this.analysisCanvas;
    const {
      theme = Theme.BlackAndWhite,
      analysisPointTheme,
      boardSize,
      forceAnalysisBoardSize,
    } = this.options;
    const {mat, markup} = this;
    if (!canvas || !analysis) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    this.clearAnalysisCanvas();
    const {rootInfo} = analysis;
    analysis.moveInfos.forEach(m => {
      if (!m.move || m.move === 'pass') return;
      const idObj = JSON.parse(analysis.id);
      let analysisBoardSize = boardSize;
      const offsetedMove = offsetA1Move(
        m.move,
        0,
        analysisBoardSize - idObj.by
      );
      if (!offsetedMove) return;
      let {x: i, y: j} = a1ToPos(offsetedMove);
      if (i < 0 || j < 0 || i >= mat.length || j >= mat[0].length) return;
      if (mat[i][j] !== 0) return;
      const {space, scaledPadding} = this.calcSpaceAndPadding();
      const x = scaledPadding + i * space;
      const y = scaledPadding + j * space;
      const ratio = 0.46;
      ctx.save();
      if (
        theme !== Theme.Subdued &&
        theme !== Theme.BlackAndWhite &&
        theme !== Theme.Flat &&
        theme !== Theme.Warm &&
        theme !== Theme.Dark
      ) {
        ctx.shadowOffsetX = 30;
        ctx.shadowOffsetY = 30;
        ctx.shadowColor = this.getThemeProperty(ThemePropertyKey.ShadowColor);
        ctx.shadowBlur = 8;
      } else {
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        ctx.shadowColor = '#fff';
        ctx.shadowBlur = 0;
      }

      let outlineColor;
      if (markup[i][j].includes(Markup.PositiveNode)) {
        outlineColor = this.getThemeProperty(
          ThemePropertyKey.PositiveNodeColor
        );
      }

      if (markup[i][j].includes(Markup.NegativeNode)) {
        outlineColor = this.getThemeProperty(
          ThemePropertyKey.NegativeNodeColor
        );
      }

      if (markup[i][j].includes(Markup.NeutralNode)) {
        outlineColor = this.getThemeProperty(ThemePropertyKey.NeutralNodeColor);
      }

      let policyValue: number | undefined;
      // Convert m.move to row-major index for policy array
      // KataGo's policy array is stored in row-major order: policy[row * boardSize + col]
      const {x: col, y: row} = a1ToPos(m.move);
      const policyIndex = row * analysisBoardSize + col;

      if (analysisPointTheme === AnalysisPointTheme.Scenario) {
        if (analysis.humanPolicy && analysis.humanPolicy.length > 0) {
          policyValue = analysis.humanPolicy[policyIndex];
        }
      }

      const pointOptions = {
        ctx,
        x,
        y,
        r: space * ratio,
        rootInfo,
        moveInfo: m,
        policyValue,
        theme: analysisPointTheme,
        outlineColor,
      };
      const customAnalysisPointRenderer =
        this.options.customAnalysisPointRenderers?.[analysisPointTheme];
      if (customAnalysisPointRenderer) {
        customAnalysisPointRenderer(pointOptions);
      } else {
        const point = new AnalysisPoint(pointOptions);
        point.draw();
      }
      ctx.restore();
    });
  };

  clearOwnershipCanvas = () => {
    if (!this.ownershipCanvas) return;
    const ctx = this.ownershipCanvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(
        0,
        0,
        this.ownershipCanvas.width,
        this.ownershipCanvas.height
      );
      ctx.restore();
    }
  };

  drawOwnership = (
    ownership: number[] | null = this.analysis?.ownership ?? null,
    ownershipCanvas = this.ownershipCanvas,
    clear = true
  ) => {
    const canvas = ownershipCanvas;
    if (!canvas || !ownership) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (clear) this.clearOwnershipCanvas();

    const {space, scaledPadding} = this.calcSpaceAndPadding();
    const {boardSize} = this.options;
    const {visibleArea} = this;

    for (let i = visibleArea[0][0]; i <= visibleArea[0][1]; i++) {
      for (let j = visibleArea[1][0]; j <= visibleArea[1][1]; j++) {
        // row-major order
        const index = j * boardSize + i;
        const ownershipValue = ownership[index];

        if (Math.abs(ownershipValue) < 0.1) continue;

        const stoneValue = this.mat[i]?.[j] || 0;

        const shouldShow =
          stoneValue === 0 ||
          (stoneValue === Ki.Black && ownershipValue < 0) ||
          (stoneValue === Ki.White && ownershipValue > 0);

        if (!shouldShow) continue;

        const x = scaledPadding + i * space;
        const y = scaledPadding + j * space;
        const squareSize = space * 0.3;

        ctx.save();
        const minOpacity = 0.15;
        const rawOpacity = Math.min(Math.abs(ownershipValue), 1);
        const opacity = minOpacity + rawOpacity * (1 - minOpacity);
        if (ownershipValue > 0) {
          ctx.fillStyle = `rgba(0, 0, 0, ${opacity})`;
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
        }
        ctx.fillRect(
          x - squareSize / 2,
          y - squareSize / 2,
          squareSize,
          squareSize
        );

        ctx.restore();
      }
    }
  };

  drawMarkup = (
    mat = this.mat,
    markup = this.markup,
    markupCanvas = this.markupCanvas,
    clear = true
  ) => {
    const canvas = markupCanvas;
    const {theme} = this.options;
    if (canvas) {
      if (clear) this.clearCanvas(canvas);
      for (let i = 0; i < markup.length; i++) {
        for (let j = 0; j < markup[i].length; j++) {
          const values = markup[i][j];
          values?.split('|').forEach(value => {
            if (value !== null && value !== '') {
              const {space, scaledPadding} = this.calcSpaceAndPadding();
              const x = scaledPadding + i * space;
              const y = scaledPadding + j * space;
              const ki = mat[i][j];
              let markup;
              const ctx = canvas.getContext('2d');

              if (ctx) {
                switch (value) {
                  case Markup.Circle: {
                    markup = new CircleMarkup(
                      ctx,
                      x,
                      y,
                      space,
                      ki,
                      this.createThemeContext()
                    );
                    break;
                  }
                  case Markup.Current: {
                    markup = new CircleSolidMarkup(
                      ctx,
                      x,
                      y,
                      space,
                      ki,
                      this.createThemeContext()
                    );
                    break;
                  }
                  case Markup.PositiveActiveNode:
                  case Markup.PositiveDashedActiveNode:
                  case Markup.PositiveDottedActiveNode:
                  case Markup.NegativeActiveNode:
                  case Markup.NegativeDashedActiveNode:
                  case Markup.NegativeDottedActiveNode:
                  case Markup.NeutralActiveNode:
                  case Markup.NeutralDashedActiveNode:
                  case Markup.NeutralDottedActiveNode:
                  case Markup.WarningActiveNode:
                  case Markup.WarningDashedActiveNode:
                  case Markup.WarningDottedActiveNode:
                  case Markup.DefaultActiveNode:
                  case Markup.DefaultDashedActiveNode:
                  case Markup.DefaultDottedActiveNode: {
                    let {color, lineDash} = this.nodeMarkupStyles[value];

                    markup = new ActiveNodeMarkup(
                      ctx,
                      x,
                      y,
                      space,
                      ki,
                      this.createThemeContext(),
                      Markup.Circle
                    );
                    markup.setColor(color);
                    markup.setLineDash(lineDash);
                    break;
                  }
                  case Markup.PositiveNode:
                  case Markup.PositiveDashedNode:
                  case Markup.PositiveDottedNode:
                  case Markup.NegativeNode:
                  case Markup.NegativeDashedNode:
                  case Markup.NegativeDottedNode:
                  case Markup.NeutralNode:
                  case Markup.NeutralDashedNode:
                  case Markup.NeutralDottedNode:
                  case Markup.WarningNode:
                  case Markup.WarningDashedNode:
                  case Markup.WarningDottedNode:
                  case Markup.DefaultNode:
                  case Markup.DefaultDashedNode:
                  case Markup.DefaultDottedNode:
                  case Markup.Node: {
                    let {color, lineDash} = this.nodeMarkupStyles[value];
                    markup = new NodeMarkup(
                      ctx,
                      x,
                      y,
                      space,
                      ki,
                      this.createThemeContext(),
                      Markup.Circle
                    );
                    markup.setColor(color);
                    markup.setLineDash(lineDash);
                    break;
                  }
                  case Markup.Square: {
                    markup = new SquareMarkup(
                      ctx,
                      x,
                      y,
                      space,
                      ki,
                      this.createThemeContext()
                    );
                    break;
                  }
                  case Markup.Triangle: {
                    markup = new TriangleMarkup(
                      ctx,
                      x,
                      y,
                      space,
                      ki,
                      this.createThemeContext()
                    );
                    break;
                  }
                  case Markup.Cross: {
                    markup = new CrossMarkup(
                      ctx,
                      x,
                      y,
                      space,
                      ki,
                      this.createThemeContext()
                    );
                    break;
                  }
                  case Markup.Highlight: {
                    markup = new HighlightMarkup(
                      ctx,
                      x,
                      y,
                      space,
                      ki,
                      this.createThemeContext()
                    );
                    break;
                  }
                  default: {
                    const customRenderer = this.customMarkupRenderers[value];
                    if (customRenderer) {
                      customRenderer({
                        ctx,
                        x,
                        y,
                        s: space,
                        ki,
                        themeContext: this.createThemeContext(),
                        value,
                      });
                    } else if (value !== '') {
                      markup = new TextMarkup(
                        ctx,
                        x,
                        y,
                        space,
                        ki,
                        this.createThemeContext(),
                        value
                      );
                    }
                    break;
                  }
                }
                markup?.draw();
              }
            }
          });
        }
      }
    }
  };

  drawBoard = (board = this.board, clear = true) => {
    if (clear) this.clearCanvas(board);
    this.drawBan(board);
    this.drawBoardLine(board);
    this.drawStars(board);
    if (this.options.coordinate) {
      this.drawCoordinate();
    }
  };

  drawBan = (board = this.board) => {
    const {theme, themeResources, padding} = this.options;
    if (board) {
      board.style.borderRadius = '2px';
      const ctx = board.getContext('2d');
      if (ctx) {
        setImageSmoothingQuality(ctx);
        if (
          theme === Theme.BlackAndWhite ||
          theme === Theme.Flat ||
          theme === Theme.Warm ||
          theme === Theme.Dark ||
          theme === Theme.HighContrast
        ) {
          board.style.boxShadow =
            theme === Theme.BlackAndWhite ? '0px 0px 0px #000000' : '';

          ctx.fillStyle = this.getThemeProperty(
            ThemePropertyKey.BoardBackgroundColor
          );
          // ctx.fillRect(
          //   -padding,
          //   -padding,
          //   board.width + padding,
          //   board.height + padding
          // );
          ctx.fillRect(0, 0, board.width, board.height);
        } else {
          const boardPixelSize = board.width;
          const resources = getThemeResources(
            theme,
            themeResources,
            boardPixelSize
          );
          if (resources && resources.board) {
            const boardUrl = resources.board;
            const boardRes = images[boardUrl];
            if (boardRes) {
              if (theme === Theme.Walnut || theme === Theme.YunziMonkeyDark) {
                ctx.drawImage(boardRes, 0, 0, board.width, board.height);
              } else {
                const pattern = ctx.createPattern(boardRes, 'repeat');
                if (pattern) {
                  ctx.fillStyle = pattern;
                  ctx.fillRect(0, 0, board.width, board.height);
                }
              }
            }
          }
        }
      }
    }
  };

  drawBoardLine = (board = this.board) => {
    if (!board) return;
    const {visibleArea, options, mat, preventMoveMat, cursorPosition} = this;
    const {zoom, boardSize, adaptiveBoardLine, theme} = options;
    const boardLineWidth = this.getThemeProperty(
      ThemePropertyKey.BoardLineWidth
    );
    const boardEdgeLineWidth = this.getThemeProperty(
      ThemePropertyKey.BoardEdgeLineWidth
    );
    const boardLineExtent = this.getThemeProperty(
      ThemePropertyKey.BoardLineExtent
    );
    const ctx = board.getContext('2d');
    if (ctx) {
      const {space, scaledPadding} = this.calcSpaceAndPadding();

      const extendSpace = zoom ? boardLineExtent * space : 0;
      let activeColor = this.getThemeProperty(ThemePropertyKey.ActiveColor);
      let inactiveColor = this.getThemeProperty(ThemePropertyKey.InactiveColor);

      ctx.fillStyle = this.getThemeProperty(ThemePropertyKey.BoardLineColor);

      const adaptiveFactor = 0.001;
      const touchingFactor = 2.5;
      let edgeLineWidth = adaptiveBoardLine
        ? board.width * adaptiveFactor * 2
        : boardEdgeLineWidth;

      let lineWidth = adaptiveBoardLine
        ? board.width * adaptiveFactor
        : boardLineWidth;

      const [cursorX, cursorY] = cursorPosition;
      const isValidPosition =
        cursorX >= 0 &&
        cursorY >= 0 &&
        cursorX < boardSize &&
        cursorY < boardSize;
      const isNotBlocked =
        isValidPosition && preventMoveMat[cursorX][cursorY] === 0;
      const canPlaceStone = canMove(
        mat,
        cursorX,
        cursorY,
        this.turn,
        this.previousBoardState
      );
      const allowMove = canPlaceStone && isNotBlocked;

      for (let i = visibleArea[0][0]; i <= visibleArea[0][1]; i++) {
        ctx.beginPath();
        if (
          (visibleArea[0][0] === 0 && i === 0) ||
          (visibleArea[0][1] === boardSize - 1 && i === boardSize - 1)
        ) {
          ctx.lineWidth = edgeLineWidth;
        } else {
          ctx.lineWidth = lineWidth;
        }
        if (
          isMobileDevice() &&
          i === this.cursorPosition[0] &&
          this.touchMoving
        ) {
          ctx.lineWidth = ctx.lineWidth * touchingFactor;
          ctx.strokeStyle = allowMove ? activeColor : inactiveColor;
        } else {
          ctx.strokeStyle = activeColor;
        }
        let startPointY =
          i === 0 || i === boardSize - 1
            ? scaledPadding + visibleArea[1][0] * space - edgeLineWidth / 2
            : scaledPadding + visibleArea[1][0] * space;
        if (isMobileDevice()) {
          startPointY += dpr / 2;
        }
        let endPointY =
          i === 0 || i === boardSize - 1
            ? space * visibleArea[1][1] + scaledPadding + edgeLineWidth / 2
            : space * visibleArea[1][1] + scaledPadding;
        if (isMobileDevice()) {
          endPointY -= dpr / 2;
        }
        if (visibleArea[1][0] > 0) startPointY -= extendSpace;
        if (visibleArea[1][1] < boardSize - 1) endPointY += extendSpace;
        ctx.moveTo(i * space + scaledPadding, startPointY);
        ctx.lineTo(i * space + scaledPadding, endPointY);
        ctx.stroke();
      }

      for (let i = visibleArea[1][0]; i <= visibleArea[1][1]; i++) {
        ctx.beginPath();
        if (
          (visibleArea[1][0] === 0 && i === 0) ||
          (visibleArea[1][1] === boardSize - 1 && i === boardSize - 1)
        ) {
          ctx.lineWidth = edgeLineWidth;
        } else {
          ctx.lineWidth = lineWidth;
        }
        if (
          isMobileDevice() &&
          i === this.cursorPosition[1] &&
          this.touchMoving
        ) {
          ctx.lineWidth = ctx.lineWidth * touchingFactor;
          ctx.strokeStyle = allowMove ? activeColor : inactiveColor;
        } else {
          ctx.strokeStyle = activeColor;
        }
        let startPointX =
          i === 0 || i === boardSize - 1
            ? scaledPadding + visibleArea[0][0] * space - edgeLineWidth / 2
            : scaledPadding + visibleArea[0][0] * space;
        let endPointX =
          i === 0 || i === boardSize - 1
            ? space * visibleArea[0][1] + scaledPadding + edgeLineWidth / 2
            : space * visibleArea[0][1] + scaledPadding;
        if (isMobileDevice()) {
          startPointX += dpr / 2;
        }
        if (isMobileDevice()) {
          endPointX -= dpr / 2;
        }

        if (visibleArea[0][0] > 0) startPointX -= extendSpace;
        if (visibleArea[0][1] < boardSize - 1) endPointX += extendSpace;
        ctx.moveTo(startPointX, i * space + scaledPadding);
        ctx.lineTo(endPointX, i * space + scaledPadding);
        ctx.stroke();
      }
    }
  };

  drawStars = (board = this.board) => {
    if (!board) return;
    if (this.options.boardSize !== 19) return;

    let {adaptiveStarSize} = this.options;
    const starSizeOptions = this.getThemeProperty(ThemePropertyKey.StarSize);

    const visibleArea = this.visibleArea;
    const ctx = board.getContext('2d');
    let starSize = adaptiveStarSize ? board.width * 0.0035 : starSizeOptions;
    if (ctx) {
      const {space, scaledPadding} = this.calcSpaceAndPadding();
      ctx.stroke();
      [3, 9, 15].forEach(i => {
        [3, 9, 15].forEach(j => {
          if (
            i >= visibleArea[0][0] &&
            i <= visibleArea[0][1] &&
            j >= visibleArea[1][0] &&
            j <= visibleArea[1][1]
          ) {
            ctx.beginPath();
            ctx.arc(
              i * space + scaledPadding,
              j * space + scaledPadding,
              starSize,
              0,
              2 * Math.PI,
              true
            );
            ctx.fillStyle = this.getThemeProperty('boardLineColor');
            ctx.fill();
          }
        });
      });
    }
  };

  drawCoordinate = () => {
    const {board, options, visibleArea} = this;
    if (!board) return;
    const {boardSize, zoom, padding, theme} = options;
    const boardLineExtent = this.getThemeProperty('boardLineExtent');
    let zoomedBoardSize = visibleArea[0][1] - visibleArea[0][0] + 1;
    const ctx = board.getContext('2d');
    const {space, scaledPadding} = this.calcSpaceAndPadding();
    if (ctx) {
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.getThemeProperty('boardLineColor');

      ctx.font = `bold ${space / 3}px Helvetica`;

      const center = this.calcCenter();
      let offset = space / 1.5;

      if (
        center === Center.Center &&
        visibleArea[0][0] === 0 &&
        visibleArea[0][1] === boardSize - 1
      ) {
        offset -= scaledPadding / 2;
      }

      A1_LETTERS.forEach((l, index) => {
        const x = space * index + scaledPadding;
        let offsetTop = offset;
        let offsetBottom = offset;
        if (
          center === Center.TopLeft ||
          center === Center.TopRight ||
          center === Center.Top
        ) {
          offsetTop -= space * boardLineExtent;
        }
        if (
          center === Center.BottomLeft ||
          center === Center.BottomRight ||
          center === Center.Bottom
        ) {
          offsetBottom -= (space * boardLineExtent) / 2;
        }
        let y1 = visibleArea[1][0] * space + padding - offsetTop;
        let y2 = y1 + zoomedBoardSize * space + offsetBottom * 2;
        if (index >= visibleArea[0][0] && index <= visibleArea[0][1]) {
          if (
            center !== Center.BottomLeft &&
            center !== Center.BottomRight &&
            center !== Center.Bottom
          ) {
            ctx.fillText(l, x, y1);
          }

          if (
            center !== Center.TopLeft &&
            center !== Center.TopRight &&
            center !== Center.Top
          ) {
            ctx.fillText(l, x, y2);
          }
        }
      });

      A1_NUMBERS.slice(-this.options.boardSize).forEach((l: number, index) => {
        const y = space * index + scaledPadding;
        let offsetLeft = offset;
        let offsetRight = offset;
        if (
          center === Center.TopLeft ||
          center === Center.BottomLeft ||
          center === Center.Left
        ) {
          offsetLeft -= space * boardLineExtent;
        }
        if (
          center === Center.TopRight ||
          center === Center.BottomRight ||
          center === Center.Right
        ) {
          offsetRight -= (space * boardLineExtent) / 2;
        }
        let x1 = visibleArea[0][0] * space + padding - offsetLeft;
        let x2 = x1 + zoomedBoardSize * space + 2 * offsetRight;
        if (index >= visibleArea[1][0] && index <= visibleArea[1][1]) {
          if (
            center !== Center.TopRight &&
            center !== Center.BottomRight &&
            center !== Center.Right
          ) {
            ctx.fillText(l.toString(), x1, y);
          }
          if (
            center !== Center.TopLeft &&
            center !== Center.BottomLeft &&
            center !== Center.Left
          ) {
            ctx.fillText(l.toString(), x2, y);
          }
        }
      });
    }
  };

  calcSpaceAndPadding = (canvas = this.canvas) => {
    let space = 0;
    let scaledPadding = 0;
    let scaledBoardExtent = 0;
    if (canvas) {
      const {padding, boardSize, zoom} = this.options;
      const boardLineExtent = this.getThemeProperty('boardLineExtent');
      const {visibleArea} = this;

      if (
        (visibleArea[0][0] !== 0 && visibleArea[0][1] === boardSize - 1) ||
        (visibleArea[1][0] !== 0 && visibleArea[1][1] === boardSize - 1)
      ) {
        scaledBoardExtent = boardLineExtent;
      }
      if (
        (visibleArea[0][0] !== 0 && visibleArea[0][1] !== boardSize - 1) ||
        (visibleArea[1][0] !== 0 && visibleArea[1][1] !== boardSize - 1)
      ) {
        scaledBoardExtent = boardLineExtent * 2;
      }

      const divisor = zoom ? boardSize + scaledBoardExtent : boardSize;
      space = (canvas.width - padding * 2) / Math.ceil(divisor);
      scaledPadding = padding + space / 2;
    }
    return {space, scaledPadding, scaledBoardExtent};
  };

  playEffect = (mat = this.mat, effectMat = this.effectMat, clear = true) => {
    const canvas = this.effectCanvas;

    if (canvas) {
      if (clear) this.clearCanvas(canvas);
      for (let i = 0; i < effectMat.length; i++) {
        for (let j = 0; j < effectMat[i].length; j++) {
          const value = effectMat[i][j];
          const {space, scaledPadding} = this.calcSpaceAndPadding();
          const x = scaledPadding + i * space;
          const y = scaledPadding + j * space;
          const ki = mat[i][j];
          let effect;
          const ctx = canvas.getContext('2d');

          if (ctx) {
            switch (value) {
              case Effect.Ban: {
                effect = new BanEffect(ctx, x, y, space, ki);
                effect.play();
                break;
              }
            }
            effectMat[i][j] = Effect.None;
          }
        }
      }
      const {boardSize} = this.options;
      this.setEffectMat(empty([boardSize, boardSize]));
    }
  };

  drawCursor = () => {
    const canvas = this.cursorCanvas;
    if (canvas) {
      this.clearCursorCanvas();
      if (this.cursor === Cursor.None) return;
      if (isMobileDevice() && !this.touchMoving) return;

      const {padding, theme} = this.options;
      const ctx = canvas.getContext('2d');
      const {space} = this.calcSpaceAndPadding();
      const {visibleArea, cursor, cursorValue} = this;

      const [idx, idy] = this.cursorPosition;
      if (idx < visibleArea[0][0] || idx > visibleArea[0][1]) return;
      if (idy < visibleArea[1][0] || idy > visibleArea[1][1]) return;
      const x = idx * space + space / 2 + padding;
      const y = idy * space + space / 2 + padding;
      const ki = this.mat?.[idx]?.[idy] || Ki.Empty;

      if (ctx) {
        let cur;
        const size = space * 0.8;
        if (cursor === Cursor.Circle) {
          cur = new CircleMarkup(
            ctx,
            x,
            y,
            space,
            ki,
            this.createThemeContext()
          );
          cur.setGlobalAlpha(0.8);
        } else if (cursor === Cursor.Square) {
          cur = new SquareMarkup(
            ctx,
            x,
            y,
            space,
            ki,
            this.createThemeContext()
          );
          cur.setGlobalAlpha(0.8);
        } else if (cursor === Cursor.Triangle) {
          cur = new TriangleMarkup(
            ctx,
            x,
            y,
            space,
            ki,
            this.createThemeContext()
          );
          cur.setGlobalAlpha(0.8);
        } else if (cursor === Cursor.Cross) {
          cur = new CrossMarkup(
            ctx,
            x,
            y,
            space,
            ki,
            this.createThemeContext()
          );
          cur.setGlobalAlpha(0.8);
        } else if (cursor === Cursor.Text) {
          cur = new TextMarkup(
            ctx,
            x,
            y,
            space,
            ki,
            this.createThemeContext(),
            cursorValue
          );
          cur.setGlobalAlpha(0.8);
        } else if (ki === Ki.Empty && cursor === Cursor.BlackStone) {
          cur = new FlatStone(ctx, x, y, Ki.Black, this.createThemeContext());
          cur.setSize(size);
          cur.setGlobalAlpha(0.5);
        } else if (ki === Ki.Empty && cursor === Cursor.WhiteStone) {
          cur = new FlatStone(ctx, x, y, Ki.White, this.createThemeContext());
          cur.setSize(size);
          cur.setGlobalAlpha(0.5);
        } else if (cursor === Cursor.Clear) {
          cur = new FlatStone(ctx, x, y, Ki.Empty, this.createThemeContext());
          cur.setSize(size);
        }
        cur?.draw();
      }
    }
  };

  drawStones = (
    mat: number[][] = this.mat,
    canvas = this.canvas,
    clear = true
  ) => {
    const {theme = Theme.BlackAndWhite, themeResources} = this.options;
    if (clear) this.clearCanvas();
    if (canvas) {
      for (let i = 0; i < mat.length; i++) {
        for (let j = 0; j < mat[i].length; j++) {
          const value = mat[i][j];
          if (value !== 0) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
              setImageSmoothingQuality(ctx);
              const {space, scaledPadding} = this.calcSpaceAndPadding();
              const x = scaledPadding + i * space;
              const y = scaledPadding + j * space;
              const ratio = this.getThemeProperty('stoneRatio');
              ctx.save();
              if (
                theme !== Theme.Subdued &&
                theme !== Theme.BlackAndWhite &&
                theme !== Theme.Flat &&
                theme !== Theme.Warm &&
                theme !== Theme.Dark &&
                theme !== Theme.HighContrast
              ) {
                ctx.shadowOffsetX = 3;
                ctx.shadowOffsetY = 3;
                ctx.shadowColor = this.getThemeProperty('shadowColor');
                ctx.shadowBlur = 8;
              } else {
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 0;
                ctx.shadowBlur = 0;
              }
              let stone;

              switch (theme) {
                case Theme.BlackAndWhite:
                case Theme.Flat:
                case Theme.Warm:
                case Theme.HighContrast: {
                  stone = new FlatStone(
                    ctx,
                    x,
                    y,
                    value,
                    this.createThemeContext()
                  );
                  stone.setSize(space * ratio * 2);
                  break;
                }
                case Theme.Dark: {
                  stone = new FlatStone(
                    ctx,
                    x,
                    y,
                    value,
                    this.createThemeContext()
                  );
                  stone.setSize(space * ratio * 2);
                  break;
                }
                default: {
                  const boardPixelSize = canvas?.width || 512;
                  const resources = getThemeResources(
                    theme,
                    themeResources,
                    boardPixelSize
                  );
                  if (resources) {
                    const blacks = resources.blacks.map(
                      (i: string) => images[i]
                    );
                    const whites = resources.whites.map(
                      (i: string) => images[i]
                    );
                    const mod = i + 10 + j;
                    stone = new ImageStone(
                      ctx,
                      x,
                      y,
                      value,
                      mod,
                      blacks,
                      whites,
                      this.createThemeContext()
                    );
                    stone.setSize(space * ratio * 2);
                  }
                }
              }
              stone?.draw();
              ctx.restore();
            }
          }
        }
      }
    }
  };
}
