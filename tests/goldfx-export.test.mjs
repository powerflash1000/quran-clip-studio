import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source = await readFile(new URL('../js/goldfx.js',import.meta.url),'utf8');
function scene(width,height) {
  const copies=[], texts=[], shine=[];
  class Canvas {
    constructor(w,h){this.width=w;this.height=h;this.canvas=this;this.shadowColor='rgba(0, 0, 0, 0)';}
    getContext(){return this;}
    getTransform(){return {a:1,b:0,c:0,d:1,e:0,f:0,transformPoint:p=>p};}
    measureText(){return {width:1400};}
    fillText(t){texts.push(t);}
    drawImage(src,...args){if(this===main) copies.push([src.width,...args]);}
    createLinearGradient(x){if(this.globalCompositeOperation==='source-in')shine.push(x);return {addColorStop(){}};}
    createRadialGradient(){return {addColorStop(){}};}
    save(){} restore(){} setTransform(){} clearRect(){} fillRect(){} strokeText(){} beginPath(){} rect(){} clip(){} moveTo(){} lineTo(){} stroke(){}
  }
  const main=new Canvas(width,height);
  const draw=vm.runInNewContext(source.replace(/^export /gm,'')+'\ndrawGoldWrite',{OffscreenCanvas:Canvas});
  return {texts,shine,render(age,mode='smoke',palette='gold'){
    copies.length=0;
    draw(main,['نص تجريبي'],width/2,height/2-100,120,1.5,{start:0,end:10,age,wordTimes:[1,5]},s=>s+'px Amiri',2,mode,{palette});
    return copies.slice();
  }};
}
for(const [w,h] of [[3840,2160],[2160,3840]]) test(`gold ${w}x${h} bounds, timing and cache`,()=>{
  const s=scene(w,h);
  const before=s.render(0.9);
  assert.ok(before.every(c=>c[0]===w/2));
  const frame=s.render(4);
  const fx=frame.filter(c=>c[0]===w/2);
  assert.equal(fx.length,2);
  for(const [,x,y,bw,bh,dx,dy,dw,dh] of fx){
    assert.ok(x>=0 && y>=0 && x+bw<=w/2 && y+bh<=h/2);
    assert.deepEqual([dx,dy,dw,dh],[2*x,2*y,2*bw,2*bh]);
    assert.ok(dw*dh<w*h);
  }
  assert.ok(frame.some(c=>c[0]===w));
  assert.notDeepEqual(s.render(4.4),frame);
  assert.deepEqual(s.render(4),frame);
  assert.deepEqual(s.texts,['نص تجريبي']);
  assert.ok(s.render(13).every(c=>c[0]===w));
  s.render(13.2);
  assert.equal(s.shine.length,2);assert.notEqual(s.shine[0],s.shine[1]);
  s.render(4,'light','emeraldGold');assert.equal(s.texts.length,2);
});
