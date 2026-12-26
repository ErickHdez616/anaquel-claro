"use strict";
const $=id=>document.getElementById(id);
const engine=window.Anaquel;
const catalog=window.AnaquelExample;
const trial=window.OfferExercise;
const sample=catalog.make();
const tr=(es,en)=>state.en?en:es;
const state={en:new URLSearchParams(location.search).get("lang")==="en",
  tab:({lab:"lab",workshop:"help"})[location.hash.slice(1)] || "plan",
  local:false,stock:sample.stock,offers:sample.offers,config:{...catalog.options},page:0,
  filter:"all",key:"A001",q:"",quote:0,mislead:false,answers:[-1,-1,-1]};
let result=engine.plan(state.stock,state.offers,state.config);
const pageSize=5;
const nf=n=>n==null?"—":n.toLocaleString(state.en?"en-US":"es-MX");
const mx=n=>n==null?"—":(n/100).toLocaleString("es-MX",{style:"currency",currency:"MXN",minimumFractionDigits:2});
const make=(tag,cls="",text="")=>{
  const el=document.createElement(tag);
  if(cls) el.className=cls;
  if(text!==null) el.textContent=text;
  return el;
};
const interact=(label,cls,handler)=>{
  const b=make("button",cls,label);
  b.addEventListener("click",handler);
  return b;
};
const clean=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const itemName=r=>state.en && !state.local?sample.english[r.sku]:r.item;
const names=()=>({
  all:tr("Todos","All"),propose:tr("Proponer","Propose"),defer:tr("Posponer","Defer"),
  hold:tr("Revisar","Review"),covered:tr("Cubiertos","Covered")
});
function reason(r){
  const reasonText={
    reserved:tr("Hay más apartados que existencias físicas. Recuenta y concilia antes de calcular.","Reservations exceed physical stock. Count and reconcile first."),
    unknownArrival:tr("Hay mercancía en camino sin fecha confirmada. Pregunta cuándo llegará.","An inbound shipment has no confirmed arrival date. Check its arrival first."),
    sparse:tr("Menos de 21 días con existencias. Revisa los faltantes antes de extrapolar la demanda.","Fewer than 21 in-stock days. Check stockouts before projecting demand."),
    bridge:tr("Llegará suficiente mercancía, pero demasiado tarde para cubrir todos los días. Revisa si se puede adelantar.","Enough stock is coming, but it arrives too late to cover every day. Ask whether it can arrive earlier."),
    enough:tr("La existencia libre y los arribos confirmados cubren la demanda estimada en este periodo.","Unreserved stock and expected receipts cover projected demand for this window."),
    noQuote:tr("Falta una cotización para esta clave. Confirma presentación, vigencia, impuestos y flete.","No quote for this item. Confirm pack size, validity, taxes and shipping."),
    noFit:tr("Ninguna oferta vigente cumple el plazo de cuatro días y evita el primer faltante. Verifica otra alternativa.","No current quote meets the four-day lead limit and prevents the first shortage. Check alternatives."),
    budget:tr("La mejor oferta quedó fuera del presupuesto al atender antes otros faltantes. No se ha hecho ningún pedido.","The preferred quote did not fit the remaining budget after earlier priorities. No order has been placed."),
    fits:tr("Cabe en el presupuesto. Confirma existencias, impuestos, condiciones y flete con el proveedor antes de decidir.","Within budget. Confirm stock, taxes, conditions and shipping with the vendor before deciding.")
  };
  return reasonText[r.reason];
}
const publicSections=Object.freeze({"lab": "lab", "workshop": "help"});
function currentSection(){
 const hash=location.hash.slice(1);
 return Object.hasOwn(publicSections,hash)?publicSections[hash]:"plan";
}
window.addEventListener("hashchange",()=>switchTab(currentSection(),false));
function switchTab(tab,sync=true){
 if(sync){
  const section=Object.keys(publicSections).find(name=>publicSections[name]===tab)||"plan";
  if(section!==location.hash.slice(1)&&(location.hash||section!=="plan")){
    try{ history.replaceState(history.state,"","#"+section); }
    catch{ location.hash=section; }
  }
 }
  if(!["plan","lab","help"].includes(tab))tab="plan";
  state.tab=tab;
  $("counterStage").hidden=state.local||tab!=="plan";
  for(const sect of ["plan","lab","help"]) $(sect).hidden=tab!==sect;
  document.querySelectorAll("[data-go]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.go===tab)));
}
function summary(){
  $("mode").textContent=tr(state.local?"Archivos locales":"Catálogo inicial",state.local?"Local files":"Base catalog")+
    "  ·  "+result.cut+"   /   "+nf(result.rows.length)+" "+tr("artículos","items");
  $("windowHint").textContent=tr(
    `Cobertura de ${result.horizon} días. Incluye 4 de entrega, ${result.review} entre revisiones y 2 de reserva.`,
    `${result.horizon}-day cover. Includes 4 days for delivery, ${result.review} between reviews and 2 as a buffer.`);
  $("spent").textContent=tr("Propuesta ","Proposed ")+mx(result.spend);
  $("balance").textContent=tr("Disponible ","Remaining ")+mx(result.remaining);
  $("cash").max=Math.max(1,result.budget);
  $("cash").value=result.spend;
  $("cash").setAttribute("aria-label",tr("Presupuesto utilizado en centavos","Budget used in cents"));
  $("demoCase").hidden=state.local;
  $("counterStage").hidden=state.local||state.tab!=="plan";
  const intro=$("plan").querySelector(".intro h1,.intro h2");
  if(intro&&intro.tagName!==(state.local?"H1":"H2")){
    const title=document.createElement(state.local?"h1":"h2");
    title.dataset.t=intro.dataset.t;title.textContent=intro.textContent;intro.replaceWith(title);
  }
  const b=result.benchmark;
  const statement=tr(
    `En ${nf(result.counts.propose+result.counts.defer)} líneas posibles, elegir el menor desembolso por línea cambia la elección de proveedor en ${nf(b.different)} artículos frente al menor precio unitario. La diferencia de ${mx(b.difference)} MXN es hipotética y las cantidades pueden variar. Se aplica un flete por línea, sin consolidar pedidos.`,
    `Across ${nf(result.counts.propose+result.counts.defer)} feasible lines, the lowest line total changes ${nf(b.different)} vendor choices relative to the lowest unit price. The MXN ${mx(b.difference)} difference is hypothetical and quantities can differ. Freight applies per line without order consolidation.`);
  $("benchmark").replaceChildren(make("b","",tr("Antes del límite de gasto. ","Before the spending cap. ")),statement);
}
function counts(){
  $("counts").replaceChildren();
  for(const [key,label] of Object.entries(names())){
    const n=key==="all"?result.rows.length:result.counts[key];
    const b=interact("","count "+key,()=>{
      state.filter=key;state.q="";$("finder").value="";state.key=null;state.page=0;refreshList();
      document.querySelector(".count[aria-pressed=true]").focus({preventScroll:true});
    });
    b.setAttribute("aria-pressed",String(state.filter===key));
    b.append(make("span","",label),make("strong","",nf(n)));
    $("counts").append(b);
  }
}
const badge=status=>make("span","badge "+status,status==="covered"?tr("Cubierto","Covered"):names()[status]);
function details(r){
  const article=$("detail");
  article.replaceChildren();
  if(!r){article.append(make("p","",tr("No hay artículos con esa clave y ese filtro.","No items match this code and filter.")));return;}
  const top=make("div","split");
  top.append(make("span","code",r.sku+"   /   "+tr("FICHA DE COMPRA","RESTOCK REVIEW")),badge(r.status));
  article.append(top,make("h2","",itemName(r)));
  const facts=make("div","facts");
  const arrive=(r.inbound && r.arrival===null)?null:r.arrival<result.horizon?r.inbound:0;
  for(const [name,value] of [
    [tr("Libres","Free"),r.free],[tr("En camino¹","Due¹"),arrive],
    [tr("Meta","Target"),r.target],[tr("Faltante","Shortfall"),r.need]
  ]){
    const col=make("div");col.append(make("span","",name),make("strong","",nf(value)));facts.append(col);
  }
  article.append(facts);
  const stock=tr(
    `${nf(r.on_hand)} en tienda, ${nf(r.reserved)} con reserva. Ventas de ${nf(r.sold_28)} en ${nf(r.days_in_stock)} días con existencia.`,
    `${nf(r.on_hand)} on hand, ${nf(r.reserved)} reserved. Sold ${nf(r.sold_28)} over ${nf(r.days_in_stock)} in-stock days.`);
  let arrival=tr(" ¹ Solo arribos dentro del periodo."," ¹ Only receipts within the window.");
  if(r.inbound && r.arrival!==null)arrival=tr(` ¹ Llegan ${nf(r.inbound)} en ${r.arrival} días. Solo cuenta lo que llega antes del día ${result.horizon}.`,` ¹ Expect ${nf(r.inbound)} in ${r.arrival} days. Count only arrivals before day ${result.horizon}.`);
  article.append(make("p","",stock+arrival));
  if(r.beforeReceipt>r.finalGap)article.append(make("p","",tr(
    `Faltan ${r.beforeReceipt} antes del arribo y ${r.finalGap} al cierre. Se muestra el mayor faltante.`,
    `Short by ${r.beforeReceipt} before delivery and ${r.finalGap} at the end. The largest shortfall is shown.`)));
  if(r.alternatives.length){
    article.append(make("h3","",tr("Presentaciones y costo por línea · MXN","Packs and line totals · MXN")));
    for(const q of r.alternatives){
      const win=r.choice?.vendor===q.vendor;
      const line=make("div","offer"+(win?" winner":""));
      line.append(make("span","supplier",q.vendor));
      const middle=make("div");
      const title=tr(
        `${nf(q.packs)} × ${nf(q.pack)} pzas. · ${mx(q.pack_cents)} por paquete`,
        `${nf(q.packs)} × ${nf(q.pack)} units · ${mx(q.pack_cents)} per pack`);
      const text=tr(
        `Flete ${mx(q.freight_cents)} · mínimo ${nf(q.min_packs)} · ${q.lead} d`,
        `Freight ${mx(q.freight_cents)} · min ${nf(q.min_packs)} · ${q.lead} d`);
      middle.append(make("b","",title),make("span","sub",text));
      const best=tr("Menor total","Lowest total");
      const status={stale:tr("Fuera de vigencia","Out of date"),slow:tr("Más de 4 días","Over 4 days"),late:tr("Llega tarde","Too late")}[q.reason] || (win?best:tr("Alternativa","Alternative"));
      const amount=make("div","price");
      amount.append(make("b","",mx(q.total)),make("span","sub",status));
      line.append(middle,amount);
      article.append(line);
    }
  }
  let why=reason(r);
  if(r.choice && r.unitFirst.total>r.choice.total){
    const difference=mx(r.unitFirst.total-r.choice.total);
    why=tr(`Con ${r.choice.vendor} desembolsarías ${difference} menos que con ${r.unitFirst.vendor} para cubrir el faltante. `,
      `${r.choice.vendor} would cost ${difference} less than ${r.unitFirst.vendor} to cover the shortage. `)+why;
  }
  article.append(make("div","notice",why));
}
function refreshList(){
  counts();
  const search=clean(state.q.trim());
  const rows=result.rows.filter(r=>(state.filter==="all" || state.filter===r.status) &&
    (!search || clean(r.sku+" "+r.item+" "+itemName(r)).includes(search)));
  if(state.filter==="all") rows.sort((a,b)=>a.sku<b.sku?-1:a.sku>b.sku?1:0);
  const selected=rows.findIndex(r=>r.sku===state.key);
  if(selected!==-1)state.page=Math.floor(selected/pageSize);
  state.page=Math.min(Math.max(0,state.page),Math.max(0,Math.ceil(rows.length/pageSize)-1));
  const start=state.page*pageSize;
  const batch=rows.slice(start,start+pageSize);
  if(selected===-1)state.key=batch[0]?.sku || null;
  const list=$("items");list.replaceChildren();
  for(const r of batch){
    const button=interact("","item",()=>{
      state.key=r.sku;
      for(const node of list.children)node.setAttribute("aria-current",String(button===node));
      details(r);
    });
    button.setAttribute("aria-current",String(r.sku===state.key));
    button.title=itemName(r);
    button.append(make("span","code",r.sku),make("b","",itemName(r)),badge(r.status));
    list.append(button);
  }
  list.scrollTop=0;
  if(!batch.length)list.append(make("p","note",tr("Sin resultados","No results")));
  $("pageText").textContent=rows.length?`${nf(start+1)}–${nf(start+batch.length)} / ${nf(rows.length)}`:"0";
  $("prev").disabled=state.page===0;
  $("next").disabled=start+pageSize>=rows.length;
  details(batch.find(r=>r.sku===state.key));
}
function budgetInput(){
  const s=$("budget").value.trim();
  if(!/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(s)) throw Error("budget");
  const [a,b=""]=s.split(".");
  return Number(a)*100+Number(b.padEnd(2,"0"));
}
function selectedSettings(){
  return {cut:$("cut").value,review:Number($("review").value),budget:budgetInput()};
}
function notify(text){
  $("message").textContent=text;
  $("message").hidden=!text;
}
function syncInputs(keepPending=false){
  // Translating the options must not discard edits or bypass the export guard.
  const review=keepPending?$("review").value:String(result.review);
  $("review").replaceChildren();
  for(const days of [1,3,7,14,28]){
    const option=make("option","",days+tr(days===1?" día":" días",days===1?" day":" days"));
    option.value=days;
    $("review").append(option);
  }
  $("review").value=review;
  if(keepPending)return;
  $("budget").value=(result.budget/100).toFixed(2);
  $("cut").value=result.cut;
}
function resetListing(){
  state.page=0;state.filter="all";state.q="";$("finder").value="";
  state.key=state.local?null:"A001";notify("");syncInputs();summary();refreshList();
}
function recompute(){
  try{
    const cfg=selectedSettings();
    const computed=engine.plan(state.stock,state.offers,cfg);
    result=computed;state.config=cfg;
    notify("");$("budget").value=(cfg.budget/100).toFixed(2);
    summary();refreshList();
  }catch(error){
    notify(error.code==="date"?
      tr("Verifica la fecha de corte en Cargar CSV. Se conserva el cálculo anterior.","Check the date in Load CSV. The previous calculation is unchanged."):
      tr("El presupuesto requiere un número de pesos sin comas con hasta dos decimales. Se conserva el cálculo anterior.","Enter pesos without commas and with up to two decimals. The previous calculation is unchanged."));
  }
}
function download(name,content,type="text/csv"){
  const url=URL.createObjectURL(new Blob([content],{type:type+";charset=utf-8"}));
  const link=make("a");link.href=url;link.download=name;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function loadFiles(){
  const a=$("stockFile").files[0], b=$("offerFile").files[0];
  if(!a || !b || a.size>6000000 || b.size>6000000){
    $("fileStatus").textContent=tr("Elige ambos CSV de hasta 6 MB cada uno.","Choose both CSV files, at most 6 MB each.");return;
  }
  $("load").disabled=true;
  Promise.all([a.text(),b.text()]).then(([s,o])=>{
    const cfg=selectedSettings();
    const stock=engine.readCsv(s,engine.STOCK,"stock"),offers=engine.readCsv(o,engine.OFFERS,"offers");
    const computed=engine.plan(stock,offers,cfg);
    result=computed;
    Object.assign(state,{local:true,stock,offers,config:cfg});
    resetListing();
    $("fileStatus").textContent=tr("Cálculo actualizado. Archivos procesados aquí.","Updated. Files processed on this device.");
  }).catch(e=>{
    $("fileStatus").textContent=tr("No se importó. Verifica formato, fecha y presupuesto. ","Import failed. Check format, date and budget. ")+(e.code?e.message:"");
  }).finally(()=>{$("load").disabled=false;});
}
function lab(){
  const {id,note}=trial.notes[state.quote];
  const draft=trial.answers.find(x=>x.id===id);
  const names={pack:tr("Piezas por paquete","Units per pack"),price:tr("Precio del paquete","Pack price"),
    freight:tr("Flete por pedido","Freight per order"),min:tr("Mínimo de paquetes","Minimum packs"),
    lead:tr("Días naturales","Calendar days"),expires:tr("Fin de vigencia","Expiry")};
  $("quoteChoice").value=id;
  $("source").textContent=note;
  $("evidence").replaceChildren();
  let unknown=0;
  for(const [k,label] of Object.entries(names)){
    let cell=draft[k];
    if(state.mislead && k==="pack")cell={v:5,q:"3 días naturales"};
    const block=make("div","evidence"), top=make("div","split");
    if(!cell) unknown++;
    const amount=cell?(["price","freight"].includes(k)?mx(cell.v)+" MXN":String(cell.v)):tr("Por confirmar","Unconfirmed");
    top.append(make("span","",label),make("strong","",amount));
    const quote=cell?`“${cell.q}”`:tr("Solicitar aclaración","Ask for clarification");
    block.append(top,make("small","",quote));
    $("evidence").append(block);
  }
  $("labHint").textContent=tr("Lee la nota sin saltarte las condiciones. ¿Se cotizó por pieza o por empaque?",
    "Read the note and its conditions. Is the price for one unit or one pack?");
  $("labVerdict").textContent=unknown?tr(`Datos pendientes de confirmar · ${unknown}. Mantén esta nota fuera de la tabla de ofertas.`,`Unconfirmed fields · ${unknown}. Keep this note out of the quote table.`):
    tr("Los seis campos tienen valor. Comprueba el significado de las citas, impuestos, vigencia y disponibilidad antes de transcribirlos.",
    "All six fields have values. Check the meaning of the quotes, tax, validity and availability before transcribing them.");
  $("badQuote").textContent=state.mislead?tr("Volver a la extracción original","Restore original response"):tr("Ver cita fuera de contexto","Find the misplaced quote");
  $("labLimit").textContent=state.mislead?
    tr("Cambié una cita en Q01. El 5 es correcto. La frase “3 días naturales” solo explica el plazo. Un cotejo literal pasa por alto el error. La ficha original sigue intacta.",
      "One quote in Q01 was changed. The 5 is correct. The phrase “3 días naturales” only supports a lead time. Literal matching misses that mistake. The original record is unchanged."):"";
  $("labNote").textContent=tr(
    "Cotejé 108 campos con una clave de referencia. Hubo 83 valores con una cita presente y 25 abstenciones correctas. Solo 6 de las 18 notas tenían los seis datos. Las respuestas guardadas se revisan por separado del inventario.",
    "I checked 108 fields against a fixed reference. There were 83 matching values with a quote present and 25 correct abstentions. Only 6 of 18 notes had all six fields. These saved readings are separate from the inventory.");
}
function practice(){
  const steps=[
    ["01 · 5 min",tr("Escucha primero","Listen first"),
      tr("Pregunta qué se agotó la última semana y cómo saben si un pedido ya viene en camino. Elijan una clave del catálogo.",
        "Ask what sold out last week and how the owner checks incoming shipments. Pick one item together."),"A001"],
    ["02 · 15 min",tr("Comprueba el precio","Check the price"),
      tr("Para A001, resta los apartados y cubre 13 días. Compara el costo de dos empaques diferentes. Comprueba Q01 y Q02 en las notas.",
        "For A001, subtract reservations and cover 13 days. Compare two pack sizes. Check notes Q01 and Q02."),"Q01"],
    ["03 · 10 min",tr("Invierte los papeles","Switch roles"),
      tr("Pide al dueño que explique por qué A004 requiere revisar la fecha aunque al cierre haya mercancía suficiente. Repite sin mirar la pantalla.",
        "Have the owner explain why A004 needs a review even if overall stock is sufficient. Repeat without looking at the screen."),"A004"]
  ];
  $("steps").replaceChildren();
  for(const [time,title,copy,code] of steps){
    const block=make("div","step");
    const open=interact(tr("Ver ","View ")+code,"",()=>{
      if(code==="Q01"){state.quote=0;state.mislead=false;lab();switchTab("lab");}
      else{
        if(state.local) {
          open.textContent=tr("Restaura el catálogo en Cargar CSV","Restore the catalog under Load CSV");
          return;
        }
        state.config={...catalog.options};
        result=engine.plan(sample.stock,sample.offers,catalog.options);
        resetListing();state.key=code;refreshList();switchTab("plan");
      }
      document.querySelector("nav button[aria-pressed=true]").focus();
    });
    block.append(make("div","eyebrow",time),make("h3","",title),make("p","",copy),open);
    $("steps").append(block);
  }
  const qs=[
    [tr("A001 · Necesitas cinco tarjetas. ¿Qué oferta exige menos efectivo?","A001 · You need five cards. Which quote needs less cash?"),
      [tr("N, porque cada pieza es más barata.","N, each unit is cheaper."),tr("S, por $55 con flete.","S, MXN 55 including freight.")],1],
    [tr("A004 · Las bolsas están por agotarse y el pedido llega en ocho días.","A004 · Bags are low and the shipment arrives in eight days."),
      [tr("Confirma si se puede adelantar o cubrir el intervalo.","Check whether the delivery can be advanced or the gap bridged."),tr("Cuenta el arribo como disponible hoy.","Treat the shipment as available today.")],0],
    [tr("Q03 · No hay precio confirmado de envío.","Q03 · Shipping cost is unconfirmed."),
      [tr("Registra flete cero.","Enter zero."),tr("Deja el campo pendiente y pregunta.","Leave it open and ask.")],1]
  ];
  const score=()=>{
    const correct=qs.filter((q,i)=>state.answers[i]===q[2]).length;
    const complete=state.answers.every(v=>v!==-1);
    $("score").textContent=tr(`${correct} de 3 correctas. `,`${correct} of 3 correct. `)+
      (correct===3?tr("Explica una decisión con tus propias palabras.","Explain one decision in your own words."):
      complete?tr("Revisa el costo por paquete y la fecha de llegada.","Check the pack cost and the arrival date."):
        tr("Quedan decisiones pendientes.","Some decisions are still open."));
  };
  $("quiz").replaceChildren();
  qs.forEach(([q,answers],i)=>{
    const field=make("fieldset");field.append(make("legend","",q));
    answers.forEach((a,k)=>{
      const radio=make("input");radio.type="radio";radio.name="item"+i;radio.checked=state.answers[i]===k;
      radio.onchange=()=>{state.answers[i]=k;score();};
      const label=make("label");label.append(radio,document.createTextNode(a));field.append(label);
    });$("quiz").append(field);
  });
  score();
}
function draw(keepPending=false){
  document.documentElement.lang=state.en?"en":"es";
  document.title=tr("Anaquel claro · Taller de compras","Anaquel claro · Restocking workshop");
  $("language").textContent=tr("English","Español");
  $("practice").href=tr("handout/","handout/?lang=en");
  for(const n of document.querySelectorAll("[data-t]"))n.textContent=n.dataset.t.split("|")[state.en?1:0];
  $("finder").placeholder=tr("Buscar una clave o artículo","Find a code or item");
  $("quoteChoice").replaceChildren();
  for(const {id} of trial.notes){
    const opt=make("option","",id);opt.value=id;$("quoteChoice").append(opt);
  }
  switchTab(state.tab);syncInputs(keepPending);summary();refreshList();lab();practice();notify("");
}
for(const button of document.querySelectorAll("[data-go]"))button.onclick=()=>switchTab(button.dataset.go);
$("language").onclick=()=>{state.en=!state.en;draw(true);};
$("run").onclick=recompute;
$("budget").addEventListener("keydown",e=>{if(e.key==="Enter")recompute();});
$("finder").oninput=()=>{state.q=$("finder").value;state.key=null;state.page=0;refreshList();};
$("prev").onclick=()=>{state.key=null;state.page--;refreshList();};
$("next").onclick=()=>{state.key=null;state.page++;refreshList();};
$("demoCase").onclick=()=>{state.q="";$("finder").value="";state.key="A001";state.filter="all";refreshList();};
$("openFiles").onclick=()=>{
  $("files").hidden=!$("files").hidden;
  $("openFiles").setAttribute("aria-expanded",String(!$("files").hidden));
};
$("stockExample").onclick=()=>download("stock.csv",engine.writeCsv(sample.stock,engine.STOCK));
$("offerExample").onclick=()=>download("offers.csv",engine.writeCsv(sample.offers,engine.OFFERS));
$("export").onclick=()=>{
  let cfg;
  try{cfg=selectedSettings();}catch{cfg=null;}
  if(!cfg || cfg.cut!==result.cut || cfg.review!==result.review || cfg.budget!==result.budget){
    notify(tr("Recalcula antes de exportar.","Recompute before exporting."));return;
  }
  notify("");
  download(engine.reviewFilename(result),engine.exportReview(result));
};
$("load").onclick=loadFiles;
$("reset").onclick=()=>{
  Object.assign(state,{local:false,stock:sample.stock,offers:sample.offers,config:{...catalog.options}});
  result=engine.plan(state.stock,state.offers,state.config);
  $("stockFile").value="";$("offerFile").value="";$("fileStatus").textContent="";
  resetListing();
};
$("prompt").onclick=()=>download("instructions-es.txt",trial.prompt+"\n\n"+JSON.stringify(trial.notes,null,2),"text/plain");
$("quoteChoice").onchange=()=>{state.quote=$("quoteChoice").selectedIndex;state.mislead=false;lab();};
$("badQuote").onclick=()=>{state.quote=0;state.mislead=!state.mislead;lab();};
draw();


// Model a single product independently of the store's shared spending limit.
let restock=5;
function shelf(){
 const plan=catalog.options, stock={...sample.stock[0],on_hand:14-restock};
 const choice=engine.plan([stock],sample.offers.filter(o=>o.sku===stock.sku),plan).rows[0];

 $('needQty').textContent=nf(restock);
 const owner=document.activeElement;
 $('fewer').disabled=restock<=1;
 $('extra').disabled=restock>=12;
 if(owner===$('extra')&&owner.disabled)$('fewer').focus({preventScroll:true});
 if(owner===$('fewer')&&owner.disabled)$('extra').focus({preventScroll:true});
 $('counterStage').dataset.win=choice.choice?.vendor||'';
 for(const el of document.querySelectorAll('[data-label]'))el.setAttribute('aria-label',el.dataset.label.split('|')[state.en?1:0]);
 for(const item of choice.alternatives){
   const v=item.vendor;
   $('vendor'+v).textContent=[item.packs,' × ',item.pack, tr(' tarjetas',' cards')].join('');
   $('cost'+v).textContent=item.reason?tr('Llega tarde','Arrives late'):mx(item.total)+' MXN';
 }
 $('low').textContent=choice.choice?tr('Menor gasto con envío','Lowest cost with shipping')+' · '+mx(choice.choice.total)+' MXN':tr('Ningún paquete llega a tiempo.','Neither pack arrives in time.');
}
$('fewer').onclick=()=>{if(restock>1)restock--;shelf()};
$('extra').onclick=()=>{if(restock<12)restock++;shelf()};
$('language').addEventListener('click',shelf);
function enterSheet(){
 if(state.tab==='plan')$('plan').scrollIntoView({block:'start'});
}
$('goPlan').addEventListener('click',enterSheet);
$('sheetOpen').addEventListener('click',()=>{$('plan').focus({preventScroll:true})});
shelf();
