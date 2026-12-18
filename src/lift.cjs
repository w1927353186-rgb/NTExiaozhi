// Pose the same complete PMX in memory, with the pointer as the suspension point.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const libs=path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||path.join(libs,'playwright'));
const sharp=require(process.env.SHARP_PATH||path.join(libs,'sharp'));
const root=path.resolve(__dirname,'..'),files=path.join(root,'model','outputs'),qa=path.join(root,'qa'),assets=path.join(root,'assets');
const W=608,H=736,focusY=2.015,mag=576*.165*1.322,mid=48,frames=mid*2+1;
const tipY=4.49,step=12/mid,hook=[171,Math.round((H/2-(tipY-focusY)*mag)*414/H)];
const sampleOnly=process.argv.includes('--sample');
const data=fs.readFileSync(path.join(files,'小吱-拎起鼠装.glb')).toString('base64');
let html=fs.readFileSync(path.join(files,'小吱-鼠装场景.html'),'utf8');
function swap(from,to){if(!html.includes(from))throw Error('Scene marker: '+from.slice(0,50));html=html.replace(from,()=>to);}
const id='<script id="data" type="application/octet-stream">';
html=html.slice(0,html.indexOf(id)+id.length)+data+html.slice(html.indexOf('</script>',html.indexOf(id)));
swap('M.push(prim.material)','M.push(prim.material + (node.name.startsWith("Tail ")||node.name==="Drooping tail"?10:0))');
swap('function render(){','let lean=0; function render(){');
swap("function activate(o){gl.useProgram(o);","function activate(o){gl.useProgram(o); gl.uniform1f(gl.getUniformLocation(o,'lean'),lean);");
const swing='uniform float lean;\nmat2 turn(float a){float cs=cos(a),sn=sin(a);return mat2(cs,sn,-sn,cs);}\n';
swap(' M=int(m+.5);',[
  ' bool tail=m>9.5; M=int(m+.5)-(tail?10:0);',
  ' vec3 q=p; vec3 norm=n;',
  '   float a=lean*(1.0+.12*(1.-smoothstep(.01,1.84,q.y)));',
  '   if(tail) q.x+=lean*.95*(1.-smoothstep(-.82,.34,q.y));',
  '   q.xy=turn(a)*(q.xy-vec2(0,HOOK))+vec2(0,HOOK);norm.xy=turn(a)*norm.xy;'].join('\n').replaceAll('HOOK',String(tipY)));
swap('const vs=\x60','const vs=\x60'+swing);
swap('vec3 pos=camera*(p-vec3(0,pivot,0));','vec3 pos=camera*(q-vec3(0,pivot,0));');
swap('C=c*(1.-.34*smoothstep(1.30,1.75,p.y));','C=c*(1.-.23*smoothstep(1.35,1.78,p.y));');
swap('N=camera*n;','N=camera*norm;');
swap('const outfitShader=program(\x60','const outfitShader=program(\x60'+swing);
swap('q=mix(inside,natural,keep);',[
  'q=mix(inside,natural,keep);',
  'if(material==10 && p.z < -4.0){',
  '  q=vec3(p.x,p.y,-p.z-6.0);',
  '}else{',
  '  q.xz=turn(.114)*(q.xz-vec2(0.,.06))+vec2(0.,.06); n.xz=turn(.114)*n.xz;',
  '  q.xy=turn(-.081)*(q.xy-vec2(0.,2.80))+vec2(-.018,2.80); n.xy=turn(-.081)*n.xy;',
  '}',
  'q.xy=turn(lean)*(q.xy-vec2(0.,HOOK))+vec2(0.,HOOK);n.xy=turn(lean)*n.xy;'].join('\n').replaceAll('HOOK',String(tipY)));
