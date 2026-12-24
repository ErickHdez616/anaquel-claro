'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {rows,compare,result}=require('../docs/handout/cash.js');
test('Five guided decisions and a handoff',()=>{
 const expected=[[9600,5500,'S'],[10500,18000,'N'],[4600,4450,'S'],[6600,7000,'N'],[7000,7000,'both'],[null,6100,'ask']];
 rows.forEach((_,i)=>{
  const r=result(i);
  assert.deepEqual([r.N.total,r.S.total,r.choice],expected[i]);
 });
});
test('The cheaper unit can require more cash',()=>{
 assert.equal(result(0).N.extra,7);
 assert.equal(result(0).S.extra,0);
 assert.equal(result(2).N.packs,4);
 assert.equal(result(3).N.packs,2);
 assert.equal(result(4).N.extra,5);
 assert.equal(result(4).S.extra,0);
});
test('An unknown fee is different from a confirmed zero',()=>{
 assert.equal(result(5).N.goods,4800);
 assert.equal(result(5,null).N.total,null);
 assert.equal(result(5,0).N.total,4800);
 assert.equal(result(5,0).choice,'N');
});
test('The break-even fee is thirteen pesos',()=>{
 for(let c=0;c<=5000;c++) {
   const r=result(5,c);
   assert.equal(r.N.total,4800+c);
   assert.equal(r.choice,c<1300?'N':c>1300?'S':'both');
 }
});
test('Compare pack counts against a search for the first possible purchase',()=>{
 let n=0;
 for(let q=1;q<=100;q++)for(let p=1;p<=15;p++)for(let m=1;m<=6;m++) {
   let k=m;
   while(k*p<q)k++;
   assert.deepEqual(compare(q,[p,m,1875,640]),{packs:k,extra:p*k-q,goods:k*1875,total:k*1875+640});
   n++;
 }
 assert.equal(n,9000);
});
test('Reject invalid or missing terms',()=>{
 for(const fee of [-1,1.5,'0',1000001,NaN,false])assert.throws(()=>result(5,fee));
 assert.throws(()=>compare(0,[5,1,9,0]));
 for(const x of [[1,1,2],[1,1,2,undefined],[1,0,8,1],[,1,8,1],[1,1,0,1]])assert.throws(()=>compare(4,x));
});
