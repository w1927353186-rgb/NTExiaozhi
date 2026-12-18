// Poses in model space at 60 Hz. The camera and the desktop window stay still.
// Each foot has its own unwrapped heading. Adjacent planted headings differ by
// 30 degrees. The first and last steps open and close the stance by a half beat.
function turnPose(frame) {
  const stepFrames=18, travel=14, steps=13, intro=6;
  const clock=Math.max(0,Math.min(steps*stepFrames,frame-intro));
  const i=Math.min(steps-1,Math.floor(clock/stepFrames)),phase=clock-i*stepFrames;
  const u=clamp(phase/travel),swing=i%2===0?1:-1;
  const d=pi/6,plant=i*d,from=Math.max(0,i-1)*d,to=Math.min(i+1,steps-1)*d;
  const landing=lerp(from,to,smooth(u)),angle=(plant+landing)*.5;
  const contact=sn(pi*u)**2,weight=sn(pi*(u+.045*sn(pi*u)))**2;
  const load=-swing*weight,body=turn(0,-angle,0,[0,0,.112]);
  const pulse=(i===0||i===steps-1)?.86:1;
  const bounce=pulse*(.037*contact-.026*env(u,.65,.86,.88,1));
  const lean=.089*load*pulse;
  const m=perform(0,0);
  m.root=body;
  m.L=turn(.006*weight,0,-.049*load,[0,.65,.1],[lean,bounce,0]);
  m.B=turn(.015*weight,-.048*weight,-.037*load,[0,1.39,.1],[lean*1.24,bounce,.01*weight]);
  m.H=turn(.017*contact,-.106*weight*pulse,-.032*load,[0,1.63,.07],[lean*1.34,bounce*.89,.011*weight]);
  m.hinge=1;
  const pivot=[0,0,.112];
  const feet=[];
  for(const a of m.sides){
    const stepping=a.s===swing,heading=stepping?landing:plant;
    const up=stepping?contact*pulse:0;
    // Counter-rotate the stance foot by the exact body turn, about the same
    // point in space. Its heel, toe and sole all stay fixed while bearing weight.
    const localTurn=turn(0,angle-heading,0,pivot);
    const offset=turn(-.115*a.s*up,0,.04*a.s*up,a.foot,[a.s*.035*up,.178*up,.018*up]);
    a.shoe=chain(localTurn,offset);
    a.foot=apply(a.shoe,a.foot);
    a.calf=hindLeg(m.L,a);
    const arm=chain(m.B,turn(.14*a.s*weight,0,.057*a.s*weight,a.sh));
    a.el=apply(arm,a.el);a.sh=apply(arm,a.sh);a.palm=apply(arm,a.palm);a.hand=chain(arm,a.hand);
    const world=chain(body,a.shoe);
    feet.push({side:a.s,heading,center:apply(world,[.404*a.s,.081,.239]),
      toe:apply(world,[.43*a.s,.063,.346]),heel:apply(world,[.38*a.s,.066,.12])});
  }
  const moving=env(frame,6,19,222,236);
  m.extra=[-.092*contact-.049*moving,.042*contact+.019*moving,0,0];
  return {m,info:{frame,i,phase,angle,swing,feet}};
}
