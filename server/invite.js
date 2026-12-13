'use strict';
function publicBase(value){
 if(!value)return '';
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/')return '';
  return u.origin+'/';
 }catch{return ''}
}
function serverInfo(req,port,interfaces,configured){
 const publicUrl=publicBase(configured);
 const local=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
  && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host||'')
  && !req.headers.forwarded&&!req.headers['x-forwarded-for']&&!req.headers['x-forwarded-host'];
 const addresses=local&&!publicUrl?Object.values(interfaces).flat().filter(v=>v&&v.family==='IPv4'&&!v.internal&&
  /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(v.address)).map(v=>'http://'+v.address+':'+port+'/'):[];
 const overlay=local&&!publicUrl?Object.values(interfaces).flat().filter(v=>v&&v.family==='IPv4'&&!v.internal&&/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(v.address)).map(v=>'http://'+v.address+':'+port+'/'):[];
 return {overlay:[...new Set(overlay)],app:'outsider',addresses:[...new Set(addresses)],publicUrl};
}
module.exports={serverInfo,publicBase};
