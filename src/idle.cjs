// Bake independent 3-D breathing, eyelid and tail poses in the original front camera.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const libs=path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules');
const {chromium}=require(path.join(libs,'playwright')),sharp=require(path.join(libs,'sharp'));
const home=path.resolve(__dirname,'..'),files=path.join(home,'model','outputs'),assets=path.join(home,'assets'),qa=path.join(home,'qa');
const desktop=fs.readFileSync(path.join(assets,'desktop.xzm'));
const W=desktop.readUInt32LE(4),H=desktop.readUInt32LE(8),stride=W*4;
if(W!==288||H!==324)throw Error('Recalibrate scan lines for this DPI');
const ref=zlib.inflateSync(desktop.subarray(desktop.readUInt32LE(16),desktop.readUInt32LE(20)));
const B=33,T=49,lids=[0,.2,.47,.77,.94,1],K=lids.length,eye0=122,eye1=177,tail=260;
let html=fs.readFileSync(path.join(files,'小吱-鼠装场景.html'),'utf8');
function swap(a,b){if(!html.includes(a))throw Error('Scene mismatch '+a);html=html.replace(a,()=>b)}
swap('let portrait=false;','let quiet=[0,0,0];let portrait=false;');
swap('function activate(o){gl.useProgram(o);',"function activate(o){gl.useProgram(o);gl.uniform3fv(gl.getUniformLocation(o,'rest'),quiet);");
swap('M.push(prim.material)','M.push(prim.material+(node.name.startsWith("Tail")?10:0))');
swap('const vs=\x60','const vs=\x60uniform vec3 rest;\n');
swap(' M=int(m+.5);',fs.readFileSync(path.join(__dirname,'rest.glsl'),'utf8'));
swap('vec3 pos=camera*(p-vec3(0,pivot,0));','vec3 pos=camera*(q-vec3(0,pivot,0));');
swap('N=camera*n;','N=camera*nn;');
function eyelids(d,n){
 let at=11078167;
 const integer=()=>{let v=d.getInt32(at,true);at+=4;return v};
 const string=()=>{const k=integer();at+=k;return new TextDecoder('utf-16le').decode(new Uint8Array(d.buffer,at-k,k))};
 if(integer()!==45||string()!=='まばたき')throw Error('Unexpected model morphs');
 string();at++;
 if(d.getUint8(at++)!==1)throw Error('Blink must use vertex offsets');
 const count=integer(),values=new Float32Array(3*n);
 if(count!==1606)throw Error('Unexpected blink topology');
 for(let j=0;j<count;j++){
   const pos=integer()*3;
   for(let k=0;k<3;k++,at+=4)values[pos+k]+=d.getFloat32(at,true)
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW);
 gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,3,gl.FLOAT,false,12,0)
}
swap(' const maps=[];',' ('+eyelids.toString()+')(d,n);\n const maps=[];');
swap('const outfitShader=program(\x60','const outfitShader=program(\x60uniform vec3 rest;layout(location=3) in vec3 lid;\n');
swap('vec3 q=p*vec3(1.,1.,-1.);','vec3 q=(p+lid*rest.y)*vec3(1.,1.,-1.);');
swap('q=mix(inside,natural,keep);','q=mix(inside,natural,keep);q.y+=.024*rest.x*smoothstep(.79,1.635,q.y);');
function engine(){
 const target=document.createElement('canvas');target.width=512;target.height=576;
 const ctx=target.getContext('2d',{willReadFrequently:true});
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 window.bakeIdle=pose=>{
   quiet=pose;yaw=pitch=0;portrait=casual=false;zoom=1.322;focus=2.115;
   render();if(gl.getError()!==gl.NO_ERROR)throw Error('Render failed');
   ctx.clearRect(0,0,512,576);ctx.drawImage(canvas,0,0,512,576);
   return target.toDataURL('image/png').split(',')[1]
 }
}
function rows(frame,lo,hi){return frame.subarray(lo*stride,hi*stride)}
function diff(a,b,lo=0,hi=H){
 let first=H,last=-1,max=0,big=0;
 for(let i=lo*stride;i<hi*stride;i++){
   const d=Math.abs(a[i]-b[i]);if(d<=2)continue;
   first=Math.min(first,Math.floor(i/stride));last=Math.max(last,Math.floor(i/stride));max=Math.max(max,d);big++
 }
 return {first,last,max,big}
}
function same(label,a,b,lo,hi){
 const {first,last,max,big}=diff(a,b,lo,hi);
 // Repeated WebGL draws can differ by a few colour levels at anti-aliased edges.
 if(max>20||big>80)throw Error(label+' outside its region '+JSON.stringify({first,last,max,big}))
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:512,height:576},deviceScaleFactor:2});
 page.on('pageerror',e=>console.error(e.message));page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 await page.setContent(html);await page.setInputFiles('#zip',path.join(files,'【异环】小吱.zip'));
 await page.waitForSelector('#start',{state:'detached',timeout:18000});
 await page.evaluate(engine);
 const pictures=[];
 async function draw(b,k,t,save=false){
   const png=Buffer.from(await page.evaluate(v=>bakeIdle(v),[b/(B-1),lids[k],2*t/(T-1)-1]),'base64');
   const px=await sharp(png).resize(W,H,{kernel:'lanczos3'}).ensureAlpha().raw().toBuffer();
   if(save)pictures.push({input:await sharp(png).resize(W,H).png().toBuffer(),left:W*pictures.length,top:0});
   for(let i=0;i<px.length;i+=4){
     const a=px[i+3]/255,r=px[i];
     px[i]=Math.round(px[i+2]*a);px[i+1]=Math.round(px[i+1]*a);px[i+2]=Math.round(r*a)
   }
   return px
 }
 const mid=(T-1)/2,open=await draw(0,0,mid,true);
 const full=await draw(B-1,0,mid,true),closed=await draw(0,K-1,mid,true);
 const left=await draw(0,0,0,true),right=await draw(0,0,T-1,true);
 const metrics={neutral:diff(open,ref),breath:diff(full,open),blink:diff(closed,open),tail:diff(left,right)};
 console.log(metrics);
 await sharp({create:{width:W*5,height:H,channels:3,background:'#f2eff5'}}).composite(pictures).png().toFile(path.join(qa,'idle-poses.png'));
 same('neutral',open,ref,0,H);
 if(process.argv.includes('sample'))return;
 const blocks=Array((K+2)*B+T);
 for(let b=0;b<B;b++){
   const f=await draw(b,0,mid);
   same('breath',f,open,tail,H);
   blocks[b]=rows(f,0,eye0);blocks[(K+1)*B+b]=rows(f,eye1,tail);
   for(let k=0;k<K;k++){
     const variant=k?await draw(b,k,mid):f;
     same('blink top',variant,f,0,eye0);same('blink bottom',variant,f,eye1,H);
     blocks[(k+1)*B+b]=rows(variant,eye0,eye1)
   }
 }
 for(let t=0;t<T;t++){
   const f=await draw(0,0,t);
   same('tail',f,open,0,tail);
   blocks[(K+2)*B+t]=rows(f,tail,H)
 }
 const compose=(b,k,t)=>Buffer.concat([blocks[b],blocks[(k+1)*B+b],blocks[(K+1)*B+b],blocks[(K+2)*B+t]]);
 for(const [b,k,t] of [[15,1,47],[32,5,0],[23,4,36],[0,0,24],[6,3,15],[30,2,1]]){
   same('combined pose',compose(b,k,t),await draw(b,k,t),0,H)
 }
 const header=Buffer.alloc(36+4*(blocks.length+1));header.write('XZI1');
 [W,H,B,T,K,eye0,eye1,tail].forEach((x,j)=>header.writeUInt32LE(x,4*(j+1)));
 const chunks=[header];let off=header.length;
 for(const [i,data] of blocks.entries()){
   header.writeUInt32LE(off,36+i*4);
   const compressed=zlib.deflateSync(data,{level:3});chunks.push(compressed);off+=compressed.length;
 }
 header.writeUInt32LE(off,36+blocks.length*4);
 fs.writeFileSync(path.join(assets,'idle.xzi'),Buffer.concat(chunks));
 fs.writeFileSync(path.join(qa,'idle-bake.json'),JSON.stringify({B,T,lids,bytes:off,metrics},null,2));
 console.log({bytes:off,blocks:blocks.length})
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
