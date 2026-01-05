import { Tensor } from 'onnxruntime-web';

export async function getImageTensorFromCanvas(
    canvas: HTMLCanvasElement,
    dims: number[] = [1, 3, 224, 224]
): Promise<Tensor> {
    // 1. Resize canvas to target dimensions
    const resizedCanvas = await resizeCanvas(canvas, dims[3], dims[2]);
    // 2. Convert to tensor
    const imageTensor = imageDataToTensor(resizedCanvas, dims);
    // 3. Return the tensor
    return imageTensor;
}

async function resizeCanvas(
    sourceCanvas: HTMLCanvasElement,
    width: number = 640,
    height: number = 640
): Promise<HTMLCanvasElement> {
    const offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = width;
    offscreenCanvas.height = height;

    const ctx = offscreenCanvas.getContext('2d');
    if (!ctx) throw new Error('Could not get canvas context');

    ctx.drawImage(sourceCanvas, 0, 0, width, height);
    return offscreenCanvas;
}

function imageDataToTensor(canvas: HTMLCanvasElement, dims: number[]): Tensor {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get canvas context');

    const imageData = ctx.getImageData(0, 0, dims[3], dims[2]);
    const data = imageData.data;

    const redArray: number[] = [];
    const greenArray: number[] = [];
    const blueArray: number[] = [];

    for (let i = 0; i < data.length; i += 4) {
        redArray.push(data[i]);
        greenArray.push(data[i + 1]);
        blueArray.push(data[i + 2]);
    }

    const transposedData = redArray.concat(greenArray).concat(blueArray);
    const float32Data = new Float32Array(dims[1] * dims[2] * dims[3]);

    for (let i = 0; i < transposedData.length; i++) {
        float32Data[i] = transposedData[i] / 255.0;
    }

    return new Tensor("float32", float32Data, dims);
}

// If you still need to support data URLs (optional)
export async function getImageTensorFromPath(
    path: string,
    dims: number[] = [1, 3, 224, 224]
): Promise<Tensor> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = async () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                reject(new Error('Could not get canvas context'));
                return;
            }
            ctx.drawImage(img, 0, 0);
            const tensor = await getImageTensorFromCanvas(canvas, dims);
            resolve(tensor);
        };
        img.onerror = reject;
        img.src = path;
    });
}