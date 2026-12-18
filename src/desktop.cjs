// Bake premultiplied BGRA buffers for UpdateLayeredWindow at this display's 150% scale.
// Store each buffer compressed independently so the program only holds one frame in RAM.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const sharp=require(process.env.SHARP_PATH||path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','sharp'));
const root=path.resolve(__dirname,'..'),N=144,dpi=Number(process.argv[2]||144);
const width=Math.round(192*dpi/96),height=Math.round(216*dpi/96);
if(width<96||width>768)throw Error('DPI outside 48..384');
(async()=>{
 const header=Buffer.alloc(16+4*(N+1));header.write('XZM1');
 [width,height,N].forEach((v,i)=>header.writeUInt32LE(v,4*i+4));
 const chunks=[header];let offset=header.length;
 for(let i=0;i<N;i++){
   const source=path.join(root,'renders',String(i).padStart(3,'0')+'.png');
   const img=await sharp(source).resize(width,height,{kernel:'lanczos3'}).ensureAlpha().raw().toBuffer();
   if(i===0)await sharp(img,{raw:{width,height,channels:4}}).png().toFile(path.join(root,'qa','desktop-idle.png'));
   for(let n=0;n<img.length;n+=4){
     const a=img[n+3]/255,r=img[n];
     img[n]=Math.round(img[n+2]*a);img[n+1]=Math.round(img[n+1]*a);img[n+2]=Math.round(r*a);
   }
   const packed=zlib.deflateSync(img,{level:3});
   if(!zlib.inflateSync(packed).equals(img))throw Error('Corrupt pixel data at '+i);
   header.writeUInt32LE(offset,16+4*i);
   chunks.push(packed);offset+=packed.length;
 }
 header.writeUInt32LE(offset,16+4*N);
 fs.writeFileSync(path.join(root,'assets','desktop.xzm'),Buffer.concat(chunks));
 console.log({width,height,frames:N,bytes:offset});
})().catch(e=>{console.error(e);process.exitCode=1});
