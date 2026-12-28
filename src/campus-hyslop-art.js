// Photo-referenced *interpretation* of the end-wall art. The glyphs are
// invented abstract shapes, not a transcription of an inscription or a
// claim about authorship. The grouping and angular composition follow the
// available exterior photographs rather than a uniform wallpaper pattern.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const oval=(a,b,from=0,to=2*Math.PI,n=12)=>Array.from({length:n+1},(_,i)=>{const t=from+(to-from)*i/n;return [a*Math.cos(t),b*Math.sin(t)];});
const forms=[
  [{path:oval(.33,.42),closed:true}],
  [{path:oval(.34,.43,Math.PI*.30,Math.PI*1.75)}],
  [{path:[[-.34,.36],[-.34,-.16],[-.21,-.36],[.06,-.41],[.31,-.23],[.33,.34]]}],
  [{path:[[-.32,-.38],[-.32,.22],[-.15,.42],[.11,.40],[.32,.18],[.32,-.36]]}],
  [{path:oval(.30,.40),closed:true},{path:[[-.18,-.42],[.18,.42]]}],
  [{path:[[-.28,.40],[.27,.40],[.31,.13],[-.22,-.04],[-.31,-.25],[-.13,-.42],[.26,-.36]]}],
  [{path:oval(.31,.23,Math.PI*.1,Math.PI*1.86).map(([x,y])=>[x,y+.19])},
   {path:oval(.31,.23,Math.PI*.95,Math.PI*2.8).map(([x,y])=>[x,y-.19])}],
  [{path:[[-.32,-.36],[-.32,.18],[-.19,.40],[.09,.38],[.28,.17]]},{path:[[.30,-.35],[.11,-.40],[-.08,-.26],[-.06,.01]]}]
];
export function makeReliefGlyphGeometry(kind){
  const paths=forms[kind%forms.length].map(({path,closed=false})=>{
    const pts=path.map(([x,y])=>new THREE.Vector3(x,y,0));
    if(closed)pts.pop();
    const curve=new THREE.CatmullRomCurve3(pts,closed,'centripetal');
    return new THREE.TubeGeometry(curve,Math.max(8,pts.length*2),.073,6,closed);
  });
  const geo=mergeGeometries(paths);paths.forEach(p=>p.dispose());return geo;
}
// Normalised façade coordinates: x across the raised panel, y bottom to top.
// Uneven clusters and gaps are based on the documented panel composition;
// individual glyph ordering and stroke dimensions are deliberately schematic.
export const reliefBlocks=[
  {x:.17,y:.89,w:.66,h:.045,cols:10,rows:1},
  {x:.08,y:.65,w:.40,h:.19,cols:6,rows:6},
  {x:.56,y:.63,w:.35,h:.20,cols:5,rows:6},
  {x:.10,y:.51,w:.80,h:.11,cols:13,rows:3},
  {x:.06,y:.30,w:.86,h:.17,cols:13,rows:5},
  {x:.22,y:.16,w:.68,h:.10,cols:10,rows:3},
  {x:.52,y:.065,w:.36,h:.068,cols:6,rows:2}
];
export const reliefLinework=[
  [[.15,.85],[.37,.69],[.57,.87],[.79,.77]],
  [[.18,.68],[.38,.56],[.77,.65]],
  [[.78,.55],[.54,.42],[.28,.46],[.10,.37]],
  [[.19,.32],[.38,.40],[.57,.29],[.81,.35]],
  [[.40,.17],[.54,.27],[.73,.13]],
];
export function artworkGlyphs(){
  const items=[];
  for(let i=0;i<reliefBlocks.length;i++){
    const b=reliefBlocks[i];
    for(let row=0;row<b.rows;row++)for(let col=0;col<b.cols;col++){
      if((row*17+col*11+i*5)%37===0)continue;
      items.push({x:b.x+b.w*(col+.5)/b.cols,y:b.y+b.h*(row+.5)/b.rows,
        w:b.w/b.cols*.83,h:b.h/b.rows*.82,kind:(col*7+row*3+i*5)%forms.length,
        tint:.81+((col*31+row*17+i*7)%17)/17*.17});
    }
  }
  return items;
}
