 int j=int(m+.5)/10;M=int(m+.5)-10*j;
 int i=(j-1)%2;
 vec3 q=p,nn=n;
 float shadowing=0.;
 if(j==0){
    float w=smoothstep(.42,1.59,p.y);
    mat4 spine=hip*(1.-w)+rib*w;
    q=(spine*vec4(p,1.)).xyz;
    nn=normalize(mat3(spine)*n);
    shadowing=.32*smoothstep(1.24,1.76,p.y);
 }else if(j==1||j==2){
    // Loft a round, tapered sleeve along the shoulder, elbow and wrist.
    float t=clamp(-p.y,0.,1.);
    vec3 A=sh[i],D=palm[i],B=mix(A,el[i],.883),C1=mix(D,el[i],.876);
    vec3 U=mix(A,B,t),V=mix(B,C1,t),W=mix(C1,D,t);
    vec3 ac=mix(U,V,t),bc=mix(V,W,t),tangent=normalize(bc-ac);
    vec3 right=normalize(cross(vec3(0,0,1),tangent)+vec3(.00001,0,0));
    vec3 front=cross(tangent,right);
    mat3 basis=mat3(right,-tangent,front);
    q=mix(ac,bc,t)+basis*vec3(p.x,0,p.z);
    nn=basis*n;
    shadowing=.197*(1.-t)+.128*smoothstep(1.58,1.97,q.y);
 }else if(j==3||j==4){
    q=(paw[i]*vec4(p*1.115,1)).xyz;nn=mat3(paw[i])*n;
 }else if(j==5||j==6){
    float t=1.-smoothstep(.085,.965,p.y);
    mat4 deform=hip*(1.-t)+shoe[i]*t;
    q=(deform*vec4(p,1.)).xyz+4.*t*(1.-t)*knee[i];
    vec3 leg=mat3(deform)*n;
    // The top of the haunch shares the shading of the neighbouring torso.
    vec3 belly=mat3(hip)*normalize((p-vec3(0,1.,.03))*vec3(1.,.58,1.11));
    nn=normalize(mix(leg,belly,.942*smoothstep(.21,.624,p.y)));
    if(hinge>0.){
       // The 40 x 36 rings from rig.py are re-spaced on a smooth oval so the
       // last three original spline knots cannot leave a ridge over the toes.
       float u=floor(axisY/36.)/39.,a=mod(axisY,36.)*6.28318531/36.;
       float phi=.001+3.13959265*(u+.125*sin(u*3.14159265));
       float s=i==0?-1.:1.;
       vec3 rad=vec3(.314,.441,.446);
       vec3 dir=vec3(-sin(a)*sin(phi),cos(phi),cos(a)*sin(phi));
       vec3 local=vec3(s*.351,.537,.091)+dir*rad-dir.y*vec3(.039*s,0.,.05);
       vec3 limb=(calf[i]*vec4(local,1.)).xyz;
       vec3 axis=(hip*vec4(0.,1.,.03,1.)).xyz;
       vec3 bodyN=normalize((limb-axis)*vec3(1.,.57,1.1));
       vec3 gradient=dir/rad;
       gradient.y+=(.039*s*gradient.x+.05*gradient.z)/rad.y;
       vec3 roundN=normalize(mat3(calf[i])*gradient);
       float seam=smoothstep(.245,.68,local.y);
       q=mix(q,limb,hinge);
       nn=normalize(mix(nn,mix(roundN,bodyN,.94*seam),hinge));
    }
    shadowing=.12*(1.-smoothstep(.06,.19,p.y));
 }else if(j==7||j==8){
    q=(shoe[i]*vec4(p,1.)).xyz;nn=mat3(shoe[i])*n;
 }else{
    vec3 anchor=vec3(0,.448,-.429);
    float u=smoothstep(.01,1.47,length(p-anchor));
    vec3 local=p-anchor;
    float a=extra.x*u;
    local.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*local.xz;
    q=(hip*vec4(anchor,1.)).xyz+mix(mat3(hip)*local,local,.91*u);
    q.y+=extra.y*u;
    nn=mix(mat3(hip)*n,n,u);
 }
 q=(actor*vec4(q,1.)).xyz;nn=mat3(actor)*nn;
 if((j==5||j==6)&&q.y<.087)q.y=.087*exp((q.y-.087)/.087);
 if(j==9){
   float u=smoothstep(.02,1.13,length(p-vec3(0,.448,-.429)));
   vec3 a=(actor*vec4(0,.448,-.429,1)).xyz;
   vec3 t=p-vec3(0,.448,-.429);
   float r=-.47+.31*extra.y;
   t.xz=mat2(cos(r),sin(r),-sin(r),cos(r))*t.xz;
   t.y+=u*(.34-.97*extra.y);
   t.x-=u*.356;
   q=mix(q,a+t,extra.z);
   nn=mix(nn,n,extra.z);
   float mid=q.y-(p.y-axisY);
   q.y+=smoothstep(.05,.36,u)*max(0.,.087-mid);
   nn=normalize(nn);
 }
 if(j>=10){
   M=5;
   nn=n;
   vec3 at=vec3(.54,2.54,1.01);
   if(j==11)at+=vec3(-.024,.002,.065);
   if(j==12)at+=vec3(.15,.36,.17);
   if(j==13)at+=vec3(.305,-.17,.15);
   float a=.27+.62*flash;
   vec2 xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
   q=at+flash*vec3(xy,p.z);
   if(flash<.004)q.y=-22.;
 }
 vec3 pos=camera*(q-vec3(0,pivot,panZ));
 C=c*(1.-shadowing); N=camera*nn;
