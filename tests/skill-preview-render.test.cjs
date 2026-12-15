const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),C=require('../rules/srd521-skills.json'),D=require('../src/narrative/direction-catalog'),E=require('../src/dnd/skill-effects');
test('全部1941个条目的回退演示在释放、命中和消散阶段均使用有效画布几何',()=>{
 let frame=null,draws=0;
 const gradient={addColorStop(offset){a(offset>=0&&offset<=1);}};
 const context=new Proxy({}, {set(o,k,v){if(typeof v==='number')a(Number.isFinite(v),'canvas '+k);o[k]=v;return true;},get(o,k){if(k in o)return o[k];return (...args)=>{draws++;for(const x of args)if(typeof x==='number')a(Number.isFinite(x),'canvas '+k);if(k==='arc')a(args[2]>=0);if(k==='ellipse')a(args[2]>=0&&args[3]>=0);if(k==='createRadialGradient'){a(args[2]>=0&&args[5]>=0);return gradient;}if(k==='createLinearGradient')return gradient;};}});
 const window={},sandbox={window,SkillEffects:E,Image:class{complete=false;naturalWidth=0;},ResizeObserver:class{observe(){}disconnect(){}},performance:{now:()=>0},setTimeout:()=>1,clearTimeout(){},devicePixelRatio:1,requestAnimationFrame:cb=>{frame=cb;return 1;},cancelAnimationFrame:()=>{},Math,Set};
 vm.runInNewContext(fs.readFileSync('src/narrative/spell-motion.js','utf8'),sandbox);
 vm.runInNewContext(fs.readFileSync('src/narrative/skill-preview.js','utf8'),sandbox);
 for(const e of C.entries){frame=null;const canvas={ownerDocument:{createElement:()=>({getContext:()=>context})},style:{},dataset:{},parentElement:{style:{}},getContext:()=>context,getBoundingClientRect:()=>({width:640,height:426,left:0,top:0}),addEventListener(){},removeEventListener(){}};
  const preview=window.SkillPreview.create(canvas,e,D,{autoplay:false});a.equal(canvas.dataset.renderer,'layered-canvas',e.id);preview.set({freeze:false});for(const ms of [300,900,1350,1800,2600])frame?.(ms);preview.dispose();
 }
 a(draws>10000);
});
