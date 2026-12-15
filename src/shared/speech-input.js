(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SpeechInput=api;})(typeof window==='undefined'?globalThis:window,()=>{
'use strict';
function textOf(results,finalOnly=false){let final='',interim='';for(let i=0;i<results.length;i++){const row=results[i],text=row?.[0]?.transcript||'';if(row.isFinal)final+=text;else interim+=text;}return final+(finalOnly?'':interim);}
function create({Recognition,read,write,status}){let recognition=null,active=false,base='',latest='',final='',closing=false;
 const update=text=>write(base+(base&&text&&!/\s$/.test(base)?' ':'')+text);
 function finish(){if(!active)return;active=false;recognition=null;status('idle',latest?'识别完成，请核对后发送':'未识别到文字，输入保留');}
 function start(){if(active)return;if(!Recognition){status('unsupported','当前浏览器不支持语音识别，请使用文字输入');return;}base=read();latest='';final='';closing=false;try{recognition=new Recognition();recognition.lang='zh-CN';recognition.continuous=false;recognition.interimResults=true;recognition.onresult=e=>{if(!active||closing)return;latest=textOf(e.results);final=textOf(e.results,true);update(latest);status('listening','正在识别 · 不会自动发送或投骰');};recognition.onerror=e=>{if(!active||closing)return;update(final);active=false;recognition=null;status('error',({ 'not-allowed':'麦克风未授权，请允许后重试','service-not-allowed':'浏览器语音服务不可用','audio-capture':'未找到可用麦克风','network':'语音服务连接失败，已保留输入','no-speech':'未识别到语音，已保留输入',aborted:'语音输入已取消'}[e.error]||'识别未完成，已保留输入'));};recognition.onend=finish;active=true;status('listening','正在聆听 · 点击停止后核对文字');recognition.start();}catch(e){active=false;recognition=null;status('error','语音识别无法启动，文字输入仍可使用');}}
 function stop(){if(!active)return;closing=true;const r=recognition;if(latest)update(latest);active=false;recognition=null;try{r?.stop();}catch{}status('idle','语音已停止，请核对后发送');}
 function cancel(){if(!active)return;closing=true;const r=recognition;update(final);active=false;recognition=null;try{r?.abort();}catch{}status('idle','语音已停止，已保留完成识别的文字');}
 return {start,stop,cancel,get active(){return active},supported:!!Recognition};}
return {create,textOf};});
