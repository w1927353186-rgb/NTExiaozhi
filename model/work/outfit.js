// Runtime reference to the full, locally supplied PMX. All geometry stays in one
// vertex buffer. Only the display transform changes when the outfit is switched.
const outfitShader=program(`
layout(location=0) in vec3 p;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
out vec2 tc;out vec3 N;out float shadow;
uniform vec2 scale;uniform mat3 camera;uniform float pivot;uniform float line;
uniform highp int material;uniform bool casual;
void main(){
 vec3 q=p*vec3(1.,1.,-1.);
 vec3 n=normal*vec3(1.,1.,-1.);
 if(!casual){
  vec3 inside=vec3(q.x*.044,.39+q.y*.065,q.z*.056);
  vec3 natural=(q-vec3(0.,16.64,0.))*.616+vec3(0.,1.615,.069);
  // Lift loose ends above the shoulders like a hair collision deformer.
  if(material==10||material==11||material==12){
   float w=1.-smoothstep(1.21,1.93,natural.y);
   natural.y+=w*.244;
   if(material==10){
    natural.z+=.172*w;
    natural.x+=.065*w*sign(natural.x);
   }
  }
  float keep=material>2?1.:smoothstep(16.68,16.94,p.y);
  if(material==0 && p.z>1.36 && p.y>16.69)keep=1.;
  q=mix(inside,natural,keep);
 }else q=q*.207;
 shadow=casual?1.:mix(.91,1.,smoothstep(1.25,1.98,q.y));
 vec3 w=camera*(q-vec3(0.,pivot,0.));N=camera*n;tc=uv;
 gl_Position=vec4(scale*(w.xy+line*N.xy),-.15*(w.z-1.75*line),1.);
}`,`
in vec2 tc;in vec3 N;in float shadow;out vec4 color;
uniform sampler2D D;uniform vec4 tint;uniform float line;uniform highp int material;uniform bool mapped;
void main(){
 vec4 raw=tint;if(mapped)raw*=texture(D,tc);
 if(raw.a<.025)discard;
 if(material==8)raw.a*=.4;
 if(material==7)raw.rgb=mix(raw.rgb,vec3(1.),.60);
 if(line>0.){if(raw.a<.65)discard;color=vec4(raw.rgb*.47+vec3(.12,.06,.082),1.);return;}
 vec3 n=normalize(N);float l=dot(n,normalize(vec3(-.46,.68,.58)));
 float illum=mix(l*.5+.5,smoothstep(-.24,.25,l),.5);
 vec3 shade=mix(vec3(.78,.74,.82),vec3(1.048,1.04,1.037),illum);
 if(material>=3&&material<=9)shade=mix(shade,vec3(1.),material==3?.74:.98);
 color=vec4(raw.rgb*shade*shadow,raw.a);
}`);
const uniform=s=>gl.getUniformLocation(outfitShader,s);
let linked=null,casual=false;
async function entries(file){
 const buf=await file.arrayBuffer(), dv=new DataView(buf),u16=p=>dv.getUint16(p,true),u32=p=>dv.getUint32(p,true);
 let tail=buf.byteLength-22;
 while(tail>0&&u32(tail)!==0x06054b50)tail--;
 if(!tail||u16(tail+10)>64)throw Error('请选择官方原始压缩包');
 const files=new Map();
 let at=u32(tail+16);
 for(let i=0;i<u16(tail+10);i++){
  if(u32(at)!==0x02014b50)throw Error('ZIP 目录读取失败');
  const method=u16(at+10),len=u32(at+20),size=u32(at+24),n=u16(at+28),o=u32(at+42);
  const name=new TextDecoder().decode(new Uint8Array(buf,at+46,n)).split(/[\\/]/).pop();
  const begin=o+30+u16(o+26)+u16(o+28);
  if(name&&size>0&&size<24000000)files.set(name,async()=>{
    const part=new Blob([buf.slice(begin,begin+len)]);
    const r=method===0?part:await new Response(part.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    if(r.size!==size)throw Error('源文件不完整');
    return r;
  });
  at+=46+n+u16(at+30)+u16(at+32);
 }
 return files;
}
async function prepare(file){
 if(file.size!==37692938)throw Error('请选择本项目中的【异环】小吱.zip');
 const files=await entries(file), key=[...files.keys()].find(k=>k.endsWith('.pmx'));
 if(!key)throw Error('没有找到 PMX');
 const buf=await (await files.get(key)()).arrayBuffer(),d=new DataView(buf),txt=new TextDecoder('utf-16le');
 let p=17;
 function u(){return d.getUint8(p++)}
 function int(){let x=d.getInt32(p,true);p+=4;return x}
 function str(){const n=int();p+=n;return txt.decode(new Uint8Array(buf,p-n,n))}
 for(let i=0;i<4;i++)str();
 const n=int();if(n!==99558)throw Error('此模型版本不匹配');
 const vb=new Uint8Array(n*32);
 for(let i=0;i<n;i++){vb.set(new Uint8Array(buf,p,32),i*32);p+=32+d.getUint8(10)*16;const t=u();p+=[2,8,24,44,24][t]+4}
 const nf=int(),fb=new Uint8Array(buf,p,4*nf);p+=fb.length;
 const names=Array.from({length:int()},()=>str().split(/[\\/]/).pop());
 const mats=Array.from({length:int()},()=>{
  const name=str();str();const color=Array.from({length:4},(_,i)=>d.getFloat32(p+i*4,true));p+=44;
  const flags=u();p+=20;const tex=d.getInt8(p);p+=5;str();
  return {name,tex,flags,color,count:int()};
 });
 if(nf!==406716||mats.reduce((a,b)=>a+b.count,0)!==nf)throw Error('模型三角面校验失败');
 const id=gl.createVertexArray();gl.bindVertexArray(id);
 for(const [t,data] of [[gl.ARRAY_BUFFER,vb],[gl.ELEMENT_ARRAY_BUFFER,fb]]){
  gl.bindBuffer(t,gl.createBuffer());gl.bufferData(t,data,gl.STATIC_DRAW)
 }
 for(let j=0;j<3;j++){gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,j===2?2:3,gl.FLOAT,false,32,j*12)}
 const maps=[];
 for(let k=0;k<names.length;k++){
  $('#status').textContent='正在读取贴图  '+(k+1)+' / '+names.length;
  const pic=await files.get(names[k])();
  const opts=k===3?{}:{resizeWidth:2048,resizeHeight:2048,resizeQuality:'high'};
  const im=await createImageBitmap(pic,{...opts,premultiplyAlpha:'none'});
  const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);maps.push(tx);im.close();
 }
 linked={id,maps,mats,nf};
}
function display(activate){
 if(!linked)return;
 activate(outfitShader);gl.bindVertexArray(linked.id);
 gl.uniform1i(uniform('casual'),casual?1:0);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 for(const line of [casual?.0018:.005,0]){
  if(line){gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK)}else gl.disable(gl.CULL_FACE);
  gl.uniform1f(uniform('line'),line);
  let start=0;
  linked.mats.forEach((m,i)=>{
   if((!line||((m.flags&16)&&(i!==3||Math.abs(Math.sin(2*yaw))<.10)))&&m.color[3]>.001){
    gl.bindTexture(gl.TEXTURE_2D,linked.maps[Math.max(0,m.tex)]);gl.uniform1i(uniform('mapped'),+(m.tex>=0));
    gl.uniform1i(uniform('material'),i);gl.uniform4fv(uniform('tint'),m.color);
    gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_INT,start*4);
   }
   start+=m.count;
  });
 }
 gl.disable(gl.BLEND);
}
