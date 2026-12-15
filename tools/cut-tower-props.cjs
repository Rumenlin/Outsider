// Cut transparent pieces from the approved tower. Coordinates are in half-size source pixels.
// Art attribution and noncommercial share terms: assets/style/fantasy/README.md.
const fs=require('node:fs'),{PNG}=require('pngjs');
const dir='assets/style/fantasy/',src=PNG.sync.read(fs.readFileSync(dir+'tower-approved.png'));
function cut(name,points){
 const xs=points.map(p=>2*p[0]),ys=points.map(p=>2*p[1]),left=Math.min(...xs),top=Math.min(...ys);
 const dst=new PNG({width:Math.max(...xs)-left,height:Math.max(...ys)-top});
 for(let y=top;y<top+dst.height;y++)for(let x=left;x<left+dst.width;x++){
  let inside=false;
  for(let i=0,j=xs.length-1;i<xs.length;j=i++)if((ys[i]>y)!==(ys[j]>y)&&x<(xs[j]-xs[i])*(y-ys[i])/(ys[j]-ys[i])+xs[i])inside=!inside;
  if(inside){const k=4*(y*src.width+x);src.data.copy(dst.data,4*((y-top)*dst.width+x-left),k,k+4);}
 }
 fs.writeFileSync(dir+'tower-'+name+'.png',PNG.sync.write(dst));
}
cut('window',[[39,95],[39,86],[42,84],[42,53],[46,46],[61,33],[76,45],[82,54],[82,85],[85,87],[85,95]]);
cut('banner',[[110,33],[160,33],[160,41],[152,41],[152,103],[143,99],[136,105],[129,99],[118,104],[118,40],[110,40]]);
cut('torch',[[231,50],[236,53],[238,63],[239,48],[244,41],[249,49],[250,61],[254,54],[257,52],[256,66],[250,70],[247,78],[241,78],[237,70],[231,67]]);
cut('cap',[[1,1],[24,1],[24,24],[1,24]]);
cut('carpet',[[300,47],[468,47],[468,133],[300,133]]);
