// Called while the existing suit vertex buffers are being assembled.
// Positions use the same 3-D coordinates as the hands and face.
function addSnackMeshes(){
 const sin=Math.sin,cos=Math.cos,pi=Math.PI;
 const times=(v,a)=>v.map(x=>x*a), sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
 const unit=v=>times(v,1/Math.max(1e-12,Math.hypot(...v)));
 const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*Math.min(1,Math.max(0,t)));
 function vertex(p,n,c,id,tag=0){
   P.push(...p);N.push(...n);C.push(...c.map(v=>(v/255)**2.2));M.push(10*id+3);T.push(tag)
 }
 function join(start,cols,rows){
   for(let j=0;j<rows-1;j++)for(let i=0;i<cols;i++){
     const a=start+j*cols+i,b=start+j*cols+(i+1)%cols;
     I.push(a,b,a+cols,b,b+cols,a+cols)
   }
 }
 // Bevelled square-cut fry. The upper rings can move independently of
 // the lower end, keeping the width and the potato crust constant.
 const base=P.length/3, sides=48;
 const rings=[[0,.001,-1],[.003,.81,-.97],[.012,.96,-.52],[.022,1,0],[.10,1,0],[.32,1,0],
   [.57,1,0],[.81,1,0],[.97,1,0],[.99,.96,.54],[.998,.84,.93],[1,.001,1]];
 for(const [h,r,slope] of rings)for(let i=0;i<sides;i++){
   const a=2*pi*i/sides,x=sin(a),z=cos(a),k=(x**8+z**8)**(-1/8);
   const dx=x*k,dz=z*k;
   const col=mix([255,198,72],[232,122,27],.11+.16*sin(a*9+h*2)+.28*Math.abs(dx)**4+.43*(h<.02));
   const top=r*(.009*sin(5*a)+.005*cos(3*a))-.019*(1-dx*dx);
   vertex([dx*.074*r,h,dz*.063*r],unit([(1-Math.abs(slope))*dx**7,slope,(1-Math.abs(slope))*dz**7]),h>.99?[255,230,139]:col,14,top)
 }
 join(base,sides,rings.length);
 function surface(id,fn,cols,rows,tag=0){
   const first=P.length/3,e=.00015;
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
     const a=2*pi*i/cols,b=(j/(rows-1)-.5)*(pi-.0001);
     const [p,c]=fn(a,b);
     const u=sub(fn(a+e,b)[0],fn(a-e,b)[0]),v=sub(fn(a,b+e)[0],fn(a,b-e)[0]);
     vertex(p,unit(cross(u,v)),c,id,tag)
   }
   join(first,cols,rows)
 }
 // A small breaded chicken piece with a torn, pale centre on the right.
 // Interpolate a deterministic field over the curved crust rather than
 // drawing stripes aligned to the sphere's rows of vertices.
 function grain(x,y,z){
   const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
   function hash(h){
     const v=sin(h*17.159+53.127)*16783.419;
     return 2*(v-Math.floor(v))-1
   }
   const smooth=t=>t*t*(3-2*t);
   const u=smooth(x-i),v=smooth(y-j),w=smooth(z-k);
   const row=n=>hash(n)*(1-u)+hash(n+1)*u;
   const layer=n=>row(n)*(1-v)+row(n+109)*v;
   const key=i+109*j+977*k;
   return layer(key)*(1-w)+layer(key+977)*w
 }
 function chicken(a,b){
   let x=sin(a)*cos(b),y=sin(b),z=cos(a)*cos(b);
   const rough=.74*grain(7*x,4*y,5*z)+.39*grain(15*x,10*y,12*z)+.23*grain(27*x,19*y,20*z);
   const form=(Math.abs(x)**2.55+Math.abs(y)**2.55+Math.abs(z)**2.55)**(-1/2.55);
   const r=form*(1+.122*rough+.049*sin(4*x+3*y)*cos(6*y-3*z));
   const gap=.845*x+.72*z-(.922+.057*sin(13*y+4*z)+.048*rough);
   const crust=mix([172,62,13],[255,172,42],.69+.66*rough+.25*y);
   const centre=mix([233,178,103],[255,242,201],.7+.6*rough);
   const c=mix(crust,centre,(gap-.014)*24);
   const inset=Math.max(0,gap)*1.03;
   return [[.475*(r*x-.85*inset),.258*r*y+.028*x,.325*(r*z-.72*inset)],c]
 }
 surface(15,chicken,160,85);
 function crumb(id,tag,origin,r,col){
   surface(id,(a,b)=>[[origin[0]+r*sin(a)*cos(b),origin[1]+r*.83*sin(b),origin[2]+r*.89*cos(a)*cos(b)],col],10,8,tag)
 }
 for(const [x,y,r] of [[-.469,-.175,.037],[.374,-.224,.026],[.446,-.229,.015],[-.262,-.251,.021]])
    crumb(15,0,[x,y,.26],r,[245,146,43]);
 for(let j=0;j<4;j++)crumb(16,j,[0,0,0],[.026,.018,.021,.014][j],j%2?[255,179,49]:[255,216,112])
}
