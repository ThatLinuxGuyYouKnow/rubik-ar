import * as ort from 'onnxruntime-web';
import modelUrl from '../assets/best.onnx?url'
import { yoloClasses } from '@/data/yolo_classes';
// Model configuration
const MODEL_CONFIG = {
    inputSize: 640, // Adjust based on your model
    confidenceThreshold: 0.5,
    iouThreshold: 0.5,
    gridSize: 3 // 3x3 grid for Rubik's cube
};



ort.env.wasm.wasmPaths = window.location.origin + '/';
ort.env.wasm.numThreads = 1; // Start with single thread to avoid threading issues

export async function createInferenceSession() {
    try {
        const session = await ort.InferenceSession.create(
            modelUrl,
            {
                executionProviders: ['wasm'],
                graphOptimizationLevel: 'all',
            }
        );
        console.log('Inference session created successfully');
        return session;
    } catch (error) {
        console.error('Failed to create inference session:', error);
        throw error;
    }
}

interface DetectionResult {
    classId: number;
    className: string;
    confidence: number;
    bbox: {
        x: number;      // center x (normalized 0-1)
        y: number;      // center y (normalized 0-1)
        width: number;  // width (normalized 0-1)
        height: number; // height (normalized 0-1)
    };
    gridPosition?: {
        row: number;
        col: number;
    };
}

export async function runYoloModel(
    session: ort.InferenceSession,
    inputTensor: ort.Tensor
): Promise<[DetectionResult[], number]> {
    try {
        const start = performance.now();

        // Prepare input feeds
        const feeds: Record<string, ort.Tensor> = {};
        feeds[session.inputNames[0]] = inputTensor;

        // Run inference
        const outputData = await session.run(feeds);
        const end = performance.now();
        const inferenceTime = end - start;

        console.log(`Inference completed in ${inferenceTime.toFixed(2)}ms`);

        // Process YOLO output
        const output = outputData[session.outputNames[0]];
        const detections = processYOLOOutput(output);

        // Filter by confidence threshold and only keep color detections (1-6)
        const filteredDetections = detections.filter(
            d => d.confidence >= MODEL_CONFIG.confidenceThreshold &&
                d.classId >= 1 && d.classId <= 6 // Only colors, not cube_face or side_face
        );

        // Sort detections for grid assignment
        const sortedDetections = sortDetectionsForGrid(filteredDetections);

        // Assign grid positions
        const gridDetections = assignGridPositions(sortedDetections);

        console.log(`Found ${gridDetections.length} color detections`);
        return [gridDetections, inferenceTime];

    } catch (error) {
        console.error('Inference failed:', error);
        throw error;
    }
}

