'use strict';
const en=new URLSearchParams(location.search).get('lang')==='en';
const t=(es,eng)=>en?eng:es;
const {rows,result}=window.SixItems;
const $=id=>document.getElementById(id);
const cash=c=>c===null?t('Sin confirmar','Unknown'):'$'+(c/100).toFixed(2);
const title=t('Cinco artículos y uno más','Five items, then one more');
const alt=t('English','Español');
const workshop=t('../#workshop','../?lang=en#workshop');
const choices={N:'N',S:'S',both:t('Empate','Tie'),ask:t('Preguntar','Ask first')};
let decisions=Array(6).fill('');
let fee=null;
function terms([p,m,c,f]){
  const minimum=m>1?t(` · mínimo ${m} paquetes`,` · minimum ${m} packs`):'';
  const delivery=f===null?t('flete por confirmar','delivery unconfirmed'):f===0?t('sin flete','free delivery'):t(`${cash(f)} de flete`,`${cash(f)} delivery`);
  return t(`${p} piezas por ${cash(c)}${minimum} · ${delivery}`,`${p} for ${cash(c)}${minimum} · ${delivery}`);
}
const prompt=t(
 'Lee una oferta ficticia. Extrae piezas por paquete, precio del paquete, mínimo de paquetes y flete por pedido. Cita el fragmento exacto de cada dato. Si falta, escribe “pendiente”. No elijas proveedor. Señala qué tendrías que preguntar.',
 'Read one fictional quote. Extract units per pack, pack price, minimum packs and shipping per order. Quote each supporting phrase exactly. Mark missing fields as “pending”. Leave the supplier choice to the owner. State the question you need to ask.'
);
function card(row,i){
  const [,,need,N,S]=row;
  const name=row[+en];
  return `<section class="case${i===5?' last':''}" id="item${i}">
    <div class="piece"><span>0${i+1}</span><div><h2>${name}</h2><b>${t('Faltan','Need')} ${need}</b></div></div>
    <div class="offers"><div><b>N</b> ${terms(N)}</div><div><b>S</b> ${terms(S)}</div></div>
    <fieldset><legend>${t('Elige para','Decide for')} ${name}</legend>${Object.entries(choices).map(([value,label])=>`<button data-case="${i}" data-choice="${value}" aria-pressed="false">${label}</button>`).join('')}</fieldset>
    <output id="answer${i}" aria-live="polite"></output>
    <div class="paper">N $ _______ &nbsp; S $ _______ &nbsp; ${t('Decisión','Decision')} ______________</div>
  </section>`;
}
function why(i){
  return [
    t('S cubre cinco exactas. N deja siete más.','S covers exactly five. N leaves seven extra.'),
    t('Para obtener seis con S necesitas dos paquetes.','Getting six from S takes two packs.'),
    t('N exige cuatro paquetes aunque tres cubrirían nueve.','N requires four packs even though three would cover nine.'),
    t('N cobra un único flete aunque compres dos paquetes.','N charges one delivery fee even for two packs.'),
    t('Desembolsas lo mismo. N deja cinco piezas adicionales. Pregunta si conviene almacenarlas.','The cash totals match. N leaves five extra units. Ask about storage.'),
    t('N cuesta $48.00 antes del flete. ¿Cuánto cobran por enviarlo?','N costs $48.00 before delivery. How much does shipping cost?')
  ][i];
}
function choose(i,choice){
  const a=result(i);
  decisions[i]=choice;
  document.querySelectorAll(`[data-case="${i}"]`).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.choice===choice)));
  const correct=a.choice===choice;
  $('answer'+i).className=correct?'ok':'redo';
  const message=correct?t('Coincide.','Correct.'):t('Revisa la cuenta.','Check the calculation.');
  $('answer'+i).textContent=`${message} N · ${cash(a.N.total)} / S · ${cash(a.S.total)}. ${why(i)}`;
  $('progress').textContent=t(`${decisions.filter(Boolean).length} de 6 revisados`,`${decisions.filter(Boolean).length} of 6 reviewed`);
  $('after').hidden=decisions[5]!=='ask';
  if(i===5) changeFee(null);
}
function changeFee(c){
  fee=c;
  const a=result(5,fee);
  document.querySelectorAll('[data-fee]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.fee===String(fee))));
  $('scenario').textContent=fee===null?t('El flete sigue pendiente. No conviertas el campo vacío en un cero.','Shipping is still unknown. Keep a missing charge distinct from a zero.'):
    `N · ${cash(a.N.total)} / S · ${cash(a.S.total)}. ${t('Con este flete ficticio','At this sample fee')} → ${choices[a.choice]}.`;
}
function start(){
  document.documentElement.lang=t('es-MX','en');
  document.title=title+' · Anaquel claro';
  document.querySelector('main').innerHTML=`
  <header><span>Anaquel claro / ${t('Hoja de trabajo','Worksheet')}</span><nav>
    <a href="${workshop}">${t('Volver al taller','Workshop')}</a>
    <a href="?lang=${en?'es':'en'}" lang="${en?'es':'en'}">${alt}</a>
    <button id="print">${t('Imprimir en blanco','Print blank sheet')}</button></nav></header>
  <div class="intro"><h1>${title}</h1>
    <p>${t('Elige la oferta que cubre el faltante con menos efectivo. Practiquen juntos las primeras cinco. Haz la última sin ayuda.','Choose the offer that covers the shortage with less cash. Practise the first five together. Then try the last one on your own.')}</p></div>
  <div class="rules"><strong>${t('Reglas del ejercicio','Practice rules')}</strong>
    <p>${t('Calcula cada compra por separado en MXN. Un paquete mínimo, salvo indicación. Ambos llegan a tiempo. Suma el flete una vez. Si falta un importe, pregunta.','Use MXN. Each item is a separate purchase. Minimum one pack unless stated. Both arrive on time. Add delivery once. Ask about any missing charge.')}</p>
    <b>${t('Paquetes enteros × precio del paquete + flete = efectivo necesario','Whole packs × pack price + delivery = cash needed')}</b></div>
  <div class="lead"><h3>${t('En pareja','Work together')}</h3><span id="progress">${t('0 de 6 revisados','0 of 6 reviewed')}</span></div>
  ${rows.slice(0,5).map(card).join('')}
  <div class="lead"><h3>${t('Ahora te toca','Your turn')}</h3></div>
  ${card(rows[5],5)}
  <section id="after" hidden>
    <h2>${t('¿Cuándo cambia la elección?','When would you switch?')}</h2>
    <p>${t('Prueba tres respuestas ficticias al preguntar por el envío de N.','Try three possible replies to the question about delivery from N.')}</p>
    <div class="fees">${[null,1200,1300,1400].map(c=>`<button data-fee="${c}" aria-pressed="${c===null}">${cash(c)}</button>`).join('')}</div>
    <output id="scenario" aria-live="polite"></output>
  </section>
  <div class="notes"><h3>${t('Si usas IA, prueba con una sola oferta ficticia','Optional AI practice with one fictional offer')}</h3>
  <p>${prompt}</p></div>
  <p class="small">${t('Vuelve a la oferta y contrasta cada cita. Aplica después la regla de un paquete mínimo. Cualquier duda queda pendiente. Compara el tiempo y las correcciones en dos grupos de artículos similares.','Read the original and check each quote. Then apply the one-pack minimum when needed. Flag any doubts. Compare time and corrections on two similar sets of items.')}</p>
  <div class="paper">${t('Pregunta pendiente','Open question')} ___________________________________________________________<br>
   ${t('Minutos antes / después','Minutes before / after')} ______ / ______ &nbsp; ${t('Correcciones','Corrections')} ______ / ______</div>
  <footer><span>${t('Simulación. No se hacen pedidos ni se envían datos a un modelo.','Simulation. No orders are placed and no data goes to a model.')}</span>
    <button id="reset">${t('Reiniciar','Start again')}</button></footer>`;
  $('print').onclick=()=>window.print();
  document.querySelectorAll('[data-case]').forEach(b=>b.onclick=()=>choose(Number(b.dataset.case),b.dataset.choice));
  document.querySelectorAll('[data-fee]').forEach(b=>b.onclick=()=>changeFee(b.dataset.fee==='null'?null:Number(b.dataset.fee)));
  $('reset').onclick=()=>{decisions=Array(6).fill('');fee=null;start();window.scrollTo(0,0);$('print').focus()};
}
start();
