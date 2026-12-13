const test=require('node:test'),a=require('node:assert/strict'),{serverInfo,publicBase}=require('../server/invite');
test('本机仅列局域网邀请，外部请求不返回网卡列表',()=>{
 const interfaces={wifi:[{family:'IPv4',address:'192.168.1.20'},{family:'IPv4',address:'203.0.113.2'}]};
 const req={socket:{remoteAddress:'127.0.0.1'},headers:{host:'127.0.0.1:8787'}};
 a.deepEqual(serverInfo(req,8787,interfaces).addresses,['http://192.168.1.20:8787/']);
 a.deepEqual(serverInfo(req,8787,interfaces,'https://game.example.org').addresses,[]);
 req.headers['x-forwarded-for']='192.0.2.3';a.deepEqual(serverInfo(req,8787,interfaces).addresses,[]);
 req.socket.remoteAddress='192.168.1.4';req.headers={host:'192.168.1.20:8787'};
 a.deepEqual(serverInfo(req,8787,interfaces).addresses,[]);
 a.equal(publicBase('https://game.example.org'),'https://game.example.org/');
 for(const url of ['https://game.example.org/?test=1','https://game.example.org/private','https://user@game.example.org','http://game.example.org'])a.equal(publicBase(url),'');
});
