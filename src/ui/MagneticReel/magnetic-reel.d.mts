export interface MagneticReelOptions {
  heading?: HTMLHeadingElement | null;
  autoplay?: boolean;
  loop?: boolean;
  wreath?: boolean;
  onEnd?: () => void;
}
export interface MagneticReelController {
  readonly duration: number;
  readonly fps: 30;
  readonly currentTime: number;
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  destroy(): void;
}
export declare function mountMagneticReel(
  canvas: HTMLCanvasElement,
  options?: MagneticReelOptions,
): MagneticReelController;