function processYOLOOutput(output: ort.Tensor): DetectionResult[] {
    // Common YOLO output formats:
    // YOLOv8: [1, 84, 8400] where 84 = 4 (bbox) + 80 (classes) - but we have 8 classes
    // Your model might be different

    const outputData = output.data as Float32Array;
    const dims = output.dims;

    console.log('Model output dimensions:', dims);
    console.log('Total predictions:', dims[1] || dims[2] || 0);

    const detections: DetectionResult[] = [];

    // Handle different YOLO output formats
    // Handle YOLO output format [1, 13, 8400]
    if (dims.length === 3 && dims[1] === 13) {
        const numPredictions = dims[2];
        const stride = numPredictions; // Data is laid out as [channel0_all_preds, channel1_all_preds, ...]

        for (let i = 0; i < numPredictions; i++) {
            // Get objectness confidence first
            const objectness = outputData[4 * stride + i];

            if (objectness < 0.1) continue; // Skip low confidence early

            // Bounding box (usually in pixels for ONNX models, so normalize)
            const x = outputData[0 * stride + i] / MODEL_CONFIG.inputSize;
            const y = outputData[1 * stride + i] / MODEL_CONFIG.inputSize;
            const width = outputData[2 * stride + i] / MODEL_CONFIG.inputSize;
            const height = outputData[3 * stride + i] / MODEL_CONFIG.inputSize;

            // Find best class
            let maxClassScore = 0;
            let maxClassIndex = -1;

            // Classes start at index 5 (after x,y,w,h,obj)
            // We have 8 classes (indices 5-12)
            for (let c = 0; c < 8; c++) {
                const classProb = outputData[(5 + c) * stride + i];
                if (classProb > maxClassScore) {
                    maxClassScore = classProb;
                    maxClassIndex = c;
                }
            }

            const finalConfidence = objectness * maxClassScore;
            const classId = maxClassIndex + 1; // 1-based index for yoloClasses

            if (finalConfidence > 0.1 && (classId in yoloClasses)) {
                detections.push({
                    classId,
                    className: yoloClasses[classId],
                    confidence: finalConfidence,
                    bbox: { x, y, width, height }
                });
            }
        }
    } else if (dims.length === 3 && dims[1] === 84) {
        // YOLOv8 format: [1, 84, num_predictions]
        const numPredictions = dims[2];
        const numClasses = 80; // COCO classes - but our model has 8

        for (let i = 0; i < numPredictions; i++) {
            const offset = i * 84;

            // Bounding box: [x_center, y_center, width, height]
            const x = outputData[offset];
            const y = outputData[offset + 1];
            const width = outputData[offset + 2];
            const height = outputData[offset + 3];
            const confidence = outputData[offset + 4];

            // Find class with highest probability (skip first 4 bbox values + 1 confidence)
            let maxClassProb = 0;
            let maxClassIndex = 0;

            // Our classes are 1-8, but YOLO usually expects 0-7
            for (let c = 0; c < numClasses; c++) {
                const classProb = outputData[offset + 5 + c];
                if (classProb > maxClassProb) {
                    maxClassProb = classProb;
                    maxClassIndex = c;
                }
            }

            // Adjust class index (if model uses 0-based indexing)
            const classId = maxClassIndex + 1; // Convert to 1-8

            if (classId in yoloClasses && confidence > 0.1) {
                detections.push({
                    classId,
                    className: yoloClasses[classId],
                    confidence: confidence * maxClassProb,
                    bbox: { x, y, width, height }
                });
            }
        }
    } else if (dims.length === 3 && dims[2] === 6 + 4) {
        // Alternative format: [1, num_predictions, 10] where 10 = [x, y, w, h, conf, class_probs...]
        const numPredictions = dims[1];

        for (let i = 0; i < numPredictions; i++) {
            const offset = i * 10;

            const x = outputData[offset];
            const y = outputData[offset + 1];
            const width = outputData[offset + 2];
            const height = outputData[offset + 3];
            const confidence = outputData[offset + 4];

            // Find class with highest probability from remaining 6 values
            let maxClassProb = 0;
            let maxClassIndex = 0;

            for (let c = 0; c < 6; c++) {
                const classProb = outputData[offset + 5 + c];
                if (classProb > maxClassProb) {
                    maxClassProb = classProb;
                    maxClassIndex = c + 1; // Convert to 1-6
                }
            }

            detections.push({
                classId: maxClassIndex,
                className: yoloClasses[maxClassIndex],
                confidence: confidence * maxClassProb,
                bbox: { x, y, width, height }
            });
        }
    } else {
        // Generic parsing - adjust based on your actual model output
        console.warn('Unknown output format, using generic parsing');
        // Add your model-specific parsing logic here
    }

    return detections;
}

function sortDetectionsForGrid(detections: DetectionResult[]): DetectionResult[] {
    // Sort by y position (row), then by x position (column)
    return [...detections].sort((a, b) => {
        // First sort by vertical position (top to bottom)
        if (Math.abs(a.bbox.y - b.bbox.y) > 0.1) {
            return a.bbox.y - b.bbox.y;
        }
        // Then sort by horizontal position (left to right)
        return a.bbox.x - b.bbox.x;
    });
}

function assignGridPositions(detections: DetectionResult[]): DetectionResult[] {
    const gridSize = MODEL_CONFIG.gridSize;
    const totalCells = gridSize * gridSize;

    // If we have exactly 9 detections, assign directly
    if (detections.length === totalCells) {
        return detections.map((det, index) => ({
            ...det,
            gridPosition: {
                row: Math.floor(index / gridSize),
                col: index % gridSize
            }
        }));
    }

    // If we have fewer/more detections, use clustering
    return assignGridByClustering(detections, gridSize);
}

