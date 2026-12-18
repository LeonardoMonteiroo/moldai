import assert from 'node:assert/strict';
import test from 'node:test';
import {fromMoldAI,outlineGeometry,updateDraft,type Seed} from './moldai-import';
import {normalizeDocument} from './pattern-model';

const seed:Seed={scale:4,sizes:['P','M','G'],baseSize:'M',pieces:[]};

test('a blank project is editable with the original size order',()=>{
 const doc=fromMoldAI(seed);
 assert.equal(doc.baseSize,1);
 assert.deepEqual(doc.panels,[]);
 assert.deepEqual(doc.sizes,seed.sizes);
});

test('centimetres, local points, cut quantities and notches survive a save',()=>{
 const doc=fromMoldAI({...seed,pieces:[{
   id:'p1',name:'Frente',qty:2,outline:{kind:'polygon',points:'4,8 44,8 44,48 4,48 4,8'},
   notches:[{x1:14,y1:8,x2:14,y2:10}],
   internals:[{kind:'foldLine',x1:24,y1:8,x2:24,y2:48},{kind:'drillHole',x:12,y:12,r:1}],
 }]});
 const [panel]=normalizeDocument(JSON.parse(JSON.stringify(doc))).panels;
 assert.deepEqual(panel.position,{x:1,y:2});
 assert.equal(panel.cutQuantity,2);
 assert.equal(panel.points.length,4);
 assert.deepEqual(panel.points[2],{x:10,y:10});
 assert.equal(panel.notches[0].edge,0);
 assert.equal(panel.notches[0].t,0.25);
 assert.deepEqual(doc.lines[0].points,[{x:6,y:2},{x:6,y:12}]);
 assert.equal(doc.lines[1].closed,true);
});

test('cubic contour becomes editable arcs without losing the apex',()=>{
 const {points,curves}=outlineGeometry({kind:'path',d:'M0 0 C0 40 40 40 40 0 Z'},4);
 assert.equal(points.length,curves.length);
 assert.deepEqual(points[(points.length-1)/2],{x:5,y:7.5});
 assert.equal(curves.at(-1),null);
 assert.ok(curves.slice(0,-1).every(Boolean));
});

test('copies seam allowance and double marks without treating a whole panel center line as a cut edge',()=>{
 const outline={kind:'polygon' as const,points:'20,0 40,0 40,80 20,80 0,80 0,0'};
 const vertices=[{x:20,y:0},{x:40,y:0},{x:40,y:80},{x:20,y:80},{x:0,y:80},{x:0,y:0}];
 const source={id:'front',name:'Frente',qty:1,outline,vertices,notches:[{type:'double' as const,x1:40,y1:20,x2:38,y2:20}]};
 const doc=fromMoldAI({...seed,seamAllowanceCm:1,pieces:[{...source,foldEdge:[0,3]},{...source,id:'fold',foldEdge:[1,2]}]});
 assert.equal(doc.panels[0].foldEdge,null);
 assert.ok(doc.panels[0].allowances.every(value=>value===1));
 assert.deepEqual(doc.lines[0].points,[{x:5,y:0},{x:5,y:20}]);
 assert.equal(doc.panels[0].notches[0].icon,'fused');
 assert.equal(doc.panels[1].foldEdge,1);
 assert.equal(doc.panels[1].allowances[1],0);
});

test('AI edits replace imported geometry and keep manual CAD additions',()=>{
 const old:Seed={...seed,pieces:[{id:'sleeve',name:'Manga',qty:2,outline:{kind:'polygon',points:'0,0 4,0 4,4 0,4'}}]};
 const current=fromMoldAI(old);
 current.panels.push({...current.panels[0],id:'manual'});
 current.lines.push({id:'sketch',kind:'line',closed:false,smooth:false,points:[{x:0,y:0},{x:4,y:4}]});
 const next=updateDraft(current,{...seed,pieces:[{...old.pieces[0],outline:{kind:'polygon',points:'0,0 4,0 4,8 0,8'}}]});
 assert.deepEqual(next.panels.map(p=>p.id),['moldai:sleeve','manual']);
 assert.deepEqual(next.panels.map(p=>p.points[2].y),[2,1]);
 assert.deepEqual(next.lines,current.lines);
 assert.equal(current.panels[0].points[2].y,1);
});
