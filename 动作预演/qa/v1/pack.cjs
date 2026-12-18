const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const sharp=require(path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','sharp'));
const ff=process.env.FFMPEG_PATH||'ffmpeg';
const home=path.resolve(__dirname,'..'),qa=path.join(home,'qa');
const files=fs.readdirSync(path.join(home,'clips')).filter(x=>/^(01|02|03|04)-.*\.mp4$/.test(x)).sort();
const counts=[96,75,96,72],seq=(k,n)=>path.join(qa,'seq'+k,String(n).padStart(4,'0')+'.png');
const out=path.join(home,'小吱-四段动作连播.mp4');
if(files.length!==4)throw Error('Need 4 clips');
fs.writeFileSync(path.join(qa,'seq.txt'),files.map(f=>"file '../clips/"+f+"'").join('\n'));
cp.execFileSync(ff,['-loglevel','error','-f','concat','-safe','0','-i',path.join(qa,'seq.txt'),'-c','copy','-movflags','+faststart','-y',out]);
async function tile(frames,W){
 let clips=await Promise.all(frames.map(async (n,k)=>({input:await sharp(seq(k,n)).resize(W).png().toBuffer(),left:(k%2)*(W+4),top:(k>>1)*(W+4)})));
 return sharp({create:{width:W*2+4,height:W*2+4,channels:3,background:'#ffffff'}}).composite(clips).removeAlpha()
}
(async()=>{
 const W=348,dim=W*2+4,N=48,fps=15;
 const raw=Buffer.alloc(dim*dim*N*3);
 for(let j=0;j<N;j++){
   const p=await tile(counts.map(v=>Math.min(2*j,v-1)),W);
   const a=await p.raw().toBuffer();if(a.length!==dim*dim*3)throw Error('bad dimensions');
   a.copy(raw,a.length*j)
 }
 const gif=path.join(home,'小吱-四格动作预览.gif');
 await sharp(raw,{raw:{width:dim,height:dim*N,pageHeight:dim,channels:3}}).gif({loop:0,dither:.22,effort:6,colours:192,delay:Array.from({length:N},(_,i)=>[70,60,70][i%3])}).toFile(gif);
 let m=await sharp(gif,{animated:true}).metadata();
 console.log('GIF',m.width,m.pageHeight,m.pages,m.delay?.reduce((a,b)=>a+b,0),fs.statSync(gif).size);
 const poster=await tile([39,32,14,27],540);await poster.png().toFile(path.join(qa,'动作定格.png'));
})().catch(e=>{console.error(e);process.exitCode=1});
