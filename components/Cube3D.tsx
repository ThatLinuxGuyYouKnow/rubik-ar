import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, RoundedBox, Environment, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { CubeState, CubeFace, Color } from '../types';
import { COLOR_MAP } from '../constants';

interface Cube3DProps {
  cubeState: CubeState;
  activeFace?: CubeFace | null;
  autoRotate?: boolean;
}

interface CubieProps {
  position: [number, number, number];
  colors: (string | null)[];
}

// Helper to map logic grid to 3D positions
// A Rubik's cube has 27 cubies (3x3x3).
// Position range: -1, 0, 1 for x, y, z.

const Cubie: React.FC<CubieProps> = ({ position, colors }) => {
  // colors array order: [right, left, up, down, front, back] (standard Three.js BoxGeometry material order)
  // But we need to map our scanned colors to this.

  return (
    <group position={position}>
      <RoundedBox args={[0.95, 0.95, 0.95]} radius={0.1} smoothness={4}>
        <meshStandardMaterial color="#18181b" /> {/* Core Black Plastic */}
      </RoundedBox>
      {/* Stickers - Slightly offset from faces */}
      {/* Right (+x) */}
      {colors[0] && <Sticker color={colors[0]} position={[0.48, 0, 0]} rotation={[0, Math.PI / 2, 0]} />}
      {/* Left (-x) */}
      {colors[1] && <Sticker color={colors[1]} position={[-0.48, 0, 0]} rotation={[0, -Math.PI / 2, 0]} />}
      {/* Up (+y) */}
      {colors[2] && <Sticker color={colors[2]} position={[0, 0.48, 0]} rotation={[-Math.PI / 2, 0, 0]} />}
      {/* Down (-y) */}
      {colors[3] && <Sticker color={colors[3]} position={[0, -0.48, 0]} rotation={[Math.PI / 2, 0, 0]} />}
      {/* Front (+z) */}
      {colors[4] && <Sticker color={colors[4]} position={[0, 0, 0.48]} rotation={[0, 0, 0]} />}
      {/* Back (-z) */}
      {colors[5] && <Sticker color={colors[5]} position={[0, 0, -0.48]} rotation={[0, Math.PI, 0]} />}
    </group>
  );
};

const Sticker = ({ color, position, rotation }: { color: string; position: [number, number, number]; rotation: [number, number, number] }) => (
  <mesh position={position} rotation={rotation}>
    <planeGeometry args={[0.85, 0.85]} />
    <meshStandardMaterial 
      color={color} 
      roughness={0.2} 
      metalness={0.1}
      emissive={color}
      emissiveIntensity={0.2} 
    />
  </mesh>
);

const Scene = ({ cubeState, autoRotate }: { cubeState: CubeState; autoRotate: boolean }) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (autoRotate && groupRef.current) {
      groupRef.current.rotation.y += 0.005;
      groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.5) * 0.1;
    }
  });

  // Construct the 27 cubies based on state
  const cubies = useMemo(() => {
    const cubes = [];
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
           // Determine sticker colors based on position
           // Three.js Material Order: Right, Left, Up, Down, Front, Back
           const stickerColors: (string | null)[] = [null, null, null, null, null, null];

           // Map logic: 
           // Front is Z=1. Back is Z=-1.
           // Right is X=1. Left is X=-1.
           // Up is Y=1. Down is Y=-1.
           
           // Coordinates map to grid indices:
           // Grid [row][col]. Row 0 is top. Col 0 is left.
           
           // Front Face (z=1): x maps to col (0=-1, 1=0, 2=1), y maps to row (0=1, 1=0, 2=-1)
           // Standard: row = 1-y, col = x+1
           
           if (z === 1) stickerColors[4] = COLOR_MAP[cubeState[CubeFace.FRONT][1 - y][x + 1]];
           if (z === -1) stickerColors[5] = COLOR_MAP[cubeState[CubeFace.BACK][1 - y][1 - x]]; // Back is mirrored horizontally relative to look
           if (x === 1) stickerColors[0] = COLOR_MAP[cubeState[CubeFace.RIGHT][1 - y][1 - z]];
           if (x === -1) stickerColors[1] = COLOR_MAP[cubeState[CubeFace.LEFT][1 - y][z + 1]];
           if (y === 1) stickerColors[2] = COLOR_MAP[cubeState[CubeFace.UP][1 - z][x + 1]];
           if (y === -1) stickerColors[3] = COLOR_MAP[cubeState[CubeFace.DOWN][z + 1][x + 1]];

           cubes.push(
             <Cubie 
                key={`${x}-${y}-${z}`} 
                position={[x, y, z] as [number, number, number]} 
                colors={stickerColors} 
             />
           );
        }
      }
    }
    return cubes;
  }, [cubeState]);

  return (
    <group ref={groupRef}>
      {cubies}
    </group>
  );
};

export const Cube3D: React.FC<Cube3DProps> = ({ cubeState, autoRotate = false }) => {
  return (
    <div className="w-full h-full">
      <Canvas camera={{ position: [4, 3, 5], fov: 45 }}>
        <Environment preset="city" />
        <ambientLight intensity={0.4} />
        <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} intensity={1} />
        <Scene cubeState={cubeState} autoRotate={autoRotate} />
        <ContactShadows position={[0, -2, 0]} opacity={0.4} scale={10} blur={2.5} far={4.5} />
        <OrbitControls enablePan={false} minDistance={3} maxDistance={10} />
      </Canvas>
    </div>
  );
};