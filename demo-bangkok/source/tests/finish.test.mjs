import test from 'node:test';
import assert from 'node:assert/strict';
import {labelStride} from '../src/ruler.js';
import {daylight} from '../src/sun.js';
import {railOpacity,fadeRails,Ribbon} from '../src/ribbon.js';
import {Mesh,MeshStandardMaterial} from 'three';

test('rails fade by projected cross-track width and keep opposite edges distinct',()=>{
  const steel=new Mesh(new Ribbon().add([[0,0,0],[1,0,0],[1,1,0]],-.001,.001).geometry(),new MeshStandardMaterial());
  fadeRails(steel);
  assert.deepEqual([...steel.geometry.attributes.railSide.array],[0,1,0,1,0,1]);
  assert.equal(steel.material.depthWrite,false);
  assert.equal(railOpacity(.7),0);
  assert.equal(railOpacity(1.5),0);
  assert.ok(Math.abs(railOpacity(1.9)-.5)<1e-6);
  assert.equal(railOpacity(3),1);
});

test('sun holds through golden hour then fades continuously below horizon',()=>{
  const strength=angle=>daylight(angle).sun;
  assert.equal(strength(14),1);
  assert.ok(strength(6)>strength(2)&&strength(6)<1);
  assert.ok(strength(2)>.5);
  assert.ok(strength(0)>0&&strength(0)<.2);
  assert.equal(strength(-1),0);
  for(let step=-700;step<1500;step++){
    const before=daylight(step/100),after=daylight((step+1)/100);
    assert.ok(before.sun<=after.sun);
    for(const key of Object.keys(before))assert.ok(Math.abs(before[key]-after[key])<.0027);
  }
});

test('clock labels stay on ticks, at least 8px apart at all widths 320–1600',()=>{
  for(let width=320;width<=1600;width++)for(const labelWidth of [33.5,35,38,42]){
    const span=width-46,stride=labelStride(span,labelWidth);
    let previous=-8;
    for(let index=0;index<8;index+=stride){
      const tick=23+Math.round(span*index/8);
      assert.ok(tick-labelWidth/2-previous>=8,`width ${width}`);
      previous=tick+labelWidth/2;
      assert.ok(previous<=width);
    }
  }
});
