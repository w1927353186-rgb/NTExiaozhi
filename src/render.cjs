// Render the user's accepted 3-D scene, orthographically, about its vertical axis.
const fs=require("node:fs"), path=require("node:path"), {pathToFileURL}=require("node:url");
const {chromium}=require(process.env.PLAYWRIGHT_PATH||path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','playwright'));
const sharp=require(process.env.SHARP_PATH||path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','sharp'));
const root=path.resolve(__dirname,'..'), files=path.join(root,'model','outputs'), total=144;
const dst=path.join(root,'renders'), qa=path.join(root,'qa');
for (const d of [dst,qa])fs.mkdirSync(d,{recursive:true});
(async()=>{
 const edge=await chromium.launch({channel:"msedge",headless:true});
 try{
 const page=await edge.newPage({viewport:{width:512,height:576},deviceScaleFactor:2});
 page.on("pageerror",e=>console.error(e.message));
 await page.goto(pathToFileURL(path.join(files,"小吱-鼠装场景.html")).href);
 await page.setInputFiles('#zip',path.join(files,'【异环】小吱.zip'));
 await page.waitForSelector('#start',{state:'detached',timeout:30000});
 await page.evaluate(()=>{
   const out=document.createElement('canvas');out.width=512;out.height=576;
   const ctx=out.getContext('2d',{willReadFrequently:true});
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   window.drawTurn=(a)=>{
     yaw=(a%360)*Math.PI/180;pitch=0;portrait=false;casual=false;focus=2.115;
     zoom=1.322;render();if(gl.getError()!==gl.NO_ERROR)throw Error('Render error');
     ctx.clearRect(0,0,512,576);ctx.drawImage(canvas,0,0,512,576);
     const pixels=ctx.getImageData(0,0,512,576).data;
     let left=512,right=-1,top=576,bottom=-1,count=0;
     for(let y=0,i=3;y<576;y++)for(let x=0;x<512;x++,i+=4){
       if(!pixels[i])continue;
       if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y;count++;
     }
     if(count<32000||left<3||right>508||top<3||bottom>572)throw Error('Invalid silhouette '+[a,left,right,top,bottom,count]);
     return {degrees:a,left,right,top,bottom,count,url:out.toDataURL('image/png').split(',')[1]};
   };
 });
 const rows=[];let changedPixels=0,maxDifference=0;
 for(let i=0;i<=total;i++){
   const frame=await page.evaluate(a=>drawTurn(a),i*360/total);
   let png=Buffer.from(frame.url,'base64');delete frame.url;
   if(i===total){
     const first=fs.readFileSync(path.join(dst,'000.png'));
     const [A,B]=await Promise.all([first,png].map(p=>sharp(p).ensureAlpha().raw().toBuffer()));
     for(let j=0;j<A.length;j+=4){
       let delta=0;
       for(let k=j;k<j+4;k++)delta=Math.max(delta,Math.abs(A[k]-B[k]));
       if(delta>0)changedPixels++;
       maxDifference=Math.max(delta,maxDifference);
     }
     console.log({changedPixels,maxDifference});
     if(changedPixels>1000 && maxDifference>2)throw Error('turn seam');
   }else{
     fs.writeFileSync(path.join(dst,String(i).padStart(3,'0')+'.png'),png);
     if(i===0)fs.writeFileSync(path.join(root,'assets','front.png'),png);
     rows.push(frame);
   }
   if(i%36===0)console.log(frame);
 }
 fs.writeFileSync(path.join(qa,'rotation.json'),JSON.stringify({frames:rows,render360Vs0:{changedPixels,maxDifference},playbackEndsAt:0,projection:'orthographic',pitch:0},null,2));
 }finally{await edge.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
