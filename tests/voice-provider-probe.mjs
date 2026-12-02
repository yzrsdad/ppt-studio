import {chromium} from "playwright-core";
import {readFile} from "node:fs/promises";
const browser=await chromium.launch({channel:"chrome"});
try{
 const p=await browser.newPage();await p.goto("http://localhost:5180");await p.waitForSelector("iframe");
 const payload=(await readFile("tests/output/voice-smoke.wav")).toString("base64");
 console.log(await p.frames()[1].evaluate(async data=>{
  const {AnnaAppRuntime}=await import('/static/anna-apps/_sdk/latest/index.js');
  const a=await AnnaAppRuntime.connect();
  const tasks=[
   a.audio.transcribe({audioBase64:data,format:"wav",language:"en",model:"qwen-audio-3.0-asr-flash-streaming"},{timeoutMs:35000}),
   (async()=>{const path="voice-probe/"+crypto.randomUUID()+".wav", audio=await(await fetch("data:audio/wav;base64,"+data)).blob();
     try{const init=await a.files.upload_init({path,size:audio.size,content_type:audio.type,ttl_seconds:300});const r=await fetch(init.put_url,{method:"PUT",headers:init.headers,body:audio});if(!r.ok)throw Error("Object upload: "+r.status);await a.files.upload_finalize({path,size:audio.size});const {get_url}=await a.files.download_url({path,ttl_seconds:300});return await a.audio.transcribe({audioUrl:get_url,language:"en"},{timeoutMs:35000});}
     finally{await a.files.delete({path}).catch(()=>{});}
   })()
  ];return (await Promise.allSettled(tasks)).map(r=>r.status==="fulfilled"?r.value.text:r.reason.message.slice(0,440));
 },payload));
}finally{await browser.close()}
