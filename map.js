// A layered landscape generated locally. Randomness is decorative and never uses ballot data.
function valley() {
  let seed = 42, scene = "";
  function rand(){seed = (seed*16807)%2147483647;return seed/2147483647}
  for(let i=0;i<325;i++){
    const x=rand()*1600, y=rand()*444;
    scene+='<circle cx="'+Math.round(x)+'" cy="'+Math.round(y)+'" r="'+(i%19 ? .87 : 1.8)+'" fill="#fff" opacity="'+rand().toFixed(2)+'"/>';
  }
  const heights=[
    [400,360,444,335,433,404,469,406,488,440,470,403,451,299,385,317,412],
    [340,434,367,475,509,455,536,497,539,507,489,532,428,502,416,448,333],
    [466,437,530,585,615,561,640,625,662,616,573,612,585,543,513,492,422],
    [484,579,636,655,725,722,762,799,790,752,725,698,658,593,623,533,499],
    [651,699,755,805,847,862,917,933,943,930,901,876,849,812,749,668,630]
  ];
  heights.forEach((h,i)=>{
    const ridge=[];
    function split(x,y,z,t){
      if(z-x<3){ridge.push([Math.round(x),Math.round(y)]);return}
      const m=(x+z)/2,n=(y+t)/2+(rand()-.5)*Math.pow(z-x,.86);
      split(x,y,m,n);split(m,n,z,t)
    }
    for(let j=0;j<16;j++)split(j*100,h[j],j*100+100,h[j+1]);
    let path="M0 1000L"+ridge.map(p=>p.join(" ")).join("L")+"L1600 "+h[16]+"V1000Z";
    if(i>=2) for(const [x,y] of ridge){
      if(rand()>.33)continue;
      const l=Math.round((.1+rand()**3)*[0,0,19,52,185][i]),w=Math.ceil(l*.16);
      path+="M"+x+" "+(y-l)+"l"+w+" "+(l+8)+"h-"+(2*w)+"Z"
    }
    scene+='<path fill="var(--m'+i+')" d="'+path+'"/>';
  });
  return '<svg class=valley viewBox="0 0 1600 1000" preserveAspectRatio="none" aria-hidden="true">'+scene+'</svg>'
}
const lands=["LAND_0","LAND_1","LAND_2"];
function home(){
  const closed=!!bundle,visible=demo||closed,amounts=visible?allocate(r):null;
  const island=(name,i)=>`<button class="land l${i}" id="land${i}">
    <img alt="" draggable=false src="data:image/webp;base64,${lands[i]}">
    <span class=legend><strong>${esc(name)} <span aria-hidden=true>↗</span></strong>
    <span>${visible?fmt(amounts[i])+" TAZ":"View proposal"}</span></span></button>`;
  view("home",`<section class=world>
    <div class=sky aria-hidden=true><i class=moonrise></i>${valley()}<i class=haze></i></div>
    <div class=crest><div class=caption>Zcash testnet · ${demo?"Sample":"Supervised"} round</div>
    <h1 class="${r.title.length>20?'extended':''}">${esc(r.title)}</h1>
    <div class=ledger>${fmt(r.budget)} TAZ &nbsp; · &nbsp; ${r.count} ballots &nbsp; · &nbsp; ${closed?"Decision signed":"Voting open"}</div></div>
    <div class=archipelago>${r.names.map(island).join("")}</div>
    <div class=dock>
      <div class=commands>${closed?
        '<button id=verifyNow>Check payment →</button><button id=export>Export record ↓</button>':
        '<button id=vote '+(passes.size?"":"disabled")+'>Cast a ballot →</button><button id=seal '+(r.count?"":"disabled")+'>Close & sign</button>'}
      </div>
      <div class=links><button id=details>${visible?"Allocation":"Recipients"}</button><button id=fingerprint>Sponsor code</button>${visible?'<button id=stress>Test a vote</button>':''}</div>
      <small>${demo?"Sample addresses · No funds will move":closed?"Verify recipients independently before payment.":"One pass per voter · Totals hidden until closing"}</small>
    </div></section>`);
  r.names.forEach((name,i)=>bind("land"+i,()=>{
    const pitch=["Power a village weaving workshop with solar panels.","Plant a community orchard and share its harvest.","Build a public archive of field research."];
    show(name,(demo?"<p>"+pitch[i]+"</p>":"")+
      (visible?"<div class=note>"+r.totals[i]+" points · "+fmt(amounts[i])+" TAZ of "+fmt(r.budget)+" TAZ</div>":"<p>Totals stay hidden until voting closes.</p>")+
      '<label>Testnet Sapling recipient</label><div class=mono>'+esc(r.addresses[i])+'</div><p>Confirm ownership separately. Never pay sample addresses.</p>'+
      (closed?'<button class="wide primary" id=inspect>Check payment →</button>':passes.size?'<button class="wide primary" id=choose>Divide 10 points →</button>':""));
    bind("choose",ballot);
    bind("inspect",()=>{exit();verifier(true)});
  }));
  bind("details",()=>{if(!visible)return recipients();show("Grant pool",rows()+'<button class="wide secondary" id=addresses>Recipient addresses ↗</button>');bind("addresses",recipients)});
  bind("stress", sensitivity);
  bind("vote", ballot);
  bind("seal", () => gate(confirmSeal));
  bind("fingerprint", fingerprint);
  bind("verifyNow", () => verifier(true));
  bind("export", download);
  const world=document.querySelector(".world");
  world.onpointermove=e=>{
    if(e.pointerType!=="mouse"||matchMedia("(prefers-reduced-motion:reduce)").matches)return;
    world.style.setProperty("--dx", (e.clientX/innerWidth-.5)*22+"px");
    world.style.setProperty("--dy", (e.clientY/innerHeight-.5)*12+"px");
  };
}
