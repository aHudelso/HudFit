declare module 'virtual:kit' { const files: Record<string, string>; export default files; }
declare module 'virtual:kit-version' { const version: string; export default version; }
declare module 'virtual:data-template' { const files: Record<string, string>; export default files; }
declare const __BUILD_TIME__: string;
declare const __OCR_FOLDER__: string;
declare module 'tesseract.js/dist/tesseract.esm.min.js' { export { default } from 'tesseract.js'; }
