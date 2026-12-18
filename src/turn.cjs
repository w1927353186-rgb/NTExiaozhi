// Render the stepped turn using the same articulated suit, shader and full PMX as the approved dance.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const libs=path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules');
const {chromium}=require(path.join(libs,'playwright')),sharp=require(path.join(libs,'sharp'));
const home=path.resolve(__dirname,'..'),qa=path.join(home,'qa'),dst=path.join(home,'assets');
const html=require('./turn-coat.cjs')(fs.readFileSync(path.join(home,'动作预演','3D动作预演.html'),'utf8'))
  .replace('<body>','<body><style>#view{inset:0;width:100vw;height:100vh}</style><script>window.exporting=true</script>');
const archive=path.join(home,'model','outputs','【异环】小吱.zip');
const data=fs.readFileSync(path.join(dst,'desktop.xzm'));
const W=data.readUInt32LE(4),H=data.readUInt32LE(8),N=246;
const rest=zlib.inflateSync(data.subarray(data.readUInt32LE(16),data.readUInt32LE(20)));
const sample=process.argv.includes('sample');
const stage=process.argv.includes('--stage')?path.join(qa,'soft-turn'):null;
if(stage)fs.mkdirSync(stage,{recursive:true});
function setup(){
 const c=document.createElement('canvas');c.width=512;c.height=576;
 const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 window.drawStep=frame=>{
    const {m,info}=turnPose(frame);
    currentMotion=m;yaw=pitch=0;zoom=1.322;focus=2.115;render();
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL');
    g.clearRect(0,0,c.width,c.height);g.drawImage(canvas,0,0,c.width,c.height);
    const a=g.getImageData(0,0,c.width,c.height).data;
    let l=512,r=-1,b=-1,t=576,count=0;
    for(let i=3;i<a.length;i+=4){
      if(a[i]<3)continue;
      const p=i>>2,x=p%512,y=p>>9;
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);count++
    }
    return {info,bounds:[l,t,511-r,575-b],count,png:c.toDataURL('image/png').split(',')[1]}
 }
}
function verify(all){
 const test=[],dist=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
 for(let i=0;i<13;i++){
   const start=6+18*i,beat=all.slice(start,start+19),planted=i%2===0?0:1;
   const same=(a,b)=>Math.max(...['center','toe','heel'].map(k=>dist(a[k],b[k])));
   const slip=Math.max(...beat.map(p=>same(p.feet[planted],beat[0].feet[planted])));
   const lifted=Math.max(...beat.map(p=>p.feet[1-planted].center[1]))-.081;
   assert(slip<1e-6 && lifted>.14 && lifted<.185,'Foot contact '+i);
   for(let k=1;k<beat.length;k++)assert(beat[k].angle>=beat[k-1].angle-1e-6);
   for(const p of beat.slice(14)){
     assert(Math.abs(p.angle-beat[14].angle)<1e-7,'Heading on hold');
     for(let k=0;k<2;k++)assert(same(p.feet[k],beat[14].feet[k])<1e-6,'Foot shifted during hold');
   }
   test.push({step:i+1,foot:beat[0].swing,toDegrees:+(beat.at(-1).angle*180/Math.PI).toFixed(1),lifted,slip,holdFrames:5});
 }
 assert(Math.abs(all.at(-1).angle-Math.PI*2)<1e-6);
 for(let i=0;i<2;i++)assert(dist(all[0].feet[i].center,all.at(-1).feet[i].center)<1e-6);
 return test
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const header=Buffer.alloc(16+4*(N+1));header.write('XZM1');
 [W,H,N].forEach((x,j)=>header.writeUInt32LE(x,4+4*j));
 const chunks=[header],info=[],thumbs=[],preview=[],delays=[],bounds=[];
 const picks=[0,13,20,31,38,49,56,67,74,85,92,103,110,121,128,139,146,157,164,175,182,193,200,211,218,229,236,245];
 let off=header.length,last=null;
 try{
  const page=await browser.newPage({viewport:{width:512,height:576},deviceScaleFactor:2});
  page.on('pageerror',e=>console.error(e.message));
  await page.setContent(html);await page.setInputFiles('#zip',archive);
  await page.waitForSelector('#start',{state:'detached',timeout:18000});
  await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,'turn-motion.js'),'utf8')});
  await page.evaluate(setup);
  for(const f of sample?picks:Array.from({length:N},(_,i)=>i)){
    const res=await page.evaluate(x=>drawStep(x),f);
    const png=Buffer.from(res.png,'base64'),j=picks.indexOf(f);
    if(j>=0)thumbs.push({input:await sharp(png).resize(192,216).png().toBuffer(),left:j%7*192,top:Math.floor(j/7)*216});
    if(res.count<20000||Math.min(...res.bounds)<3)console.log('Margin',f,res.bounds,res.count);
    bounds.push(res.bounds);info.push(res.info);
    if(sample)continue;
    const raw=await sharp(png).resize(W,H,{kernel:'lanczos3'}).ensureAlpha().raw().toBuffer();
    const blend=Math.min(1,f/6,(N-1-f)/5);
    const hold=f>=6&&f<=240&&((f-6)%18>14||((f-6)%18===0&&f>6));
    for(let p=0;p<raw.length;p+=4){
       const a=raw[p+3]/255,r=raw[p];
       raw[p]=Math.round(raw[p+2]*a);raw[p+1]=Math.round(raw[p+1]*a);raw[p+2]=Math.round(r*a);
       if(blend<1)for(let k=p;k<p+4;k++)raw[k]=Math.round(raw[k]*blend+rest[k]*(1-blend))
    }
    // Reuse the contact raster exactly, including AA, throughout the short planted pause.
    const pixels=hold?last:raw;last=pixels;
    if(f===0||f===N-1)assert(pixels.equals(rest));
    const packed=zlib.deflateSync(pixels,{level:3});header.writeUInt32LE(off,16+4*f);chunks.push(packed);off+=packed.length;
    if(f%2===0){
      const rgb=Buffer.alloc(W*H*3);
      for(let p=0,k=0;p<pixels.length;p+=4,k+=3){
        const clear=(255-pixels[p+3])/255;
        for(let c=0;c<3;c++)rgb[k+c]=Math.min(255,Math.round(pixels[p+2-c]+[245,243,249][c]*clear))
      }
      preview.push(rgb); delays.push(10*(Math.round((f+2)*100/60)-Math.round(f*100/60)));
    }
  }
 }finally{await browser.close()}
 await sharp({create:{width:7*192,height:216*4,channels:3,background:'#f5f3f9'}}).composite(thumbs).png().toFile(path.join(stage||qa,'step-turn.png'));
 const margin=Math.min(...bounds.flat());
 console.log({margin,off});assert(margin>=3,'Silhouette clipped');
 if(sample)return;
 const test=verify(info);
 for(let i=0;i<13;i++){
   const at=6+18*i+14;
   for(let j=1;j<5;j++)assert(chunks[at+1].equals(chunks[at+1+j]),'Unsteady landing '+(i+1));
 }
 header.writeUInt32LE(off,16+4*N);
 fs.writeFileSync(path.join(stage||dst,'spin.xzm'),Buffer.concat(chunks));
 fs.writeFileSync(path.join(stage||qa,'step-turn.json'),JSON.stringify({frames:N,secs:N/60,margin,test,info,bounds},null,2));
 await sharp(Buffer.concat(preview),{raw:{width:W,height:H*preview.length,pageHeight:H,channels:3}})
  .gif({loop:0,effort:5,colours:224,delay:delays,dither:.17}).toFile(path.join(stage||home,'小吱-转一圈.gif'));
 console.log('PASS',test.length,'steps, degrees',test.at(-1).toDegrees,'worst slip',Math.max(...test.map(s=>s.slip)));
})().catch(e=>{console.error(e);process.exitCode=1})
