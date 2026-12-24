import {copyFileSync,mkdirSync} from 'node:fs';
mkdirSync('public/ocr',{recursive:true});
for(const [src,dest] of [
  ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz','eng.traineddata.gz'],
  ['node_modules/tesseract.js/dist/worker.min.js','worker.min.js'],
  ['node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt','worker.min.js.LICENSE.txt'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js','tesseract-core-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/LICENSE','core-LICENSE.txt']
]) copyFileSync(src,'public/ocr/'+dest);
