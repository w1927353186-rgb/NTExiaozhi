const fs=require('node:fs'),path=require('node:path');
const home=path.resolve(__dirname,'..'),files=path.join(home,'../model/outputs'),get=s=>fs.readFileSync(path.join(__dirname,s),'utf8');
let html=fs.readFileSync(path.join(files,'小吱-鼠装场景.html'),'utf8');
const swap=(from,to)=>{if(!html.includes(from))throw Error('Template mismatch '+from.slice(0,60));html=html.replace(from,()=>to)};
const between=(a,b,v)=>{let i=html.indexOf(a),j=html.indexOf(b,i+1);if(i<0||j<0)throw Error('Between '+a+' / '+b);html=html.slice(0,i)+v+html.slice(j)};
const data='<script id="data" type="application/octet-stream">';
between(data,'</script>',data+fs.readFileSync(path.join(__dirname,'motion-suit.glb')).toString('base64'));
const common='uniform mat4 actor,hip,rib,skull;uniform float panZ;uniform vec4 extra;\n';
const shade='layout(location=4) in float axisY;uniform float flash,hinge;uniform mat4 paw[2],shoe[2],calf[2];uniform vec3 sh[2],el[2],palm[2],knee[2];\n';
swap('const vs=\x60','const vs=\x60'+common+shade);
between(' M=int(m+.5);',' float width=',get('suit.glsl')+'\n');
function meshId(s){
 if(s==='Trunk')return 0;
 if(['Hit','Glimmer','Ray','Spark'].includes(s))return 10+['Hit','Glimmer','Ray','Spark'].indexOf(s);
 if(s.startsWith('Tail'))return 9;
 const base=s.startsWith('Arm')?1:s.startsWith('Calf')?5:/^(Toe|Hind)/.test(s)?7:3;
 return base+(s.split(' ').at(-1).startsWith('R')?1:0)
}
swap("let P=[],N=[],C=[],M=[],I=[];","let P=[],N=[],C=[],M=[],I=[],T=[];");
swap("for(let j=0;j<p.length;j++){P.push(",[
'const band=node.name.startsWith("Tail")&&node.name!=="Tail tip";',
'const haunch=node.name.startsWith("Calf ");',
'if(haunch&&p.length!==40*36*3)throw Error("Unexpected haunch topology");',
'for(let v=0;v<p.length;v+=band?48:3){let h=0;for(let l=1;l<(band?48:3);l+=3)h+=p[v+l];h=(h/(band?16:1)+d[1])/.065;for(let l=0;l<(band?16:1);l++)T.push(haunch?v/3:h)}',
'for(let j=0;j<p.length;j++){P.push('].join('\n'));
swap('[P,N,C,M].forEach','[P,N,C,M,T].forEach');swap('k===3?1:3','k>=3?1:3');
swap('M.push(prim.material)','M.push(prim.material+10*('+meshId.toString()+')(node.name))');
swap('function activate(o){gl.useProgram(o);','function activate(o){gl.useProgram(o);bindMotion(o);');
swap('const shadow=program(\x60','const shadow=program(\x60uniform float panZ;\n');
swap('pt=v*3.;','pt=v*9.;');
swap('vec3(pt.x,-pivot+.003,pt.y)','vec3(pt.x,-pivot+.003,pt.y-panZ)');
swap('in vec2 pt;out vec4 pixel;','in vec2 pt;out vec4 pixel;uniform vec3 contact[2],core,crown;\nfloat spot(vec3 p,vec2 r,float a){vec2 v=(pt-p.xz)/r;return a*exp(-dot(v,v));}\n');
between(' float a=length(pt*',' pixel=vec4(.255',[
' float shade=spot(core,vec2(.975,.768),.213/(1.+max(0.,core.y-.63)*1.67));',
' shade+=spot(core,vec2(.634,.511),.365*exp(-max(0.,core.y-.66)*5.));',
' shade+=spot(crown,vec2(1.01,.81),.35*exp(-max(0.,crown.y-1.)*1.95));',
' shade+=spot(crown+vec3(.0,0.,-.10),vec2(.73,.46),.44*exp(-max(0.,crown.y-1.04)*5.));',
' for(int j=0;j<2;j++){shade+=spot(contact[j],vec2(.297,.354),.396*exp(-max(0.,contact[j].y-.082)*8.));}\n'].join('\n'));
const morphs=[0,1,7,8,12,16,21,22,26,27];
function faceBind(d,n,list){
 let p=11078167;
 const int=()=>{const a=d.getInt32(p,true);p+=4;return a};
 const skip=()=>{const size=int();p+=size};
 if(int()!==45)throw Error('Invalid morph table');
 for(let i=0;i<45;i++){
   skip();skip();p++;const type=d.getUint8(p++),count=int(),index=list.indexOf(i);
   if(type!==1)throw Error('Unexpected type');
   if(index<0){p+=16*count;continue}
   const values=new Float32Array(n*3);
   for(let j=0;j<count;j++){
     const pos=int()*3;
     for(let k=0;k<3;k++,p+=4)values[pos+k]+=d.getFloat32(p,true)
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW);
   gl.enableVertexAttribArray(3+index);gl.vertexAttribPointer(3+index,3,gl.FLOAT,false,12,0)
 }
}
swap(' const maps=[];',' ('+faceBind.toString()+')(d,n,'+JSON.stringify(morphs)+');\n const maps=[];');
swap('const outfitShader=program(\x60','const outfitShader=program(\x60'+common+'uniform float smile[10];\n'+morphs.map((m,k)=>'layout(location='+(k+3)+') in vec3 f'+k+';').join('\n')+'\n');
swap('vec3 q=p*vec3(1.,1.,-1.);','vec3 q=(p+'+morphs.map((m,k)=>'f'+k+'*smile['+k+']').join('+')+')*vec3(1.,1.,-1.);');
swap('q=mix(inside,natural,keep);',[
 'if(material==10||material==11||material==12){ float w=1.-smoothstep(1.43,2.57,natural.y); natural.x+=extra.x*.154*w; natural.z-=max(0.,.17-extra.w)*w*.57; natural.y+=extra.y*.133*w; }',
 'mat4 spine=hip*.5+rib*.5;',
 'inside.y=.569+.054*(inside.y-.39)/.065;',
 'vec3 inner=(spine*vec4(inside,1.)).xyz;',
 'q=mix(inner,(skull*vec4(natural,1.)).xyz,keep);',
 'n=mat3(skull)*n;'].join('\n'));
