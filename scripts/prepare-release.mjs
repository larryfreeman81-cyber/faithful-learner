import { readFile, writeFile, mkdir, cp, readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { version } = JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('A release needs a numeric major.minor.patch version.');
const destination = path.join(root,'releases',version);
const source = path.join(root,'game');
const app = await readFile(path.join(source,'app.js'),'utf8');
if (!app.includes(`const VERSION = '${version}';`)) throw new Error('package.json and game/app.js must use the same version.');
async function filesIn(directory,prefix='') {
  const result=[];
  for(const entry of await readdir(directory,{withFileTypes:true})) {
    const relative=path.join(prefix,entry.name);
    if(entry.isDirectory())result.push(...await filesIn(path.join(directory,entry.name),relative));
    else if(entry.isFile())result.push(relative);
  }
  return result;
}
let exists=false;
try { exists=(await stat(destination)).isDirectory(); } catch(error) { if(error.code!=='ENOENT')throw error; }
if(exists) {
  const files=await filesIn(source), published=await filesIn(destination);
  if(JSON.stringify(files.sort())!==JSON.stringify(published.sort()))throw new Error('Release contents changed. Bump the version before publishing changed assets.');
  for(const file of files) {
    if(!(await readFile(path.join(source,file))).equals(await readFile(path.join(destination,file))))throw new Error(`Release ${version} already exists with different ${file}. Bump the version before publishing changed assets.`);
  }
} else {
  await mkdir(destination,{recursive:true});
  await cp(source,destination,{recursive:true});
}
const previewFile = path.join(root,'next.html');
let html = await readFile(previewFile,'utf8');
html = html.replace(/\.\/(?:game|releases\/\d+\.\d+\.\d+)\/style\.css(?:\?v=[^"\s]+)?/g,`./releases/${version}/style.css`)
  .replace(/\.\/(?:game|releases\/\d+\.\d+\.\d+)\/app\.js(?:\?v=[^"\s]+)?/g,`./releases/${version}/app.js`)
  .replace(/WONDER CITY · \d+\.\d+/g,`WONDER CITY · ${version.split('.').slice(0,2).join('.')}`);
await writeFile(previewFile,html);
if (process.argv.includes('--promote')) {
  await Promise.all(['index.html','4d.html'].map(name=>writeFile(path.join(root,name),html)));
}
console.log(`Prepared Wonder City ${version}${process.argv.includes('--promote') ? ' and promoted both entry pages' : ' preview'}.`);
