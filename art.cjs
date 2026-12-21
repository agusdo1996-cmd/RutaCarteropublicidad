module.exports=function createArt(canvas){
const g=canvas.getContext('2d');g.scale(2,2);
const ink='#26313c',cream='#fff2cf',teal='#168b88',gold='#ffca48',red='#e95842';
function box(x,y,w,h,r,col){g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
function oval(x,y,rx,ry,col){g.fillStyle=col;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()}
function poly(p,col){g.fillStyle=col;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()}
function stroke(p,col,w){g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()}
function txt(s,x,y,size,col,align='left',weight=800){g.font=weight+' '+size+'px Arial';g.textAlign=align;g.fillStyle=col;g.fillText(s,x,y);g.textAlign='left'}
function city(t,move){
let grad=g.createLinearGradient(0,0,0,700);grad.addColorStop(0,'#f8d59c');grad.addColorStop(1,'#f5e8c3');box(0,0,540,960,0,grad);
oval(435,200,52,52,'#ffe7a8');
for(let i=-1;i<5;i++){let x=i*175-((move*.27)%175);let h=[180,250,200,290,220][(i+6)%5];box(x,480-h,152,h,3,['#d28c6e','#e4a57c','#cf987c'][((i+3)%3)]);for(let a=0;a<4;a++)for(let b=0;b<4;b++)box(x+14+a*33,495-h+b*40,20,25,3,'#af7966')}
for(let i=-1;i<5;i++){let x=i*205-(move%205),y=318+(i%2)*20;
box(x,y,193,246,4,['#e8ab77','#d98764','#edbd88'][(i+3)%3]);box(x-4,y,201,13,3,'#a86048');
for(let a=0;a<3;a++){box(x+16+a*56,y+27,38,52,4,'#784e45');box(x+19+a*56,y+30,32,43,3,'#a6d0c4');stroke([[x+35+a*56,y+30],[x+35+a*56,y+73]],'#6e8e87',2)}
box(x+12,y+117,169,29,3,'#8f5447');txt(['CAFÉ','ALMACÉN','BARRIO'][((i+3)%3)],x+96,y+138,15,cream,'center');
box(x+20,y+151,61,90,3,'#a05e47');box(x+91,y+151,86,59,3,'#f5d19b');
for(let a=0;a<6;a++)box(x+10+a*29,y+96,28,20,3,a%2?'#f9d5a2':'#b45846');
}
box(0,555,540,38,0,'#d1ad89');stroke([[0,588],[540,588]],'#976e58',5);
poly([[0,591],[540,591],[540,960],[0,960]],'#687c80');
for(let i=-1;i<5;i++)box(i*170-(move*1.6%170),733,91,8,4,'#f6db9b');
for(let i=0;i<9;i++)oval((i*91+35)%540,620+(i*47)%250,2,2,'#819194');
}
function rider(x,y,s,t,panic){
g.save();g.translate(x,y);g.scale(s,s);g.rotate(Math.sin(t*8)*.025);
oval(0,91,116,14,'#40545b');
for(let wx of [-69,71]){oval(wx,64,29,29,ink);oval(wx,64,18,18,'#a4b5b4');oval(wx,64,8,8,ink);for(let j=0;j<4;j++){let a=t*8+j*Math.PI/2;stroke([[wx+Math.cos(a)*9,64+Math.sin(a)*9],[wx+Math.cos(a)*16,64+Math.sin(a)*16]],'#60767a',2)}}
box(-110,-55,53,73,10,ink);box(-106,-51,46,64,8,gold);stroke([[-105,-27],[-62,-27]],'#b77729',4);
stroke([[-18,8],[19,39],[2,56]],ink,19);stroke([[-18,8],[19,39],[2,56]],'#344e65',12);box(-7,49,29,12,5,ink);
poly([[-86,24],[-45,9],[15,18],[50,-22],[64,-19],[51,43],[15,60],[-54,58]],ink);
poly([[-81,26],[-44,15],[18,23],[52,-15],[58,-13],[45,40],[12,54],[-52,52]],teal);
box(-61,7,65,12,6,ink);stroke([[49,-24],[68,37]],ink,7);stroke([[42,-27],[64,-27]],ink,6);oval(66,-15,11,8,gold);
box(-39,-52,49,62,15,ink);box(-35,-49,43,55,12,teal);stroke([[-30,-41],[-13,-7],[3,-15]],gold,4);
stroke([[-1,-38],[18,-15],[45,-26]],ink,13);stroke([[-1,-38],[18,-15],[45,-26]],teal,8);oval(45,-26,8,7,'#e6aa7d');
g.save();g.translate(-13,-72);g.rotate(panic?Math.sin(t*12)*.07:Math.sin(t*3)*.025);
oval(0,0,31,34,ink);oval(2,2,27,29,'#efb78e');
oval(-3,-15,33,26,ink);oval(-3,-18,30,23,teal);box(-34,-13,65,8,4,'#126a68');stroke([[-21,-28],[-13,-35],[2,-37]],'#64b8a4',3);
oval(8,0,3.5,panic?7:5,ink);oval(22,0,3,panic?7:5,ink);
stroke([[3,-8],[11,panic?-12:-9]],ink,3);stroke([[17,panic?-12:-9],[25,-8]],ink,3);
if(panic)oval(15,17,7,9,ink);else stroke([[8,13],[15,17],[23,12]],ink,2.5);
oval(-20,8,6,8,'#df9874');g.restore();
if(panic){for(let i=0;i<3;i++){let q=(t*2+i*.33)%1;oval(-48-q*25,-100+q*40,3,6,'#78cbd0')}}
g.restore();
}
function bubble(lines,y,color){box(20,y,500,lines.length*34+26,16,ink);box(24,y+4,492,lines.length*34+18,13,color);lines.forEach((l,i)=>txt(l,270,y+33+i*34,28,ink,'center'))}
function phone(t){
box(28,275,484,480,26,'#d7e8dc');g.save();g.beginPath();g.roundRect(28,275,484,480,26);g.clip();
for(let i=0;i<7;i++)stroke([[i*90,270],[i*90-55,760]],'#fff9e4',14);
for(let i=0;i<7;i++)stroke([[20,280+i*83],[520,310+i*83]],'#fff9e4',14);
let p=[[80,640],[160,640],[180,500],[300,510],[320,400],[445,410]];
stroke(p,'#377dcc',9);p.filter((_,i)=>[0,2,4,5].includes(i)).forEach(([x,y],i)=>{oval(x,y,15,15,cream);oval(x,y,12,12,teal);txt(String(i+1),x,y+5,14,'white','center')});g.restore();
}

return function draw(scene,p,topic,format){
let t=scene*4+p*4;
city(t,scene<2?t*75:0);
if(scene===0||scene===1){
rider(245+Math.sin(t*2)*12,565+Math.sin(t*8)*3,1.5,t,scene===1);
if(scene===1){box(300,245,210,50,12,red);txt(topic.badge,405,278,18,'white','center')}
}else if(scene===2||scene===3){
box(85,240,370,550,35,ink);box(95,250,350,530,27,cream);
txt('RutaCartero',270,308,24,ink,'center');
if(scene===3 && topic.map){
g.save();g.translate(100,50);g.scale(.63,.92);phone(t);g.restore();
}else{
for(let i=0;i<3;i++){let y=350+i*91;box(120,y,300,72,12,'#e0dcc7');txt(topic.rows[i],137,y+43,20,ink)}
}
box(120,650,300,50,12,teal);txt(scene===2?topic.action:topic.result,270,682,18,'white','center');
}else{
box(30,270,480,450,28,ink);txt('RutaCartero',270,395,43,gold,'center');txt('Conseguí la app',270,485,28,cream,'center');txt('Enlace en el perfil',270,545,28,gold,'center');
}
if(scene===0 && format==='inicio inesperado'){g.save();g.translate(224,394+Math.sin(t*8)*5);g.rotate(Math.sin(t*5)*.13);box(-35,-25,70,43,5,'#c08142');box(-5,-25,10,43,2,gold);g.restore()};
if(scene===0 && format==='POV'){box(360,73,140,33,8,teal);txt('POV',430,96,19,'white','center')};
bubble([topic.heads[scene]],115,scene===1?'#ffb5a0':scene===4?gold:cream);
box(0,0,540,66,0,ink);box(18,17,38,30,6,gold);stroke([[22,22],[37,34],[52,22]],ink,3);txt('RutaCartero',67,43,24,cream);
box(14,823,512,74,16,ink);txt(topic.caps[scene],270,868,19,cream,'center');
box(20,925,500,5,3,'#324750');box(20,925,500*Math.min(1,(scene+p)/5),5,3,gold);
};
};



