const catalog=[...require('../../server/narrative-scenarios.json'),...require('./legacy-short.json'),...require('./legacy-public.json')];
function select(id,system){
 const s=catalog.find(v=>v.id===id&&v.system===system);
 if(!s)throw Error('请选择当前世界的叙事剧本');
 return structuredClone(s);
}
module.exports={catalog,select};
