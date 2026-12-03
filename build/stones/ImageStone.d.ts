import Stone from './base';
import { ThemeContext } from '../types';
export declare class ImageStone extends Stone {
    private mod;
    private blacks;
    private whites;
    private themeContext?;
    constructor(ctx: CanvasRenderingContext2D, x: number, y: number, ki: number, mod: number, blacks: Array<HTMLImageElement | undefined>, whites: Array<HTMLImageElement | undefined>, themeContext?: ThemeContext | undefined);
    draw(): void;
}
