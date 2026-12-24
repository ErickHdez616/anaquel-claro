/* One deterministic engine for the offline worksheet and the terminal. */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Anaquel = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const STOCK = ["sku","item","on_hand","reserved","sold_28","days_in_stock","inbound","arrival"];
  const OFFERS = ["sku","vendor","pack","min_packs","pack_cents","freight_cents","lead","valid_from","valid_to"];
  const POLICY = Object.freeze({ maxLead: 4, buffer: 2, minDays: 21 });
  const fail = (reason, at = "") => {
    const err = new Error(reason + (at === "" ? "" : " · " + at));
    err.code = reason;
    throw err;
  };
  const byCode = (a,b) => a < b ? -1 : a > b ? 1 : 0;
  const ceilDiv = (a,b) => Math.floor((a + b - 1) / b);
  function integer(x, start, end, at) {
    if (typeof x === "string" && /^(0|[1-9]\d*)$/.test(x)) x = Number(x);
    if (!Number.isSafeInteger(x) || x < start || x > end) fail("number", at);
    return x;
  }
  function code(x, at) {
    if (typeof x !== "string" || !/^[A-Z][A-Z0-9_-]{0,23}$/.test(x)) fail("code", at);
    return x;
  }
  function date(x, at) {
    if (typeof x !== "string" || !/^(19|20|21)\d\d-\d\d-\d\d$/.test(x)) fail("date",at);
    const d = new Date(x + "T00:00:00Z");
    if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== x) fail("date",at);
    return x;
  }

  // Deliberately small dialect: UTF-8, comma, optional quotes and doubled quotes.
  // Reject embedded newlines, unclosed quotes and unexpected columns.
  function readCsv(text, keys, label = "CSV") {
    if (typeof text !== "string" || text.length > 6000000 || text.includes("\uFFFD")) fail("csv",label);
    const lines = text.replace(/^\uFEFF/,"").replace(/\r\n/g,"\n").replace(/\n$/,"").split("\n");
    if (lines.length > 60001 || lines[0] !== keys.join(",")) fail("header",label);
    return lines.slice(1).map((line,i) => {
      const pos = label + " #" + (i + 2);
      if (line.length > 600 || /[\u0000-\u001f\u007f]/u.test(line)) fail("csv",pos);
      const fields = [];
      let value = "", quoted = false, closed = false;
      for (let j=0;j<line.length;j++) {
        const ch = line[j];
        if (quoted) {
          if (ch !== '"') value += ch;
          else if (line[j+1] === '"') { value += ch; j++; }
          else { quoted = false; closed = true; }
        } else if (ch === ",") {
          fields.push(value); value = ""; closed = false;
        } else if (ch === '"' && value === "" && !closed) quoted = true;
        else if (ch === '"' || closed) fail("csv",pos);
        else value += ch;
      }
      if (quoted) fail("csv",pos);
      fields.push(value);
      if (fields.length !== keys.length) fail("columns",pos);
      return Object.fromEntries(keys.map((key,n) => [key,fields[n]]));
    });
  }
  function writeCsv(rows, keys) {
    function escapeCell(input) {
      if (input === null || input === undefined) return "";
      let s = String(input);
      if (/[\u0000-\u001f\u007f]/.test(s)) fail("csv");
      if (typeof input === "string" && /^\s*[=+@-]/.test(s)) s = "'" + s;
      return /[",]/.test(s) ? '"' + s.replaceAll('"','""') + '"' : s;
    }
    return [keys.join(","), ...rows.map(row=>keys.map(k=>escapeCell(row[k])).join(","))].join("\r\n") + "\r\n";
  }

  function catalog(rows) {
    const all = new Map();
    if (!Array.isArray(rows) || !rows.length || rows.length > 15000) fail("size","stock");
    rows.forEach((r, i) => {
      const at = "stock #" + (i+2);
      if (!r || typeof r !== "object") fail("stock",at);
      const sku = code(r.sku,at);
      if (all.has(sku)) fail("duplicate",sku);
      const item = r.item;
      if (typeof item !== "string" || !item.trim() || item.length > 90 || item.trim() !== item ||
          /[\p{Cc}\p{Cf}]/u.test(item) || /^[=+@-]/.test(item)) fail("item",at);
      const amount = name=>integer(r[name],0,100000,at+" "+name);
      const inbound = amount("inbound");
      const arrival = r.arrival === "" || r.arrival === null ? null : integer(r.arrival,0,365,at+" arrival");
      if (inbound === 0 && arrival !== null) fail("arrival",at);
      const record = {
        sku,item,on_hand:amount("on_hand"),reserved:amount("reserved"),sold_28:amount("sold_28"),
        days_in_stock:integer(r.days_in_stock,0,28,at+" days_in_stock"),inbound,arrival
      };
      all.set(sku,{record,offers:[],vendors:new Set()});
    });
    return all;
  }
  function attachQuotes(all, rows) {
    if (!Array.isArray(rows) || rows.length > 60000) fail("size","offers");
    rows.forEach((r,i)=>{
      const at = "offers #" + (i+2);
      if (!r || typeof r !== "object") fail("offer",at);
      const sku = code(r.sku,at), vendor = code(r.vendor,at);
      const row = all.get(sku);
      if (!row) fail("unknown",at);
      if (row.vendors.has(vendor)) fail("duplicate",sku+"/"+vendor);
      row.vendors.add(vendor);
      const from=date(r.valid_from,at), to=date(r.valid_to,at);
      if (from > to) fail("date",at);
      row.offers.push({
        sku,vendor,pack:integer(r.pack,1,10000,at+" pack"),
        min_packs:integer(r.min_packs,1,1000,at+" min_packs"),
        pack_cents:integer(r.pack_cents,1,10000000,at+" pack_cents"),
        freight_cents:integer(r.freight_cents,0,10000000,at+" freight_cents"),
        lead:integer(r.lead,0,365,at+" lead"),valid_from:from,valid_to:to
      });
    });
  }

  function assess({record:r,offers}, cut, horizon) {
    const free = r.on_hand - r.reserved;
    const row = {
      ...r,free,status:"hold",reason:"",target:null,need:null,shortDay:null,finalGap:null,beforeReceipt:null,
      alternatives:[],choice:null,unitFirst:null
    };
    if (free < 0) return {...row,reason:"reserved"};
    if (r.inbound && r.arrival === null) return {...row,reason:"unknownArrival"};
    if (r.days_in_stock < POLICY.minDays) return {...row,reason:"sparse"};
    const demand = days=>ceilDiv(r.sold_28*days,r.days_in_stock);
    // A receipt on day zero precedes demand. Day H falls outside the window.
    row.target = demand(horizon);
    const usable = free + (r.inbound && r.arrival < horizon ? r.inbound : 0);
    row.finalGap = Math.max(0, row.target - usable);
    row.beforeReceipt = r.inbound && r.arrival < horizon ? Math.max(0,demand(r.arrival)-free) : 0;
    row.need = Math.max(row.finalGap,row.beforeReceipt);
    // shortDay is zero-indexed. To prevent the first shortage a new receipt
    // must arrive at the start of that day or earlier.
    for (let d=0;d<horizon;d++) {
      const balance = free + (r.inbound && r.arrival <= d ? r.inbound : 0);
      if (balance < demand(d+1)) { row.shortDay=d; break; }
    }
    if (!row.finalGap && row.shortDay !== null) return {...row,reason:"bridge"};
    if (!row.need) return {...row,status:"covered",reason:"enough"};
    row.alternatives = offers.map(o=>{
      const packs = Math.max(o.min_packs,ceilDiv(row.need,o.pack));
      const units = packs*o.pack;
      const total = packs*o.pack_cents + o.freight_cents;
      let reason="";
      if (o.valid_from>cut || o.valid_to<cut) reason="stale";
      else if (o.lead>POLICY.maxLead) reason="slow";
      else if (o.lead>row.shortDay) reason="late";

      return {...o,packs,units,total,reason};
    }).sort((a,b)=>byCode(a.vendor,b.vendor));
    const feasible = row.alternatives.filter(o=>!o.reason);
    if (!feasible.length) return {...row,reason:offers.length ? "noFit" : "noQuote"};
    const tie = (a,b)=>a.total-b.total || a.units-b.units || a.lead-b.lead || byCode(a.vendor,b.vendor);
    row.choice = [...feasible].sort(tie)[0];
    row.unitFirst = [...feasible].sort((a,b)=>a.pack_cents*b.pack - b.pack_cents*a.pack || tie(a,b))[0];
    return {...row,status:"candidate",reason:"eligible"};
  }

  function plan(stock,offers,config = {}) {
    const cut = date(config.cut,"cut");
    const budget = integer(config.budget,0,1000000000000,"budget");
    const review = integer(config.review ?? 7,1,28,"review");
    const horizon = POLICY.maxLead + POLICY.buffer + review;
    const all = catalog(stock);
    attachQuotes(all,offers);
    const rows = Array.from(all.values(),arg=>assess(arg,cut,horizon));
    const priority = (a,b)=>(a.shortDay ?? 999)-(b.shortDay ?? 999) ||
      b.sold_28*a.days_in_stock - a.sold_28*b.days_in_stock || byCode(a.sku,b.sku);
    rows.sort(priority);
    const counts = {propose:0,defer:0,hold:0,covered:0};
    let spend=0, allLines=0, sticker=0, different=0;
    for (const row of rows) {
      if (row.choice) {
        if (row.choice.total + spend <= budget) {
          spend += row.choice.total;
          row.status = "propose"; row.reason = "fits";
        } else {
          row.status = "defer"; row.reason = "budget";
        }
        allLines += row.choice.total;
        sticker += row.unitFirst.total;
        if (row.unitFirst.vendor !== row.choice.vendor) different++;
        if (!Number.isSafeInteger(sticker) || !Number.isSafeInteger(allLines)) fail("overflow");
      }
      counts[row.status]++;
    }
    return {cut,budget,review,horizon,counts,rows,spend,remaining:budget-spend,
      benchmark:{allLines,sticker,different,difference:sticker-allLines}};
  }
  function fromText(stockText,offerText,config) {
    return plan(readCsv(stockText,STOCK,"stock"), readCsv(offerText,OFFERS,"offers"), config);
  }
  // Name and rows must describe the same calculated plan, never a pending edit.
  function reviewFilename({cut,review,budget}) {
    const pesos = Math.floor(budget/100), cents = String(budget%100).padStart(2,"0");
    return `review-${cut}-every${review}d-MXN${pesos}.${cents}.csv`;
  }
  function exportReview(result) {
    const keys = ["cut","horizon","review_days","budget_cents","sku","item","status","reason","free","target","need",
      "short_day_zero_based","vendor","packs","units","line_cents","proposed_cents","requires_human_review"];
    const data = result.rows.map(r=>({
      cut:result.cut,horizon:result.horizon,review_days:result.review,budget_cents:result.budget,
      sku:r.sku,item:r.item,status:r.status,reason:r.reason,
      free:r.free,target:r.target,need:r.need,short_day_zero_based:r.shortDay,
      vendor:r.choice?.vendor,packs:r.choice?.packs,units:r.choice?.units,line_cents:r.choice?.total,
      proposed_cents:r.status==="propose"?r.choice.total:0,requires_human_review:"YES"
    }));
    return writeCsv(data,keys);
  }
  return Object.freeze({plan,fromText,readCsv,writeCsv,exportReview,reviewFilename,POLICY,STOCK:Object.freeze(STOCK),OFFERS:Object.freeze(OFFERS)});
});
