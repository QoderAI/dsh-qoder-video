import * as React from 'react';
import { isWreathDay, watchWreathDay } from './wreathSchedule';
import { mountMagneticReel } from './magnetic-reel.mjs';

export type MagneticReelProps = {
  heading: string;
  className?: string;
  style?: React.CSSProperties;
  autoplay?: boolean;
  loop?: boolean;
  onEnd?: () => void;
};

export function MagneticReel({
  heading, className, style, autoplay = true, loop = false, onEnd,
}: MagneticReelProps) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const title = React.useRef<HTMLHeadingElement>(null);
  const end = React.useRef(onEnd);
  const [wreath, setWreath] = React.useState(() => isWreathDay());
  React.useEffect(() => watchWreathDay(setWreath), []);
  React.useEffect(() => { end.current = onEnd; }, [onEnd]);
  React.useEffect(() => {
    if (!canvas.current) return;
    const reel = mountMagneticReel(canvas.current, {
      heading: title.current, autoplay, loop, wreath, onEnd: () => end.current?.(),
    });
    return () => reel.destroy();
  }, [autoplay, loop, wreath]);
  return (
    <div className={className} style={style}>
      <h1 ref={title} data-new-chat-greeting className="mt-3 mb-7 whitespace-nowrap text-center text-[20px] font-medium leading-8">
        {heading}
      </h1>
      <canvas ref={canvas} width={1600} height={800} aria-hidden="true" />
    </div>
  );
}

export default MagneticReel;
