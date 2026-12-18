// Bake the approved preview motion curves directly into the desktop's transparent XZM1 format.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const libs=path.join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules');
const {chromium}=require(path.join(libs,'playwright')),sharp=require(path.join(libs,'sharp'));
const home=path.resolve(__dirname,'..'),qa=path.join(home,'qa'),dst=path.join(home,'assets');
const source=path.join(home,'动作预演','3D动作预演.html'),archive=path.join(home,'model','outputs','【异环】小吱.zip');
const spin=fs.readFileSync(path.join(dst,'desktop.xzm'));
const width=spin.readUInt32LE(4),height=spin.readUInt32LE(8);
const idle=zlib.inflateSync(spin.subarray(spin.readUInt32LE(16),spin.readUInt32LE(20)));
const sample=process.argv.includes('sample');
const names=['waist','shrug','dance','fall'],fps=60;
const times=[[0,.34,.54,.8,1.08,1.34,2.27,2.93],[0,.29,.46,.75,1.04,1.62,1.9,2.22],[0,.45,.53,.65,.86,1.03,1.33,1.5],[.05,.17,.36,.56,.81,1.45,2.16,2.43]];
function setup(){
  const c=document.createElement('canvas'); c.width=512;c.height=576;
  const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  window.drawAction=(id,frame,n)=>{
    const t=frame/60,duration=(n-1)/60;
    const settle=env(t,0,.21,duration-.24,duration);
    let m=perform(id,t),v=m.view;
    yaw=v[0]*settle;pitch=v[1]*settle;zoom=1.322;focus=2.115;
    if(id===3){
      // Shorten only the initial anticipation, so the hit follows the second tap.
      const delay=.42,stand=1.96,u=t-stand,up=step(0,.67,u);
      m=perform(3,Math.min(2.4,t+delay));v=m.view;
      if(u>0){
        // Bring the legs under the hips and rock forward to stand. No reverse hit.
        const neutral=perform(3,0),fold=env(u,0,.165,.208,.442);
        const [a,y,nod]=keys(u,[[0,-1.407,.629,-.012],[.132,-1.285,.645,.177],
          [.305,-.697,.68,.217],[.472,-.094,.796,.091],[.576,.055,.872,-.036],[.78,0,.86,0]]);
        m.root=turn(a,0,0,[0,.86,0],[0,y-.86,-2.323*(1-up)]);
        m.H=turn(nod,-.109*(1-up),-.05*(1-up),[0,1.634,.071]);
        m.extra=blend(m.extra,neutral.extra,step(.078,.47,u));
        m.expression=blend(m.expression,neutral.expression,step(.11,.72,u));
        m.expression[0]+=.89*env(u,.06,.147,.261,.4);
        for(let i=0;i<2;i++){
          const side=m.sides[i],b=neutral.sides[i],s=side.s;
          const arms=step(.082,.601,u),leg=step(.145,.471,u);
          for(const k of ['sh','el','palm','hand'])side[k]=blend(side[k],b[k],arms);
          side.foot=add3(blend(side.foot,b.foot,leg),[0,.197*fold,.192*fold]);
          side.knee=add3(blend(side.knee,b.knee,leg),[0,.09*fold,.055*fold]);
          side.shoe=turn(side.tilt*(1-leg),side.twist*(1-leg),0,b.foot,diff(side.foot,b.foot));
        }
        v[4]*=1-up;
      }
      const enter=step(0,.262,t);
      yaw=v[0]*enter*(1-up);pitch=v[1]*enter*(1-up);
      // Keep the halo inside the desktop canvas and the back on the original baseline.
      v[4]-=.74*env(t,.20,.496,.579,.912);
      focus=lerp(2.115,v[2],enter*(1-up))+.108*env(t,.035,.152,.228,.347)
             +1.04*step(.415,.785,t)*(1-step(.12,.568,u))+.22*env(u,.075,.265,.396,.642);
      zoom=1.322-.254*step(.134,.421,t)*(1-up);
    }
    currentMotion=m; render();if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL');
    g.clearRect(0,0,512,576);g.drawImage(canvas,0,0,512,576);
    const a=g.getImageData(0,0,512,576).data;
    let l=512,r=-1,b=-1,top=576,count=0;
    for(let i=3;i<a.length;i+=4){
      if(a[i]<3)continue;
      let p=i>>2,x=p%512,y=p>>9;l=Math.min(l,x);r=Math.max(r,x);top=Math.min(top,y);b=Math.max(b,y);count++
    }
    return {bounds:[l,top,511-r,575-b],count,data:c.toDataURL('image/png').split(',')[1]};
  }
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const html=fs.readFileSync(source,'utf8').replace('<body>','<body><style>#view{inset:0;width:100vw;height:100vh}</style><script>window.exporting=true</script>')
   .replace('if(pitch>0.001){activate(shadow);','if(false){activate(shadow);');
 const thumbnails=[],report=[];
 try{
  const page=await browser.newPage({viewport:{width:512,height:576},deviceScaleFactor:2});
  page.on('pageerror',e=>console.error(e.message));
  await page.setContent(html);await page.setInputFiles('#zip',archive);
  await page.waitForSelector('#start',{state:'detached',timeout:18000});
  await page.evaluate(setup);
  for(const [k,name] of names.entries()){
   const n=[192,150,192,168][k],header=Buffer.alloc(16+4*(n+1));
   header.write('XZM1');[width,height,n].forEach((x,j)=>header.writeUInt32LE(x,4+4*j));
   let off=header.length,min=[512,576,512,576];const chunks=[header],bounds=[];
   const keys=times[k].map(s=>Math.round(s*fps));
   for(const f of sample?keys:Array.from({length:n},(_,f)=>f)){
     const res=await page.evaluate(args=>drawAction(...args),[k,f,n]);
     const png=Buffer.from(res.data,'base64');
     min=min.map((v,j)=>Math.min(v,res.bounds[j]));bounds.push(res.bounds);
     if(keys.includes(f))thumbnails.push({input:await sharp(png).resize(180).png().toBuffer(),left:180*keys.indexOf(f),top:k*204});
     if(res.count<20000||Math.min(...res.bounds)<3)console.log(name,f,res.bounds,res.count);
     if(sample)continue;
     const px=await sharp(png).resize(width,height,{kernel:'lanczos3'}).ensureAlpha().raw().toBuffer();
     const mix=Math.min(1,Math.min(f,n-1-f)/5);
     for(let p=0;p<px.length;p+=4){
       const a=px[p+3]/255,r=px[p];
       px[p]=Math.round(px[p+2]*a);px[p+1]=Math.round(px[p+1]*a);px[p+2]=Math.round(r*a);
       if(mix<1)for(let j=p;j<p+4;j++)px[j]=Math.round(px[j]*mix+idle[j]*(1-mix));
     }
     const chunk=zlib.deflateSync(px,{level:3});header.writeUInt32LE(off,16+4*f);chunks.push(chunk);off+=chunk.length;
   }
   console.log({name,n,min,off});report.push({name,n,min,bounds});
   if(!sample&&Math.min(...min)>=3){
     header.writeUInt32LE(off,16+n*4);
     fs.writeFileSync(path.join(dst,name+'.xzm'),Buffer.concat(chunks))
   }
  }
  await sharp({create:{width:8*180,height:204*4,channels:3,background:'#f4f2fa'}}).composite(thumbnails).png().toFile(path.join(qa,'desktop-actions.png'));
  if(!sample)fs.writeFileSync(path.join(qa,'desktop-actions.json'),JSON.stringify(report));
  if(report.some(a=>Math.min(...a.min)<3))throw Error('Check margins before deploying');
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
