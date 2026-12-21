
const fs=require('node:fs'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {pipeline}=require('node:stream/promises');
const {createCanvas}=require('@napi-rs/canvas');
const {MsEdgeTTS,OUTPUT_FORMAT}=require('msedge-tts');
const createArt=require('./art.cjs'),topics=require('./topics.json');
const ff=process.env.FFMPEG_PATH||'ffmpeg',sr=48000,fps=24;
fs.mkdirSync('build',{recursive:true});
function run(args,options={}){const p=spawnSync(ff,args,{maxBuffer:100000000,...options});if(p.status!==0)throw Error('ffmpeg: '+String(p.stderr||p.error).slice(-1800));return p.stdout}
function localDate(){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const x=k=>p.find(v=>v.type===k).value;return x('year')+'-'+x('month')+'-'+x('day')}
function wav(pcm){const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+pcm.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(sr,24);h.writeUInt32LE(sr*2,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40);return Buffer.concat([h,pcm])}
async function speech(phrase,i){
 const t=new MsEdgeTTS({connectionTimeoutMs:20000,synthesisTimeoutMs:30000});
 await t.setMetadata('es-AR-ElenaNeural',OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
 const {audioStream}=t.toStream(phrase,{rate:'+12%'});const file='build/voice-'+i+'.mp3';
 await pipeline(audioStream,fs.createWriteStream(file));t.close();
 const pcm=run(['-v','error','-i',file,'-f','s16le','-ac','1','-ar',String(sr),'-']);
 let active=[];for(let a=0;a<pcm.length/2;a+=480){let power=0,n=0;for(let j=a;j<Math.min(a+480,pcm.length/2);j++){const v=pcm.readInt16LE(j*2)/32768;power+=v*v;n++}if(Math.sqrt(power/n)>.009)active.push(a)}
 if(!active.length)throw Error('Narration empty');
 const start=Math.max(0,active[0]-1440),end=Math.min(pcm.length/2,active.at(-1)+4800);
 const clip=pcm.subarray(start*2,end*2);
 const frames=Math.max(Math.ceil(clip.length/2/sr*fps),Math.ceil(1.8*fps));
 const bytes=frames*(sr/fps)*2;return {frames,pcm:Buffer.concat([clip,Buffer.alloc(bytes-clip.length)])};
}
async function trend(date){
 // Public weekly report. Only use a report for the current week.
 const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));
 const week=d.toISOString().slice(0,10),url='https://blossai.com/blog/tiktok-trends-week-'+week;
 try{
  const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);
  const html=await r.text();const clean=html.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
  if(!clean.includes(week)||!/(comedy sketches|pattern interrupt|POV)/i.test(clean))throw Error('No matching trend');
  const format=/pattern interrupt opening[s]? rising/i.test(clean)?'inicio inesperado':/comedy sketches.*rising/i.test(clean)?'comedia breve':/POV/i.test(clean)?'POV':'comedia breve';
  return {url,format,verified:true};
 }catch{return {url:null,format:'comedia original',verified:false}}
}
async function render(topic,date,research){
 const scenes=[];for(let i=0;i<5;i++)scenes.push(await speech(topic.phrases[i],i));
 const frames=scenes.reduce((n,s)=>n+s.frames,0),seconds=frames/fps;
 if(seconds>22)throw Error('Narration exceeds 22 seconds; shorten the script');
 fs.writeFileSync('build/narration.wav',wav(Buffer.concat(scenes.map(s=>s.pcm))));
 require('./music.cjs');
 const canvas=createCanvas(1080,1920),draw=createArt(canvas),out='build/RutaCartero-'+date+'.mp4';
 const args=['-y','-v','error','-f','image2pipe','-vcodec','mjpeg','-r',String(fps),'-i','pipe:0','-i','build/narration.wav','-i','build/music.wav','-filter_complex','[2:a]volume=0.18,atrim=duration='+seconds+'[m];[1:a][m]amix=inputs=2:duration=first,volume=2[a]','-map','0:v','-map','[a]','-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart','-t',String(seconds),out];
 const child=spawn(ff,args,{stdio:['pipe','ignore','pipe']});let err='';child.stderr.on('data',b=>err+=b);
 const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',c=>c===0?resolve():reject(Error('Encode '+c+' '+err.slice(-1000))))});
 try{for(let i=0;i<5;i++)for(let f=0;f<scenes[i].frames;f++){
   draw(i,f/Math.max(1,scenes[i].frames-1),topic,research.format);
   const image=canvas.toBuffer('image/jpeg');
   if(!child.stdin.write(image))await new Promise((resolve,reject)=>{child.stdin.once('drain',resolve);child.stdin.once('error',reject)});
  }child.stdin.end();await done;
 }catch(e){child.kill();throw e}
 run(['-v','error','-i',out,'-f','null','-']);
 return out;
}
async function publish(file,date,caption){
 const key=process.env.UPLOAD_POST_API_KEY;if(!key)throw Error('Missing UPLOAD_POST_API_KEY');
 const headers={Authorization:'Apikey '+key};
 const r=await fetch('https://api.upload-post.com/api/uploadposts/users/default',{headers,signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('Profile read failed '+r.status);
 const data=await r.json(),p=data.profile||data;const accounts=p.social_accounts||{};
 for(const [network,handle] of Object.entries({instagram:'rutacartero',tiktok:'rutacartero1',x:'rutacartero'})){
   const a=accounts[network];if(!a||a.reauth_required||String(a.handle).toLowerCase()!==handle)throw Error('Account mismatch: '+network);
 }
 const now=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Argentina/Buenos_Aires',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
 if(now>='08:55')throw Error('Too late to schedule 09:00 safely');
 const form=new FormData();form.append('user','default');for(const n of ['instagram','tiktok','x'])form.append('platform[]',n);
 form.append('video',new Blob([fs.readFileSync(file)],{type:'video/mp4'}),path.basename(file));
 form.append('title',caption);form.append('description',caption);
 for(const n of ['instagram','tiktok','x'])form.append(n+'_title',caption);
 form.append('scheduled_date',date+'T09:00:00');form.append('timezone','America/Argentina/Buenos_Aires');
 form.append('async_upload','true');form.append('external_id','rutacartero-'+date);
 const result=await fetch('https://api.upload-post.com/api/upload',{method:'POST',headers:{...headers,'Idempotency-Key':'rutacartero-'+date},body:form,signal:AbortSignal.timeout(120000)});
 const body=await result.json();if(!result.ok)throw Error('Upload failed '+result.status+' '+JSON.stringify(body).slice(0,600));
 fs.writeFileSync('build/upload-response.json',JSON.stringify(body,null,2));
 const id=body.job_id||body.request_id;if(!id)throw Error('No job id; check Upload-Post before retrying');
 console.log('Scheduled job '+id);
 const st=await fetch('https://api.upload-post.com/api/uploadposts/status?'+(body.job_id?'job_id=':'request_id=')+encodeURIComponent(id),{headers,signal:AbortSignal.timeout(20000)});
 fs.writeFileSync('build/upload-status.json',await st.text());
 if(!st.ok)throw Error('Status check failed; check job '+id);
}
(async()=>{
 if(process.env.PUBLISH_ENABLED==='true'&&!process.env.UPLOAD_POST_API_KEY)throw Error('Falta el secreto UPLOAD_POST_API_KEY');
 const date=localDate(),day=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);
 const topic=topics[day%topics.length],research=await trend(date);
 const caption='RutaCartero es una app para carteros, repartidores y cadetes. Te ayuda a '+topic.benefit+'. Conseguí la app en el enlace del perfil. #RutaCartero #Reparto #Logística';
 const file=await render(topic,date,research);
 fs.writeFileSync('build/brief.json',JSON.stringify({date,topic:topic.key,research,caption,video:file},null,2));
 if(process.env.PUBLISH_ENABLED==='true')await publish(file,date,caption);
 else console.log('Dry run: no publication. '+file);
})().catch(e=>{console.error(e.message);process.exitCode=1});