function assignGridByClustering(detections: DetectionResult[], gridSize: number): DetectionResult[] {
    // Simple clustering algorithm for 3x3 grid
    const centers: Array<{ x: number, y: number, detections: DetectionResult[] }> = [];

    // Initialize 3x3 grid centers (assuming uniform distribution)
    for (let row = 0; row < gridSize; row++) {
        for (let col = 0; col < gridSize; col++) {
            centers.push({
                x: (col + 0.5) / gridSize,
                y: (row + 0.5) / gridSize,
                detections: []
            });
        }
    }

    // Assign each detection to nearest center
    detections.forEach(det => {
        let minDist = Infinity;
        let bestCenterIndex = 0;

        centers.forEach((center, index) => {
            const dist = Math.sqrt(
                Math.pow(det.bbox.x - center.x, 2) +
                Math.pow(det.bbox.y - center.y, 2)
            );
            if (dist < minDist) {
                minDist = dist;
                bestCenterIndex = index;
            }
        });

        centers[bestCenterIndex].detections.push(det);
    });

    // For each center, take the highest confidence detection
    const result: DetectionResult[] = [];
    centers.forEach((center, index) => {
        if (center.detections.length > 0) {
            // Take highest confidence detection for this grid cell
            const bestDetection = center.detections.reduce((best, current) =>
                current.confidence > best.confidence ? current : best
            );

            result.push({
                ...bestDetection,
                gridPosition: {
                    row: Math.floor(index / gridSize),
                    col: index % gridSize
                }
            });
        }
    });

    return result;
}

function nonMaximumSuppression(
    detections: DetectionResult[],
    iouThreshold: number
): DetectionResult[] {
    // Sort by confidence
    const sortedDetections = [...detections].sort((a, b) => b.confidence - a.confidence);
    const selectedDetections: DetectionResult[] = [];

    while (sortedDetections.length > 0) {
        const current = sortedDetections.shift()!;
        selectedDetections.push(current);

        // Filter out overlapping detections
        for (let i = sortedDetections.length - 1; i >= 0; i--) {
            const iou = calculateIOU(current.bbox, sortedDetections[i].bbox);
            if (iou > iouThreshold) {
                sortedDetections.splice(i, 1);
            }
        }
    }

    return selectedDetections;
}

function calculateIOU(box1: any, box2: any): number {
    // Convert from center format to corner format
    const x1 = box1.x - box1.width / 2;
    const y1 = box1.y - box1.height / 2;
    const x2 = box1.x + box1.width / 2;
    const y2 = box1.y + box1.height / 2;

    const x3 = box2.x - box2.width / 2;
    const y3 = box2.y - box2.height / 2;
    const x4 = box2.x + box2.width / 2;
    const y4 = box2.y + box2.height / 2;

    const xLeft = Math.max(x1, x3);
    const yTop = Math.max(y1, y3);
    const xRight = Math.min(x2, x4);
    const yBottom = Math.min(y2, y4);

    if (xRight <= xLeft || yBottom <= yTop) {
        return 0;
    }

    const intersection = (xRight - xLeft) * (yBottom - yTop);
    const area1 = box1.width * box1.height;
    const area2 = box2.width * box2.height;
    const union = area1 + area2 - intersection;

    return intersection / union;
}

// Function to convert detections to your Color type grid
export function detectionsToColorGrid(detections: DetectionResult[]): (string | null)[][] {
    const gridSize = MODEL_CONFIG.gridSize;
    const grid: (string | null)[][] = Array(gridSize)
        .fill(null)
        .map(() => Array(gridSize).fill(null));

    detections.forEach(detection => {
        if (detection.gridPosition) {
            const { row, col } = detection.gridPosition;
            grid[row][col] = detection.className;
        }
    });

    return grid;
}

// Optional: Function to validate grid completeness
export function isGridComplete(grid: (string | null)[][]): boolean {
    return grid.every(row =>
        row.every(cell => cell !== null)
    );
}