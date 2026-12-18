import { createPanel, emptyPatternDocument, type PatternDocument } from './pattern-model';
import { closestOnSegment, quadraticPoint, type Vec } from './pattern-geometry';

type Outline = {kind:'polygon';points:string}|{kind:'path';d:string};
type Segment = {x1:number;y1:number;x2:number;y2:number};
export interface Seed {
  scale:number;
  sizes:string[];
  baseSize:string;
  seamAllowanceCm?:number;
  pieces:Array<{
    id:string;name:string;qty:number;outline:Outline;
    grainline?:Segment;notches?:Array<Segment & {type?:'single'|'double'|'triple'}>;
    vertices?:Vec[];foldEdge?:[number,number];
    internalLoops?:Outline[];
    darts?:Array<{d:string}>;
    internals?:Array<{d:string}|({kind:'foldLine'} & Segment)|{kind:'drillHole'; x:number;y:number;r:number}|{kind:'placementMark';x:number;y:number}>;
  }>;
}

const mid=(a:Vec,b:Vec)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});

// MoldAI emits absolute M/L/C/Z. Subdivide until the equivalent quadratic
// control points agree to within 0.02 cm, keeping edge handles editable.
export function outlineGeometry(outline:Outline,scale:number) {
  const points:Vec[]=[];
  const curves:(Vec|null)[]=[];
  function cubic(a:Vec,b:Vec,c:Vec,d:Vec,depth=0) {
    const u={x:(3*b.x-a.x)/2,y:(3*b.y-a.y)/2};
    const v={x:(3*c.x-d.x)/2,y:(3*c.y-d.y)/2};
    if(depth>=8||Math.hypot(u.x-v.x,u.y-v.y)<=0.02){
      curves.push(mid(u,v));points.push(d);return;
    }
    const ab=mid(a,b),bc=mid(b,c),cd=mid(c,d);
    const l=mid(ab,bc),r=mid(bc,cd),center=mid(l,r);
    cubic(a,ab,l,center,depth+1);cubic(center,r,cd,d,depth+1);
  }
  const source=outline.kind==='polygon'?outline.points:outline.d;
  const tokens=source.match(/[MLCZ]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)??[];
  let index=0;
  function point(){
    const x=Number(tokens[index++])/scale,y=Number(tokens[index++])/scale;
    if(!Number.isFinite(x)||!Number.isFinite(y))throw new Error('Invalid contour');
    return {x,y};
  }
  while(index<tokens.length){
    const command=tokens[index];
    if(command==='Z')break;
    if(command==='M'||command==='L'||command==='C')index++;
    if(command==='C')cubic(points[points.length-1],point(),point(),point());
    else {if(points.length)curves.push(null);points.push(point());}
  }
  const first=points[0],last=points[points.length-1];
  if(first&&last&&first.x===last.x&&first.y===last.y)points.pop();
  else curves.push(null);
  return {points,curves};
}

function nearestNotch(p:Vec, points:Vec[], curves:(Vec|null)[]){
  let best={edge:0,t:0,distance:Infinity};
  points.forEach((a,edge)=>{
    const b=points[(edge+1)%points.length],control=curves[edge];
    const n=control?16:1;
    let prev=a;
    for(let i=1;i<=n;i++){
      const next=control?quadraticPoint(a,control,b,i/n):b;
      const hit=closestOnSegment(p,prev,next);
      if(hit.distance<best.distance)best={edge,t:(i-1+hit.t)/n,distance:hit.distance};
      prev=next;
    }
  });
  return {edge:best.edge,t:best.t};
}

export function fromMoldAI(seed:Seed):PatternDocument {
  const doc=emptyPatternDocument();
  const scale=seed.scale;
  doc.sizes=seed.sizes;
  doc.baseSize=Math.max(0,seed.sizes.indexOf(seed.baseSize));
  for(const piece of seed.pieces){
    const {points,curves}=outlineGeometry(piece.outline,scale);
    if(points.length<3)throw new Error('Invalid panel');
    const origin={x:Math.min(...points.map(p=>p.x)),y:Math.min(...points.map(p=>p.y))};
    const local=(p:Vec)=>({x:p.x-origin.x,y:p.y-origin.y});
    const panel=createPanel(piece.name,points.map(local),origin,curves.map(c=>c&&local(c)));
    panel.id='moldai:'+piece.id;
    panel.cutQuantity=piece.qty;
    panel.allowances.fill(seed.seamAllowanceCm ?? 0);
    const grain=piece.grainline;
    if(grain) panel.grainAngle=Math.atan2(grain.x1-grain.x2,grain.y2-grain.y1)*180/Math.PI;
    panel.notches=(piece.notches??[]).map(n=>({
      ...nearestNotch({x:n.x1/scale,y:n.y1/scale},points,curves),
      ...(n.type==='double'?{icon:'fused' as const}:n.type==='triple'?{icon:'triple' as const}:{}),
    }));
    doc.panels.push(panel);
    const addLine=(outline:Outline,closed:boolean)=>{
      const path=outlineGeometry(outline,scale);
      const line=path.points.flatMap((a,i)=>{
        const control=path.curves[i],b=path.points[(i+1)%path.points.length];
        return control?Array.from({length:8},(_,j)=>quadraticPoint(a,control,b,j/8)):[a];
      });
      if(line.length>1)doc.lines.push({id:panel.id+':line:'+doc.lines.length,kind:'line',points:line,closed,smooth:false});
    };
    if(piece.foldEdge&&piece.vertices){
      const [start,end]=piece.foldEdge.map(i=>piece.vertices?.[i]);
      if(start&&end){
        const same=(a:Vec,b:Vec)=>Math.hypot(a.x-b.x/scale,a.y-b.y/scale)<1e-5;
        const edge=points.findIndex((a,i)=>{
          const b=points[(i+1)%points.length];
          return !curves[i]&&((same(a,start)&&same(b,end))||(same(a,end)&&same(b,start)));
        });
        if(edge>=0){panel.foldEdge=edge;panel.allowances[edge]=0;}
        else addLine({kind:'polygon',points:[start.x,start.y,end.x,end.y].join(' ')},false);
      }
    }
    for(const loop of piece.internalLoops??[])addLine(loop,true);
    for(const item of piece.internals??piece.darts??[]){
      if('d' in item) addLine({kind:'path',d:item.d},false);
      else if(item.kind==='foldLine')addLine({kind:'polygon',points:[item.x1,item.y1,item.x2,item.y2].join(' ')},false);
      else {
        const radius=item.kind==='drillHole'?item.r:0.2*scale;
        const circle=Array.from({length:24},(_,i)=>{
          const angle=i*Math.PI/12;
          return [item.x+radius*Math.cos(angle),item.y+radius*Math.sin(angle)].join(',');
        });
        addLine({kind:'polygon',points:circle.join(' ')},true);
      }
    }
  }
  return doc;
}

// Only the imported layer belongs to the generator. New CAD panels, notes and
// construction lines survive a regeneration, including those drawn on a blank sheet.
export function updateDraft(current:PatternDocument,seed:Seed):PatternDocument {
  const incoming=fromMoldAI(seed);
  const manual=(item:{id:string})=>!item.id.startsWith('moldai:');
  const panels=[...incoming.panels,...current.panels.filter(manual)];
  return {
    ...current,
    panels,
    lines:[...incoming.lines,...current.lines.filter(manual)],
    measures:current.measures.map(row=>({...row,refs:row.refs.filter(ref=>panels.some(p=>p.id===ref.panelId && ref.edge<p.points.length))})),
    ...(current.panels.length?{}:{sizes:incoming.sizes,baseSize:incoming.baseSize}),
  };
}
