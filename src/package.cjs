// Pack existing, camera-rendered frames. Local Codex slots intentionally all show front.
const fs = require('node:fs'),path=require('node:path');
const sharp=require(process.env.SHARP_PATH||path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','sharp'));
const root=path.join(__dirname,'..'), dir=path.join(root,'pets','xiaozhi-mouse');
const file=i=>path.join(root,'renders',String(i).padStart(3,'0')+'.png');
(async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const front=fs.readFileSync(file(0));
  if(!front.equals(fs.readFileSync(path.join(root,'assets','front.png'))))throw Error('front mismatch');
  const still=await sharp(front).resize(192,208,{fit:'contain',background:'#00000000'}).png().toBuffer();
  fs.writeFileSync(path.join(root,'qa','idle.png'),still);
  const counts=[7,8,8,4,5,8,6,6,6,8,8], placements=[];
  counts.forEach((count,row)=>{for(let c=0;c<count;c++) placements.push({input:still,left:192*c,top:208*row});});
  const webp=path.join(dir,'spritesheet.webp');
  const raw=Buffer.alloc(1536*2288*4), source=await sharp(still).ensureAlpha().raw().toBuffer();
  for(const {left,top} of placements){
    for(let y=0;y<208;y++)source.copy(raw,4*((top+y)*1536+left),4*y*192,4*(y+1)*192);
  }
  for(let i=0;i<raw.length;i+=4)if(!raw[i+3])raw.writeUInt32LE(0,i);
  await sharp(raw,{raw:{width:1536,height:2288,channels:4}}).webp({lossless:true,exact:true,effort:5}).toFile(webp);
  const sheet=await sharp(webp).ensureAlpha().raw().toBuffer();
  for(const {left,top} of placements){
    for(let y=0;y<208;y++) for(let x=0;x<192;x++){
      const a=4*(y*192+x),b=4*((top+y)*1536+x+left);
      if(source[a+3]!==sheet[b+3]||(source[a+3]&&sheet.readUInt32LE(b)!==source.readUInt32LE(a)))throw Error('Idle slot differs');
    }
  }
  const pet={id:'xiaozhi-mouse',displayName:'小吱',description:'鼠装小吱 · 正面静止待机。模型：异环/矩阵映画',spriteVersionNumber:2,spritesheetPath:'spritesheet.webp'};
  fs.writeFileSync(path.join(dir,'pet.json'),JSON.stringify(pet,null,2)+'\n');
  console.log(placements.length+' identical local front slots');
  const icons=[];
  for(const size of [16,32,48,64,128,256]){
    const png=await sharp(front).resize(size,size,{fit:'contain',background:'#00000000'}).png().toBuffer();
    icons.push({size,png});
  }
  const hdr=Buffer.alloc(6+icons.length*16);hdr.writeUInt16LE(1,2);hdr.writeUInt16LE(icons.length,4);
  let offset=hdr.length;
  icons.forEach(({size,png},i)=>{
    const j=i*16+6;hdr[j]=hdr[j+1]=size&255;hdr.writeUInt16LE(1,j+4);hdr.writeUInt16LE(32,j+6);
    hdr.writeUInt32LE(png.length,j+8);hdr.writeUInt32LE(offset,j+12);offset+=png.length;
  });
  fs.writeFileSync(path.join(root,'assets','pet.ico'),Buffer.concat([hdr,...icons.map(x=>x.png)]));
  // Static-camera reference only. turn.cjs owns the desktop menu action and its GIF.
  const width=320,height=360, frames=[],delay=[],bg='#f4f5fa';
  for(let i=0;i<=60;i++){
    const frame=await sharp(file(Math.floor(i*144/60)%144)).resize(width,height).flatten({background:bg}).removeAlpha().raw().toBuffer();
    frames.push(frame);delay.push(i===0?440:i===60?600:40);
  }
  if(!frames[0].equals(frames[60]))throw Error('Preview seam');
  const preview=path.join(root,'qa','turntable-reference.gif');
  await sharp(Buffer.concat(frames),{raw:{width,height:height*frames.length,channels:3,pageHeight:height}})
    .gif({loop:1,delay,dither:0.45,effort:6,keepDuplicateFrames:true}).toFile(preview);
  const info=await sharp(preview,{animated:true}).metadata();
  console.log({pages:info.pages,loop:info.loop,frameHeight:info.pageHeight,preview});
  if(info.pages!==61 || info.loop!==1 || info.pageHeight!==height)throw Error('preview format');
})().catch(e=>{console.error(e);process.exitCode=1});
