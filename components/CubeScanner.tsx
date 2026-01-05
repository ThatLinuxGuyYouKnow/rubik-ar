import React, { useRef, useEffect, useState } from 'react';
import { RefreshCw, ArrowRight, ScanLine, ArrowUp, ArrowDown } from 'lucide-react';
import { CubeFace, Color } from '../types';
import { COLOR_MAP, DUMMY_SCRAMBLED_STATE, FACES_ORDER } from '../constants';
import { getImageTensorFromCanvas } from '@/utils/imageHelper';
import { createInferenceSession, runYoloModel, detectionsToColorGrid } from '@/utils/modelHelper';
import * as ort from 'onnxruntime-web';
interface CubeScannerProps {
  currentFace: CubeFace;
  scanLabel: string;
  nextMoveDirection?: 'right' | 'up' | 'down' | null;
  onScan: (face: CubeFace, colors: Color[][]) => void;
  onNext: () => void;
  isLastFace: boolean;
}

const RotationHelper = ({ direction }: { direction: 'right' | 'up' | 'down' }) => {
  const getRotationClass = () => {
    switch (direction) {
      case 'right': return 'animate-rotate-right';
      case 'up': return 'animate-rotate-up';
      case 'down': return 'animate-rotate-down';
      default: return '';
    }
  };

  const getArrow = () => {
    switch (direction) {
      case 'right': return <ArrowRight className="w-8 h-8 text-yellow-400 animate-pulse-horizontal" />;
      case 'up': return <ArrowUp className="w-8 h-8 text-yellow-400 animate-pulse-vertical" />;
      case 'down': return <ArrowDown className="w-8 h-8 text-yellow-400 animate-pulse-vertical" />;
    }
  };

  const getText = () => {
    switch (direction) {
      case 'right': return "Rotate Right";
      case 'up': return "Rotate Up";
      case 'down': return "Rotate Down";
    }
  };

  return (
    <div className="flex flex-col items-center gap-4 mt-8 animate-fade-in">
      {/* 3D Cube CSS Helper */}
      <div className="scene w-16 h-16" style={{ perspective: '400px' }}>
        <div className={`cube w-full h-full relative preserve-3d ${getRotationClass()}`}>
          {/* Front */}
          <div className="face absolute inset-0 bg-blue-500/80 border border-white/40 flex items-center justify-center text-[10px] text-white font-bold translate-z-8">F</div>
          {/* Back */}
          <div className="face absolute inset-0 bg-green-500/80 border border-white/40 flex items-center justify-center text-[10px] text-white font-bold -translate-z-8 rotate-y-180">B</div>
          {/* Right */}
          <div className="face absolute inset-0 bg-red-500/80 border border-white/40 flex items-center justify-center text-[10px] text-white font-bold translate-x-8 rotate-y-90">R</div>
          {/* Left */}
          <div className="face absolute inset-0 bg-orange-500/80 border border-white/40 flex items-center justify-center text-[10px] text-white font-bold -translate-x-8 -rotate-y-90">L</div>
          {/* Top */}
          <div className="face absolute inset-0 bg-white/80 border border-white/40 flex items-center justify-center text-[10px] text-black font-bold -translate-y-8 rotate-x-90">U</div>
          {/* Bottom */}
          <div className="face absolute inset-0 bg-yellow-500/80 border border-white/40 flex items-center justify-center text-[10px] text-black font-bold translate-y-8 -rotate-x-90">D</div>
        </div>
      </div>

      {/* Instruction Text & Arrow */}
      <div className="flex items-center gap-3 bg-black/60 backdrop-blur-md px-4 py-2 rounded-full border border-yellow-500/30 shadow-[0_0_15px_rgba(234,179,8,0.3)]">
        <span className="text-yellow-400 font-bold uppercase tracking-wider text-sm whitespace-nowrap">{getText()}</span>
        {getArrow()}
      </div>
    </div>
  );
};

