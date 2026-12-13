'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const STYLE = 'Create a square top-down orthographic tabletop RPG floor plan. Dark desaturated teal charcoal floor, thin luminous pale cyan walls, subtle hand drawn texture, clean door gaps and door swing arcs, translucent simple rectangular furniture. Clear connected rooms, restrained atmospheric light, readable layout. No perspective, no characters, no tokens, no HP bars, no UI, no watermark. Chinese room labels only where appropriate. Preserve the requested room layout.';
function config() {
  let local = {};
  try { local = JSON.parse(fs.readFileSync(path.join(__dirname, 'image-config.local.json'), 'utf8').replace(/^\uFEFF/, '')); } catch {}
  return { baseUrl: (process.env.GEMINI_BASE_URL || local.baseUrl || 'https://generativelanguage.googleapis.com').replace(/\/$/, ''), apiKey: process.env.GEMINI_API_KEY || local.apiKey, model: process.env.GEMINI_IMAGE_MODEL || local.model || 'gemini-3-pro-image-preview' };
}
async function availability(c) {
  if (!c.apiKey) return { available:false, message:'服务端尚未配置 Gemini 密钥' };
  const r = await fetch(c.baseUrl + '/v1beta/models', { headers:{ 'x-goog-api-key':c.apiKey }, signal:AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('无法查询绘图服务（HTTP '+r.status+'）');
  const j = await r.json();
  const models = j.models || j.data || [];
  const found = models.some(m => (m.name || m.id || '').replace(/^models\//,'') === c.model);
  return { available:found, message:found ? 'Gemini 绘图服务已配置' : '当前平台未提供 '+c.model+' 绘图模型，请在服务端配置可用的 Gemini 绘图模型' };
}
let busy = false;
module.exports = function imageService(req, res, dir, imageExt) {
  const reply = (code, obj) => { if (!res.writableEnded) { res.writeHead(code, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify(obj)); } };
  const c = config();
  if (req.method === 'GET') {
    availability(c).then(s=>reply(200,{...s,model:c.model})).catch(()=>reply(200,{available:false,model:c.model,message:'绘图服务暂时无法连接，请稍后重试'}));
    return;
  }
  if (busy) return reply(429,{error:'已有地图正在生成，请稍后再试'});
  const chunks = []; let bytes = 0, rejected = false;
  req.on('data', chunk => { bytes += chunk.length; if (bytes > 12000) { rejected=true; reply(413,{error:'场景描述过长'}); } else chunks.push(chunk); });
  req.on('end', async () => {
    if (rejected) return;
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return reply(400,{error:'请求格式错误'}); }
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > 2000) return reply(400,{error:'请填写 1–2000 字的场景描述'});
    if (busy) return reply(429,{error:'已有地图正在生成，请稍后再试'});
    busy=true;
    try {
      const s = await availability(c);
      if (!s.available) return reply(503,{error:s.message});
      const upstream = await fetch(c.baseUrl+'/v1beta/models/'+encodeURIComponent(c.model)+':generateContent', {
        method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':c.apiKey},
        body:JSON.stringify({contents:[{parts:[{text:STYLE+'\nScene: '+prompt}]}],generationConfig:{responseModalities:['TEXT','IMAGE']}}), signal:AbortSignal.timeout(120000)
      });
      if (!upstream.ok) return reply(502,{error:'Gemini 绘图失败（HTTP '+upstream.status+'），请检查服务端模型配置'});
      const result = await upstream.json();
      const parts = (result.candidates || []).flatMap(v => v.content?.parts || []);
      const part = parts.find(p => p.inlineData?.data || p.inline_data?.data);
      if (!part) return reply(502,{error:'模型未返回图片，请确认所选模型支持 IMAGE 输出'});
      const buf = Buffer.from((part.inlineData || part.inline_data).data,'base64');
      const ext = imageExt(buf);
      if (!ext || buf.length > 16*1024*1024) return reply(502,{error:'返回的图片格式或大小不受支持'});
      const name = crypto.createHash('sha1').update(buf).digest('hex').slice(0,20)+'.'+ext;
      fs.mkdirSync(dir,{recursive:true}); fs.writeFileSync(path.join(dir,name),buf);
      reply(200,{url:'/bg/'+name,model:c.model});
    } catch (e) { reply(502,{error:e.name==='TimeoutError' ? '生成超时，请稍后重试' : '绘图服务连接失败，请检查服务端配置'}); }
    finally { busy=false; }
  });
};
