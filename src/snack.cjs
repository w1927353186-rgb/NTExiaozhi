// Bake the one-fry snack in the same front projection as the desktop idle.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const libs=path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules');
const {chromium}=require(path.join(libs,'playwright')),sharp=require(path.join(libs,'sharp'));
const home=path.resolve(__dirname,'..'),qa=path.join(home,'qa'),dst=path.join(home,'assets');
const html=require('./snack-scene.cjs')();
const archive=path.join(home,'model','outputs','【异环】小吱.zip');
const data=fs.readFileSync(path.join(dst,'desktop.xzm'));
const W=data.readUInt32LE(4),H=data.readUInt32LE(8),N=276;
const rest=zlib.inflateSync(data.subarray(data.readUInt32LE(16),data.readUInt32LE(20)));
const sample=process.argv.includes('sample');
const stage=process.argv.includes('--stage')?path.join(qa,'snack'):null;
if(stage)fs.mkdirSync(stage,{recursive:true});
function setup(){
 const c=document.createElement('canvas');c.width=512;c.height=576;
 const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 window.drawSnack=frame=>{
    const {m,info}=snackPose(frame);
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
 assert.equal(all.length,N);
 const bites=[];
 for(let i=0;i<3;i++){
   const first=48+60*i,frames=all.slice(first,first+60);
   assert(frames.every(s=>s.sit===1&&s.nugget===1));
   const size=s=>s.length;
   assert(Math.abs(size(frames[0])-(3-i)*.351)<1e-6);
   assert(Math.abs(size(frames.at(-1))-(2-i)*.351)<1e-6);
   for(let j=1;j<60;j++)assert(size(frames[j])<=size(frames[j-1])+1e-7);
   const touch=frames[19];
   assert(Math.hypot(...touch.top.map((x,i)=>x-touch.lip[i]))<.07);
   for(const f of frames){
     if(f.length<.09)continue;
     assert(f.hands[0][0]<f.top[0] && f.hands[1][0]>f.top[0]);
   }
   bites.push({start:first,stop:first+60,before:size(frames[0]),after:size(frames.at(-1))});
 }
 assert(all[0].sit===0 && all.at(-1).sit===0 && !all[0].nugget && !all.at(-1).nugget);
 return bites
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const header=Buffer.alloc(16+4*(N+1));header.write('XZM1');
 [W,H,N].forEach((x,j)=>header.writeUInt32LE(x,4+4*j));
 const chunks=[header],info=[],thumbs=[],preview=[],delays=[],bounds=[];
 const picks=[0,14,24,33,47,57,67,74,87,105,127,136,154,169,186,194,209,226,244,258];
 let off=header.length;
 try{
  const page=await browser.newPage({viewport:{width:512,height:576},deviceScaleFactor:2});
  page.on('pageerror',e=>console.error(e.message));
  await page.setContent(html);await page.setInputFiles('#zip',archive);
  await page.waitForSelector('#start',{state:'detached',timeout:18000});
  await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,'snack-motion.js'),'utf8')});
  await page.evaluate(setup);
  for(const f of sample?picks:Array.from({length:N},(_,i)=>i)){
    const res=await page.evaluate(x=>drawSnack(x),f);
    const png=Buffer.from(res.png,'base64'),j=picks.indexOf(f);
    if(j>=0)thumbs.push({input:await sharp(png).resize(256,288).png().toBuffer(),left:j%5*256,top:Math.floor(j/5)*288});
    if([33,47,67,87,127,169,186,209].includes(f))fs.writeFileSync(path.join(stage||qa,'snack-'+f+'.png'),png);
    if(res.count<20000||Math.min(...res.bounds)<3)console.log('Margin',f,res.bounds,res.count);
    bounds.push(res.bounds);info.push(res.info);
    if(sample)continue;
    const raw=await sharp(png).resize(W,H,{kernel:'lanczos3'}).ensureAlpha().raw().toBuffer();
    const blend=Math.min(1,f/6,(N-1-f)/5);

    for(let p=0;p<raw.length;p+=4){
       const a=raw[p+3]/255,r=raw[p];
       raw[p]=Math.round(raw[p+2]*a);raw[p+1]=Math.round(raw[p+1]*a);raw[p+2]=Math.round(r*a);
       if(blend<1)for(let k=p;k<p+4;k++)raw[k]=Math.round(raw[k]*blend+rest[k]*(1-blend))
    }
    const pixels=raw;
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
 await sharp({create:{width:5*256,height:288*4,channels:3,background:'#f5f3f9'}}).composite(thumbs).png().toFile(path.join(stage||qa,'snack.png'));
 const margin=Math.min(...bounds.flat());
 console.log({margin,off});assert(margin>=3,'Silhouette clipped');
 if(sample)return;
 const test=verify(info);
 header.writeUInt32LE(off,16+4*N);
 fs.writeFileSync(path.join(stage||dst,'snack.xzm'),Buffer.concat(chunks));
 fs.writeFileSync(path.join(stage||qa,'snack.json'),JSON.stringify({frames:N,secs:N/60,margin,test,info,bounds},null,2));
 await sharp(Buffer.concat(preview),{raw:{width:W,height:H*preview.length,pageHeight:H,channels:3}})
  .gif({loop:0,effort:5,colours:224,delay:delays,dither:.17}).toFile(path.join(stage||home,'小吱-吃薯条.gif'));
 console.log('PASS',test.length,'bites in',(test.at(-1).stop-test[0].start)/60,'s');
})().catch(e=>{console.error(e);process.exitCode=1})
