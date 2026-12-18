const plate=document.createElement('canvas');
function capture(id,t,W,H,side,sample){
 frameAt(id,t,side?1.37:0,side?.116:0,side?.87:.987);
 if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL failed');
 plate.width=W;plate.height=H;
 const g=plate.getContext('2d');
 g.scale(W/960,H/960);
 const theme=[
 ['#FCF3F1','#F0DFE9','#9D4763','#56283E'],
 ['#F3F6FF','#DFE5F3','#5B6694','#373852'],
 ['#EFFAF9','#DCEEEB','#357F80','#234C57'],
 ['#FFF7ED','#F4E7D9','#A65C45','#634037']][id];
 const fill=g.createRadialGradient(490,383,45,471,420,724);
 fill.addColorStop(0,'#FFFFFF');fill.addColorStop(.64,theme[0]);fill.addColorStop(1,theme[1]);
 g.fillStyle=fill;g.fillRect(0,0,960,960);
 g.fillStyle='#ffffff46';g.beginPath();g.ellipse(480,871,876,228,0,0,7);g.fill();
 g.strokeStyle='#FFFFFFa8';g.lineWidth=1.5;g.stroke();
 g.drawImage(canvas,0,0,960,960);
 g.save();
 if(id===3)g.textAlign='right';
 g.fillStyle=theme[2];
 g.font='600 22px "Microsoft YaHei UI"';
 g.fillText('小吱   /   0'+(id+1),id===3?916:44,63);
 g.fillStyle=theme[3];
 g.font='bold 40px "Microsoft YaHei UI"';
 g.fillText(acts[id].name,id===3?918:42,119);
 g.fillStyle=theme[3]+'bc';
 g.font='19px "Microsoft YaHei UI"';
 g.textAlign='right';
 g.fillText('模型：异环/矩阵映画',917,910);
 g.restore();
 g.lineCap='round';g.lineWidth=5;g.strokeStyle=theme[2]+'2a';
 g.beginPath();g.moveTo(46,903);g.lineTo(319,903);g.stroke();
 g.strokeStyle=theme[2];
 g.beginPath();g.moveTo(46,903);g.lineTo(46+273*Math.min(1,(t+1/30)/acts[id].secs),903);g.stroke();
 return plate.toDataURL('image/png')
}
