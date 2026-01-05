import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { AppPhase, CubeFace, CubeState, Color, SolveMove } from './types';
import { CubeScanner } from './components/CubeScanner';
import { Cube3D } from './components/Cube3D';
import { FACES_ORDER, DUMMY_SCRAMBLED_STATE } from './constants';
import { Box, Play, SkipForward, SkipBack, RotateCcw, BrainCircuit } from 'lucide-react';
import { getSolvingTip } from './services/geminiService';

// Initial empty state
const INITIAL_CUBE_STATE: CubeState = {
  [CubeFace.FRONT]: Array(3).fill(Array(3).fill('gray')),
  [CubeFace.RIGHT]: Array(3).fill(Array(3).fill('gray')),
  [CubeFace.BACK]: Array(3).fill(Array(3).fill('gray')),
  [CubeFace.LEFT]: Array(3).fill(Array(3).fill('gray')),
  [CubeFace.UP]: Array(3).fill(Array(3).fill('gray')),
  [CubeFace.DOWN]: Array(3).fill(Array(3).fill('gray')),
};

// Hardcoded solution for the DUMMY_SCRAMBLED_STATE
const MOCK_SOLUTION: SolveMove[] = [
  { move: "R", description: "Rotate Right Face Clockwise", rotationAxis: 'x', direction: -1 },
  { move: "U", description: "Rotate Top Face Clockwise", rotationAxis: 'y', direction: -1 },
  { move: "R'", description: "Rotate Right Face Counter-Clockwise", rotationAxis: 'x', direction: 1 },
  { move: "U'", description: "Rotate Top Face Counter-Clockwise", rotationAxis: 'y', direction: 1 },
  { move: "F", description: "Rotate Front Face Clockwise", rotationAxis: 'z', direction: -1 },
];