export const CubeScanner: React.FC<CubeScannerProps> = ({
  currentFace,
  scanLabel,
  nextMoveDirection,
  onScan,
  onNext,
  isLastFace
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [session, setSession] = useState<ort.InferenceSession | null>(null);
  const [scannedImage, setScannedImage] = useState<string | null>(null);
  const [detectedGrid, setDetectedGrid] = useState<Color[][] | null>(null);

  // Load model once on mount
  useEffect(() => {
    const initModel = async () => {
      try {
        const s = await createInferenceSession();
        setSession(s);
      } catch (err) {
        console.error("Failed to load ONNX model:", err);
      }
    };
    initModel();
  }, []);

  // Reset state when changing faces
  useEffect(() => {
    setScannedImage(null);
    setDetectedGrid(null);
    setIsScanning(false);
  }, [currentFace]);

  useEffect(() => {
    let stream: MediaStream | null = null;

    const startCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', aspectRatio: { ideal: 1 } },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing camera:", err);
      }
    };

    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [currentFace]);


  const handleCapture = async () => {
    setIsScanning(true);

    setTimeout(async () => {
      if (videoRef.current && canvasRef.current && session) {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');

        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageDataUrl = canvas.toDataURL('image/jpeg');
          setScannedImage(imageDataUrl);

          // Create tensor (adjust dimensions based on your model input)
          const tensor = await getImageTensorFromCanvas(canvas, [1, 3, 640, 640]);

          // Run YOLO model
          const [detections, inferenceTime] = await runYoloModel(session, tensor);

          // Convert to color grid
          const colorGrid = detectionsToColorGrid(detections);

          // Map string colors to your Color enum/type
          const colorsGrid = colorGrid.map(row =>
            row.map(colorName => {
              // Convert string to your Color type
              switch (colorName?.toLowerCase()) {
                case 'blue': return 'blue';
                case 'green': return 'green';
                case 'orange': return 'orange';
                case 'red': return 'red';
                case 'white': return 'white';
                case 'yellow': return 'yellow';
                default: return null;
              }
            })
          ) as Color[][];

          setDetectedGrid(colorsGrid);
          onScan(currentFace, colorsGrid);
        }
      }

      setIsScanning(false);
    }, 1200);
  };

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-black">
      {/* Hidden Canvas for Capture */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Camera Feed Area */}
      <div className="relative flex-1 bg-zinc-900 overflow-hidden flex flex-col items-center justify-center">
        {scannedImage ? (
          <img src={scannedImage} alt="Scanned" className="absolute inset-0 w-full h-full object-cover opacity-60 blur-[2px]" />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        {/* AR Overlay Container */}
        <div className="relative z-10 flex flex-col items-center justify-center transform -translate-y-8">
          {/* Using negative margin to visually center grid better in available space since controls take up bottom */}

          {/* Face Label */}
          <div className="mb-6">
            <div className="bg-zinc-900/80 backdrop-blur-md text-zinc-100 px-4 py-2 rounded-full text-sm font-semibold border border-white/10 flex items-center gap-2 shadow-xl">
              {detectedGrid ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                  Captured: <span className="text-green-400 uppercase tracking-wider">{scanLabel}</span>
                </>
              ) : (
                <>
                  <ScanLine className="w-4 h-4 text-blue-400" />
                  Scan: <span className="text-blue-400 uppercase tracking-wider">{scanLabel}</span>
                </>
              )}
            </div>
          </div>

          {/* Grid Frame */}
          <div className="relative w-72 h-72">
            {/* Outer Frame */}
            <div className="absolute inset-0 border-2 border-white/80 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.85)] backdrop-blur-sm pointer-events-none transition-colors duration-300"
              style={{ borderColor: detectedGrid ? '#4ade80' : 'rgba(255,255,255,0.5)' }} />

            {/* Grid Cells */}
            <div className="w-full h-full grid grid-cols-3 grid-rows-3 gap-1 p-1">
              {[...Array(9)].map((_, i) => {
                const row = Math.floor(i / 3);
                const col = i % 3;
                const detectedColor = detectedGrid ? detectedGrid[row][col] : null;

                return (
                  <div key={i} className="relative border border-white/20 rounded-md overflow-hidden flex items-center justify-center bg-white/5 backdrop-blur-[1px]">

                    {/* Detection Point (Before Scan) */}
                    {!detectedColor && !isScanning && (
                      <div className="w-1.5 h-1.5 rounded-full bg-white/40" />
                    )}

                    {/* Scanning Animation State */}
                    {isScanning && (
                      <div className="w-full h-full bg-blue-500/20 animate-pulse" style={{ animationDelay: `${i * 50}ms` }} />
                    )}

                    {/* Detected Color Overlay (After Scan) */}
                    {detectedColor && (
                      <div
                        className="w-full h-full flex items-center justify-center animate-fade-in transition-all duration-500"
                        style={{ backgroundColor: COLOR_MAP[detectedColor], opacity: 0.85 }}
                      >
                        <div className="w-full h-full bg-gradient-to-br from-white/30 to-transparent" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Directional Helper (Only shows after scan) */}
          {detectedGrid && nextMoveDirection && !isLastFace && (
            <RotationHelper direction={nextMoveDirection} />
          )}

        </div>

        {/* Scan Line Animation */}
        {isScanning && (
          <div className="absolute top-0 left-0 w-full h-2 bg-blue-500 shadow-[0_0_20px_rgba(59,130,246,1)] z-20 animate-[scan_1.2s_ease-in-out_infinite]" />
        )}
      </div>

      {/* Controls */}
      <div className="bg-zinc-950 border-t border-zinc-800 p-6 pb-10 safe-area-bottom z-40">
        <div className="flex items-center justify-between max-w-sm mx-auto">

          {/* Reset / Status */}
          <div className="w-20 flex justify-center">
            {detectedGrid ? (
              <button
                onClick={() => { setDetectedGrid(null); setScannedImage(null); }}
                className="flex flex-col items-center text-zinc-500 hover:text-white transition-colors"
              >
                <RefreshCw className="w-6 h-6 mb-1" />
                <span className="text-[10px] uppercase font-bold tracking-wider">Retake</span>
              </button>
            ) : (
              <div className="text-xs text-zinc-600 font-mono text-center">
                ALIGN<br />CUBE
              </div>
            )}
          </div>

          {/* Main Action Button */}
          <div className="flex-1 flex justify-center">
            {detectedGrid ? (
              <button
                onClick={onNext}
                className="h-16 px-8 bg-green-500 hover:bg-green-400 text-black rounded-full font-bold text-lg flex items-center gap-2 transition-all hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(74,222,128,0.4)] animate-bounce-short"
              >
                {isLastFace ? "Finish" : "Next Face"} <ArrowRight className="w-6 h-6" />
              </button>
            ) : (
              <button
                onClick={handleCapture}
                disabled={isScanning}
                className={`
                  w-20 h-20 rounded-full border-[6px] flex items-center justify-center transition-all duration-300
                  ${isScanning
                    ? 'border-zinc-700 bg-zinc-800 scale-95'
                    : 'border-white bg-transparent hover:bg-white/10 active:scale-95 shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                  }
                `}
              >
                <div className={`w-16 h-16 rounded-full transition-all duration-300 ${isScanning ? 'bg-red-500 scale-50' : 'bg-white scale-90'}`} />
              </button>
            )}
          </div>

          {/* Counter */}
          <div className="w-20 text-center">
            <div className="flex flex-col items-center">
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-widest mb-1">Face</span>
              <span className="text-xl font-mono text-zinc-300">
                {/* Visual 1-based index for the user */}
                {Math.min(FACES_ORDER.indexOf(currentFace) + 1, 6)}/6
              </span>
            </div>
          </div>

        </div>
      </div>

      <style>{`
        .preserve-3d {
          transform-style: preserve-3d;
        }
        .translate-z-8 { transform: translateZ(32px); }
        .-translate-z-8 { transform: translateZ(-32px); }
        .translate-x-8 { transform: translateX(32px); }
        .-translate-x-8 { transform: translateX(-32px); }
        .translate-y-8 { transform: translateY(32px); }
        .-translate-y-8 { transform: translateY(-32px); }
        
        .rotate-y-90 { transform: rotateY(90deg); }
        .-rotate-y-90 { transform: rotateY(-90deg); }
        .rotate-y-180 { transform: rotateY(180deg); }
        .rotate-x-90 { transform: rotateX(90deg); }
        .-rotate-x-90 { transform: rotateX(-90deg); }

        @keyframes rotate-right-anim {
          0%, 15% { transform: rotateX(-20deg) rotateY(-20deg); }
          50% { transform: rotateX(-20deg) rotateY(-110deg); }
          85%, 100% { transform: rotateX(-20deg) rotateY(-20deg); }
        }
        .animate-rotate-right {
          animation: rotate-right-anim 2.5s ease-in-out infinite;
        }

        @keyframes rotate-up-anim {
          0%, 15% { transform: rotateX(-20deg) rotateY(-20deg); }
          50% { transform: rotateX(70deg) rotateY(-20deg); } /* Rotate X positive brings bottom up? No, rotate X positive is standard CSS rotation. */
          /* Let's double check. To rotate UP, we want the bottom face to come to front. Standard rotateX(90deg) moves bottom to front? 
             Standard: X axis is horizontal. Positive rotateX moves top back and bottom forward.
          */
          85%, 100% { transform: rotateX(-20deg) rotateY(-20deg); }
        }
        .animate-rotate-up {
          animation: rotate-up-anim 2.5s ease-in-out infinite;
        }

        @keyframes rotate-down-anim {
          0%, 15% { transform: rotateX(-20deg) rotateY(-20deg); }
          50% { transform: rotateX(-110deg) rotateY(-20deg); } /* Move top to front */
          85%, 100% { transform: rotateX(-20deg) rotateY(-20deg); }
        }
        .animate-rotate-down {
          animation: rotate-down-anim 2.5s ease-in-out infinite;
        }

        @keyframes pulse-horizontal {
          0%, 100% { transform: translateX(0); opacity: 0.7; }
          50% { transform: translateX(5px); opacity: 1; }
        }
        .animate-pulse-horizontal {
          animation: pulse-horizontal 1.5s ease-in-out infinite;
        }

        @keyframes pulse-vertical {
          0%, 100% { transform: translateY(0); opacity: 0.7; }
          50% { transform: translateY(-5px); opacity: 1; }
        }
        .animate-pulse-vertical {
          animation: pulse-vertical 1.5s ease-in-out infinite;
        }

        @keyframes scan {
          0% { top: 0%; opacity: 0; }
          15% { opacity: 1; }
          85% { opacity: 1; }
          100% { top: 100%; opacity: 0; }
        }
        @keyframes bounce-short {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
      `}</style>
    </div>
  );
};
