// Export a transparent loop using the same raster blocks and timing as the Windows player.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const sharp=require(path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','sharp'));
const home=path.resolve(__dirname,'..'),src=fs.readFileSync(path.join(home,'assets','idle.xzi'));
const seq=JSON.parse(fs.readFileSync(path.join(home,'qa','idle-poses.json'),'utf8'));
const [W,H,B,T,K]=[4,8,12,16,20].map(o=>src.readUInt32LE(o));
const index=i=>src.readUInt32LE(36+i*4);
const blocks=Array.from({length:(K+2)*B+T},(_,i)=>zlib.inflateSync(src.subarray(index(i),index(i+1))));
for(const buf of blocks){
 for(let j=0;j<buf.length;j+=4){
   const a=buf[j+3],k=a?255/a:0,b=buf[j];
   buf[j]=Math.min(255,Math.round(k*buf[j+2]));
   buf[j+1]=Math.min(255,Math.round(k*buf[j+1]));
   buf[j+2]=Math.min(255,Math.round(k*b));
 }
}
const raw=Buffer.concat(seq.flatMap(([b,k,t])=>[blocks[b],blocks[B*(k+1)+b],blocks[B*(K+1)+b],blocks[B*(K+2)+t]]));
(async()=>{
 const out=path.join(home,'小吱-待机预览.webp');
 await sharp(raw,{raw:{width:W,height:H*seq.length,channels:4,pageHeight:H}}).webp({lossless:true,effort:2,loop:0,delay:Array(seq.length).fill(40)}).toFile(out);
 const m=await sharp(out,{animated:true}).metadata();
 if(m.delay.reduce((a,b)=>a+b,0)!==40*seq.length)throw Error('Preview timing mismatch');
 console.log(out,fs.statSync(out).size,m.width,m.pageHeight,m.pages,m.delay.reduce((a,b)=>a+b,0),m.hasAlpha);
})().catch(e=>{console.error(e);process.exitCode=1})
