from pathlib import Path
from base64 import b64encode
w=Path(__file__).resolve().parent
dst=w.parent/'outputs'
def enc(f):return b64encode(f.read_bytes()).decode()
s=(w/'studio.html').read_text(encoding='utf-8')
s=s.replace('鼠形 03','鼠装').replace('角色模型　/　03','模型：异环/矩阵映画').replace('或使用 GLB 文件','').replace('，或直接查看 GLB 文件','')
s=s.replace('<button id="portrait"', '<button type="button" title="切换原装与鼠装" id="mode" aria-pressed="false">原装</button><button id="portrait"')
s=s.replace('</main>', '''<section id="start" aria-label="加载本地 3D 场景">
<img src="__POSTER__" alt="小吱穿上鼠装后的模型预览">
<div><h2>小吱 · 鼠装</h2><p>模型：异环/矩阵映画</p>
<button type="button" id="choose">选择官方原包</button>
<input hidden id="zip" type="file" accept=".zip" aria-label="选择【异环】小吱.zip">
<p id="status" role="status">将同目录的【异环】小吱.zip 拖到这里<br>仅在本机读取，无需解压</p></div></section></main>''')
s=s.replace('</style>', '''#mode{font-size:13px}
#start{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#faf8fb;gap:4vw;text-align:center}
#start[hidden]{display:none}#start img{width:min(53vw,67vh);max-height:84vh;object-fit:contain;border-radius:24px}
h2{font-size:clamp(27px,3.5vw,48px);margin:0 0 .3em}#choose{background:#833859;color:white;padding:0 28px;height:48px;margin:28px auto 10px}#choose:hover{background:#682143}#choose:disabled{opacity:.65}
#status{line-height:1.9;font-size:14px;letter-spacing:0;color:#57495d}
@media(max-width:730px) and (orientation:portrait){#start{flex-direction:column;gap:2vh}#start img{width:76vw;max-height:49vh}#choose{margin-top:1vh}}
@media(max-width:520px){.controls button{min-width:35px}.kicker{letter-spacing:0}h1{font-size:28px}}
@media(max-width:355px){.kicker{display:none}}
</style>''')
s=s.replace('let portrait=false;', (w/'outfit.js').read_text(encoding='utf8')+'\nlet portrait=false;')
s=s.replace(' const line=gl.getUniformLocation(pr,', ' if(!casual){const line=gl.getUniformLocation(pr,')
s=s.replace(" for(let b of document.querySelectorAll('nav button'))", """ }
 display(activate);
 for(let b of document.querySelectorAll('nav button'))""")
s=s.replace('2.04','2.115').replace('2.57','2.63').replace('H*.178','H*.165')
s=s.replace(" C=c;", " C=c*(1.-.34*smoothstep(1.30,1.75,p.y));")
s=s.replace("gl.uniform1f(gl.getUniformLocation(o,'pivot'),focus)", "gl.uniform1f(gl.getUniformLocation(o,'pivot'),(casual&&portrait)?3.681:focus)")
s=s.replace("mag=zoom*Math.min", "mag=zoom*(casual&&portrait?2.7:1)*Math.min")
s=s.replace('function reset(){portrait=false;pose()}',"""function reset(){portrait=false;casual=false;$('#mode').setAttribute('aria-pressed','false');$('#mode').textContent='原装';pose()}
$('#mode').onclick=()=>{casual=!casual;$('#mode').setAttribute('aria-pressed',String(casual));$('#mode').textContent=casual?'鼠装':'原装';render()};""")
s=s.replace('</script></body>',"""
let busy=false;
async function bindSource(f){
 if(busy||linked||!f)return;
 busy=true;$('#choose').disabled=true;$('#status').textContent='正在读取全身模型…';
 try{
  await prepare(f);$('#start').hidden=true;$('#start').remove();pose();canvas.focus({preventScroll:true});canvas.blur();
 }catch(e){$('#status').textContent='读取失败，请选择原始的【异环】小吱.zip';console.error(e);$('#choose').disabled=false;$('#zip').value=''}
 finally{busy=false}
}
$('#choose').onclick=()=>$('#zip').click();
$('#zip').onchange=e=>bindSource(e.target.files[0]);
window.ondragover=e=>e.preventDefault();
window.ondrop=e=>{e.preventDefault();bindSource(e.dataTransfer.files[0])};
if(location.hostname==='127.0.0.1'){
 fetch(new URL('original.zip',location.href)).then(r=>r.ok?r.blob():null).then(bindSource).catch(()=>{});
}
</script></body>""")
s=s.replace('__DATA__',enc(dst/'小吱-鼠装.glb'))
poster=w/'wear-poster.jpg'
s=s.replace('__POSTER__',('data:image/jpeg;base64,'+enc(poster)) if poster.exists() else 'data:,')
(dst/'小吱-鼠装场景.html').write_text(s,encoding='utf-8')
