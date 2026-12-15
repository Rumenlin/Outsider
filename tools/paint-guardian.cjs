const {PNG}=require('pngjs'),fs=require('fs');
const img=new PNG({width:136,height:128});
const colors=['191d26','293038','41484c','596162','747d79','939a8c','b3b4a0','d8cfad','414b30','64733d','92964d','b7ae64','93774c','d7b96e'];
let seed=75;
const rand=()=>((seed=seed*16807%2147483647)/2147483647);
function dot(x,y,k,a=255){
 const rgb=parseInt(colors[k],16);
 for(let i=0;i<2;i++)for(let j=0;j<2;j++)img.data.writeUInt32BE(rgb*256+a,((2*y+j)*136+2*x+i)*4);
}
function poly(k,...v){
 for(let y=0;y<64;y++){
 const cuts=[];
 for(let i=0,j=v.length-2;i<v.length;j=i,i+=2){
 const [x1,y1,x2,y2]=[v[i],v[i+1],v[j],v[j+1]];
 if((y1>y)!=(y2>y))cuts.push(x1+(x2-x1)*(y-y1)/(y2-y1));
 }
 cuts.sort((a,b)=>a-b);
 for(let i=0;i<cuts.length;i+=2)for(let x=Math.round(cuts[i]);x<Math.round(cuts[i+1]);x++)
 dot(x,y,k>=2&&k<=6&&rand()<.13?k+(rand()<.53?-1:1):k);
 }
}
function pair(k,...v){poly(k,...v);poly(k>=3?k-1:k,...v.map((n,i)=>i%2?n:68-n))}
for(let y=45;y<64;y++)for(let x=3;x<66;x++)if(((x-35)/30)**2+((y-54)/9)**2<1)dot(x,y,0,125);
function step(y,w,h){
 const l=34-w,r=34+w;
 poly(0,l,y+3,l+6,y,r-6,y,r,y+3,r,y+h-2,r-6,y+h,l+6,y+h,l,y+h-2);
 poly(3,l+1,y+3,r-1,y+3,r-1,y+h-3,r-6,y+h-1,l+6,y+h-1,l+1,y+h-3);
 poly(5,l+1,y+3,l+6,y,r-6,y,r-1,y+3,r-6,y+5,l+6,y+5);
 poly(6,l+1,y+3,l+6,y+4,41,y+4,41,y+5,l+6,y+5);
 poly(2,r-6,y+5,r-1,y+3,r-1,y+h-3,r-6,y+h-1);
}
step(51,24,11);step(47,20,10);step(43,22,9);
poly(1,22,52,46,52,44,56,24,56);
for(let x of [26,30,34,38,42])poly(5,x-1,53,x+1,53,x,56);
// Heavy mantle and carved folds
pair(0,34,10,25,10,16,15,13,22,16,27,13,43,11,47,22,49,34,48);
pair(3,33,13,18,18,17,32,14,46,27,46,34,39);
pair(5,20,25,18,41,15,45,19,45,23,32);
pair(1,23,25,20,45,25,43,30,29);
pair(6,34,22,26,26,23,45,30,47,34,43);
pair(3,33,30,28,36,26,45,30,43);
pair(1,34,31,31,47,34,46);
pair(0,33,46,29,43,24,45,23,49,33,49);
pair(4,32,46,28,44,25,46,25,48,32,48);
// Hood, deep visor and cheek plates
pair(0,34,1,28,3,24,8,22,15,27,21,34,24);
pair(5,34,2,29,4,25,9,24,14,28,19,34,22);
pair(7,34,2,29,4,25,9,25,11,30,6,34,4);
pair(3,34,5,28,9,26,16,31,19,34,18);
pair(0,34,7,29,10,28,14,31,19,34,20);
pair(4,34,8,30,10,30,12,34,11);
pair(5,34,13,30,14,32,17,34,19);
poly(7,33,9,35,9,34,16);
pair(6,34,5,27,10,25,16,28,13,29,10,34,7);
// Layered pauldrons and arms
pair(1,24,12,16,15,13,22,18,25,24,23,29,18);
pair(5,23,13,17,16,14,21,21,22,27,18);
pair(7,23,13,17,16,15,20,20,17,24,16);
pair(3,22,17,18,20,22,20,26,18);
pair(0,16,23,18,30,26,36,34,31,34,25,25,26,22,22);
pair(5,17,24,20,29,26,33,32,29,31,26,24,27,22,23);
pair(7,19,24,21,28,26,30,24,27,22,24);
pair(2,25,27,28,32,30,31,27,26);
pair(4,26,19,34,23,34,27,28,24);
// Sun medallion held in both hands
poly(1,34,20,40,26,34,35,28,26);
poly(12,34,21,39,26,34,33,29,26);
poly(13,34,21,34,32,30,26);
poly(2,34,23,37,26,34,30,31,26);
poly(7,34,24,35,26,34,28,33,26);
pair(6,28,28,31,28,34,31,32,33,29,32);
for(const [x,y,w] of [[18,16,6],[14,20,4],[39,6,3],[13,46,10],[44,47,9],[18,52,6],[11,56,9],[45,57,7],[42,41,4],[28,44,3]]){
 for(let i=0;i<w;i++)for(let j=0;j<1+rand()*4;j++)dot(x+i,y+j,j===0?10:rand()<.5?8:9);
}
const png=PNG.sync.write(img);
fs.writeFileSync('assets/modules/pixel/statue.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 136 128"><title>守卫雕像</title><image width="136" height="128" style="image-rendering:pixelated" href="data:image/png;base64,'+png.toString('base64')+'"/></svg>');
fs.writeFileSync('work/guardian.png',png);
