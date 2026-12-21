const fs=require('node:fs');
const sr=44100,dur=20,N=sr*dur, samples=new Float64Array(N);
const beat=60/112;
const freq=n=>440*Math.pow(2,(n-69)/12);
function add(t,d,fn){let start=Math.floor(t*sr);for(let j=0;j<d*sr&&start+j<N;j++){if(start+j>=0)samples[start+j]+=fn(j/sr)}}
const env=(t,d,a,r)=>Math.min(1,t/a,Math.max(0,(d-t)/r));
const sin=Math.sin, pi=Math.PI;
const chords=[[60,64,67],[55,59,62],[57,60,64],[53,57,60]];
let seed=123456;function noise(){seed=(seed*1664525+1013904223)>>>0;return seed/2147483648-1}
for(let bar=0;bar<10;bar++){
 let ch=chords[bar%4], t=bar*4*beat;
 for(let n of ch){let f=freq(n);add(t,4*beat,t=>0.035*env(t,4*beat,.06,.23)*(sin(2*pi*f*t)+.25*sin(2*pi*f*2*t)))}
 for(let b=0;b<4;b++){
 let tb=t+b*beat,f=freq(ch[0]-24);
 add(tb,beat*.78,t=>.12*env(t,beat*.78,.012,.09)*sin(2*pi*f*t));
 if(b===0||b===2)add(tb,.22,t=>.19*Math.exp(-t*20)*sin(2*pi*(48*t+35*(1-Math.exp(-t*30))/30)));
 if(b===1||b===3)add(tb,.15,t=>.075*Math.exp(-t*28)*noise());
 for(let h=0;h<2;h++)add(tb+h*beat/2,.07,t=>.025*Math.exp(-t*55)*noise());
 let note=ch[(b+bar)%3]+12,ff=freq(note);
 add(tb+beat/2,beat*.45,t=>.055*env(t,beat*.45,.008,.06)*(sin(2*pi*ff*t)+.18*sin(4*pi*ff*t)));
 }
}
const out=Buffer.alloc(44+N*2);
out.write('RIFF',0);out.writeUInt32LE(36+N*2,4);out.write('WAVEfmt ',8);out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);out.writeUInt32LE(sr,24);out.writeUInt32LE(sr*2,28);out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(N*2,40);
for(let i=0;i<N;i++){let t=i/sr,fade=Math.min(1,t/.3,(dur-t)/.8);out.writeInt16LE(Math.round(Math.max(-1,Math.min(1,samples[i]*fade))*32767),44+2*i)}
fs.writeFileSync('build/music.wav',out);


