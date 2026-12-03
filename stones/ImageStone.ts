import Stone from './base';
import {Ki, ThemeContext} from '../types';
import {FlatStone} from './FlatStone';

export class ImageStone extends Stone {
  constructor(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    ki: number,
    private mod: number,
    private blacks: Array<HTMLImageElement | undefined>,
    private whites: Array<HTMLImageElement | undefined>,
    private themeContext?: ThemeContext
  ) {
    super(ctx, x, y, ki);
  }

  draw() {
    const {ctx, x, y, size, ki, blacks, whites, mod} = this;
    if (size <= 0) return;

    let img;
    if (ki === Ki.Black) {
      img = blacks[mod % blacks.length];
    } else {
      img = whites[mod % whites.length];
    }

    // Check if image is loaded completely
    if (img && img.complete && img.naturalHeight !== 0) {
      // Image loaded, render with image
      ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    } else if (this.themeContext) {
      const stone = new FlatStone(ctx, x, y, ki, this.themeContext);
      stone.setSize(size);
      stone.draw();
    }
  }
}
