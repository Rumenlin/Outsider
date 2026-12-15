// Local source preparation contains GM-only fields. Public map pictures do not.
const LOOPBACK=new Set(['127.0.0.1','::1','::ffff:127.0.0.1']);
function privatePrep(relative){const file=relative.replaceAll('\\','/').replace(/^\/+/, '').toLowerCase();return /^assets\/adventures\/[^/]+\.local\.(?:scene\.)?json$/.test(file)||/^docs\/source-map-preview\.(?:html|js)$/.test(file);}
function allowed(relative,remoteAddress,guest=false){return !privatePrep(relative)||!guest&&LOOPBACK.has(remoteAddress);}
module.exports={privatePrep,allowed};
