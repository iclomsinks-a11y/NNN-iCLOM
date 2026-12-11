import fs from 'node:fs';
import path from 'node:path';

const src = path.resolve(process.cwd(), 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs');
const dest = path.resolve(process.cwd(), 'public/pdf.worker.min.mjs');

fs.mkdirSync(path.dirname(dest), { recursive: true });
if (fs.existsSync(src)) {
  fs.copyFileSync(src, dest);
  console.log('Copied pdf.worker.min.mjs to public/');
} else {
  console.warn('Warning: pdf.worker.min.mjs not found at', src);
}
