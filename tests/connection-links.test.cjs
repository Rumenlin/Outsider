const test=require('node:test'),a=require('node:assert/strict'),links=require('../src/shared/connection-links');
test('连接地址只带房间号和规则体系',()=>{
 const u=links.destination('https://play.example.org/index.html?room=abcd1234&system=dnd&foo=other','','http://localhost:8787');
 a.equal(u.href,'https://play.example.org/index.html?room=ABCD1234&system=dnd');
 a.equal(links.destination('ABCD1234','100.100.3.9','http://local').origin,'http://100.100.3.9:8787');
 a.equal(links.createAt('game.example.org','dnd').href,'https://game.example.org/home.html?create=dnd');
 for(const s of ['file:///test','https://user@example.org','https://example.org/path','//example.org','javascript:bad'])a.throws(()=>links.endpoint(s));
});
test('虚拟网卡只在本机列出，不替换普通局域网邀请',()=>{
 const req={socket:{remoteAddress:'127.0.0.1'},headers:{host:'localhost:8787'}};
 const list={vpn:[{family:'IPv4',address:'100.100.3.9'}]};
 const info=require('../server/invite').serverInfo;
 a.deepEqual(info(req,8787,list).overlay,['http://100.100.3.9:8787/']);
 a.deepEqual(info(req,8787,list).addresses,[]);
 req.socket.remoteAddress='192.168.1.4';a.deepEqual(info(req,8787,list).overlay,[]);
});
