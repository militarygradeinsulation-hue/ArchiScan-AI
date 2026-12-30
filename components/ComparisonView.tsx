import React, { useState, useRef, useEffect } from 'react';
import { Download, RefreshCw, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { Button } from './Button';

interface ComparisonViewProps {
  original: string;
  processed: string;
  onDownload: () => void;
  onReset: () => void;
  zoom?: number;
}

export const ComparisonView: React.FC<ComparisonViewProps> = ({ 
  original, 
  processed, 
  onDownload, 
  onReset,
  zoom: initialZoom = 1
}) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const [zoom, setZoom] = useState(initialZoom);
  const containerRef = useRef<HTMLDivElement>(null);

  // Motion values for panning
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 300, damping: 30 });
  const springY = useSpring(y, { stiffness: 300, damping: 30 });

  const handleSliderDrag = (e: React.MouseEvent | React.TouchEvent) => {
    if (!containerRef.current || !isDraggingSlider) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const position = ((clientX - rect.left) / rect.width) * 100;
    setSliderPosition(Math.min(Math.max(position, 0), 100));
  };

  useEffect(() => {
    const handleGlobalMouseUp = () => setIsDraggingSlider(false);
    if (isDraggingSlider) {
      window.addEventListener('mousemove', handleSliderDrag as any);
      window.addEventListener('mouseup', handleGlobalMouseUp);
      window.addEventListener('touchmove', handleSliderDrag as any);
      window.addEventListener('touchend', handleGlobalMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleSliderDrag as any);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
      window.removeEventListener('touchmove', handleSliderDrag as any);
      window.removeEventListener('touchend', handleGlobalMouseUp);
    };
  }, [isDraggingSlider]);

  useEffect(() => {
    setZoom(initialZoom);
    if (initialZoom === 1) {
      x.set(0);
      y.set(0);
    }
  }, [initialZoom]);

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      
      {/* Comparison Slider */}
      <div 
        ref={containerRef}
        className="relative w-full aspect-[4/3] rounded-xl overflow-hidden shadow-2xl bg-muted select-none border border-border group"
      >
        {/* Zoomable Content */}
        <motion.div 
          className="absolute inset-0 cursor-grab active:cursor-grabbing"
          style={{ 
            scale: zoom,
            x: springX,
            y: springY
          }}
          drag={zoom > 1}
          dragConstraints={containerRef}
          dragElastic={0.1}
        >
          {/* Background - Original */}
          <img 
            src={original} 
            alt="Original" 
            className="absolute top-0 left-0 w-full h-full object-contain bg-background pointer-events-none"
            referrerPolicy="no-referrer"
          />

          {/* Foreground - Processed (Clipped) */}
          <div 
            className="absolute top-0 left-0 w-full h-full overflow-hidden bg-background pointer-events-none"
            style={{ width: `${sliderPosition}%` }}
          >
            <img 
              src={processed} 
              alt="Processed" 
              className="absolute top-0 left-0 w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        </motion.div>

        {/* Slider Handle */}
        <div 
          className="absolute top-0 bottom-0 w-1 bg-white cursor-ew-resize shadow-[0_0_10px_rgba(0,0,0,0.3)] z-20 flex items-center justify-center"
          style={{ left: `${sliderPosition}%` }}
          onMouseDown={(e) => {
            e.stopPropagation();
            setIsDraggingSlider(true);
          }}
          onTouchStart={(e) => {
            e.stopPropagation();
            setIsDraggingSlider(true);
          }}
        >
          <div className="w-8 h-8 -ml-3.5 bg-white rounded-full shadow-lg flex items-center justify-center text-foreground border border-border">
            <div className="flex gap-0.5">
              <div className="w-0.5 h-3 bg-muted-foreground"></div>
              <div className="w-0.5 h-3 bg-muted-foreground"></div>
            </div>
          </div>
        </div>
        
        {/* Labels */}
        <div className="absolute top-4 left-4 z-30 bg-black/50 backdrop-blur-md text-white px-3 py-1 rounded-full text-xs font-medium tracking-wide">
          RENDERED
        </div>
        <div className="absolute top-4 right-4 z-30 bg-black/50 backdrop-blur-md text-white px-3 py-1 rounded-full text-xs font-medium tracking-wide">
          ORIGINAL
        </div>

        {/* Zoom Controls Overlay */}
        <div className="absolute bottom-4 left-4 z-30 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button 
            onClick={() => setZoom(prev => Math.min(prev + 0.5, 5))}
            className="bg-card/90 hover:bg-card text-foreground p-2 rounded-full shadow-lg border border-border transition-all"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button 
            onClick={() => setZoom(prev => Math.max(prev - 0.5, 1))}
            className="bg-card/90 hover:bg-card text-foreground p-2 rounded-full shadow-lg border border-border transition-all"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button 
            onClick={() => {
              setZoom(1);
              x.set(0);
              y.set(0);
            }}
            className="bg-card/90 hover:bg-card text-foreground px-3 py-1 rounded-full shadow-lg border border-border transition-all text-[10px] font-bold"
          >
            RESET
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-card p-4 rounded-xl border border-border shadow-sm">
        <div className="flex items-center gap-4">
           <p className="text-sm text-muted-foreground">
             {zoom > 1 ? 'Drag to pan. ' : ''}Drag the slider to compare.
           </p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onReset} icon={<RefreshCw className="w-4 h-4"/>}>
            New Sketch
          </Button>
          <Button variant="primary" onClick={onDownload} icon={<Download className="w-4 h-4"/>}>
            Download Render
          </Button>
        </div>
      </div>
    </div>
  );
};