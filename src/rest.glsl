 bool isTail=m>9.5;
 M=int(m+.5)-(isTail?10:0);
 vec3 q=p,nn=n;
 if(isTail){
   // Anchor the base and lift the curl. Keep the part lying on the floor still.
   float fromRoot=smoothstep(.16,1.47,length(p-vec3(0.,.448,-.429)));
   float tip=fromRoot*smoothstep(.155,.642,p.y);
   float a=rest.z*(.038*fromRoot+.078*tip);
   mat2 swing=mat2(cos(a),sin(a),-sin(a),cos(a));
   vec2 joint=vec2(-1.548,.245);
   q.xy=joint+swing*(p.xy-joint);
   q.x+=rest.z*(.019*fromRoot+.036*tip);
   q.y+=rest.z*.021*tip;
   q.z+=rest.z*.084*fromRoot;
   nn.xy=swing*n.xy;
 }else{
   float envelope=smoothstep(.79,1.665,p.y);
   float chest=envelope*(1.-smoothstep(1.45,1.82,p.y));
   q.y+=.032*rest.x*envelope;
   q.xz*=1.+rest.x*chest*vec2(.019,.025);
   nn=normalize(n/vec3(1.+.019*rest.x*chest,1.+.035*rest.x*envelope,1.+.025*rest.x*chest));
 }
