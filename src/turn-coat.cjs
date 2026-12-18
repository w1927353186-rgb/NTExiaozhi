// Apply the standing suit to the turn only. Both hips, belly and cuffs are one
// continuous mesh. Keep the gesture rig's arms, paws, tail and full face model.
const fs=require('node:fs'),path=require('node:path');
function addSuit(encoded){
 const bytes=Uint8Array.from(atob(encoded),v=>v.charCodeAt(0));
 const len=new DataView(bytes.buffer).getUint32(12,true);
 const doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+len)));
 function get(id){
    const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];
    const array={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType];
    return new array(bytes.buffer,28+len+(v.byteOffset||0)+(a.byteOffset||0),a.count*(a.type==='VEC3'?3:1));
 }
 const node=doc.nodes.find(x=>x.name==='Blue-grey mouse • seamless torso');
 const parent=doc.nodes.find(x=>x.children?.includes(doc.nodes.indexOf(node)));
 const prim=doc.meshes[node.mesh].primitives[0],base=P.length/3;
 if(parent.name!=='Belly'||prim.material!==2)throw Error('Standing coat topology changed');
 const {POSITION,NORMAL,COLOR_0}=prim.attributes;
 const xyz=get(POSITION),nv=get(NORMAL),col=get(COLOR_0);
 for(let i=0;i<xyz.length;i++){
   const k=i%3;
   P.push((xyz[i]+node.translation[k]+parent.translation[k])/.065);
   N.push(nv[i]);C.push(col[i]);
   if(k===0){M.push(prim.material);T.push(0)}
 }
 for(const i of get(prim.indices))I.push(i+base)
}
module.exports=function useStandingCoat(html){
 const suit=fs.readFileSync(path.join(__dirname,'../model/outputs/小吱-鼠装.glb')).toString('base64');
 const replace=(text,out)=>{if(!html.includes(text))throw Error('No scene marker '+text);html=html.replace(text,()=>out)};
 replace(' if(node.mesh!==undefined){',' if(node.mesh!==undefined && node.name!=="Trunk" && !node.name.startsWith("Calf ")){');
 replace('unpack(0,[0,0,0]);','unpack(0,[0,0,0]);\n('+addSuit.toString()+')("'+suit+'");');
 replace('    nn=normalize(mat3(spine)*n);',fs.readFileSync(path.join(__dirname,'turn-coat.glsl'),'utf8'));
 return html
};
