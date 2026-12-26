/* Independent cash comparison, after the shortage and lead time are known.
   The worksheet defines six records and two supplier codes. */
(function(scope){
  'use strict';
  const rows=[
    ['Tarjetas','Cards',5,[12,1,9600,0],[5,1,5000,500]],
    ['Libretas','Notebooks',6,[6,1,10500,0],[5,1,8500,1000]],
    ['Sobres','Envelopes',9,[3,4,1150,0],[10,1,4250,200]],
    ['Plumas','Pens',8,[4,1,2700,1200],[9,1,7000,0]],
    ['Hojas','Sheets',15,[10,1,3500,0],[5,1,2100,700]],
    ['Etiquetas','Labels',7,[8,1,4800,null],[4,1,2750,600]]
  ];
  function compare(need,offer){
    if(!Number.isInteger(need)||need<1||need>10000) throw RangeError('need');
    if(!Array.isArray(offer)||offer.length!==4)throw TypeError('offer');
    const [pack,min,cents,ship]=offer;
    if(![pack,min,cents].every(n=>Number.isInteger(n)&&n>=1&&n<=1000000))throw RangeError('terms');
    if(ship!==null&&(!Number.isInteger(ship)||ship<0||ship>1000000))throw RangeError('freight');
    const packs=Math.max(min,Math.ceil(need/pack));
    const goods=packs*cents;
    return {packs,extra:pack*packs-need,goods,total:ship===null?null:goods+ship};
  }
  function result(i,freight=null){
    if(!Number.isInteger(i)||i<0||i>=rows.length)throw RangeError('item');
    const [,,n,x,y]=rows[i];
    const N=compare(n,i===5?[...x.slice(0,3),freight]:x),S=compare(n,y);
    const choice=N.total===null||S.total===null?'ask':N.total===S.total?'both':N.total<S.total?'N':'S';
    return {N,S,choice};
  }
  const api={rows,compare,result};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else scope.SixItems=api;
})(typeof window==='undefined'?{}:window);
