/// <reference types="vite/client" />

declare module "*.onnx" {
    const content: string;
    export default content;
}

declare module "*.onnx?url" {
    const content: string;
    export default content;
}
