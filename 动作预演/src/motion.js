// 30 Hz source. Units follow the mouse studio. Axes +X screen right, +Y up, +Z toward viewer.
const acts=[
 {name:'抱颈扭腰',range:'03.6 – 05.8',secs:3.2,peak:1.30},
 {name:'无奈摊手',range:'07.7 – 09.2',secs:2.5,peak:1.08},
 {name:'前后交叉步',range:'11.0 – 13.1',secs:3.2,peak:1.29},
 {name:'受击后摔',range:'32.0 – 33.1',secs:2.4,peak:1.06}];
const pi=Math.PI, tau=pi*2, sn=Math.sin,cs=Math.cos, clamp=x=>Math.min(1,Math.max(0,x));
const scale3=(a,w)=>a.map(v=>v*w),add3=(a,b)=>a.map((v,i)=>v+b[i]),diff=(a,b)=>a.map((v,i)=>v-b[i]);
const lerp=(a,b,t)=>a+(b-a)*t, blend=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const step=(a,b,t)=>smooth((t-a)/(b-a)),env=(t,a,b,c,d)=>step(a,b,t)*(1-step(c,d,t));
const norm3=a=>scale3(a,1/Math.max(.00001,Math.hypot(...a))),cross3=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
function axes(X,Y,Z,T=[0,0,0]){return [...X,0,...Y,0,...Z,0,...T,1]}
function apply(A,p,w=1){return [0,1,2].map(i=>A[i]*p[0]+A[4+i]*p[1]+A[8+i]*p[2]+w*A[12+i])}
function chain(A,B){return axes(...[0,4,8,12].map(i=>apply(A,B.slice(i,i+3),B[i+3])))}
function turn(x=0,y=0,z=0,origin=[0,0,0],delta=[0,0,0]){
 let [a,b,c,d,e,f]=[cs(x),sn(x),cs(y),sn(y),cs(z),sn(z)];
 const R=axes([c*e,c*f,-d],[b*d*e-a*f,b*d*f+a*e,b*c],[a*d*e+b*f,a*d*f-b*e,a*c]);
 R.splice(12,3,...add3(diff(origin,apply(R,origin)),delta));return R
}
// Shape-preserving Hermite interpolation for the impact, overshoot and recovery.
function keys(t,k){
 if(t<=k[0][0])return k[0].slice(1);
 if(t>=k.at(-1)[0])return k.at(-1).slice(1);
 const j=k.findIndex(e=>e[0]>t)-1,a=k[j],b=k[j+1],d=b[0]-a[0],u=(t-a[0])/d;
 function slope(i,m){if(!i||i===k.length-1)return 0;
 const l=(k[i][m]-k[i-1][m])/(k[i][0]-k[i-1][0]),r=(k[i+1][m]-k[i][m])/(k[i+1][0]-k[i][0]);return l*r<=0?0:2*l*r/(l+r)}
 return a.slice(1).map((v,h)=>lerp(v,b[h+1],smooth(u))+u*(1-u)*d*((1-u)*slope(j,h+1)-u*slope(j+1,h+1)))
}
// Swing the short hind leg about a single socket. Keep the round cross section
// and allow only a little compression along the bone when the paw is planted.
function hindLeg(L,a){
 const s=a.s,top=[.31*s,.797,.054],ankle=[.39*s,.124,.139];
 const A=apply(L,top),D=apply(a.shoe,ankle),up=diff(ankle,top),target=diff(D,A);
 const u=norm3(up),v=norm3(target),axis=cross3(u,v),dot=(x,y)=>x.reduce((n,f,k)=>n+f*y[k],0);
 const len=Math.min(1.055,Math.max(.93,Math.hypot(...target)/Math.hypot(...up)));
 const basis=[[1,0,0],[0,1,0],[0,0,1]].map(b=>{
   const c=cross3(axis,b),r=add3(add3(b,c),scale3(cross3(axis,c),1/(1+dot(u,v))));
   return add3(r,scale3(v,(len-1)*dot(u,b)))
 });
 // Bias the remaining length correction toward the hidden socket, keeping the ankle in contact.
 const mat=axes(...basis);
 mat.splice(12,3,...diff(D,apply(mat,ankle)));
 return mat
}
function perform(id,t){
 let root=turn(),pel=[0,0,0],chest=[0,0,0],neck=[0,0,0],hipRot=[0,0,0],chestRot=[0,0,0],faceRot=[0,0,0];
 let hinge=0,bounce=0,whoosh=0,flight=0,swish=0,tailLift=0,tumble=0,impact=0;
 let view=[0,.097,2.08,1.174,0],expression=[0,0,0,0,0,0,0,0,0,0];
 const sides=[-1,1].map(s=>({s,el:[s*.527,1.245,.378],palm:[s*.424,.984,.525],goal:[s*.424,.984,.525],bank:0,
  foot:[.404*s,.081,.239],knee:[0,0,0],tilt:0,twist:0}));
 const arms=(a,E,H,k,b=0)=>{a.el=blend(a.el,E,k);a.palm=blend(a.palm,H,k);a.bank=lerp(a.bank,b,k)};
 const blink=(u)=>env(t,u-.085,u,u+.012,u+.105);
 if(id===0){
   // Keep the distance from hip to shoulder constant. Rotate the chest around that axis.
   const up=env(t,.09,.57,2.61,3.12),lock=env(t,.28,.64,2.59,2.93),w=env(t,.31,.65,2.61,3.055);
   const ph=tau*(t-.81)/.985,side=cs(ph)*w,lag=cs(ph-.145)*w,lower=sn(ph)**2*w;
   const roll=-.188*side,hipYaw=-.216*sn(ph+.36)*w;
   hinge=up;
   bounce=-.029*lower+.012*w-.031*env(t,.02,.23,.26,.5);
   pel=[-.151*side,bounce,.023*sn(ph)*w];hipRot=[.018*w,hipYaw,roll];
   chestRot=[.018*w,-.127*lag-.063*w,roll];
   const base=[0,.54,0],trunk=turn(...chestRot,base,pel),shoulder=[0,1.412,.08],chin=[0,1.634,.071];
   chest=diff(apply(trunk,shoulder),shoulder);
   neck=diff(apply(trunk,chin),chin);
   faceRot=[.073*w,-.158*lag-.086*w,.046*lag];
   for(let a of sides){
     let s=a.s;
     arms(a,[s*.838,1.637,.422],[s*.66,1.73,.611],up,.33*s);
     arms(a,[s*.984,1.801,.731],[s*.509,1.881,-.088],lock,.88*s);
     a.foot[0]-=.076*s*up;a.foot[2]+=.033*s*up;
     a.tilt=-.042*w*Math.max(0,s*side)
   }
   expression=[blink(.32)+blink(2.81),0,.17*up,0,.115*up,0,.66*up,0,0,.28*up];
   swish=w*sn(ph-.68)*.235;tailLift=.078*up+.042*side;view[0]=-.06
 }else if(id===1){
   const ask=env(t,.235,.855,1.64,2.37),h=env(t,.4,.91,1.55,2.25),shrug=env(t,.115,.46,.51,.82),letgo=env(t,1.66,2.01,2.05,2.36);
   const drag=env(t,.64,1.04,1.06,1.8);
   pel=[-.085*h,.009*h-.042*letgo,0];hipRot=[0,.094*h,.04*h];
   chest=[.05*h,.104*shrug+.058*h-.044*letgo,0];chestRot=[.025*ask,-.115*ask,-.064*h];
   neck=[.049*h,.015*h-.042*shrug-.051*letgo,0];faceRot=[.062*h+.043*shrug,-.146*ask,-.235*h-.032*drag];
   for(let a of sides){
     const s=a.s,tt=t-.047*s;
     const lift=env(tt,.05,.45,1.79,2.32),open=env(tt,.363,.801,1.63,2.17);
     arms(a,[s*.626,1.016,.376],[s*.346,1.225,.674],lift,-s*.27);
     arms(a,[s*.642,1.015,.384],[s*(1.014+.028*drag),1.208+.055*s+.055*drag,.51],open,s*1.34);
     a.spread=open
   }
   expression=[blink(.452)+blink(1.94),0,.51*h,0,.028*ask,.134*h,0,.54*h,.82*h,0];
   swish=.19*ask;tailLift=.068*shrug;view[0]=.052
 }else if(id===2){
   // Each beat has a grounded crossing, a toe-off and a pass in the air. Opposite arm counterbalances.
   const beat=.403,phase=(t-.453)/beat,w=env(t,.063,.435,2.71,3.146),d=cs(phase*pi),q=sn(phase*pi),rise=Math.pow(q,2);
   const lead=cs(phase*pi+.21)*w,lag=cs(phase*pi-.32)*w;
   const push=Math.pow(Math.max(0,(Math.abs(q)-.2)/.8),1.22);
   hinge=w;
   bounce=(.144*rise-.034)*w;pel=[-.077*lead,bounce,.027*sn(pi*phase*.5)*w];
   chest=[-.078*lag,bounce-.012*w,.03*w];neck=[-.093*lag,bounce*.84,.034*w];
   // The hip on the stepping side advances with the foot instead of pulling against it.
   hipRot=[-.034*w,-.279*lead,.034*lead];chestRot=[.047*w,-.248*lag,-.073*lag];faceRot=[-.036*w+.062*rise*w,-.146*lag,.079*lag];
   for(let a of sides){
     const s=a.s,front=s*d,forward=Math.max(0,front),hop=push*(.128+.047*q*s);
     const crossing=1-rise;
     const aim=[s*(.342-.469*crossing-.061*forward**2)-.012*d, .081+hop+.162*forward**2,.225+.326*front];
     a.foot=blend(a.foot,aim,w);
     a.tilt=w*(-.22*forward**2+.116*push);a.twist=w*(s*.115+.059*lag);
     const k=.5+.5*cs(phase*pi-.31)*s;
     arms(a,blend([s*.44,1.018,.606],[s*.704,1.127,.202],k),blend([s*.083,1.178,.733],[s*1.14,1.275,.379],k),w,s*(1.2*k-.4));
     a.palm[1]-=.193*rise*w
   }
   swish=.51*sn(phase*pi-.68)*w;tailLift=.045*w+.175*rise*w;
   expression=[0,blink(1.04)+blink(2.6),0,0,.22*w,0,.85*w,0,0,.323*w];
   view=[.024,.126,2.135,1.151,0]
 }else{
   // Relative time of the blow is zero. In flight the pivot is the centre of mass, not a foot.
   const u=t-.56;
   const [angle,Y,Z,nod,loose,curl,tilt]=keys(u,[
    [-.56,0,.86,0,0,0,0,0],[-.18,.026,.838,.027,.023,.07,0,0],[-.055,.04,.798,.043,.014,.11,0,0],
    [0,.011,.825,.023,-.06,.19,0,.012],[.064,-.347,.989,-.208,-.28,.64,.16,.049],
    [.16,-.968,1.36,-.636,-.202,1,.51,.084],[.31,-1.415,1.541,-1.245,.09,.92,.86,.081],
    [.44,-1.512,1.353,-1.691,.19,.85,1,.038],[.59,-1.385,.771,-2.112,.142,.591,.77,-.03],
    [.632,-1.359,.677,-2.193,.018,.43,.64,-.034],[.716,-1.32,.779,-2.246,.107,.57,.749,-.018],
    [.861,-1.386,.659,-2.298,.016,.321,.453,.01],[1.015,-1.377,.679,-2.311,.045,.294,.348,.006],
    [1.21,-1.407,.629,-2.323,-.012,.263,.234,0],[1.84,-1.407,.629,-2.323,-.012,.259,.223,0]]);
   const hit=step(-.016,.064,u),land=step(.57,.667,u),knees=step(.052,.368,u);
   const twist=env(u,.012,.242,.412,.98);
   root=turn(angle,.1*twist,tilt,[0,.86,0],[.08*twist,Y-.86,Z]);
   faceRot=[nod,-.182*twist-.109*land,.061*twist-.05*land];
   for(let a of sides){
     const s=a.s;
     arms(a,[s*.713,1.418,.13],[s*.99,1.439+.105*s,.236],Math.min(1,loose*1.43),s*1.02);
     arms(a,[s*.66,1.149,-.235],[s*.946,1.095,-.531],step(.466,.906,u),s*.221);
     a.foot=add3(a.foot,[s*.088*knees, .31*curl+.109*twist*s, .556*curl+.13*twist*s-.115*land]);
     a.knee=[s*.1*curl,.156*curl,.186*curl];a.tilt=-.326*curl-.29*land;a.twist=-.185*s*knees
   }
   swish=-.21*twist;tailLift=twist*.239;tumble=step(.005,.221,u);flight=Math.max(0,Y-.876);impact=env(u,-.018,.045,.082,.185);
   const ow=env(u,.147,.24,1.19,1.48),surprise=env(u,-.018,.039,.113,.155);
   expression=[ow,0,.54*step(1.29,1.49,u),.82*surprise,.44*surprise,.29*ow,0,.491*hit,.871*hit,0];
   let pull=step(.014,.663,u),look=step(.108,.857,u);
   view=[-.465-.471*look,.106+.327*look,2.048-1.438*look,1.148-.056*pull,-2.274*pull-.824*step(.367,.794,u)];
   whoosh=hit
 }
 const H=turn(...faceRot,[0,1.634,.071],neck),B=turn(...chestRot,[0,1.412,.08],chest),L=turn(...hipRot,[0,.54,0],pel);
 for(const a of sides){
  const s=a.s;
  a.sh=apply(B,[s*.326,1.451,.139]);a.el=apply(B,a.el);a.palm=apply(B,a.palm);
  const dir=norm3(diff(a.palm,a.el)),up=[0,1,0],right=[s,0,0];
  // Palm frame: the -Y axis follows the wrist. The shrug rolls the palm to the sky.
  const y=scale3(dir,-1),forward=[0,0,1];
  const x=norm3(cross3(y,forward)),z=cross3(x,y);
  a.hand=chain(axes(x,y,z,a.palm),turn(-.071,a.bank,0));
  if(a.spread){let F=turn(-.14,0,s*1.86,[0,0,0],a.palm);F=chain(F,turn(0,s*1.57,0));a.hand=blend(a.hand,F,a.spread)}
  a.shoe=turn(a.tilt,a.twist,0,[s*.404,.081,.239],diff(a.foot,[s*.404,.081,.239]));
  if(hinge>0)a.calf=hindLeg(L,a)
 }
 return {root,H,B,L,sides,hinge,extra:[swish,tailLift,tumble,whoosh],expression,view,flight,impact}
}
function bindMotion(prog){
 const u=name=>gl.getUniformLocation(prog,name);
 const M=(k,v)=>gl.uniformMatrix4fv(u(k),false,v);
 const m=currentMotion;
 M('actor',m.root);M('skull',m.H);M('rib',m.B);M('hip',m.L);
 gl.uniform1f(u('hinge'),m.hinge);gl.uniform4fv(u('extra'),m.extra);gl.uniform1f(u('flash'),m.impact);
 gl.uniform1fv(u('smile[0]'),m.expression);
 for(const [i,a] of m.sides.entries()){
   M('paw['+i+']',a.hand);M('shoe['+i+']',a.shoe);M('calf['+i+']',a.calf||m.L);
   for(let k of ['sh','el','palm','knee'])gl.uniform3fv(u(k+'['+i+']'),a[k]);
   gl.uniform3fv(u('contact['+i+']'),apply(m.root,a.foot))
 }
 gl.uniform3fv(u('core'),apply(m.root,apply(m.L,[0,.65,0])));
 gl.uniform3fv(u('crown'),apply(m.root,apply(m.H,[0,2.74,0])));
 gl.uniform1f(u('panZ'),m.view[4]);
}
let currentMotion=perform(0,0);
function frameAt(id,t,yOff=0,pOff=0,zoomRatio=1){
 currentMotion=perform(id,t);
 const v=currentMotion.view;
 yaw=v[0]+yOff;pitch=v[1]+pOff;focus=v[2];zoom=v[3]*zoomRatio;
 render()
}
