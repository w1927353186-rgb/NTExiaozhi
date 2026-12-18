    nn=normalize(mat3(spine)*n);
    // Fade the foot displacement into the cloth, softly separating the two
    // ankle weights across the belly. Keep the upper legs part of the suit.
    float cuff=1.-smoothstep(.103,.797,p.y);
    float rightSide=smoothstep(-.245,.245,p.x);
    vec3 left=vec3(-.393,.097,.19);
    vec3 right=vec3(.393,.097,.19);
    vec3 dl=(shoe[0]*vec4(left,1.)).xyz-left;
    vec3 dr=(shoe[1]*vec4(right,1.)).xyz-right;
    vec3 hem=p+mix(dl,dr,rightSide);
    float sideWeight=.58+.42*smoothstep(.005,.30,abs(p.x));
    float follow=cuff*sideWeight;
    vec3 delta=hem-q;
    q+=follow*delta;
    // Shade broad areas together so the highlight stays continuous at the hip.
    float below=1.-smoothstep(.09,.44,p.y);
    vec3 relaxed=normalize(vec3(p.x,.54*(p.y-.95),1.1*(p.z-.027)));
    vec3 soft=normalize(mix(nn,mat3(hip)*relaxed,.34*(1.-below)*(1.-smoothstep(.46,.80,p.y))));
    nn=normalize(mix(soft,n,.38*follow));