swap('vec3 w=camera*(q-vec3(0.,pivot,0.));N=camera*n;', 'q=(actor*vec4(q,1.)).xyz; if(extra.z>.2 && q.y<.06)q.y=.06*exp((q.y-.06)/.06); n=mat3(actor)*n; vec3 w=camera*(q-vec3(0.,pivot,panZ));N=camera*n;');
swap('let portrait=false;', get('motion.js')+'\nlet portrait=false;');
swap('小吱 · 鼠装</title>','小吱 · 动作预演</title>');
between('function pose(angle=', 'let busy=false;',get('player.js')+'\n');
swap("$('#start').remove();pose();","$('#start').remove();startShow();");
between('if(location.hostname===','</script></body>',"");
between('<header>','<div id="err"',get('player.html')+'\n');
swap('</style></head>',get('player.css')+'\n</style></head>');
swap('将同目录的【异环】小吱.zip 拖到这里','选取或拖入 C:\\zhuochong\\model\\outputs\\【异环】小吱.zip');
swap('<h2>小吱 · 鼠装</h2>','<h2>小吱 · 3D 动作预演</h2>');
swap('选择官方原包','载入本地模型');
swap('拖动或使用方向键旋转，滚轮、双指或加减键缩放，双击复位。','拖动旋转视角，滚轮缩放，双击复位。');
fs.writeFileSync(path.join(home,'3D动作预演.html'),html);
module.exports={html,home,files};
