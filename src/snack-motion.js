// 60 fps. 48 frames to sit and raise one fry, three one-second bites, 48 to stand.
function snackPose(f){
 const m=perform(0,0),u=clamp((f-48)/180)*3,beat=Math.min(2,Math.floor(u)),p=u-beat;
 const [sit]=keys(f,[[0,0],[4,0],[10,-.036],[28,1.035],[36,1],[229,1],[236,1.044],[259,-.052],[270,0]]);
 const legs=env(f,10,32,232,256),hold=env(f,10,27,220,253),joy=env(f,32,48,230,248);
 const reach=env(f,9,27,27,47),stand=env(f,225,237,239,256);
 const bite=env(p,.02,.29,.42,.62),open=env(p,.078,.245,.318,.435);
 const chew=env(p,.48,.60,.85,.99)*(.5-.5*cs((p-.485)*tau*4));
 const munch=env(p,.01,.35,.43,.68),recoil=env(p,.425,.588,.60,.82);
 const smile=env(f,13,20,21,29)+env(f,36,47,231,246);
 const down=.369*sit,breath=joy*.012*sn((f-34)*tau/91);
 const nod=.047*sit+.109*reach+.078*munch-.033*recoil+.014*chew+.147*stand;
 const tilt=joy*(.024*sn(u*pi)-.018)+.032*env(f,195,218,227,247);
 const sink=down+.032*munch+.026*reach+.035*stand-breath;
 m.H=turn(nod,0,tilt,[0,1.634,.071],[0,-sink+.013*chew,.083*sit+.034*bite]);
 m.L=turn(0,0,0,[0,0,0],[0,-.068*sit,-.03*sit]);
 m.B=turn(.022*sit+.06*stand,0,0,[0,1.40,0],[0,-down+breath-.012*munch,.034*sit]);
 m.expression=[0,smile,0,0,.48*open+.08*chew,.32*open,.79*joy-.4*open,0,0,.68*joy];
 m.extra=[-.05*sit+.048*joy*sn(f*.047),.046*sit+.029*munch,0,0];

 // Use a contact point in the local face frame. Feed the lower end upwards
 // while the top is at the lips, retract, then regrip for the next bite.
 const lip=apply(m.H,[0,1.884-.028*open,.708]);
 const feed=step(.258,.446,p),eaten=(beat+feed)/3;
 const appear=step(26,36,f),length=1.053*(1-eaten)*appear;
 const angle=-.075-.039*sn(u*pi)+.049*bite;
 const lift=step(29,47,f),roll=-.064-.32*(1-lift);
 const turnFry=turn(roll,.26,angle);
 const axis=apply(turnFry,[0,1,0],0);
 const tip=add3(lip,[.015*(1-bite),-.134*(1-bite)-.014*recoil+.028*open+.007*bite,.124-.07*bite]);
 const bottom=diff(tip,scale3(axis,length));
 const anchor=blend([-.015,.22,1.06],bottom,lift);
 const stick=turn(roll,.26,angle,[0,0,0],anchor);
 const fingers=[.505,.34,.139,0];
 const grip=lerp(fingers[beat],fingers[beat+1],step(.469,.863,p));
 let center=apply(stick,[0,Math.min(grip,.59*length),.053]);
 center=blend([0,.594,.892],center,step(29,34,f));
 const release=step(2.32,2.61,u);
 center[1]=lerp(Math.min(center[1],lip[1]-.16),.845+.011*chew,release);
 center[0]*=1-release;
 center[2]=lerp(center[2],.818,release);
 for(const a of m.sides){
   const s=a.s;
   a.sh=apply(m.B,a.sh);
   const hand=add3(center,[s*(.161-.039*release-.054*(1-appear)),s*(.012+.012*sn(u*tau)),0]);
   const curl=env(f,9,24,222,256);
   const palm=blend(apply(m.B,a.palm),hand,hold);
   const elbow=[s*(.446+.081*release),palm[1]*.53+.388-.097*reach,.636];
   a.el=blend(apply(m.B,a.el),elbow,curl);
   a.palm=palm;
   const gathered=turn(-.073,s*.04,-s*(1.50-.19*release),[0,0,0],palm);
   // Rotate the paw continuously, avoiding matrix blends through a right angle.
   const neutral=turn(0,0,-s*1.37*hold,[0,0,0],palm);
   const ori=a.hand.slice();ori.splice(12,3,0,0,0);
   a.hand=blend(chain(neutral,ori),gathered,hold);
   const tinyHop=.07*(env(f,10,21,22,32)+env(f,232,242,243,255));
   const goal=[s*(.404+.12*legs),.081+.107*legs+tinyHop,.239+.413*legs+.112*sn(pi*legs)];
   a.shoe=turn(-1.14*legs,.146*s*legs,-.315*s*legs,a.foot,diff(goal,a.foot));
   a.foot=goal;
 }
 const nugget=env(f,9,25,239,258)*(1+.045*env(f,20,25,25,32));
 const crumbs=(p-.383)/.46;
 m.snack={stick,food:[length,nugget,sit,eaten],crumb:[...lip,crumbs]};
 return {m,info:{f,sit,beat,p,length,eaten,lip,top:apply(stick,[0,length,0]),hands:m.sides.map(a=>a.palm),nugget,open}}
}
