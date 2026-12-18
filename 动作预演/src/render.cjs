const {html,home,files}=require('./build.cjs');
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const libs=path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules');
const {chromium}=require(path.join(libs,'playwright')),sharp=require(path.join(libs,'sharp'));
const ff=process.env.FFMPEG_PATH||'ffmpeg';
const sample=process.argv.includes('sample'),side=process.argv.includes('side'),qa=path.join(home,'qa');
const W=sample?400:960,H=sample?400:960;
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:sample?1.5:1.25});
 page.on('pageerror',e=>console.error('ERR',e.stack));page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 await page.setContent(html.replace('<body>', '<body><style>#view{inset:0;width:100vw;height:100vh}</style><script>window.exporting=true</script>'));
 await page.setInputFiles('#zip',path.join(files,'【异环】小吱.zip'));
 await page.waitForSelector('#start',{state:'detached',timeout:13500});
 const acts=await page.evaluate(()=>window.eval('acts'));
 await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,'compose.js'),'utf8')});
 const times=[[0,.395,.8,1.05,1.32,1.57],[.27,.5,.71,1.04,1.47,1.93],[.453,.63,.847,1.08,1.25,1.56],[.602,.74,.925,1.16,1.29,1.95]];
 let thumbs=[];
 for(let id=0;id<4;id++){
  if(!sample&&process.argv.includes('--pair')&&id!==0&&id!==2)continue;
  let frames=sample?times[id]:Array.from({length:Math.round(30*acts[id].secs)},(_,i)=>i/30);
  let dest=path.join(qa,'seq'+id);if(!sample)fs.mkdirSync(dest,{recursive:true});
  for(let [j,t] of frames.entries()){
   const url=await page.evaluate(args=>capture(...args),[id,t,W,H,side,sample]);
   const input=Buffer.from(url.split(',')[1],'base64');
   if(sample){
    const y=await sharp(input).resize(244).png().toBuffer();
    thumbs.push({input:y,top:244*id,left:j*244});
   }else fs.writeFileSync(path.join(dest,String(j).padStart(4,'0')+'.png'),input)
  }
  console.log(id,frames.length,new Date().toTimeString());
  if(!sample)cp.execFileSync(ff,['-hide_banner','-loglevel','error','-framerate','30','-i',dest+'/%04d.png','-frames:v',String(frames.length),'-an','-c:v','h264_nvenc','-b:v','6500k','-pix_fmt','yuv420p','-movflags','+faststart','-y',path.join(home,'clips','0'+(id+1)+'-'+acts[id].name+'.mp4')]);
 }
 if(sample)await sharp({create:{width:244*6,height:244*4,channels:3,background:'white'}}).composite(thumbs).png().toFile(path.join(qa,side?'side.png':'sheet.png'));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
