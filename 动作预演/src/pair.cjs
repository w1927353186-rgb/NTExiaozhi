// Side-by-side review of the two 3.2 s clips, with one frame every two frames in the GIF.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const sharp=require(path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','sharp'));
const home=path.resolve(__dirname,'..'),qa=path.join(home,'qa');
const frame=(i,n)=>path.join(qa,'seq'+i,String(n).padStart(4,'0')+'.png');
const ff=process.env.FFMPEG_PATH||'ffmpeg';
(async()=>{
 const review=[];
 for(let i of [0,2]){
  const list=i===0?[13,19,22,24,27,30,34,37,40,43,46,50]:Array.from({length:24},(_,k)=>12+k);
  for(const [j,n] of list.entries()){
   const shot=await sharp(frame(i,n)).extract({left:240,top:546,width:480,height:342}).resize(222,158).png().toBuffer();
   review.push({input:shot,left:j%6*222,top:(Math.floor(j/6)+i)*158})
  }
 }
 await sharp({create:{width:1332,height:948,channels:3,background:'#ffffff'}}).composite(review).png().toFile(path.join(qa,'waist-steps.png'));
 if(process.argv.includes('--inspect'))return;
 const W=412,dim=W*2+4,N=48,raw=Buffer.alloc(dim*W*N*3);
 for(let j=0;j<N;j++){
   const tiles=await Promise.all([0,2].map(async (i,k)=>({input:await sharp(frame(i,2*j)).resize(W).png().toBuffer(),left:k*(W+4),top:0})));
   const a=await sharp({create:{width:dim,height:W,channels:3,background:'#ffffff'}}).composite(tiles).removeAlpha().raw().toBuffer();
   if(a.length!==dim*W*3)throw Error('Unexpected frame size');
   a.copy(raw,a.length*j)
 }
 const gif=path.join(home,'小吱-扭腰与交叉步-调整版.gif');
 await sharp(raw,{raw:{width:dim,height:W*N,pageHeight:W,channels:3}}).gif({loop:0,dither:.2,effort:5,colours:220,delay:Array.from({length:N},(_,i)=>[70,60,70][i%3])}).toFile(gif);
 const m=await sharp(gif,{animated:true}).metadata();
 console.log(m.width,m.pageHeight,m.pages,m.delay.reduce((a,b)=>a+b,0));
 cp.execFileSync(ff,['-hide_banner','-loglevel','error','-framerate','30','-i',path.join(qa,'seq0','%04d.png'),'-framerate','30','-i',path.join(qa,'seq2','%04d.png'),'-filter_complex','[0:v][1:v]hstack=inputs=2[v]','-map','[v]','-frames:v','96','-an','-c:v','h264_nvenc','-b:v','12000k','-pix_fmt','yuv420p','-movflags','+faststart','-y',path.join(home,'小吱-扭腰与交叉步-调整版.mp4')]);
})().catch(e=>{console.error(e);process.exitCode=1});