const App: React.FC = () => {
  const [phase, setPhase] = useState<AppPhase>(AppPhase.INTRO);
  const [scannedFaces, setScannedFaces] = useState<CubeState>(INITIAL_CUBE_STATE);
  const [currentScanIndex, setCurrentScanIndex] = useState(0);
  
  // Solving State
  const [currentMoveIndex, setCurrentMoveIndex] = useState(0);
  const [displayedState, setDisplayedState] = useState<CubeState>(INITIAL_CUBE_STATE);
  const [isPlaying, setIsPlaying] = useState(false);
  const [geminiTip, setGeminiTip] = useState<string>("");

  // Scan Handler
  const handleFaceScan = (face: CubeFace, colors: Color[][]) => {
    setScannedFaces(prev => ({
      ...prev,
      [face]: colors
    }));
  };

  const handleNextScan = () => {
    if (currentScanIndex < FACES_ORDER.length - 1) {
      setCurrentScanIndex(prev => prev + 1);
    } else {
      // Finished scanning all faces
      setDisplayedState(DUMMY_SCRAMBLED_STATE); // Ensure we show the "real" scanned data
      setPhase(AppPhase.PREVIEW);
    }
  };

  const startSolving = () => {
    setPhase(AppPhase.SOLVING);
    setCurrentMoveIndex(0);
    fetchTip(0);
  };

  const fetchTip = async (index: number) => {
    if (index >= MOCK_SOLUTION.length) return;
    const move = MOCK_SOLUTION[index];
    const tip = await getSolvingTip(index, move.move);
    setGeminiTip(tip);
  };

  // Move Controls
  const nextMove = () => {
    if (currentMoveIndex < MOCK_SOLUTION.length - 1) {
      const nextIdx = currentMoveIndex + 1;
      setCurrentMoveIndex(nextIdx);
      fetchTip(nextIdx);
      // NOTE: In a real app, we would apply the matrix rotation to `displayedState` here.
      // For this demo, we keep the state static but change the text/index.
    }
  };

  const prevMove = () => {
    if (currentMoveIndex > 0) {
      setCurrentMoveIndex(prev => prev - 1);
    }
  };

  // Helper to determine what text and arrow to show for scanning
  const getScanInstruction = (index: number) => {
    // Standard sequence: Front -> Right -> Back -> Left -> Up -> Down
    switch(index) {
      case 0: return { label: "First Face (Any)", nextDir: "right" as const };
      case 1: return { label: "Right Side", nextDir: "right" as const };
      case 2: return { label: "Back Side", nextDir: "right" as const };
      case 3: return { label: "Left Side", nextDir: "up" as const }; // Rotate to Top from Left
      case 4: return { label: "Top Face", nextDir: "down" as const }; // Rotate to Bottom
      case 5: return { label: "Bottom Face", nextDir: null };
      default: return { label: "Next Face", nextDir: "right" as const };
    }
  };

  // --- Views ---

  const renderIntro = () => (
    <div className="flex flex-col items-center justify-center h-screen bg-zinc-950 text-white p-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-zinc-950 to-zinc-950"></div>
      
      <div className="z-10 flex flex-col items-center text-center space-y-8 animate-fade-in-up">
        <div className="relative">
          <div className="absolute inset-0 bg-blue-500 blur-2xl opacity-30 animate-pulse"></div>
          <Box className="w-24 h-24 text-blue-400 relative z-10" strokeWidth={1} />
        </div>
        
        <div>
          <h1 className="text-5xl font-bold tracking-tighter bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent mb-4">
            RubikAR
          </h1>
          <p className="text-zinc-400 max-w-xs text-lg">
            Solve your cube in minutes with AI-powered guidance and Augmented Reality.
          </p>
        </div>

        <button 
          onClick={() => setPhase(AppPhase.SCANNING)}
          className="group relative px-8 py-4 bg-white text-black rounded-full font-bold text-lg overflow-hidden transition-all hover:scale-105 active:scale-95"
        >
          <span className="relative z-10 flex items-center gap-2">
            Start Experience <BrainCircuit className="w-5 h-5 text-blue-600" />
          </span>
          <div className="absolute inset-0 bg-blue-400 transform scale-x-0 group-hover:scale-x-100 transition-transform origin-left opacity-20"></div>
        </button>
      </div>
    </div>
  );

  const renderScanning = () => {
    const { label, nextDir } = getScanInstruction(currentScanIndex);
    
    return (
      <div className="h-screen flex flex-col">
        <div className="flex-1 relative">
          <CubeScanner 
            currentFace={FACES_ORDER[currentScanIndex]} 
            scanLabel={label}
            nextMoveDirection={nextDir}
            onScan={handleFaceScan}
            onNext={handleNextScan}
            isLastFace={currentScanIndex === FACES_ORDER.length - 1} 
          />
          
          {/* Progress Dots */}
          <div className="absolute top-6 left-0 right-0 flex justify-center gap-2 z-20 pointer-events-none">
            {FACES_ORDER.map((face, idx) => (
              <div 
                key={face} 
                className={`h-2 rounded-full transition-all duration-300 shadow-md ${
                  idx === currentScanIndex ? 'bg-blue-500 w-8' : 
                  idx < currentScanIndex ? 'bg-green-500 w-2' : 'bg-white/20 w-2'
                }`} 
              />
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderPreview = () => (
    <div className="h-screen bg-zinc-950 flex flex-col relative">
      <div className="absolute top-0 left-0 w-full p-6 z-10 bg-gradient-to-b from-black/80 to-transparent">
        <h2 className="text-2xl font-bold text-white">Preview Cube</h2>
        <p className="text-zinc-400 text-sm">Drag to rotate. Verify the pattern.</p>
      </div>

      <div className="flex-1 cursor-move">
        <Cube3D cubeState={displayedState} autoRotate={true} />
      </div>

      <div className="p-6 bg-zinc-900 border-t border-zinc-800 flex justify-between items-center z-10 safe-area-bottom">
        <button 
          onClick={() => {
            setPhase(AppPhase.SCANNING);
            setCurrentScanIndex(0);
            setScannedFaces(INITIAL_CUBE_STATE);
          }}
          className="text-zinc-400 hover:text-white flex items-center gap-2 text-sm font-medium transition-colors"
        >
          <RotateCcw className="w-4 h-4" /> Rescan
        </button>
        <button 
          onClick={startSolving}
          className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-full font-bold shadow-lg shadow-blue-900/50 transition-all active:scale-95 flex items-center gap-2"
        >
          Start Solving <Play className="w-4 h-4 fill-current" />
        </button>
      </div>
    </div>
  );

  const renderSolving = () => {
    const currentMove = MOCK_SOLUTION[currentMoveIndex];
    const progress = ((currentMoveIndex + 1) / MOCK_SOLUTION.length) * 100;

    return (
      <div className="h-screen bg-zinc-950 flex flex-col relative">
        {/* Header / Tip */}
        <div className="absolute top-0 left-0 w-full p-4 z-10">
          <div className="bg-black/60 backdrop-blur-md border border-white/10 rounded-xl p-4 shadow-xl">
             <div className="flex items-center gap-2 text-blue-400 text-xs font-bold uppercase tracking-wider mb-1">
               <BrainCircuit className="w-3 h-3" /> Gemini AI Tip
             </div>
             <p className="text-zinc-200 text-sm leading-relaxed">
               {geminiTip || "Analyzing efficient path..."}
             </p>
          </div>
        </div>

        {/* 3D View */}
        <div className="flex-1">
          <Cube3D cubeState={displayedState} autoRotate={false} />
        </div>

        {/* Controls Card */}
        <div className="bg-zinc-900 border-t border-zinc-800 pb-8 pt-4 px-6 rounded-t-3xl shadow-[0_-10px_40px_rgba(0,0,0,0.5)] z-20 safe-area-bottom">
          
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-zinc-500 text-xs font-bold uppercase tracking-wider">Current Move</h3>
              <div className="flex items-baseline gap-3">
                <span className="text-4xl font-black text-white">{currentMove.move}</span>
                <span className="text-zinc-400 text-sm font-medium">{currentMove.description}</span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-3xl font-bold text-zinc-600 font-mono">
                {currentMoveIndex + 1}<span className="text-lg text-zinc-700">/{MOCK_SOLUTION.length}</span>
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="h-1 w-full bg-zinc-800 rounded-full mb-6 overflow-hidden">
            <div 
              className="h-full bg-blue-500 transition-all duration-500 ease-out" 
              style={{ width: `${progress}%` }}
            />
          </div>

          {/* Playback Controls */}
          <div className="flex items-center justify-between gap-4">
             <button 
               onClick={prevMove}
               disabled={currentMoveIndex === 0}
               className="p-4 rounded-2xl bg-zinc-800 text-white hover:bg-zinc-700 disabled:opacity-30 transition-all active:scale-95"
             >
               <SkipBack className="w-6 h-6" />
             </button>

             <button 
               onClick={() => setIsPlaying(!isPlaying)}
               className="flex-1 p-4 rounded-2xl bg-blue-600 text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-900/30 hover:bg-blue-500 active:scale-95 transition-all"
             >
               {isPlaying ? "Pause" : <><Play className="w-5 h-5 fill-current" /> Auto Play</>}
             </button>

             <button 
               onClick={nextMove}
               disabled={currentMoveIndex === MOCK_SOLUTION.length - 1}
               className="p-4 rounded-2xl bg-zinc-800 text-white hover:bg-zinc-700 disabled:opacity-30 transition-all active:scale-95"
             >
               <SkipForward className="w-6 h-6" />
             </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {phase === AppPhase.INTRO && renderIntro()}
      {phase === AppPhase.SCANNING && renderScanning()}
      {phase === AppPhase.PREVIEW && renderPreview()}
      {phase === AppPhase.SOLVING && renderSolving()}
    </>
  );
};

export default App;
