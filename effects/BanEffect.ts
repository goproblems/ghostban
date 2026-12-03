import EffectBase from './EffectBase';

const BAN_ICON_PATH =
  'M15 8a6.97 6.97 0 0 0-1.71-4.584l-9.874 9.875A7 7 0 0 0 15 8M2.71 12.584l9.874-9.875a7 7 0 0 0-9.874 9.874ZM16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0';
const BAN_ICON_VIEWBOX_SIZE = 16;
const FADE_IN_DURATION = 200;
const HOLD_DURATION = 400;
const FADE_OUT_DURATION = 150;
const ANIMATION_DURATION = FADE_IN_DURATION + HOLD_DURATION + FADE_OUT_DURATION;

export class BanEffect extends EffectBase {
  private readonly path = new Path2D(BAN_ICON_PATH);
  private readonly startTime = performance.now();

  play = () => {
    const {ctx, x, y, size} = this;
    const left = x - size / 2;
    const top = y - size / 2;
    const elapsed = performance.now() - this.startTime;
    const remaining = ANIMATION_DURATION - elapsed;

    // Include antialiased pixels at fractional zoom boundaries.
    const clearPadding = 1 / ctx.getTransform().a;
    const clearSize = size + 2 * clearPadding;
    ctx.clearRect(left - clearPadding, top - clearPadding, clearSize, clearSize);
    if (remaining <= 0) return;

    const scale = size / BAN_ICON_VIEWBOX_SIZE;
    ctx.save();
    ctx.globalAlpha = Math.min(
      1,
      elapsed / FADE_IN_DURATION,
      remaining / FADE_OUT_DURATION
    );
    ctx.translate(left, top);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#000';
    ctx.fill(this.path);
    ctx.restore();

    requestAnimationFrame(this.play);
  };
}
