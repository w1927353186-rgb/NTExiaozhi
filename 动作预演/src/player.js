let clip=0,elapsed=0,rate=1,playing=true,orb=0,tip=0,closer=.89,prev=0;
const startShow=()=>{
 if(window.exporting){frameAt(0,0);return}
 selectClip(0);requestAnimationFrame(tick)
};
function selectClip(k){
 clip=k;elapsed=0;orb=tip=0;closer=.89;playing=true;
 $('#move').textContent=acts[clip].name;
 [...document.querySelectorAll('#switch button')].forEach((b,i)=>b.setAttribute('aria-pressed',i===k));
}
function tick(now){
 const dt=prev?Math.min(.09,(now-prev)/1000):0;prev=now;
 const end=acts[clip].secs;
 if(playing)elapsed=(elapsed+rate*dt)%end;
 $('#scrub').value=Math.round(1000*elapsed/end);
 $('#at').textContent=elapsed.toFixed(2)+' / '+end.toFixed(2)+' s';$('#play').textContent=playing?'暂停':'播放';
 frameAt(clip,elapsed,orb,tip,closer);requestAnimationFrame(tick)
}
$('#play').onclick=()=>playing=!playing;
$('#speed').onchange=e=>rate=+e.target.value;
$('#scrub').oninput=e=>{playing=false;elapsed=acts[clip].secs*e.target.value/1000};
$('#restart').onclick=()=>{elapsed=0;playing=true};
window.onkeydown=e=>{if(e.target.matches('input,button,select'))return;if(e.key===' '){e.preventDefault();playing=!playing}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){playing=false;elapsed=clamp((elapsed+(e.key==='ArrowLeft'?-1:1)/30)/acts[clip].secs)*acts[clip].secs}};
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){orb-=e.movementX*.009;tip=Math.max(-.78,Math.min(1.08,tip+e.movementY*.008))}};
canvas.ondblclick=$('#reset').onclick=()=>{orb=tip=0;closer=.89};
canvas.onwheel=e=>{e.preventDefault();closer=Math.min(1.85,Math.max(.46,closer*Math.exp(-e.deltaY*.001)))};
acts.forEach((a,i)=>{const b=document.createElement('button');b.textContent='0'+(i+1)+'  '+a.name;b.onclick=()=>selectClip(i);$('#switch').append(b)});
