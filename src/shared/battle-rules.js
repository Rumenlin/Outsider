(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../../rules-engine'),n=>require('node:crypto').randomInt(1,n+1));else root.BattleRules=factory(root.RulesEngine,n=>Math.floor(Math.random()*n)+1);})(typeof window==='undefined'?globalThis:window,function(rules,die){
'use strict';

function number(v,lo=0,hi=999){
 if(!Number.isInteger(v)||v<lo||v>hi)throw Error('请核对数值范围 '+lo+' 至 '+hi);
 return v;
}
function check(skill,bonus,roll=die){
 const units=roll(10)-1;
 const tens=Array.from({length:1+Math.min(2,Math.abs(bonus))},()=>10*(roll(10)-1));
 const {d}=rules.percentile(units,tens,bonus>0?'bonus':'penalty');
 const rank=d===1?4:d===100||skill<50&&d>=96?-1:d<=skill/5?3:d<=skill/2?2:d<=skill?1:0;
 return {rank,d,label:d+' · '+['大失败','失败','普通成功','困难成功','极难成功','大成功'][rank+1]};
}
function outcome(a,b,defense){
 if(a>0&&(a>b||a===b&&defense!=='dodge'))return 'hit';
 if(b>0)return defense==='fight'?'counter':'avoid';
 return 'miss';
}
function sortOrder(entries,dnd,roll=die){
 if(dnd&&entries.some(e=>e.initiativeGroup)){
  const cohorts=new Map();for(const [i,e] of entries.entries()){const key=e.initiativeGroup?e.initiativeGroup+':'+e.base:'individual:'+i;if(!cohorts.has(key))cohorts.set(key,[]);cohorts.get(key).push(e);}
  const representatives=[...cohorts.values()].map(members=>({...members[0],initiativeGroup:'',members}));
  return sortOrder(representatives,true,roll).flatMap(e=>e.members.map(m=>({...m,...(e.tieRolls?{tieRolls:[...e.tieRolls]}:{})})));
 }

 const groups=new Map();
 for(const e of entries){
  const score=e.base+(!dnd&&e.ready?50:0);
  if(!groups.has(score))groups.set(score,[]);
  groups.get(score).push(e);
 }
 const result=[];
 for(const score of [...groups.keys()].sort((x,y)=>y-x)){
  const group=groups.get(score);
  if(!dnd)group.sort((x,y)=>y.skill-x.skill||y.tie-x.tie);
  else if(group.length>1){
   for(const e of group)e.tieRolls=[];
   let tied=[group];
   for(let attempt=0;tied.length&&attempt<32;attempt++){
    const next=[];
    for(const g of tied){
     const bins=new Map();
     for(const e of g){
      const n=roll(20);e.tieRolls.push(n);
      if(!bins.has(n))bins.set(n,[]);
      bins.get(n).push(e);
     }
     next.push(...[...bins.values()].filter(x=>x.length>1));
    }
    tied=next;
   }
   if(tied.length)throw Error('先攻同点，请重新确认');
   group.sort((x,y)=>{for(let i=0;i<x.tieRolls.length;i++)if(x.tieRolls[i]!==y.tieRolls[i])return y.tieRolls[i]-x.tieRolls[i];return 0});
  }
  result.push(...group);
 }
 return result;
}
function injury(c,amount,dnd,critical,roll=die){
 number(amount,1,9999);
 const max=number(c.hpMax,1,9999),hp=number(c.hp,0,9999);
 c.hp=Math.max(0,hp-amount);
 if(dnd){
  if(c.hp)return '';
  const s=c.deathSaves||={successes:0,failures:0};
  if(amount-hp>=max)s.dead=true;
  else if(!hp){
   s.stable=false;s.failures=Math.min(3,(s.failures||0)+(critical?2:1));
   if(s.failures===3)s.dead=true;
  }
  return s.dead?'死亡':'失去意识，回合开始时进行死亡豁免';
 }
 if(amount>=max){c.majorWound=true;return '死亡'}
 if(amount*2>=max)c.majorWound=true;
 if(!c.hp)return c.majorWound?'昏迷、濒死，下一轮起检查体质':'昏迷';
 if(amount*2>=max){
  const con=check(number(c.con),0,roll);
  return '重伤、倒地，体质 '+con.label+(con.rank>0?'，保持清醒':'，昏迷');
 }
 return '';
}
return {number,check,outcome,sortOrder,injury,die};

});
