const assert=require('node:assert/strict'),Flow=require('../narrative-flow'),Rules=require('../rules-engine');
// Adapted interaction patterns from Critical Role C2E1, not a full episode simulation.
const chars=[{id:'bea',ownerUid:'p1',system:'dnd'},{id:'jes',ownerUid:'p2',system:'dnd'}];const src='tavern',messages=[];
function replay(id,cid,skill,type,total,modifier=0){const q={id,type:'chat',role:'gm',data:{narrative:{kind:'request',cid,skill,checkType:type,difficulty:'normal',dc:15,modifier,reason:'核查当前行动，失败后主持人说明后果',src}}};assert.equal(Flow.authorize([q],messages,chars,'gm','gm',src).length,1);messages.push(q);return q;}
const first=replay('perception-1','bea','察觉','check',19),second=replay('perception-2','jes','察觉','check',22);
assert(Flow.open(messages));
function settle(q,total){const c=chars.find(c=>c.id===q.data.narrative.cid),n=q.data.narrative;const r={id:q.id+'-roll',type:'rolldnd',data:{skill:n.skill+(n.checkType==='save'?' 豁免':''),save:n.checkType==='save',dnd:{dc:15,total,mode:n.modifier>0?'优势':'',attack:false},narrative:{kind:'roll',cid:c.id,requestId:q.id}}};assert.equal(Flow.authorize([r],messages,chars,'player',c.ownerUid,src).length,1);messages.push(r);const result={id:q.id+'-result',type:'chat',role:'gm',text:'主持人根据检定披露信息或说明后果',data:{narrative:{kind:'result',requestId:q.id}}};assert.equal(Flow.authorize([result],messages,chars,'gm','gm',src).length,1);messages.push(result);assert.equal(Flow.state(messages,q.id),'resolved');}
settle(second,22);assert(Flow.open(messages));settle(first,19);assert(!Flow.open(messages));
settle(replay('insight','bea','洞悉','check',13),13);
settle(replay('constitution','jes','体质','save',12),12);
settle(replay('investigation','bea','调查','check',12,1),12);
assert.equal(Rules.d20([5,9],3,15,{adv:true}).total,12);
assert.equal(Flow.command({skill:'调查',checkType:'check',dc:15,modifier:1},'dnd'),'/check 调查 dc15 adv');
console.log('Actual-play patterns: two independent perception checks, insight, Constitution save and advantage investigation passed. DC15 is a test parameter; source does not disclose its DC. No combat/spell replay claimed.');
