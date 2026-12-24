/* Reproducible exercise data. No live feed and no account required. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.AnaquelExample = factory();
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";
  const options = Object.freeze({cut:"2026-12-01",budget:1800000,review:7});
  const parts = [
    ["Papel de regalo","Wrapping paper"],["Bolsa chica","Small bag"],["Etiqueta","Label"],
    ["Tarjeta","Card"],["Sobre","Envelope"],["Listón","Ribbon"],["Llavero","Key ring"],
    ["Separador","Bookmark"],["Cuaderno","Notebook"],["Sello","Stamp"],
    ["Taza","Mug"],["Postal","Postcard"],["Estuche","Case"],["Portarretrato","Frame"],
    ["Maceta","Planter"],["Vela","Candle"]
  ];
  function make(n=1248) {
    if (!Number.isInteger(n) || n<8 || n>9999) throw new RangeError("8..9999");
    let seed = 271828;
    const rand = m=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return Math.floor(seed/4294967296*m); };
    const stock=[], offers=[], english={};
    function add(sku,es,en,on_hand,reserved,sold_28,days_in_stock=28,inbound=0,arrival=null){
      stock.push({sku,item:es,on_hand,reserved,sold_28,days_in_stock,inbound,arrival});
      english[sku]=en;
    }
    function quote(sku,vendor,pack,cents,freight,lead,min=1,expired=false) {
      offers.push({sku,vendor,pack,min_packs:min,pack_cents:cents,freight_cents:freight,lead,
        valid_from:"2026-11-01",valid_to:expired?"2026-11-30":"2026-12-31"});
    }
    add("A001","Tarjeta ilustrada","Illustrated card",9,1,28);
    quote("A001","N",12,9600,0,2);
    quote("A001","S",5,5000,500,3);
    add("A002","Libreta de bolsillo","Pocket notebook",5,2,14,28,5,5);
    add("A003","Vela de viaje","Travel candle",4,1,24,12);
    add("A004","Bolsa de papel","Paper bag",4,1,56,28,26,8);
    add("A005","Estuche azul","Blue pencil case",6,2,24);
    add("A006","Sobre de color","Colored envelope",8,1,28,28,5,null);
    add("A007","Sello de madera","Wooden stamp",6,0,22);
    add("A008","Llavero de tela","Fabric key ring",3,4,5);
    for (let i=2;i<=8;i++) {
      const sku="A00"+i;
      quote(sku,"N",6,6400,200,2,1,i===5);
      quote(sku,"S",10,9100,400,i===5?7:4);
    }
    for (let i=9;i<=n;i++) {
      const sku="R"+String(i).padStart(4,"0");
      const [es,en]=parts[(i-9)%parts.length];
      const suffix=" · "+String(1+Math.floor((i-9)/parts.length)).padStart(2,"0");
      const sold=rand(62), reserved=rand(4);
      const available=Math.floor(sold*(2+rand(22))/28)+rand(5);
      const inbound=rand(7)===0?1+rand(14):0;
      add(sku,es+suffix,en+suffix,available+reserved,reserved,sold,
        rand(19)===0 ? 12+rand(9):21+rand(8),inbound,
        inbound ? (rand(9)===0?null:1+rand(19)) : null);
      const cost=200+rand(1750);
      const pack1=[4,6,8,10,12,16,24][rand(7)], pack2=[2,3,4,5,6,10][rand(6)];
      quote(sku,"N",pack1,pack1*cost,rand(21)*100,1+rand(5),1+rand(2),rand(15)===0);
      quote(sku,"S",pack2,pack2*(cost+rand(400)-60),rand(32)*100,1+rand(4),1,rand(17)===0);
    }
    return {stock,offers,english};
  }
  return Object.freeze({make,options});
});
