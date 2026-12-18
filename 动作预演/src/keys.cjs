// Bake the reusable rig channels, without redistributing the linked source mesh or any PMX textures.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const file=path.join(__dirname,'motion.js');
const {perform,acts}=vm.runInNewContext(fs.readFileSync(file,'utf8')+'\n;({perform,acts})');
const dir=path.join(__dirname,'..','动作数据');
fs.mkdirSync(dir,{recursive:true});
for(const [i,act] of acts.entries()){
 if(process.argv.includes('--pair')&&i!==0&&i!==2)continue;
 const frames=[];
 for(let n=0;n<Math.round(act.secs*30);n++){
  const t=n/30,{root,H,B,L,sides,hinge,extra,expression,view,impact}=perform(i,t);
  frames.push({t,root,skull:H,rib:B,hip:L,arms:sides.map(({sh,el,palm,hand})=>({sh,el,palm,paw:hand})),legs:sides.map(({foot,knee,shoe,calf})=>({foot,knee,shoe,calf})),...(i===0||i===2?{hinge}:{}),extra,expression,view,impact})
 }
 const obj={name:act.name,source:'https://www.douyin.com/video/7711676464579513610',range:act.range,fps:30,seconds:act.secs,
  space:'X right, Y up, Z toward viewer. Matrices column major. Ordered by rest X, negative then positive. Playback in src/motion.js and src/suit.glsl.',
  pmxMorphIndices:[0,1,7,8,12,16,21,22,26,27],frames};
 fs.writeFileSync(path.join(dir,'0'+(i+1)+'-'+act.name+'.json'),JSON.stringify(obj,(_,x)=>{
  if(typeof x!=='number')return x;if(!Number.isFinite(x))throw Error('Invalid keyframe');return +x.toFixed(7)}));
 console.log(act.name,frames.length);
}
