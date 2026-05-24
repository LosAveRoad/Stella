// scripts/export-room.mjs
// Generates an HTML page that creates the room in Three.js and exports as .glb
// Run: node scripts/export-room.mjs   → opens instructions
// Then open http://localhost:5173/export-room.html in browser

import { writeFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(__dirname, '../public/export-room.html');

const html = `<!DOCTYPE html>
<html><head><title>Export Room GLB</title>
<script type="importmap">{
  "imports": { "three": "/node_modules/three/build/three.module.js", "three/addons/": "/node_modules/three/examples/jsm/" }
}</script>
<style>body{margin:0;background:#111;color:#eee;font-family:monospace;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh}
button{padding:12px 32px;font-size:18px;cursor:pointer;background:#2a5a38;color:#fff;border:1px solid #3a7a48;border-radius:6px}
button:hover{background:#3a7a48}</style></head><body>
<h2>Room GLB Exporter</h2>
<p>Click below to download room.glb</p>
<button id="btn">Download room.glb</button>
<script type="module">
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const cols=4,rows=3,wh=2.5,wt=0.15,dw=1.2,dcx=2;
const scene=new THREE.Scene();
const wM=new THREE.MeshStandardMaterial({color:'#6a6a7a',roughness:0.85,metalness:0.1});
const fM=new THREE.MeshStandardMaterial({color:'#4a4a4a',roughness:0.9});
const cM=new THREE.MeshStandardMaterial({color:'#3a3a3a',roughness:0.9});
const frM=new THREE.MeshStandardMaterial({color:'#555566',roughness:0.85,metalness:0.1});
const dM=new THREE.MeshStandardMaterial({color:'#5a3825',roughness:0.8,metalness:0.05});
const iM=new THREE.MeshStandardMaterial({color:'#4a4a55',roughness:0.3,metalness:0.8});
const bx=(w,h,d,m)=>{const g=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);scene.add(g);return g};

// Floor
const fl=new THREE.Mesh(new THREE.PlaneGeometry(cols,rows),fM);fl.rotation.x=-Math.PI/2;fl.position.set(2,0,1.5);scene.add(fl);
// Ceiling
const cl=new THREE.Mesh(new THREE.PlaneGeometry(cols,rows),cM);cl.rotation.x=Math.PI/2;cl.position.set(2,wh,1.5);scene.add(cl);
// North wall
const lw=dcx-dw/2,rw=cols-dcx-dw/2;
const nL=bx(lw,wh,wt,wM);nL.position.set(lw/2,wh/2,0);
const nR=bx(rw,wh,wt,wM);nR.position.set(cols-rw/2,wh/2,0);
const nLi=bx(dw,wh-2.2,wt,wM);nLi.position.set(dcx,2.2+(wh-2.2)/2,0);
// Door frame
const lP=bx(0.2,2.6,0.25,frM);lP.position.set(dcx-dw/2,1.3,0);
const rP=bx(0.2,2.6,0.25,frM);rP.position.set(dcx+dw/2,1.3,0);
const lB=bx(1.4,0.3,0.25,frM);lB.position.set(dcx,2.45,0);
// Door panels
const lD=bx(0.55,2.2,0.08,dM);lD.position.set(dcx-0.275,1.1,0);
const rD=bx(0.55,2.2,0.08,dM);rD.position.set(dcx+0.275,1.1,0);
// Iron bands
[0.4,1.1,1.8].forEach(y=>{[dcx-0.275,dcx+0.275].forEach(x=>{const b=bx(0.57,0.06,0.02,iM);b.position.set(x,y,0.05)})});
// South wall
const sW=bx(cols+wt*2,wh,wt,wM);sW.position.set(cols/2,wh/2,rows);
// West wall
const wW=bx(wt,wh,rows,wM);wW.position.set(-wt/2,wh/2,rows/2);
// East wall
const eW=bx(wt,wh,rows,wM);eW.position.set(cols+wt/2,wh/2,rows/2);

document.getElementById('btn').onclick=()=>{
  new GLTFExporter().parse(scene,(result)=>{
    const blob=new Blob([result],{type:'application/octet-stream'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='room.glb';a.click();
  },(e)=>console.error(e),{binary:true});
};
</script></body></html>`;

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, html);
console.log('Export page ready. Visit http://localhost:5173/export-room.html when dev server is running.');
