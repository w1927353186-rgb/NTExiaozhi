// Reuse the standing one-piece suit and the local PMX gesture rig.
// Only the snack scene receives these extra mesh parts and deformation rules.
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
module.exports=function snackScene(){
 let html=require('./turn-coat.cjs')(read('../动作预演/3D动作预演.html'));
 function swap(a,b){if(!html.includes(a))throw Error('Snack scene marker absent: '+a.slice(0,35));html=html.replace(a,()=>b)}
 swap('<body>','<body><style>#view{inset:0;width:100vw;height:100vh}</style><script>window.exporting=true</script>');
 swap('const vao=gl.createVertexArray();','('+read('snack-food.js')+')();\nconst vao=gl.createVertexArray();');
 swap('uniform float flash,hinge;', 'uniform float flash,hinge;uniform vec4 food,crumb;uniform mat4 stick;');
 swap('M(\'actor\',m.root);', `
 if(m.snack){
   M('stick',m.snack.stick);
   gl.uniform4fv(u('food'),m.snack.food);
   gl.uniform4fv(u('crumb'),m.snack.crumb);
 }
 M('actor',m.root);`);
 swap(read('turn-coat.glsl'),`
    float seat=food.z;
    float low=1.-smoothstep(.35,1.34,p.y);
    float toe=1.-smoothstep(.1,.65,p.y);
    float side=smoothstep(.015,.40,abs(p.x));
    q.x+=seat*p.x*(.257*low+.057*toe);
    q.y+=seat*(toe*(.009-.061*(1.-side))+.037*low);
    q.z+=seat*(.13*low*p.z+.281*toe*side);
    nn=normalize(mat3(spine)*n*vec3(1.-.139*low*seat,1.+.16*seat,1.));`);
 swap(' if(j>=10){',' if(j>=10 && j<=13){');
 // Replace the standing pose's baked palm shadows as the paws go up.
 swap(' C=c*(1.-shadowing); N=camera*nn;',`
 C=c*(1.-shadowing); N=camera*nn;
 if(j==0){
    vec3 dye=mix(vec3(108.,142.,175.),vec3(138.,174.,201.),smoothstep(-.10,.91,p.y));
    dye=mix(dye,vec3(112.,146.,177.),smoothstep(1.15,1.816,p.y));
    float lift=smoothstep(.55,.78,p.y)*(1.-smoothstep(1.14,1.38,p.y))*smoothstep(.05,.32,p.z);
    C=mix(C,pow(dye/255.,vec3(2.2))*(.967-shadowing),lift*clamp(food.z,0.,1.));
 }`);
 swap(' vec3 pos=camera*(q-vec3(0,pivot,panZ));',`
 if(j==9){
   float w=smoothstep(.40,1.44,length(p-vec3(0,.448,-.429)));
   q.x-=.157*w*food.z;
   q.y+=w*food.z*(.405+.136*p.y);
 }else if(j==14){
   float h=food.x;
   float bitten=smoothstep(.015,.22,food.w);
   float top=axisY*bitten*smoothstep(.95,1.,p.y)*smoothstep(.0,.25,h);
   float w=smoothstep(.0,.125,h);
   q=(stick*vec4(p.x*w,p.y*h+top,p.z*w,1.)).xyz;
   nn=mat3(stick)*n;
   if(h<.012)q.y=-30.;
 }else if(j==15){
   q=vec3(-1.233,.205,.923)+p*food.y;
   if(food.y<.006)q.y=-30.;
 }else if(j==16){
   float t=crumb.w-.064*axisY;
   float s=mod(axisY,2.)<.5?-1.:1.;
   q=crumb.xyz+vec3(s*(.065+(.365+.053*axisY)*t),(.27+.108*axisY)*t-1.08*t*t-.042,.233);
   q+=p*(1.-smoothstep(.37,.84,t));
   if(t<.0 || t>.84)q.y=-30.;
 }
 vec3 pos=camera*(q-vec3(0,pivot,panZ));`);
 return html
};
