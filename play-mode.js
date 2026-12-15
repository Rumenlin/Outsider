(function(root){
 const modes={narrative:{label:'跑团桌面',home:'table',automatic:false}};
 function normalize(value){return 'narrative';}
 function get(state){return 'narrative';}
 function protectMap(state,previous,role,mode){return role!=='gm'&&normalize(mode)==='narrative'?previous:state;}
 function isFieldAction(action,role){return /^(object|bag|lamp|searchAt|story|ask|magic):/.test(action)||['door','search','track','listen','push','observe'].includes(action)||action==='portal'&&role!=='gm';}
 function rejectField(state,action,role){return get(state)==='narrative'&&isFieldAction(action,role);}
 function terrain(mode){return normalize(mode)==='narrative'?'line':'pixel';}
 function narrativeTokens(tokens,role){return tokens.filter(t=>t.kind!=='npc'||role==='gm'||t.presented===true);}
 const api={modes,normalize,get,protectMap,isFieldAction,rejectField,terrain,narrativeTokens};if(typeof module!=='undefined')module.exports=api;else root.PlayMode=api;
})(typeof window!=='undefined'?window:globalThis);
