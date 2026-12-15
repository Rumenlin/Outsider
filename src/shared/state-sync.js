(function(root){const keys=['system','chars','activeCharId','messages','logs','map','gmNotes','gmTheme','gmTone','sceneName','isGM','round','gmOutput','lastRoll','autoCheck','dndDC','playMode','sessionDifficulty','resetAt'];
function pack(state){const out={};for(const k of keys)if(k!=='logs'&&state[k]!=null)out[k]=state[k];out.hostInventory={revision:state.hostInventory?.revision||0};out.dndCombat={revision:state.dndCombat?.revision||0};out.terrainRevision=state.terrainRevision??state.map.terrain?.revision??0;return out;}
function operationId(){
 const crypto=root.crypto;
 if(crypto.randomUUID)return crypto.randomUUID();
 return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
}
const api={keys,pack,operationId};if(typeof module!=='undefined')module.exports=api;else root.StateSync=api;})(typeof window!=='undefined'?window:globalThis);