// This is the PMX morph table in the version already checked by prepare().
function poseVertices(vb,fb,d) {
 const v=new Float32Array(vb.buffer);
 let p=11078167;
 function integer(){const n=d.getInt32(p,true);p+=4;return n}
 function string(){const n=integer();p+=n;return new TextDecoder('utf-16le').decode(new Uint8Array(d.buffer,p-n,n))}
 const weights=new Map([['びっくり',.28],['瞳小',.068],['あ',.355],['え',.147],['口角下げ',.33],['困る',.59],['上',.035]]);
 const total=integer();if(total!==45)throw Error('Wrong PMX revision');
 for(let i=0;i<total;i++){
   const name=string();string();p++;const type=d.getUint8(p++),n=integer();
   if(type===1&&weights.has(name)){
     const weight=weights.get(name);
     for(let j=0;j<n;j++){let pos=integer()*8;
       for(let k=0;k<3;k++,p+=4)v[pos+k]+=d.getFloat32(p,true)*weight;
     }
     weights.delete(name);
   }else p+=n*[5,16,30,20,20,20,20,20,114,5,27][type];
 }
 if(weights.size)throw Error('Missing face poses '+[...weights.keys()]);
 // Straighten the two connected surfaces of the existing top lock into the pinch.
 const triangles=new Uint32Array(fb.slice().buffer);
 const lock=new Set([70606,70612]);let last=0;
 while(lock.size!==last){
   last=lock.size;
   for(let j=0;j<triangles.length;j+=3){
     const a=triangles[j],b=triangles[j+1],c=triangles[j+2];
     if(lock.has(a)||lock.has(b)||lock.has(c)){lock.add(a);lock.add(b);lock.add(c)}
   }
 }
 if(lock.size!==235)throw Error('Unexpected hair topology');
 const curve=[[-.003,19.263,-.498],[-.08,19.67,-.565],[-.351,19.811,-.776],[-.734,19.69,-1.008],[-1.039,19.333,-1.084],[-1.221,18.547,-.84]];
 for(const i of lock){
    const at=i*8,pt=Array.from(v.slice(at,at+3));let best=Infinity,t=0,side=0,depth=0;
    for(let j=0;j<curve.length-1;j++){
      const a=curve[j],b=curve[j+1],s=b.map((x,k)=>x-a[k]),w=pt.map((x,k)=>x-a[k]);
      const dot=(u,y)=>u.reduce((sum,x,k)=>sum+x*y[k],0);
      const f=Math.max(0,Math.min(1,dot(w,s)/dot(s,s)));
      const r=w.map((x,k)=>x-f*s[k]),dist=dot(r,r);
      if(dist<best){best=dist;t=(j+f)/5;side=(s[1]*r[0]-s[0]*r[1])/Math.hypot(s[0],s[1]);depth=r[2]}
    }
    v[at]=-.006+.004*Math.sin(7*t)+.142*side;
    v[at+1]=3.195+.963*t;
    v[at+2]=-6-(.565+.375*Math.min(1,t*1.43)+depth*.195);
    v[at+3]=side*5;v[at+4]=.03;v[at+5]=-1;
 }
}
swap('const id=gl.createVertexArray();gl.bindVertexArray(id);','('+poseVertices.toString()+')(vb,fb,d);\n const id=gl.createVertexArray();gl.bindVertexArray(id);');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try {
 const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:2});
 page.on('pageerror',e=>console.error(e.message));
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 await page.setContent(html);
 await page.setInputFiles('#zip',path.join(files,'【异环】小吱.zip'));
 await page.waitForSelector('#start',{state:'detached',timeout:14000});
 const thumbs=[],raster=[],bounds=[];
 for(const i of sampleOnly?[0,mid,2*mid]:Array.from({length:frames},(_,j)=>j)){
   const angle=(i-mid)*step;
   const url=await page.evaluate(({angle,W,H,mag,focusY})=>{
     yaw=0;pitch=0;portrait=casual=false;focus=focusY;zoom=mag/(H*.165);lean=angle*Math.PI/180;
     render();if(gl.getError()!==gl.NO_ERROR)throw Error('Rendering failed');
     const dst=document.createElement('canvas');dst.width=W;dst.height=H;
     const c=dst.getContext('2d');c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
     c.drawImage(canvas,0,0,W,H);return dst.toDataURL();
   },{angle,W,H,mag,focusY});
   const png=Buffer.from(url.split(',')[1],'base64');
   if(i===mid || i===0 || i===2*mid)fs.writeFileSync(path.join(qa,'lift-'+i*16/mid+'.png'),png);
   const {data:buf,info}=await sharp(png).resize(342,414).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   let x0=342,y0=414,x1=-1,y1=-1;
   for(let y=0;y<414;y++)for(let x=0;x<342;x++){
     const k=(y*342+x)*4,a=buf[k+3]/255,r=buf[k];
     if(a>0){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
     buf[k]=Math.round(buf[k+2]*a);buf[k+1]=Math.round(buf[k+1]*a);buf[k+2]=Math.round(r*a);
   }
   const tipAlpha=buf[(hook[1]*342+hook[0])*4+3];
   if(tipAlpha<40)throw Error('Missing hair at cursor for angle '+angle+': '+tipAlpha);
   bounds.push({angle,x0,y0,x1,y1,tipAlpha});
   raster.push(zlib.deflateSync(buf,{level:3}));
   if(i===mid||i===0||i===2*mid)console.log(bounds.at(-1));
   if(!sampleOnly)thumbs.push(await sharp(png).resize(304,368).png().toBuffer());
 }
 if(sampleOnly)return;
 if(bounds.some(b=>b.x0<2||b.y0<2||b.x1>339||b.y1>411))throw Error('Clipping');
 const header=Buffer.alloc(24+4*(frames+1));header.write('XZM2');
 [342,414,frames,...hook].forEach((v,i)=>header.writeUInt32LE(v,4+4*i));
 let pos=header.length;for(let i=0;i<=frames;i++){header.writeUInt32LE(pos,24+4*i);pos+=raster[i]?.length||0}
 fs.writeFileSync(path.join(assets,'lift.xzm'),Buffer.concat([header,...raster]));
 fs.copyFileSync(path.join(qa,'lift-16.png'),path.join(assets,'lift.png'));
 fs.writeFileSync(path.join(qa,'lift.json'),JSON.stringify({angleStep:step,hook,bounds},null,2));
 // Only the preview illustrates the pointer. On the desktop Windows draws the real cursor.
 const arrow=Buffer.from('<svg width="21" height="26" xmlns="http://www.w3.org/2000/svg"><path d="M1 1 L1 21 L6.5 15.5 L10.6 24.6 L14.7 22.6 L10.6 14 L18.3 14Z" fill="white" stroke="#12131b" stroke-width="1.5" stroke-linejoin="round"/></svg>');
 const seq=[];let angle=0,speed=0,last=0;
 for(let i=0;i<95;i++){
   const x=i<56?Math.round(66*Math.sin(2*Math.PI*i/56)*Math.sin(Math.PI*i/56)):0;
   const y=i<56?Math.round(7*Math.sin(Math.PI*i/28)):0;
   for(let j=0;j<2;j++){
     speed+=(-76*angle-8.8*speed)/60;
     angle=Math.min(12,Math.max(-12,angle+speed/60-(x-last)*.214*342/304/2));
   }
   last=x;
   seq.push(await sharp({create:{width:448,height:384,channels:3,background:'#f4f5fa'}}).composite([
     {input:thumbs[mid+Math.round(angle/step)],left:72+x,top:8+y},
     {input:arrow,left:223+x,top:7+y+Math.round(hook[1]*368/414)}
   ]).removeAlpha().raw().toBuffer());
 }
 await sharp(Buffer.concat(seq),{raw:{width:448,height:384*seq.length,pageHeight:384,channels:3}})
    .gif({loop:1,delay:seq.map((_,i)=>i===0?240:i===94?480:i%3===0?40:30),dither:.43,effort:5}).toFile(path.join(root,'小吱-拎起预览.gif'));
 console.log('Rendered',raster.length,'angles',pos,'bytes');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
