"use strict";
/* All tools run locally in the browser. No data is uploaded. */
const $=id=>document.getElementById(id);
const num=id=>{const e=$(id);return e?parseFloat(e.value):NaN};
const val=id=>{const e=$(id);return e?e.value:""};
const fmt=(n,d=6)=>{if(!isFinite(n))return"—";if(n!==0&&(Math.abs(n)>=1e15||Math.abs(n)<1e-9))return n.toExponential(6);
  return Number(n.toFixed(d)).toLocaleString("en-US",{maximumFractionDigits:d})};
const money=n=>fmt(n,2);
function show(html){const r=$("result");if(r)r.innerHTML=html}
function lines(arr){return arr.filter(Boolean).join("\n")}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

/* ---------- unit + base converters (config embedded in page) ---------- */
function initConverter(){
  const cfgEl=$("tool-config");if(!cfgEl)return;
  const cfg=JSON.parse(cfgEl.textContent);
  const input=$("conv-input"),out=$("conv-output");
  function convert(v){
    if(cfg.kind==="temperature"){
      let c; if(cfg.from==="celsius")c=v; else if(cfg.from==="fahrenheit")c=(v-32)*5/9;
      else if(cfg.from==="kelvin")c=v-273.15; else if(cfg.from==="reaumur")c=v*5/4;
      else c=(v-491.67)*5/9; /* rankine */
      if(cfg.to==="celsius")return c; if(cfg.to==="fahrenheit")return c*9/5+32;
      if(cfg.to==="kelvin")return c+273.15; if(cfg.to==="reaumur")return c*4/5;
      return (c+273.15)*9/5;
    }
    if(cfg.kind==="fuel"){ /* base = km per litre; l100 is reciprocal */
      const toKml=(x,u)=>u==="liters-per-100km"?100/x:x*cfg.factors[u];
      const fromKml=(x,u)=>u==="liters-per-100km"?100/x:x/cfg.factors[u];
      return fromKml(toKml(v,cfg.from),cfg.to);
    }
    if(cfg.kind==="base"){
      const s=String(v).trim().toLowerCase().replace(/^0x/,"");
      if(!s)return NaN;
      let n=0;for(const ch of s){const d=parseInt(ch,36);if(isNaN(d)||d>=cfg.from)return NaN;n=n*cfg.from+d}
      return n.toString(cfg.to).toUpperCase();
    }
    return v*cfg.factor;
  }
  function run(){
    const raw=input.value.trim(); if(raw===""){out.value="";show("");return}
    const v=cfg.kind==="base"?raw:parseFloat(raw);
    const r=convert(v);
    if(r===undefined||(typeof r==="number"&&!isFinite(r))){out.value="Invalid input";show("");return}
    out.value=typeof r==="number"?fmt(r,10):r;
    show(`<span class="big">${esc(raw)} ${esc(cfg.fromLabel)} = ${esc(out.value)} ${esc(cfg.toLabel)}</span>`);
  }
  input.addEventListener("input",run);run();
}

/* ---------- distinct tools ---------- */
const C={}; /* compute registry: slug -> fn() returns html/text */
function reg(slug,fn){C[slug]=fn}
function ageParts(dob,at){let y=at.getFullYear()-dob.getFullYear(),m=at.getMonth()-dob.getMonth(),d=at.getDate()-dob.getDate();
  if(d<0){m--;d+=new Date(at.getFullYear(),at.getMonth(),0).getDate()} if(m<0){y--;m+=12} return{y,m,d}}
reg("age-calculator",()=>{const dob=new Date(val("dob")),at=val("at")?new Date(val("at")):new Date();
  if(isNaN(dob))return"Enter your date of birth.";
  const a=ageParts(dob,at),days=Math.floor((at-dob)/864e5);
  return lines([`<span class="big">${a.y} years, ${a.m} months, ${a.d} days</span>`,
   `Total days lived: ${fmt(days,0)}`,`Total weeks: ${fmt(days/7,1)}`,`Total hours: ${fmt(days*24,0)}`])});
reg("bangladesh-govt-job-age-calculator",()=>{const dob=new Date(val("dob")),at=val("at")?new Date(val("at")):new Date(),limit=num("limit")||32;
  if(isNaN(dob))return"Enter your date of birth.";
  const a=ageParts(dob,at),exact=(at-dob)/(365.2425*864e5);
  const ok=exact<=limit;
  return lines([`<span class="big">Age on the selected date: ${a.y} years, ${a.m} months, ${a.d} days</span>`,
   ok?`Within a ${limit}-year age limit.`:`Over a ${limit}-year age limit.`,
   `Note: always check the exact age rule and cut-off date in the official job circular.`])});
reg("bmi-calculator",()=>{const w=num("weight"),h=num("height")/100;if(!(w>0&&h>0))return"Enter weight (kg) and height (cm).";
  const bmi=w/(h*h);const cat=bmi<18.5?"Underweight":bmi<25?"Healthy weight":bmi<30?"Overweight":"Obese";
  return lines([`<span class="big">BMI ${fmt(bmi,1)} — ${cat}</span>`,`Healthy weight range for your height: ${fmt(18.5*h*h,1)}–${fmt(24.9*h*h,1)} kg`])});
reg("bmr-calorie-calculator",()=>{const w=num("weight"),h=num("height"),a=num("age"),sex=val("sex"),act=parseFloat(val("activity"));
  if(!(w>0&&h>0&&a>0))return"Fill in weight, height and age.";
  const bmr=10*w+6.25*h-5*a+(sex==="male"?5:-161);
  return lines([`<span class="big">BMR ${fmt(bmr,0)} kcal/day</span>`,`Maintenance calories at your activity level: ${fmt(bmr*act,0)} kcal/day`,
   `Mild weight loss (-0.25 kg/week): ${fmt(bmr*act-275,0)} kcal/day`,`Mild weight gain (+0.25 kg/week): ${fmt(bmr*act+275,0)} kcal/day`])});
reg("body-fat-calculator",()=>{const sex=val("sex"),h=num("height"),neck=num("neck"),waist=num("waist"),hip=num("hip");
  if(!(h>0&&neck>0&&waist>neck))return"Enter height, neck and waist (cm). Women also need hip.";
  let bf; if(sex==="male")bf=495/(1.0324-0.19077*Math.log10(waist-neck)+0.15456*Math.log10(h))-450;
  else{if(!(hip>0))return"Enter hip measurement (cm).";bf=495/(1.29579-0.35004*Math.log10(waist+hip-neck)+0.22100*Math.log10(h))-450}
  return `<span class="big">Estimated body fat: ${fmt(bf,1)}%</span>\nUS Navy circumference method — an estimate, not a medical measurement.`});
reg("ideal-weight-calculator",()=>{const h=num("height")/100;if(!(h>0))return"Enter height (cm).";
  return lines([`<span class="big">${fmt(21.7*h*h,1)} kg</span>`,`Healthy range (BMI 18.5–24.9): ${fmt(18.5*h*h,1)}–${fmt(24.9*h*h,1)} kg`])});
reg("water-intake-calculator",()=>{const w=num("weight");if(!(w>0))return"Enter weight (kg).";
  return `<span class="big">${fmt(w*35/1000,2)} litres/day</span>\nAbout ${fmt(w*35/250,1)} glasses (250 ml). Increase in hot weather or heavy exercise.`});
reg("pregnancy-due-date-calculator",()=>{const lmp=new Date(val("lmp"));if(isNaN(lmp))return"Enter the first day of your last period.";
  const due=new Date(lmp.getTime()+280*864e5),now=new Date(),weeks=Math.floor((now-lmp)/(7*864e5));
  return lines([`<span class="big">Estimated due date: ${due.toDateString()}</span>`,
   weeks>=0&&weeks<45?`You are about ${weeks} weeks pregnant today.`:"",
   `Estimate only — confirm with your doctor or midwife.`])});
reg("ovulation-calculator",()=>{const lmp=new Date(val("lmp")),cycle=num("cycle")||28;if(isNaN(lmp))return"Enter the first day of your last period.";
  const ov=new Date(lmp.getTime()+(cycle-14)*864e5);
  const f1=new Date(ov.getTime()-5*864e5),f2=new Date(ov.getTime()+864e5);
  return lines([`<span class="big">Estimated ovulation: ${ov.toDateString()}</span>`,`Fertile window: ${f1.toDateString()} – ${f2.toDateString()}`,
   `Estimate only; cycles vary. Not a contraception method.`])});
reg("percentage-calculator",()=>{const a=num("a"),b=num("b");if(isNaN(a)||isNaN(b))return"Enter both numbers.";
  return lines([`<span class="big">${fmt(a,4)}% of ${fmt(b,4)} = ${fmt(a/100*b,4)}</span>`,
   b!==0?`${fmt(a,4)} is ${fmt(a/b*100,4)}% of ${fmt(b,4)}`:""])});
reg("percentage-change-calculator",()=>{const a=num("from"),b=num("to");if(!(a!==0)||isNaN(b))return"Enter starting and new values.";
  const ch=(b-a)/Math.abs(a)*100;
  return `<span class="big">${ch>=0?"+":""}${fmt(ch,2)}%</span>\nChange: ${fmt(b-a,4)}`});
reg("discount-calculator",()=>{const p=num("price"),d=num("discount");if(isNaN(p)||isNaN(d))return"Enter price and discount %.";
  return lines([`<span class="big">You pay ${money(p*(1-d/100))}</span>`,`You save ${money(p*d/100)}`])});
reg("vat-calculator",()=>{const amt=num("amount"),rate=num("rate"),mode=val("mode");if(isNaN(amt)||isNaN(rate))return"Enter amount and VAT %.";
  if(mode==="add")return lines([`<span class="big">Total incl. VAT: ${money(amt*(1+rate/100))}</span>`,`VAT part: ${money(amt*rate/100)}`]);
  const net=amt/(1+rate/100);return lines([`<span class="big">Net (excl. VAT): ${money(net)}</span>`,`VAT part: ${money(amt-net)}`])});
reg("tip-calculator",()=>{const bill=num("bill"),tip=num("tip"),people=Math.max(1,num("people")||1);
  if(isNaN(bill)||isNaN(tip))return"Enter bill and tip %.";
  const total=bill*(1+tip/100);
  return lines([`<span class="big">Total: ${money(total)}</span>`,`Tip: ${money(bill*tip/100)}`,`Per person (${people}): ${money(total/people)}`])});
reg("split-bill-calculator",()=>{const total=num("total"),people=num("people");if(!(total>=0&&people>0))return"Enter total and number of people.";
  return `<span class="big">${money(total/people)} per person</span>`});
function emi(p,annualRate,years){const r=annualRate/1200,n=years*12;if(r===0)return p/n;return p*r*Math.pow(1+r,n)/(Math.pow(1+r,n)-1)}
reg("emi-loan-calculator",()=>{const p=num("principal"),r=num("rate"),y=num("years");
  if(!(p>0&&y>0)||isNaN(r))return"Enter loan amount, yearly interest % and years.";
  const m=emi(p,r,y);return lines([`<span class="big">Monthly payment (EMI): ${money(m)}</span>`,
   `Total paid: ${money(m*y*12)}`,`Total interest: ${money(m*y*12-p)}`])});
reg("mortgage-calculator",()=>{const price=num("price"),down=num("down")||0,r=num("rate"),y=num("years");
  if(!(price>0&&y>0)||isNaN(r))return"Enter home price, interest % and years.";
  const loan=price-down,m=emi(loan,r,y);
  return lines([`<span class="big">Monthly payment: ${money(m)}</span>`,`Loan amount: ${money(loan)}`,`Total interest: ${money(m*y*12-loan)}`,
   `Excludes taxes, insurance and fees.`])});
reg("compound-interest-calculator",()=>{const p=num("principal"),r=num("rate")/100,y=num("years"),n=parseFloat(val("freq"))||1,add=num("monthly")||0;
  if(!(p>=0&&y>0)||isNaN(r))return"Enter principal, rate % and years.";
  let bal=p;const months=Math.round(y*12);
  for(let i=0;i<months;i++){bal+=add;bal*=Math.pow(1+r/n,n/12)}
  const invested=p+add*months;
  return lines([`<span class="big">Final amount: ${money(bal)}</span>`,`You put in: ${money(invested)}`,`Interest earned: ${money(bal-invested)}`])});
reg("simple-interest-calculator",()=>{const p=num("principal"),r=num("rate"),y=num("years");
  if(isNaN(p)||isNaN(r)||isNaN(y))return"Enter principal, rate % and years.";
  const i=p*r/100*y;return lines([`<span class="big">Interest: ${money(i)}</span>`,`Total: ${money(p+i)}`])});
reg("fixed-deposit-calculator",()=>{const p=num("principal"),r=num("rate")/100,y=num("years");
  if(!(p>0&&y>0)||isNaN(r))return"Enter deposit, yearly rate % and years.";
  const total=p*Math.pow(1+r/4,4*y); /* quarterly compounding, common for BD FDR */
  return lines([`<span class="big">Maturity value: ${money(total)}</span>`,`Interest: ${money(total-p)}`,
   `Assumes quarterly compounding. Actual bank terms, tax and excise duty differ.`])});
reg("sip-calculator",()=>{const m=num("monthly"),r=num("rate")/100,y=num("years");
  if(!(m>0&&y>0)||isNaN(r))return"Enter monthly amount, expected yearly return % and years.";
  const i=r/12,n=y*12,fv=i===0?m*n:m*((Math.pow(1+i,n)-1)/i)*(1+i);
  return lines([`<span class="big">Estimated value: ${money(fv)}</span>`,`Invested: ${money(m*n)}`,`Estimated gain: ${money(fv-m*n)}`,
   `Market returns are not guaranteed.`])});
reg("savings-goal-calculator",()=>{const goal=num("goal"),have=num("have")||0,r=num("rate")/100,y=num("years");
  if(!(goal>0&&y>0)||isNaN(r))return"Enter goal, rate % and years.";
  const i=r/12,n=y*12,grown=have*Math.pow(1+i,n),need=goal-grown;
  const monthly=need<=0?0:(i===0?need/n:need*i/((Math.pow(1+i,n)-1)*(1+i)));
  return `<span class="big">Save ${money(monthly)} per month</span>\nTo reach ${money(goal)} in ${y} years.`;
});
reg("retirement-calculator",()=>{const age=num("age"),ret=num("retire"),save=num("monthly"),r=num("rate")/100,have=num("have")||0;
  if(!(ret>age&&save>=0)||isNaN(r))return"Enter current age, retirement age, monthly saving and return %.";
  const i=r/12,n=(ret-age)*12,fv=have*Math.pow(1+i,n)+(i===0?save*n:save*((Math.pow(1+i,n)-1)/i)*(1+i));
  return lines([`<span class="big">Estimated fund at ${ret}: ${money(fv)}</span>`,`Years of saving: ${ret-age}`])});
reg("roi-calculator",()=>{const gain=num("gain"),cost=num("cost");if(!(cost>0)||isNaN(gain))return"Enter amount gained/returned and amount invested.";
  return lines([`<span class="big">ROI: ${fmt((gain-cost)/cost*100,2)}%</span>`,`Net profit: ${money(gain-cost)}`])});
reg("break-even-calculator",()=>{const fixed=num("fixed"),price=num("price"),cost=num("cost");
  if(!(price>cost)||isNaN(fixed))return"Enter fixed costs, price per unit and cost per unit (price must exceed cost).";
  const units=fixed/(price-cost);
  return lines([`<span class="big">Break-even: ${fmt(Math.ceil(units),0)} units</span>`,`Revenue at break-even: ${money(units*price)}`])});
reg("profit-margin-calculator",()=>{const rev=num("revenue"),cost=num("cost");if(!(rev>0)||isNaN(cost))return"Enter revenue and cost.";
  return lines([`<span class="big">Margin: ${fmt((rev-cost)/rev*100,2)}%</span>`,`Profit: ${money(rev-cost)}`,
   cost>0?`Markup on cost: ${fmt((rev-cost)/cost*100,2)}%`:""])});
reg("markup-calculator",()=>{const cost=num("cost"),m=num("markup");if(isNaN(cost)||isNaN(m))return"Enter cost and markup %.";
  return lines([`<span class="big">Selling price: ${money(cost*(1+m/100))}</span>`,`Profit per unit: ${money(cost*m/100)}`])});
reg("salary-calculator",()=>{const monthly=num("monthly"),hours=num("hours")||40;
  if(!(monthly>0))return"Enter monthly salary.";
  return lines([`<span class="big">Yearly: ${money(monthly*12)}</span>`,`Weekly: ${money(monthly*12/52)}`,
   `Daily (5-day week): ${money(monthly*12/260)}`,`Hourly at ${hours} h/week: ${money(monthly*12/(52*hours))}`])});
reg("income-tax-calculator",()=>{const income=num("income"),rate=num("rate");if(isNaN(income)||isNaN(rate))return"Enter yearly income and a flat tax rate %.";
  return lines([`<span class="big">Tax: ${money(income*rate/100)}</span>`,`Take-home: ${money(income*(1-rate/100))}`,
   `Flat-rate estimate only — real tax uses slabs, allowances and rebates.`])});
reg("zakat-calculator",()=>{const cash=num("cash")||0,gold=num("gold")||0,silver=num("silver")||0,biz=num("business")||0,debts=num("debts")||0;
  const wealth=cash+gold+silver+biz-debts;
  return lines([`<span class="big">Zakat due (2.5%): ${money(Math.max(0,wealth)*0.025)}</span>`,
   `Zakatable wealth after debts: ${money(wealth)}`,
   `Payable only if wealth stays above the nisab threshold for a lunar year. Consult a scholar for your situation.`])});
reg("electricity-bill-calculator",()=>{const watts=num("watts"),hours=num("hours"),days=num("days")||30,rate=num("rate");
  if(!(watts>0&&hours>0)||isNaN(rate))return"Enter appliance watts, hours per day and price per kWh (unit).";
  const kwh=watts/1000*hours*days;
  return lines([`<span class="big">Estimated bill: ${money(kwh*rate)}</span>`,`Energy used: ${fmt(kwh,2)} kWh in ${days} days`])});
reg("fuel-cost-calculator",()=>{const dist=num("distance"),eff=num("efficiency"),price=num("price");
  if(!(dist>0&&eff>0)||isNaN(price))return"Enter distance (km), efficiency (km per litre) and fuel price per litre.";
  const litres=dist/eff;
  return lines([`<span class="big">Fuel cost: ${money(litres*price)}</span>`,`Fuel needed: ${fmt(litres,2)} litres`])});
reg("gpa-calculator",()=>{const rows=val("courses").split("\n").map(s=>s.trim()).filter(Boolean);
  let pts=0,cr=0;const scale={"A+":4,"A":4,"A-":3.7,"B+":3.3,"B":3,"B-":2.7,"C+":2.3,"C":2,"C-":1.7,"D+":1.3,"D":1,"F":0};
  for(const row of rows){const parts=row.split(/[,\s]+/);const g=(parts[0]||"").toUpperCase(),c=parseFloat(parts[1]||"1");
    if(!(g in scale)||isNaN(c))return`Could not read line "${esc(row)}". Use format: A 3 (grade, credits), one course per line.`;
    pts+=scale[g]*c;cr+=c}
  if(!cr)return"Enter one course per line, e.g. A 3";
  return `<span class="big">GPA: ${fmt(pts/cr,2)} / 4.00</span>\nTotal credits: ${fmt(cr,1)}`});
reg("bangladesh-gpa-calculator",()=>{const rows=val("subjects").split("\n").map(s=>s.trim()).filter(Boolean);
  /* BD SSC/HSC: A+ 5, A 4, A- 3.5, B 3, C 2, D 1, F 0 */
  const scale={"A+":5,"A":4,"A-":3.5,"B":3,"C":2,"D":1,"F":0};let sum=0,n=0,failed=false;
  for(const row of rows){const g=row.toUpperCase().replace(/\s+/g,"");
    if(!(g in scale))return`Unknown grade "${esc(row)}". Use A+, A, A-, B, C, D or F — one subject per line.`;
    sum+=scale[g];n++;if(g==="F")failed=true}
  if(!n)return"Enter one grade per line (A+, A, A-, B, C, D, F).";
  return lines([`<span class="big">GPA: ${failed?"0.00 (failed a subject)":fmt(Math.min(5,sum/n),2)} / 5.00</span>`,
   `Subjects counted: ${n}. Optional (4th) subject rules differ by board — check your result sheet.`])});
reg("grade-calculator",()=>{const got=num("got"),total=num("total");if(!(total>0)||isNaN(got))return"Enter marks obtained and total marks.";
  const p=got/total*100;const g=p>=90?"A":p>=80?"B":p>=70?"C":p>=60?"D":"F";
  return `<span class="big">${fmt(p,1)}% — Grade ${g}</span>`});
reg("date-difference-calculator",()=>{const a=new Date(val("from")),b=new Date(val("to"));
  if(isNaN(a)||isNaN(b))return"Pick both dates.";
  const days=Math.round((b-a)/864e5),abs=Math.abs(days);
  return lines([`<span class="big">${fmt(abs,0)} days</span>`,`= ${fmt(abs/7,1)} weeks = about ${fmt(abs/30.44,1)} months = about ${fmt(abs/365.25,2)} years`])});
reg("business-days-calculator",()=>{let a=new Date(val("from")),b=new Date(val("to"));
  if(isNaN(a)||isNaN(b))return"Pick both dates.";if(b<a)[a,b]=[b,a];
  let count=0;for(let d=new Date(a);d<=b;d.setDate(d.getDate()+1)){const w=d.getDay();if(w!==0&&w!==6)count++}
  return `<span class="big">${count} business days</span>\nMonday–Friday, including both end dates. Public holidays not excluded.`});
reg("date-add-calculator",()=>{const a=new Date(val("from")),n=num("days");
  if(isNaN(a)||isNaN(n))return"Pick a date and number of days (negative subtracts).";
  const r=new Date(a.getTime()+n*864e5);
  return `<span class="big">${r.toDateString()}</span>`});
reg("time-duration-calculator",()=>{const h=num("hours")||0,m=num("minutes")||0,s=num("seconds")||0;
  const total=h*3600+m*60+s;
  return lines([`<span class="big">${fmt(total,0)} seconds</span>`,`= ${fmt(total/60,2)} minutes = ${fmt(total/3600,3)} hours = ${fmt(total/86400,4)} days`])});
reg("work-hours-calculator",()=>{const per=num("perday"),days=num("days"),rate=num("rate");
  if(!(per>0&&days>0))return"Enter hours per day and number of days.";
  const total=per*days;
  return lines([`<span class="big">${fmt(total,1)} hours total</span>`,isNaN(rate)?"":`Pay at ${money(rate)}/hour: ${money(total*rate)}`])});
reg("paint-calculator",()=>{const area=num("area"),coats=num("coats")||2,cover=num("coverage")||10;
  if(!(area>0&&cover>0))return"Enter wall area (m²). Coverage default 10 m² per litre per coat.";
  return `<span class="big">${fmt(area*coats/cover,1)} litres of paint</span>\nFor ${coats} coat(s). Add ~10% for wastage.`});
reg("tile-calculator",()=>{const area=num("area"),tw=num("tilew"),th=num("tileh"),waste=num("waste")||10;
  if(!(area>0&&tw>0&&th>0))return"Enter floor area (m²) and tile size (cm).";
  const each=(tw/100)*(th/100),count=Math.ceil(area/each*(1+waste/100));
  return `<span class="big">${fmt(count,0)} tiles</span>\nIncluding ${waste}% for cuts and breakage.`});
reg("concrete-calculator",()=>{const l=num("length"),w=num("width"),t=num("thickness");
  if(!(l>0&&w>0&&t>0))return"Enter length, width (m) and thickness (cm).";
  const vol=l*w*(t/100);
  return lines([`<span class="big">${fmt(vol,2)} m³ of concrete</span>`,`Order about ${fmt(vol*1.1,2)} m³ to allow for spillage.`])});
reg("heart-rate-zone-calculator",()=>{const age=num("age");if(!(age>0))return"Enter your age.";
  const max=220-age;const z=(a,b)=>`${Math.round(max*a)}–${Math.round(max*b)} bpm`;
  return lines([`<span class="big">Max heart rate ≈ ${max} bpm</span>`,`Zone 1 (50–60%): ${z(.5,.6)}`,`Zone 2 (60–70%): ${z(.6,.7)}`,
   `Zone 3 (70–80%): ${z(.7,.8)}`,`Zone 4 (80–90%): ${z(.8,.9)}`,`Zone 5 (90–100%): ${z(.9,1)}`])});
reg("running-pace-calculator",()=>{const dist=num("distance"),mins=num("minutes");
  if(!(dist>0&&mins>0))return"Enter distance (km) and time (minutes).";
  const pace=mins/dist,pm=Math.floor(pace),ps=Math.round((pace-pm)*60);
  return lines([`<span class="big">Pace: ${pm}:${String(ps).padStart(2,"0")} per km</span>`,`Speed: ${fmt(dist/(mins/60),2)} km/h`])});
reg("one-rep-max-calculator",()=>{const w=num("weight"),reps=num("reps");
  if(!(w>0&&reps>0))return"Enter weight lifted (kg) and reps.";
  return `<span class="big">Estimated 1RM: ${fmt(w*(1+reps/30),1)} kg</span>\nEpley formula. Warm up and use a spotter for heavy attempts.`});
reg("sleep-cycle-calculator",()=>{const wake=val("wake");if(!wake)return"Enter your wake-up time.";
  const [h,m]=wake.split(":").map(Number);const base=new Date();base.setHours(h,m,0,0);
  const opts=[6,5,4].map(c=>{const t=new Date(base.getTime()-(c*90+15)*60000);
    return `${c} cycles (${c*1.5} h sleep): go to bed ${t.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}`});
  return lines([`<span class="big">Wake at ${wake}</span>`,...opts,`Includes ~15 minutes to fall asleep.`])});
reg("unit-price-calculator",()=>{const price=num("price"),qty=num("quantity");
  if(!(price>=0&&qty>0))return"Enter price and quantity.";
  return `<span class="big">${money(price/qty)} per unit</span>`});
reg("inflation-calculator",()=>{const amt=num("amount"),rate=num("rate")/100,y=num("years");
  if(isNaN(amt)||isNaN(rate)||isNaN(y))return"Enter amount, yearly inflation % and years.";
  return lines([`<span class="big">Future cost: ${money(amt*Math.pow(1+rate,y))}</span>`,
   `Purchasing power of ${money(amt)} after ${y} years: ${money(amt/Math.pow(1+rate,y))}`])});
reg("loan-affordability-calculator",()=>{const income=num("income"),pct=num("percent")||30,r=num("rate"),y=num("years");
  if(!(income>0&&y>0)||isNaN(r))return"Enter monthly income, interest % and years.";
  const pay=income*pct/100,i=r/1200,n=y*12;
  const loan=i===0?pay*n:pay*(Math.pow(1+i,n)-1)/(i*Math.pow(1+i,n));
  return lines([`<span class="big">Affordable loan ≈ ${money(loan)}</span>`,`Monthly payment at ${pct}% of income: ${money(pay)}`])});

/* ---------- text tools ---------- */
const T=()=>val("input");
function outText(s){const o=$("output");if(o)o.value=s;return`<span class="big">Done</span> — result is in the output box below. Characters: ${s.length}`}
reg("word-counter",()=>{const t=T();const words=(t.match(/\S+/g)||[]).length;
  return lines([`<span class="big">${words} words</span>`,`Characters: ${t.length} (without spaces: ${t.replace(/\s/g,"").length})`,
   `Sentences: ${(t.match(/[^.!?]+[.!?]+/g)||[]).length}`,`Paragraphs: ${t.split(/\n\s*\n/).filter(s=>s.trim()).length}`,
   `Reading time: ${fmt(words/200,1)} min`])});
reg("character-counter",()=>{const t=T();
  return lines([`<span class="big">${t.length} characters</span>`,`Without spaces: ${t.replace(/\s/g,"").length}`,
   `Letters: ${(t.match(/[A-Za-z]/g)||[]).length} · Digits: ${(t.match(/\d/g)||[]).length} · Lines: ${t?t.split("\n").length:0}`])});
reg("sentence-counter",()=>`<span class="big">${(T().match(/[^.!?]+[.!?]+/g)||[]).length} sentences</span>`);
reg("paragraph-counter",()=>`<span class="big">${T().split(/\n\s*\n/).filter(s=>s.trim()).length} paragraphs</span>`);
reg("line-counter",()=>{const t=T();return `<span class="big">${t?t.split("\n").length:0} lines</span>`});
reg("case-converter",()=>{const t=T(),mode=val("mode");
  const map={upper:t.toUpperCase(),lower:t.toLowerCase(),
    title:t.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()),
    sentence:t.toLowerCase().replace(/(^\s*\w|[.!?]\s*\w)/g,c=>c.toUpperCase()),
    camel:t.toLowerCase().replace(/[^a-zA-Z0-9]+(.)/g,(m,c)=>c.toUpperCase()),
    pascal:t.toLowerCase().replace(/(^|[^a-zA-Z0-9]+)(.)/g,(m,s,c)=>c.toUpperCase()),
    snake:t.trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,""),
    kebab:t.trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,""),
    alternating:[...t].map((c,i)=>i%2?c.toUpperCase():c.toLowerCase()).join("")};
  return outText(map[mode]||t)});
reg("remove-duplicate-lines",()=>{const seen=new Set(),keep=[];
  for(const l of T().split("\n")){const k=l.trim();if(!seen.has(k)){seen.add(k);keep.push(l)}}
  return outText(keep.join("\n"))});
reg("sort-lines",()=>{const linesArr=T().split("\n").filter(l=>l.trim()!=="");
  linesArr.sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  if(val("mode")==="desc")linesArr.reverse();
  return outText(linesArr.join("\n"))});
reg("remove-extra-spaces",()=>outText(T().replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim()));
reg("remove-line-breaks",()=>outText(T().replace(/\s*\n\s*/g," ").replace(/ {2,}/g," ").trim()));
reg("find-and-replace",()=>{const f=val("find"),r=val("replace");if(!f)return"Enter the text to find.";
  const parts=T().split(f);const res=outText(parts.join(r));
  return res+`\nReplaced ${parts.length-1} occurrence(s).`});
reg("reverse-text",()=>outText([...T()].reverse().join("")));
reg("reverse-words",()=>outText(T().split("\n").map(l=>l.split(/\s+/).reverse().join(" ")).join("\n")));
reg("slug-generator",()=>outText(T().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
  .replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")));
reg("lorem-ipsum-generator",()=>{const words="lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat".split(" ");
  const n=Math.min(50,Math.max(1,num("paragraphs")||3));const paras=[];
  for(let p=0;p<n;p++){const sents=[];for(let s=0;s<4;s++){const len=6+Math.floor(Math.random()*8);
    const w=Array.from({length:len},()=>words[Math.floor(Math.random()*words.length)]);
    w[0]=w[0][0].toUpperCase()+w[0].slice(1);sents.push(w.join(" ")+".")}paras.push(sents.join(" "))}
  return outText(paras.join("\n\n"))});
reg("password-generator",()=>{const len=Math.min(128,Math.max(4,num("length")||16));
  let chars="abcdefghijklmnopqrstuvwxyz";if($("upper").checked)chars+="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if($("digits").checked)chars+="0123456789";if($("symbols").checked)chars+="!@#$%^&*()-_=+[]{}<>?";
  const buf=new Uint32Array(len);crypto.getRandomValues(buf);
  const pw=[...buf].map(x=>chars[x%chars.length]).join("");
  return outText(pw)+`\nGenerated locally with your browser's secure random generator. Never share it.`});
reg("password-strength-checker",()=>{const p=val("password");let score=0;
  if(p.length>=8)score++;if(p.length>=12)score++;if(/[a-z]/.test(p)&&/[A-Z]/.test(p))score++;
  if(/\d/.test(p))score++;if(/[^A-Za-z0-9]/.test(p))score++;
  const label=["Very weak","Weak","Fair","Good","Strong","Excellent"][score];
  return lines([`<span class="big">${label} (${score}/5)</span>`,`Length: ${p.length} characters`,
   `Checked locally — your password is not sent anywhere.`])});
reg("hashtag-generator",()=>{const tags=T().toLowerCase().replace(/[^a-z0-9\s]/g,"").split(/\s+/).filter(w=>w.length>2)
  .map(w=>"#"+w);return outText([...new Set(tags)].slice(0,30).join(" "))});
reg("username-generator",()=>{const base=T().toLowerCase().replace(/[^a-z0-9]/g,"")||"user";
  const suffixes=["","_official",".daily","_bd","_hub",".zone","_pro","_world","123","_hq"];
  return outText(suffixes.map(s=>base+s).join("\n"))});
reg("text-repeater",()=>{const n=Math.min(1000,Math.max(1,num("times")||10));
  return outText(Array(n).fill(T()).join(val("separator")==="newline"?"\n":" "))});
reg("duplicate-word-finder",()=>{const counts={};
  for(const w of T().toLowerCase().match(/[a-z0-9']+/g)||[])counts[w]=(counts[w]||0)+1;
  const dups=Object.entries(counts).filter(([,c])=>c>1).sort((a,b)=>b[1]-a[1]);
  return dups.length?lines([`<span class="big">${dups.length} repeated word(s)</span>`,
    ...dups.slice(0,30).map(([w,c])=>`${esc(w)}: ${c} times`)]):"No repeated words found."});
reg("word-frequency-counter",()=>{const counts={};
  for(const w of T().toLowerCase().match(/[a-z0-9']+/g)||[])counts[w]=(counts[w]||0)+1;
  const top=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,30);
  return top.length?lines([`<span class="big">Top words</span>`,...top.map(([w,c])=>`${esc(w)}: ${c}`)]):"Enter some text."});
reg("reading-time-calculator",()=>{const words=(T().match(/\S+/g)||[]).length;
  return lines([`<span class="big">${fmt(words/200,1)} minutes to read</span>`,`${words} words at ~200 words/minute.`])});
reg("speaking-time-calculator",()=>{const words=(T().match(/\S+/g)||[]).length;
  return lines([`<span class="big">${fmt(words/130,1)} minutes to speak</span>`,`${words} words at ~130 words/minute (typical presentation pace).`])});
reg("palindrome-checker",()=>{const s=T().toLowerCase().replace(/[^a-z0-9]/g,"");
  return s&&s===[...s].reverse().join("")?`<span class="big">Yes — it is a palindrome.</span>`:`<span class="big">No — not a palindrome.</span>`});
reg("anagram-checker",()=>{const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,"").split("").sort().join("");
  return norm(val("a"))&&norm(val("a"))===norm(val("b"))?`<span class="big">Yes — anagrams.</span>`:`<span class="big">No — not anagrams.</span>`});
const MORSE={a:".-",b:"-...",c:"-.-.",d:"-..",e:".",f:"..-.",g:"--.",h:"....",i:"..",j:".---",k:"-.-",l:".-..",m:"--",n:"-.",o:"---",p:".--.",q:"--.-",r:".-.",s:"...",t:"-",u:"..-",v:"...-",w:".--",x:"-..-",y:"-.--",z:"--..",1:".----",2:"..---",3:"...--",4:"....-",5:".....",6:"-....",7:"--...",8:"---..",9:"----.",0:"-----"};
reg("morse-code-translator",()=>{if(val("mode")==="decode"){
    const rev=Object.fromEntries(Object.entries(MORSE).map(([k,v])=>[v,k]));
    return outText(T().trim().split(/\s*\/\s*/).map(w=>w.split(/\s+/).map(c=>rev[c]||"").join("")).join(" "))}
  return outText(T().toLowerCase().split("").map(c=>c===" "?"/":(MORSE[c]||"")).filter(Boolean).join(" "))});
reg("text-to-binary-converter",()=>{if(val("mode")==="decode"){
    return outText(T().trim().split(/\s+/).map(b=>String.fromCharCode(parseInt(b,2))).join(""))}
  return outText([...T()].map(c=>c.charCodeAt(0).toString(2).padStart(8,"0")).join(" "))});
function caesar(t,shift){return t.replace(/[a-z]/gi,c=>{const base=c<="Z"?65:97;
  return String.fromCharCode((c.charCodeAt(0)-base+shift%26+26)%26+base)})}
reg("caesar-cipher",()=>outText(caesar(T(),(num("shift")||3)*(val("mode")==="decode"?-1:1))));
reg("rot13-converter",()=>outText(caesar(T(),13)));
reg("atbash-cipher",()=>outText(T().replace(/[a-z]/gi,c=>{const base=c<="Z"?65:97;
  return String.fromCharCode(base+25-(c.charCodeAt(0)-base))})));
reg("strikethrough-text-generator",()=>outText([...T()].map(c=>c+"\u0336").join("")));
reg("upside-down-text-generator",()=>{const map={a:"ɐ",b:"q",c:"ɔ",d:"p",e:"ǝ",f:"ɟ",g:"ƃ",h:"ɥ",i:"ᴉ",j:"ɾ",k:"ʞ",l:"l",m:"ɯ",n:"u",o:"o",p:"d",q:"b",r:"ɹ",s:"s",t:"ʇ",u:"n",v:"ʌ",w:"ʍ",x:"x",y:"ʎ",z:"z","?":"¿","!":"¡",".":"˙",",":"'"};
  return outText([...T().toLowerCase()].reverse().map(c=>map[c]||c).join(""))});
reg("remove-numbers-from-text",()=>outText(T().replace(/\d+/g,"")));
reg("remove-punctuation-from-text",()=>outText(T().replace(/[^\w\s]/g,"")));
reg("extract-emails-from-text",()=>{const found=[...new Set(T().match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)||[])];
  return outText(found.join("\n"))+`\nFound ${found.length} unique email address(es).`});
reg("extract-urls-from-text",()=>{const found=[...new Set(T().match(/https?:\/\/[^\s"'<>]+/g)||[])];
  return outText(found.join("\n"))+`\nFound ${found.length} unique URL(s).`});
reg("random-name-picker",()=>{const names=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!names.length)return"Enter one name per line.";
  return `<span class="big">Winner: ${esc(names[Math.floor(Math.random()*names.length)])}</span>`});
reg("emoji-picker",()=>{const emojis="😀 😂 😍 🤔 👍 👏 🙏 🔥 ⭐ ❤️ 🎉 😢 😮 💪 🌍 🏠 🚗 ✈️ 📱 💻 📷 🎵 ⚽ 🏏 🌧️ ☀️ 🌙 🍔 ☕ 🎂 🌸 🐱 🐶".split(" ");
  return lines([`<span class="big" style="font-size:1.8rem">${emojis.join(" ")}</span>`,
   `Select and copy any emoji above. On most phones, long-press to copy.`])});

/* ---------- developer / SEO tools ---------- */
reg("json-formatter",()=>{try{return outText(JSON.stringify(JSON.parse(T()),null,2))}
  catch(e){return"Invalid JSON: "+esc(e.message)}});
reg("json-validator",()=>{try{const v=JSON.parse(T());
    return `<span class="big">Valid JSON ✓</span>\nType: ${Array.isArray(v)?"array ("+v.length+" items)":typeof v}`}
  catch(e){return`<span class="big">Invalid JSON ✗</span>\n${esc(e.message)}`}});
reg("base64-encoder",()=>{try{return outText(btoa(unescape(encodeURIComponent(T()))))}catch(e){return"Could not encode."}});
reg("base64-decoder",()=>{try{return outText(decodeURIComponent(escape(atob(T().trim()))))}catch(e){return"Invalid Base64 input."}});
reg("url-encoder",()=>outText(encodeURIComponent(T())));
reg("url-decoder",()=>{try{return outText(decodeURIComponent(T().trim()))}catch(e){return"Invalid URL-encoded input."}});
reg("html-encoder",()=>outText(esc(T())));
reg("html-decoder",()=>{const ta=document.createElement("textarea");ta.innerHTML=T();return outText(ta.value)});
reg("uuid-generator",()=>{const n=Math.min(100,Math.max(1,num("count")||5));
  return outText(Array.from({length:n},()=>crypto.randomUUID()).join("\n"))});
reg("timestamp-converter",()=>{const raw=T().trim();
  if(/^\d+$/.test(raw)){const ms=raw.length>11?+raw:+raw*1000;const d=new Date(ms);
    return lines([`<span class="big">${d.toLocaleString()}</span>`,`UTC: ${d.toUTCString()}`])}
  const d=new Date(raw);if(isNaN(d))return"Enter a Unix timestamp (seconds) or a date like 2026-12-17 18:00.";
  return lines([`<span class="big">Unix: ${Math.floor(d.getTime()/1000)}</span>`,`Milliseconds: ${d.getTime()}`])});
reg("sha256-hash-generator",async()=>{const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(T()));
  const hex=[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
  return outText(hex)});
reg("color-converter",()=>{const hex=T().trim().replace(/^#/,"");
  if(!/^[0-9a-fA-F]{6}$/.test(hex))return"Enter a 6-digit hex color, e.g. #0b6e4f";
  const r=parseInt(hex.slice(0,2),16),g=parseInt(hex.slice(2,4),16),b=parseInt(hex.slice(4,6),16);
  const mx=Math.max(r,g,b)/255,mn=Math.min(r,g,b)/255;let h=0;const d=mx-mn;
  if(d){if(mx===r/255)h=((g-b)/255/d)%6;else if(mx===g/255)h=(b-r)/255/d+2;else h=(r-g)/255/d+4;h*=60;if(h<0)h+=360}
  const l=(mx+mn)/2,s=d===0?0:d/(1-Math.abs(2*l-1));
  return lines([`<span class="big">#${hex.toUpperCase()}</span>`,`RGB: rgb(${r}, ${g}, ${b})`,
   `HSL: hsl(${Math.round(h)}, ${Math.round(s*100)}%, ${Math.round(l*100)}%)`])});
reg("color-palette-generator",()=>{const base=T().trim()||"#0b6e4f";
  const m=base.replace(/^#/,"");if(!/^[0-9a-fA-F]{6}$/.test(m))return"Enter a hex color like #0b6e4f";
  const rgb=[0,2,4].map(i=>parseInt(m.slice(i,i+2),16));
  const shade=f=>"#"+rgb.map(v=>Math.max(0,Math.min(255,Math.round(f<0?v*(1+f):v+(255-v)*f)))
    .toString(16).padStart(2,"0")).join("").toUpperCase();
  const pal=[-0.6,-0.4,-0.2,0,0.2,0.4,0.6,0.8].map(shade);
  return lines([`<span class="big">${pal.join("  ")}</span>`,`Shades and tints of ${esc(base)} — copy any hex code.`])});
reg("css-gradient-generator",()=>{const a=val("color1")||"#0b6e4f",b=val("color2")||"#0a4d8c",angle=num("angle")||90;
  return outText(`background: linear-gradient(${angle}deg, ${a}, ${b});`)});
reg("meta-tag-generator",()=>{const title=val("title"),desc=val("description"),url=val("url");
  return outText(lines([`<title>${esc(title)}</title>`,
   `<meta name="description" content="${esc(desc)}">`,
   `<meta property="og:title" content="${esc(title)}">`,
   `<meta property="og:description" content="${esc(desc)}">`,
   url?`<meta property="og:url" content="${esc(url)}">`:"",
   `<meta name="twitter:card" content="summary_large_image">`]))});
reg("open-graph-generator",()=>{const title=val("title"),desc=val("description"),url=val("url"),img=val("image");
  return outText(lines([`<meta property="og:type" content="website">`,
   `<meta property="og:title" content="${esc(title)}">`,
   `<meta property="og:description" content="${esc(desc)}">`,
   url?`<meta property="og:url" content="${esc(url)}">`:"",
   img?`<meta property="og:image" content="${esc(img)}">`:""]))});
reg("robots-txt-generator",()=>{const sitemap=val("sitemap");
  return outText(lines(["User-agent: *","Allow: /","",sitemap?`Sitemap: ${sitemap}`:""]))});
reg("sitemap-generator",()=>{const urls=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!urls.length)return"Enter one URL per line.";
  return outText(lines(['<?xml version="1.0" encoding="UTF-8"?>',
   '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
   ...urls.map(u=>`  <url><loc>${esc(u)}</loc></url>`),"</urlset>"]))});
reg("utm-builder",()=>{const url=val("url");if(!url)return"Enter the page URL.";
  const p=new URLSearchParams();for(const k of["source","medium","campaign","term","content"])
    if(val(k))p.set("utm_"+k,val(k));
  return outText(url+(url.includes("?")?"&":"?")+p.toString())});
reg("regex-tester",()=>{try{const re=new RegExp(val("pattern"),val("flags")||"g");
    const matches=[...T().matchAll(re)].map(m=>m[0]);
    return lines([`<span class="big">${matches.length} match(es)</span>`,...matches.slice(0,30).map(esc)])}
  catch(e){return"Invalid regular expression: "+esc(e.message)}});
reg("css-minifier",()=>outText(T().replace(/\/\*[\s\S]*?\*\//g,"").replace(/\s+/g," ")
  .replace(/\s*([{}:;,>])\s*/g,"$1").replace(/;}/g,"}").trim()));
reg("javascript-minifier",()=>outText(T().replace(/\/\*[\s\S]*?\*\//g,"")
  .split("\n").map(l=>l.replace(/\/\/.*$/,"").trim()).filter(Boolean).join(" ")
  .replace(/\s*([{}();,=+\-*/<>])\s*/g,"$1")));
reg("html-minifier",()=>outText(T().replace(/<!--[\s\S]*?-->/g,"").replace(/>\s+</g,"><")
  .replace(/\s{2,}/g," ").trim()));
reg("sql-formatter",()=>outText(T().replace(/\s+/g," ")
  .replace(/\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|JOIN|LEFT JOIN|RIGHT JOIN|INNER JOIN|ON|AND|OR|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM)\b/gi,"\n$1")
  .trim()));
reg("jwt-decoder",()=>{try{const parts=T().trim().split(".");if(parts.length<2)return"Paste a JWT (header.payload.signature).";
    const dec=s=>JSON.stringify(JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,"+").replace(/_/g,"/"))))),null,2);
    return outText("HEADER:\n"+dec(parts[0])+"\n\nPAYLOAD:\n"+dec(parts[1]))+
      "\nDecoded locally. The signature is NOT verified — never trust an unverified token."}
  catch(e){return"Could not decode that token."}});
reg("ip-subnet-calculator",()=>{const m=T().trim().match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/);
  if(!m)return"Enter CIDR notation, e.g. 192.168.1.10/24";
  const ip=m.slice(1,5).map(Number),prefix=+m[5];
  if(ip.some(o=>o>255)||prefix>32)return"Invalid IP address or prefix.";
  const ipNum=ip.reduce((a,o)=>a*256+o,0),mask=prefix===0?0:(0xFFFFFFFF<<(32-prefix))>>>0;
  const net=(ipNum&mask)>>>0,bcast=(net|(~mask>>>0))>>>0;
  const dotted=n=>[24,16,8,0].map(s=>(n>>>s)&255).join(".");
  return lines([`<span class="big">Network: ${dotted(net)}/${prefix}</span>`,
   `Broadcast: ${dotted(bcast)}`,`Subnet mask: ${dotted(mask)}`,
   `Usable hosts: ${prefix>=31?Math.pow(2,32-prefix):fmt(Math.pow(2,32-prefix)-2,0)}`])});
reg("mac-address-generator",()=>{const n=Math.min(50,Math.max(1,num("count")||5));
  const one=()=>Array.from({length:6},()=>Math.floor(Math.random()*256).toString(16).padStart(2,"0").toUpperCase()).join(":");
  return outText(Array.from({length:n},one).join("\n"))});
reg("random-string-generator",()=>{const len=Math.min(256,Math.max(1,num("length")||16));
  const chars="abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const buf=new Uint32Array(len);crypto.getRandomValues(buf);
  return outText([...buf].map(x=>chars[x%chars.length]).join(""))});
reg("pin-generator",()=>{const len=Math.min(12,Math.max(3,num("length")||4)),count=Math.min(50,Math.max(1,num("count")||5));
  const buf=new Uint32Array(len*count);crypto.getRandomValues(buf);
  const pins=[];for(let i=0;i<count;i++)pins.push([...buf.slice(i*len,(i+1)*len)].map(x=>x%10).join(""));
  return outText(pins.join("\n"))});
reg("px-to-rem-converter",()=>{const px=num("px"),base=num("base")||16;
  if(isNaN(px))return"Enter a pixel value.";
  return lines([`<span class="big">${fmt(px/base,4)} rem</span>`,`At a root font size of ${base}px.`])});
reg("aspect-ratio-calculator",()=>{const w=num("width"),h=num("height");
  if(!(w>0&&h>0))return"Enter width and height.";
  const gcd=(a,b)=>b?gcd(b,a%b):a,g=gcd(Math.round(w),Math.round(h));
  return lines([`<span class="big">${Math.round(w)/g}:${Math.round(h)/g}</span>`,`Decimal ratio: ${fmt(w/h,4)}`])});
reg("markdown-table-generator",()=>{const rows=T().split("\n").map(l=>l.split(",").map(c=>c.trim())).filter(r=>r.length&&r[0]);
  if(rows.length<1)return"Enter CSV rows — first row is the header.";
  const head=rows[0],sep=head.map(()=> "---");
  return outText([head,sep,...rows.slice(1)].map(r=>"| "+r.join(" | ")+" |").join("\n"))});
reg("csv-to-json-converter",()=>{const rows=T().trim().split("\n").map(l=>l.split(",").map(c=>c.trim()));
  if(rows.length<2)return"Enter CSV with a header row.";
  const head=rows[0],objs=rows.slice(1).map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]??""])));
  return outText(JSON.stringify(objs,null,2))});
reg("json-to-csv-converter",()=>{try{const arr=JSON.parse(T());
    if(!Array.isArray(arr)||!arr.length)return"Paste a JSON array of objects.";
    const head=[...new Set(arr.flatMap(o=>Object.keys(o)))];
    return outText([head.join(","),...arr.map(o=>head.map(h=>JSON.stringify(o[h]??"")).join(","))].join("\n"))}
  catch(e){return"Invalid JSON: "+esc(e.message)}});
reg("html-table-generator",()=>{const rows=T().split("\n").map(l=>l.split(",").map(c=>c.trim())).filter(r=>r[0]);
  if(!rows.length)return"Enter CSV rows — first row is the header.";
  const tr=(cells,tag)=>"  <tr>"+cells.map(c=>`<${tag}>${esc(c)}</${tag}>`).join("")+"</tr>";
  return outText(["<table>",tr(rows[0],"th"),...rows.slice(1).map(r=>tr(r,"td")),"</table>"].join("\n"))});
reg("cron-expression-explainer",()=>{const p=T().trim().split(/\s+/);
  if(p.length!==5)return"Enter a 5-field cron expression, e.g. 30 9 * * 1-5";
  const names=["minute","hour","day of month","month","day of week"];
  return lines([`<span class="big">Cron schedule</span>`,
    ...p.map((f,i)=>`${names[i]}: ${f==="*"?"every "+names[i]:esc(f)}`)])});
reg("keyword-density-checker",()=>{const words=T().toLowerCase().match(/[a-z0-9']+/g)||[];
  if(!words.length)return"Enter your article text.";
  const counts={};for(const w of words)counts[w]=(counts[w]||0)+1;
  const top=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,15);
  return lines([`<span class="big">${words.length} words total</span>`,
    ...top.map(([w,c])=>`${esc(w)}: ${c} (${fmt(c/words.length*100,2)}%)`)])});
reg("meta-length-checker",()=>{const title=val("title"),desc=val("description");
  const verdict=(n,lo,hi)=>n<lo?"a bit short":n>hi?"too long — may be truncated":"good length";
  return lines([`<span class="big">Title: ${title.length} characters (${verdict(title.length,30,60)})</span>`,
   `Description: ${desc.length} characters (${verdict(desc.length,120,160)})`])});

/* ---------- number & everyday tools ---------- */
const ONES=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
const TENS=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
function wordsUnder1000(n){let s="";if(n>=100){s+=ONES[Math.floor(n/100)]+" hundred";n%=100;if(n)s+=" "}
  if(n>=20){s+=TENS[Math.floor(n/10)];if(n%10)s+="-"+ONES[n%10]}else if(n>0)s+=ONES[n];return s}
function numberToWords(n){if(n===0)return"zero";if(n<0)return"minus "+numberToWords(-n);
  const scales=[[1e9,"billion"],[1e6,"million"],[1e3,"thousand"]];let s="";
  for(const[v,name]of scales){if(n>=v){s+=wordsUnder1000(Math.floor(n/v))+" "+name+" ";n%=v}}
  if(n)s+=wordsUnder1000(n);return s.trim()}
reg("number-to-words-converter",()=>{const n=num("number");
  if(isNaN(n)||Math.abs(n)>=1e12)return"Enter a whole number under one trillion.";
  return `<span class="big">${esc(numberToWords(Math.trunc(n)))}</span>`});
reg("roman-numeral-converter",()=>{const raw=T().trim().toUpperCase();
  if(/^\d+$/.test(raw)){let n=+raw;if(n<1||n>3999)return"Enter a number from 1 to 3999.";
    const table=[[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
    let s="";for(const[v,r]of table){while(n>=v){s+=r;n-=v}}return`<span class="big">${s}</span>`}
  const vals={I:1,V:5,X:10,L:50,C:100,D:500,M:1000};let total=0;
  for(let i=0;i<raw.length;i++){const cur=vals[raw[i]],next=vals[raw[i+1]]||0;
    if(!cur)return"Enter a number (1–3999) or a Roman numeral like XIV.";
    total+=cur<next?-cur:cur}
  return `<span class="big">${total}</span>`});
reg("prime-number-checker",()=>{const n=num("number");
  if(!Number.isInteger(n)||n<2)return"Enter a whole number of 2 or more.";
  let prime=true;for(let i=2;i*i<=n;i++)if(n%i===0){prime=false;break}
  return `<span class="big">${fmt(n,0)} is ${prime?"a prime number ✓":"not prime ✗"}</span>`});
reg("factorial-calculator",()=>{const n=num("number");
  if(!Number.isInteger(n)||n<0||n>170)return"Enter a whole number from 0 to 170.";
  let f=1;for(let i=2;i<=n;i++)f*=i;
  return `<span class="big">${n}! = ${fmt(f,6)}</span>`});
reg("gcd-lcm-calculator",()=>{const a=Math.abs(num("a")),b=Math.abs(num("b"));
  if(!(a>0&&b>0))return"Enter two positive whole numbers.";
  const gcd=(x,y)=>y?gcd(y,x%y):x,g=gcd(a,b);
  return lines([`<span class="big">GCD: ${g}</span>`,`LCM: ${fmt(a*b/g,0)}`])});
reg("fraction-simplifier",()=>{let a=num("numerator"),b=num("denominator");
  if(isNaN(a)||!b)return"Enter numerator and denominator.";
  const gcd=(x,y)=>y?gcd(y,x%y):x,g=gcd(Math.abs(a),Math.abs(b));
  return lines([`<span class="big">${a/g} / ${b/g}</span>`,`Decimal: ${fmt(a/b,6)}`])});
reg("decimal-to-fraction-converter",()=>{const x=num("decimal");if(isNaN(x))return"Enter a decimal number.";
  const den=1000000;let n=Math.round(x*den),d=den;
  const gcd=(a,b)=>b?gcd(b,a%b):a,g=gcd(Math.abs(n),d);
  return `<span class="big">${n/g} / ${d/g}</span>`});
reg("average-calculator",()=>{const nums=T().split(/[\s,]+/).map(Number).filter(n=>!isNaN(n));
  if(!nums.length)return"Enter numbers separated by spaces or commas.";
  const sorted=[...nums].sort((a,b)=>a-b),mid=Math.floor(nums.length/2);
  const median=nums.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
  return lines([`<span class="big">Average: ${fmt(nums.reduce((a,b)=>a+b,0)/nums.length,4)}</span>`,
   `Median: ${fmt(median,4)} · Min: ${fmt(sorted[0],4)} · Max: ${fmt(sorted[sorted.length-1],4)} · Count: ${nums.length}`])});
reg("standard-deviation-calculator",()=>{const nums=T().split(/[\s,]+/).map(Number).filter(n=>!isNaN(n));
  if(nums.length<2)return"Enter at least two numbers.";
  const mean=nums.reduce((a,b)=>a+b,0)/nums.length;
  const sd=Math.sqrt(nums.reduce((a,b)=>a+(b-mean)**2,0)/nums.length);
  return lines([`<span class="big">Standard deviation: ${fmt(sd,4)}</span>`,`Mean: ${fmt(mean,4)} · Variance: ${fmt(sd*sd,4)}`])});
reg("quadratic-equation-solver",()=>{const a=num("a"),b=num("b"),c=num("c");
  if(!a||isNaN(b)||isNaN(c))return"Enter a, b, c for ax² + bx + c = 0 (a ≠ 0).";
  const disc=b*b-4*a*c;
  if(disc<0)return"No real solutions (discriminant is negative).";
  return lines([`<span class="big">x = ${fmt((-b+Math.sqrt(disc))/(2*a),6)}</span>`,
   `x = ${fmt((-b-Math.sqrt(disc))/(2*a),6)}`])});
reg("pythagoras-theorem-calculator",()=>{const a=num("a"),b=num("b");
  if(!(a>0&&b>0))return"Enter the two shorter sides a and b.";
  return `<span class="big">Hypotenuse c = ${fmt(Math.hypot(a,b),4)}</span>`});
reg("circle-calculator",()=>{const r=num("radius");if(!(r>0))return"Enter the radius.";
  return lines([`<span class="big">Area: ${fmt(Math.PI*r*r,4)}</span>`,
   `Circumference: ${fmt(2*Math.PI*r,4)} · Diameter: ${fmt(2*r,4)}`])});
reg("triangle-area-calculator",()=>{const b=num("base"),h=num("height");
  if(!(b>0&&h>0))return"Enter base and height.";
  return `<span class="big">Area: ${fmt(b*h/2,4)}</span>`});
reg("multiplication-table-generator",()=>{const n=num("number"),upto=Math.min(100,Math.max(1,num("upto")||12));
  if(isNaN(n))return"Enter a number.";
  return lines([`<span class="big">Table of ${fmt(n,2)}</span>`,
    ...Array.from({length:upto},(_,i)=>`${fmt(n,2)} × ${i+1} = ${fmt(n*(i+1),2)}`)])});
reg("random-number-generator",()=>{const min=num("min"),max=num("max"),count=Math.min(100,Math.max(1,num("count")||1));
  if(isNaN(min)||isNaN(max)||max<min)return"Enter a minimum and maximum.";
  const nums=Array.from({length:count},()=>Math.floor(Math.random()*(max-min+1))+min);
  return `<span class="big">${nums.join(", ")}</span>`});
reg("dice-roller",()=>{const n=Math.min(20,Math.max(1,num("dice")||1));
  const rolls=Array.from({length:n},()=>1+Math.floor(Math.random()*6));
  return lines([`<span class="big">🎲 ${rolls.join("  ")}</span>`,`Total: ${rolls.reduce((a,b)=>a+b,0)}`])});
reg("coin-flip",()=>`<span class="big">${Math.random()<0.5?"Heads":"Tails"}</span>`);
reg("scientific-calculator",()=>{const expr=T().trim();
  if(!/^[\d+\-*/().\s%^]+$/.test(expr))return"Use numbers and + - * / ( ) % ^ only. Example: (12+8)*3^2";
  try{const v=Function('"use strict";return('+expr.replace(/\^/g,"**")+')')();
    return `<span class="big">= ${fmt(v,10)}</span>`}catch(e){return"Could not calculate that expression."}});
let timerId=null;
reg("stopwatch",()=>{const disp=$("result");let start=Date.now(),elapsed=0;
  clearInterval(timerId);
  timerId=setInterval(()=>{const t=elapsed+Date.now()-start;
    const s=Math.floor(t/1000);disp.innerHTML=`<span class="big">${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}.${Math.floor(t%1000/100)}</span>\nPress Calculate again to restart.`},100);
  return"Stopwatch running…"});
reg("countdown-timer",()=>{const mins=num("minutes");if(!(mins>0))return"Enter minutes.";
  const disp=$("result");let remain=Math.round(mins*60);clearInterval(timerId);
  const tick=()=>{disp.innerHTML=`<span class="big">${String(Math.floor(remain/60)).padStart(2,"0")}:${String(remain%60).padStart(2,"0")}</span>`+
    (remain<=0?"\n⏰ Time is up!":"");if(remain<=0)clearInterval(timerId);remain--};
  tick();timerId=setInterval(tick,1000);return"Countdown running…"});
reg("pomodoro-timer",()=>{const disp=$("result");let remain=25*60;clearInterval(timerId);
  const tick=()=>{disp.innerHTML=`<span class="big">🍅 ${String(Math.floor(remain/60)).padStart(2,"0")}:${String(remain%60).padStart(2,"0")}</span>`+
    (remain<=0?"\nFocus session complete — take a 5-minute break.":"\nFocus time. Keep this tab open.");
    if(remain<=0)clearInterval(timerId);remain--};
  tick();timerId=setInterval(tick,1000);return"Pomodoro started (25 minutes)…"});

/* ---------- batch 3: international tools ---------- */
reg("mortgage-payment-calculator-piti",()=>{const price=num("price"),down=num("down")||0,r=num("rate"),y=num("years"),
  taxRate=num("taxrate")||0,ins=num("insurance")||0,pmiRate=num("pmi")||0;
  if(!(price>0&&y>0)||isNaN(r))return"Enter home price, interest % and term.";
  const loan=price-down,pi=emi(loan,r,y),tax=price*taxRate/100/12,insM=ins/12,pmiM=loan*pmiRate/100/12;
  return lines([`<span class="big">Total monthly payment ≈ ${money(pi+tax+insM+pmiM)}</span>`,
   `Principal & interest: ${money(pi)}`,`Property tax: ${money(tax)}`,`Home insurance: ${money(insM)}`,
   pmiM>0?`PMI: ${money(pmiM)}`:"",`Estimate only — taxes, insurance and PMI vary by location and lender.`])});
reg("sales-tax-calculator",()=>{const amt=num("amount"),rate=num("rate"),mode=val("mode");
  if(isNaN(amt)||isNaN(rate))return"Enter amount and combined sales tax %.";
  if(mode==="add")return lines([`<span class="big">Total with tax: ${money(amt*(1+rate/100))}</span>`,`Tax: ${money(amt*rate/100)}`]);
  const net=amt/(1+rate/100);
  return lines([`<span class="big">Pre-tax price: ${money(net)}</span>`,`Tax included: ${money(amt-net)}`])});
reg("gst-calculator",()=>{const amt=num("amount"),rate=parseFloat(val("rate")),mode=val("mode");
  if(isNaN(amt))return"Enter the amount.";
  if(mode==="add")return lines([`<span class="big">Total incl. GST: ${money(amt*(1+rate/100))}</span>`,`GST: ${money(amt*rate/100)}`]);
  const net=amt/(1+rate/100);
  return lines([`<span class="big">Price excl. GST: ${money(net)}</span>`,`GST included: ${money(amt-net)}`])});
reg("take-home-pay-calculator",()=>{const salary=num("salary"),tax=num("tax"),ded=num("deductions")||0;
  if(!(salary>0)||isNaN(tax))return"Enter yearly salary and estimated tax %.";
  const yearly=salary*(1-tax/100)-ded*12;
  return lines([`<span class="big">Take-home ≈ ${money(yearly/12)} / month</span>`,
   `Bi-weekly: ${money(yearly/26)} · Weekly: ${money(yearly/52)} · Yearly: ${money(yearly)}`,
   `Rough estimate with a flat tax rate — real payroll uses tax brackets and allowances.`])});
reg("hourly-to-salary-calculator",()=>{const h=num("hourly"),hours=num("hours")||40,weeks=num("weeks")||52;
  if(!(h>0))return"Enter your hourly wage.";
  return lines([`<span class="big">Yearly pay: ${money(h*hours*weeks)}</span>`,
   `Weekly: ${money(h*hours)} · Monthly (average): ${money(h*hours*weeks/12)}`])});
reg("overtime-pay-calculator",()=>{const h=num("hourly"),regH=num("regular")||0,ot=num("overtime")||0,mult=num("multiplier")||1.5;
  if(!(h>0))return"Enter your hourly wage.";
  return lines([`<span class="big">Weekly pay: ${money(h*regH+h*mult*ot)}</span>`,
   `Regular: ${money(h*regH)} · Overtime (${ot} h at ${mult}×): ${money(h*mult*ot)}`])});
reg("401k-calculator",()=>{const bal=num("balance")||0,monthly=num("monthly")||0,match=num("match")||0,
  r=num("rate")/100,y=num("years");
  if(!(y>0)||isNaN(r))return"Enter monthly contribution, return % and years.";
  const i=r/12,n=Math.round(y*12);
  const fv=bal*Math.pow(1+i,n)+(i===0?(monthly+match)*n:(monthly+match)*((Math.pow(1+i,n)-1)/i)*(1+i));
  return lines([`<span class="big">Estimated 401(k) at retirement: ${money(fv)}</span>`,
   `Your contributions: ${money(monthly*n)} · Employer match: ${money(match*n)}`,
   `Estimate only — investment returns are not guaranteed.`])});
reg("cagr-calculator",()=>{const s=num("start"),e=num("end"),y=num("years");
  if(!(s>0&&e>0&&y>0))return"Enter starting value, ending value and years.";
  return `<span class="big">CAGR: ${fmt((Math.pow(e/s,1/y)-1)*100,2)}% per year</span>`});
reg("rent-vs-buy-calculator",()=>{const rent=num("rent"),price=num("price"),down=num("down")||0,r=num("rate"),
  y=num("years"),app=num("appreciation")||0,rise=num("rentrise")||0;
  if(!(rent>0&&price>0&&y>0)||isNaN(r))return"Enter rent, home price, mortgage rate % and years.";
  let totalRent=0,monthlyRent=rent;
  for(let yr=0;yr<y;yr++){totalRent+=monthlyRent*12;monthlyRent*=1+rise/100}
  const loan=price-down,pay=emi(loan,r,30),months=Math.round(y*12),i=r/1200;
  const bal=i===0?loan-pay*months:loan*Math.pow(1+i,months)-pay*((Math.pow(1+i,months)-1)/i);
  const homeValue=price*Math.pow(1+app/100,y),equity=homeValue-Math.max(0,bal);
  const buyCost=down+pay*months-equity;
  return lines([`<span class="big">${buyCost<totalRent?"Buying":"Renting"} looks cheaper over ${y} years (rough estimate)</span>`,
   `Total rent paid: ${money(totalRent)}`,
   `Net cost of buying (down + payments − equity): ${money(buyCost)}`,
   `Estimated home value then: ${money(homeValue)} · Equity: ${money(equity)}`,
   `Simplified: excludes taxes, insurance, maintenance, selling costs and investment returns on the down payment. Not financial advice.`])});
reg("home-affordability-calculator",()=>{const income=num("income"),debts=num("debts")||0,down=num("down")||0,
  r=num("rate"),y=num("years");
  if(!(income>0&&y>0)||isNaN(r))return"Enter monthly income, mortgage rate % and term.";
  const budget=Math.min(income*0.28,income*0.36-debts);
  if(budget<=0)return"With those debts, the 28/36 rule leaves no housing budget.";
  const i=r/1200,n=y*12,loan=i===0?budget*n:budget*(Math.pow(1+i,n)-1)/(i*Math.pow(1+i,n));
  return lines([`<span class="big">Affordable home price ≈ ${money(loan+down)}</span>`,
   `Monthly housing budget (28% rule): ${money(budget)}`,`Loan amount: ${money(loan)}`,
   `Estimate only — lenders also check credit score, taxes, insurance and total debt-to-income.`])});
reg("auto-loan-calculator",()=>{const price=num("price"),down=num("down")||0,trade=num("trade")||0,
  r=num("rate"),months=num("months");
  if(!(price>0&&months>0)||isNaN(r))return"Enter vehicle price, rate % and term in months.";
  const loan=Math.max(0,price-down-trade),m=emi(loan,r,months/12);
  return lines([`<span class="big">Monthly payment: ${money(m)}</span>`,`Amount financed: ${money(loan)}`,
   `Total interest: ${money(m*months-loan)}`])});
reg("credit-card-payoff-calculator",()=>{let bal=num("balance");const apr=num("apr"),pay=num("payment");
  if(!(bal>0&&pay>0)||isNaN(apr))return"Enter balance, APR % and monthly payment.";
  const i=apr/1200;if(pay<=bal*i)return"That payment does not even cover monthly interest — the balance would never fall.";
  let months=0,interest=0;
  while(bal>0&&months<1200){const int=bal*i;interest+=int;bal+=int-Math.min(pay,bal+int);months++}
  return lines([`<span class="big">Debt-free in ${months} months (${fmt(months/12,1)} years)</span>`,
   `Total interest paid: ${money(interest)}`])});
reg("invoice-generator",()=>{const qty=num("qty")||1,price=num("price"),tax=num("tax")||0;
  if(isNaN(price))return"Enter the unit price.";
  const sub=qty*price,taxAmt=sub*tax/100;
  return outText(lines(["INVOICE",val("business")?`From: ${val("business")}`:"",val("client")?`Billed to: ${val("client")}`:"",
   `Date: ${new Date().toLocaleDateString("en-GB")}`,"",
   `${val("item")||"Item"} × ${qty} @ ${money(price)} = ${money(sub)}`,
   tax>0?`Tax (${tax}%): ${money(taxAmt)}`:"",`TOTAL DUE: ${money(sub+taxAmt)}`]))});
reg("exchange-rate-calculator",()=>{const amt=num("amount"),rate=num("rate"),mode=val("mode");
  if(isNaN(amt)||!(rate>0))return"Enter amount and the exchange rate you were quoted.";
  const res=mode==="divide"?amt/rate:amt*rate;
  return lines([`<span class="big">Converted amount: ${fmt(res,2)}</span>`,
   `Using your entered rate of ${fmt(rate,6)} — check a live source before exchanging money.`])});
reg("bmi-calculator-imperial",()=>{const lb=num("pounds"),ft=num("feet")||0,inch=num("inches")||0;
  const totalIn=ft*12+inch;
  if(!(lb>0&&totalIn>0))return"Enter weight (lb) and height (ft/in).";
  const bmi=703*lb/(totalIn*totalIn);
  const cat=bmi<18.5?"Underweight":bmi<25?"Healthy weight":bmi<30?"Overweight":"Obese";
  return lines([`<span class="big">BMI ${fmt(bmi,1)} — ${cat}</span>`,
   `Healthy weight range for your height: ${fmt(18.5*totalIn*totalIn/703,0)}–${fmt(24.9*totalIn*totalIn/703,0)} lb`])});
reg("macro-calculator",()=>{const cal=num("calories"),p=num("protein"),c=num("carbs"),f=num("fat");
  if(!(cal>0)||isNaN(p)||isNaN(c)||isNaN(f))return"Enter calories and macro percentages.";
  const sum=p+c+f;
  return lines([`<span class="big">Protein ${fmt(cal*p/100/4,0)} g · Carbs ${fmt(cal*c/100/4,0)} g · Fat ${fmt(cal*f/100/9,0)} g</span>`,
   sum!==100?`Note: your percentages add up to ${sum}%, not 100%.`:"Daily targets at your chosen split."])});
reg("calorie-deficit-calculator",()=>{const maint=num("maintenance"),def=num("deficit"),weeks=num("weeks");
  if(!(maint>0&&def>0&&weeks>0))return"Enter maintenance calories, daily deficit and weeks.";
  const kg=def*7*weeks/7700;
  return lines([`<span class="big">Estimated loss: ${fmt(kg,1)} kg (${fmt(kg*2.20462,1)} lb) in ${weeks} weeks</span>`,
   `Eat about ${fmt(maint-def,0)} kcal/day. Rough estimate — real weight loss slows as you get lighter. Consult a professional for personal advice.`])});
reg("waist-to-height-ratio-calculator",()=>{const waist=num("waist"),height=num("height");
  if(!(waist>0&&height>0))return"Enter waist and height (same units).";
  const ratio=waist/height;
  const label=ratio<0.4?"below the usual range":ratio<0.5?"healthy range":ratio<0.6?"increased health risk":"high health risk";
  return lines([`<span class="big">Ratio: ${fmt(ratio,2)} — ${label}</span>`,
   `Guideline: keep your waist under half your height (ratio below 0.5). General information, not medical advice.`])});
reg("vo2-max-calculator",()=>{const d=num("distance");
  if(!(d>0))return"Enter metres run in 12 minutes.";
  return lines([`<span class="big">Estimated VO2 max: ${fmt((d-504.9)/44.73,1)} ml/kg/min</span>`,
   `Cooper test estimate. A lab test is needed for an exact value.`])});
reg("race-time-predictor",()=>{const d1=num("distance1"),t1=num("minutes1"),d2=num("distance2");
  if(!(d1>0&&t1>0&&d2>0))return"Enter known distance, your time in minutes, and target distance.";
  const t2=t1*Math.pow(d2/d1,1.06);
  const h=Math.floor(t2/60),m=Math.round(t2%60);
  return lines([`<span class="big">Predicted time: ${h>0?h+" h ":""}${m} min</span>`,
   `Riegel formula estimate — assumes similar training and conditions.`])});
reg("marathon-pace-calculator",()=>{const h=num("hours")||0,m=num("minutes")||0,total=h*60+m;
  if(!(total>0))return"Enter your goal time.";
  const perKm=total/42.195,perMile=total/26.2188;
  const pace=x=>`${Math.floor(x)}:${String(Math.round((x%1)*60)).padStart(2,"0")}`;
  return lines([`<span class="big">Pace: ${pace(perKm)} /km · ${pace(perMile)} /mile</span>`,
   `Halfway split: ${Math.floor(total/2/60)}:${String(Math.round((total/2)%60)).padStart(2,"0")}`])});
reg("walking-calorie-calculator",()=>{const w=num("weight"),mins=num("minutes"),met=parseFloat(val("pace"));
  if(!(w>0&&mins>0))return"Enter weight (kg) and minutes walked.";
  return `<span class="big">About ${fmt(met*w*mins/60,0)} kcal burned</span>\nMET-based estimate for your chosen pace.`});
reg("time-zone-converter",()=>{const when=val("when"),from=val("from"),to=val("to");
  if(!when)return"Pick a date and time.";
  const m=when.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);if(!m)return"Pick a valid date and time.";
  const guess=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]);
  const offsetAt=(tz,utcMs)=>{const parts=new Intl.DateTimeFormat("en-US",{timeZone:tz,hour12:false,
    year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"})
    .formatToParts(new Date(utcMs)).reduce((o,p)=>(o[p.type]=p.value,o),{});
    return Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour%24,+parts.minute,+parts.second)-utcMs};
  let utc=guess-offsetAt(from,guess);utc=guess-offsetAt(from,utc);
  const fmtTz=tz=>new Intl.DateTimeFormat("en-GB",{timeZone:tz,weekday:"short",day:"numeric",month:"short",
    year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(utc));
  return lines([`<span class="big">${esc(fmtTz(to))}</span>`,`in ${esc(to.replace(/_/g," "))}`,
   `= ${esc(fmtTz(from))} in ${esc(from.replace(/_/g," "))}. Daylight saving handled by your browser's timezone data.`])});
reg("days-until-calculator",()=>{const d=new Date(val("date"));if(isNaN(d))return"Pick a target date.";
  const today=new Date();today.setHours(0,0,0,0);d.setHours(0,0,0,0);
  const days=Math.round((d-today)/864e5);
  return `<span class="big">${days>0?days+" day(s) to go":days===0?"That is today!":Math.abs(days)+" day(s) ago"}</span>`});
reg("hours-between-times-calculator",()=>{const s=val("start"),e=val("end"),brk=num("break")||0;
  if(!s||!e)return"Enter start and end times.";
  const toMin=t=>{const[a,b]=t.split(":").map(Number);return a*60+b};
  let diff=toMin(e)-toMin(s);if(diff<0)diff+=1440;diff-=brk;
  if(diff<0)return"Break is longer than the shift.";
  return lines([`<span class="big">${Math.floor(diff/60)} h ${diff%60} min</span>`,`Decimal hours: ${fmt(diff/60,2)}`])});
reg("mpg-calculator",()=>{const miles=num("miles"),gal=num("gallons");
  if(!(miles>0&&gal>0))return"Enter miles driven and US gallons used.";
  const mpg=miles/gal;
  return lines([`<span class="big">${fmt(mpg,1)} mpg (US)</span>`,
   `= ${fmt(235.214583/mpg,1)} L/100km · ${fmt(mpg*0.425143707,1)} km/L`])});
reg("road-trip-cost-calculator",()=>{const miles=num("miles"),mpg=num("mpg"),price=num("price"),people=Math.max(1,num("people")||1);
  if(!(miles>0&&mpg>0)||isNaN(price))return"Enter distance (miles), mpg and fuel price per gallon.";
  const gal=miles/mpg,cost=gal*price;
  return lines([`<span class="big">Fuel cost: ${money(cost)}</span>`,`Fuel needed: ${fmt(gal,1)} gallons`,
   people>1?`Per person (${people}): ${money(cost/people)}`:""])});
reg("ev-charging-cost-calculator",()=>{const batt=num("battery"),from=num("from"),to=num("to"),price=num("price");
  if(!(batt>0)||isNaN(from)||isNaN(to)||isNaN(price))return"Enter battery size, charge percentages and price per kWh.";
  const kwh=batt*Math.max(0,to-from)/100;
  return lines([`<span class="big">Charging cost ≈ ${money(kwh*price)}</span>`,`Energy added: ${fmt(kwh,1)} kWh (before charging losses).`])});
reg("solar-panel-calculator",()=>{const kwh=num("kwh"),sun=num("sun"),watts=num("watts");
  if(!(kwh>0&&sun>0&&watts>0))return"Enter monthly kWh use, peak sun hours and panel wattage.";
  const kwNeeded=kwh/30/sun/0.8,panels=Math.ceil(kwNeeded*1000/watts);
  return lines([`<span class="big">About ${panels} panels (${fmt(panels*watts/1000,1)} kW system)</span>`,
   `Assumes 80% system efficiency. Roof angle, shade and season change real output — get a site survey for a quote.`])});
reg("flooring-calculator",()=>{const l=num("length"),w=num("width"),cov=num("coverage"),waste=num("waste")||0,boxPrice=num("boxprice");
  if(!(l>0&&w>0&&cov>0))return"Enter room length/width (ft) and coverage per box (sq ft).";
  const area=l*w,boxes=Math.ceil(area*(1+waste/100)/cov);
  return lines([`<span class="big">${boxes} box(es) needed</span>`,`Room area: ${fmt(area,0)} sq ft (incl. ${waste}% wastage: ${fmt(area*(1+waste/100),0)} sq ft)`,
   isNaN(boxPrice)?"":`Estimated cost: ${money(boxes*boxPrice)}`])});
reg("mulch-calculator",()=>{const area=num("area"),depth=num("depth");
  if(!(area>0&&depth>0))return"Enter bed area (sq ft) and depth (inches).";
  const cubicYards=area*(depth/12)/27;
  return lines([`<span class="big">${fmt(cubicYards,2)} cubic yards</span>`,
   `= ${fmt(cubicYards*27,1)} cubic feet · about ${Math.ceil(cubicYards*27/2)} bags (2 cu ft each)`])});
reg("final-grade-calculator",()=>{const cur=num("current"),des=num("desired"),w=num("weight");
  if(isNaN(cur)||isNaN(des)||!(w>0&&w<=100))return"Enter current grade %, desired grade % and final weight %.";
  const needed=(des-cur*(1-w/100))/(w/100);
  return lines([`<span class="big">You need ${fmt(needed,1)}% on the final</span>`,
   needed>100?"That is above 100% — the target grade is out of reach.":needed<=0?"You have already secured the target grade.":"Good luck!"])});
reg("dog-age-calculator",()=>{const y=num("years");if(!(y>0))return"Enter your dog's age in years.";
  const human=y<=1?15*y:y<=2?15+9*(y-1):24+5*(y-2);
  return lines([`<span class="big">About ${fmt(human,0)} human years</span>`,
   `AVMA guideline; large breeds age faster than small ones.`])});
reg("pool-volume-calculator",()=>{const l=num("length"),w=num("width"),d=num("depth");
  if(!(l>0&&w>0&&d>0))return"Enter length, width and average depth (ft).";
  const cubicFt=l*w*d,gallons=cubicFt*7.48052;
  return lines([`<span class="big">${fmt(gallons,0)} US gallons</span>`,`= ${fmt(gallons*3.785411784,0)} litres · ${fmt(cubicFt,0)} cubic feet`])});
reg("oven-temperature-converter",()=>{const f=num("fahrenheit");if(isNaN(f))return"Enter temperature in °F.";
  const chart=[[275,140,1],[300,150,2],[325,165,3],[350,180,4],[375,190,5],[400,200,6],[425,220,7],[450,230,8],[475,240,9],[500,260,10]];
  const nearest=chart.reduce((a,b)=>Math.abs(b[0]-f)<Math.abs(a[0]-f)?b:a);
  return lines([`<span class="big">${fmt(f,0)}°F = ${fmt((f-32)*5/9,0)}°C ≈ Gas Mark ${nearest[2]}</span>`,
   `Gas Mark values follow the standard approximate chart (Gas Mark ${nearest[2]} ≈ ${nearest[0]}°F / ${nearest[1]}°C). Fan ovens usually need 20°C less.`])});
reg("recipe-scaler",()=>{const from=num("from"),to=num("to");
  if(!(from>0&&to>0))return"Enter original and new servings.";
  const factor=to/from;
  const scaled=T().split("\n").map(line=>line.replace(/\d+(?:\.\d+)?(?:\/\d+)?/g,m=>{
    const v=m.includes("/")?m.split("/").reduce((a,b)=>a/b):parseFloat(m);
    return fmt(v*factor,2)})).join("\n");
  return outText(scaled)+`\nScaled by ${fmt(factor,2)}× (${from} → ${to} servings). Check seasoning and cooking times separately.`});
reg("passphrase-generator",()=>{const words=("apple river mountain coffee garden silver window bridge ocean forest "
  +"harbor candle meadow thunder velvet copper willow marble sunset falcon cedar lagoon pepper "
  +"saffron timber violet walnut zephyr amber birch cobalt dahlia ember flint garnet hazel indigo jasper "
  +"kestrel linden magnet nutmeg onyx pumice quartz rowan sorrel topaz umber vervain wisteria yarrow zinc").split(" ");
  const n=Math.min(12,Math.max(3,num("words")||5));
  const buf=new Uint32Array(n);crypto.getRandomValues(buf);
  return outText([...buf].map(x=>words[x%words.length].replace(/\d+$/,"")).join("-"))+
    "\nGenerated locally. Longer passphrases are stronger — never reuse it across sites."});
reg("remove-duplicate-words",()=>{const seen=new Set();
  return outText(T().split(/\s+/).filter(w=>{const k=w.toLowerCase().replace(/[^\w']/g,"");
    if(!k||seen.has(k))return false;seen.add(k);return true}).join(" "))});
reg("add-line-numbers",()=>outText(T().split("\n").map((l,i)=>`${i+1}. ${l}`).join("\n")));
reg("remove-empty-lines",()=>outText(T().split("\n").filter(l=>l.trim()!=="").join("\n")));
reg("fake-name-generator",()=>{const first="James Mary Robert Patricia John Jennifer Michael Linda David Elizabeth William Barbara Richard Susan Joseph Jessica Thomas Sarah Charles Karen Daniel Nancy Matthew Lisa Donald Betty Mark Margaret Steven Sandra Paul Ashley Andrew Kimberly Joshua Emily Kenneth Michelle Kevin Dorothy Brian Amanda Timothy Deborah Jason Stephanie Jeffrey Rebecca Ryan Laura Jacob Sharon Gary Cynthia Nicholas Kathleen Eric Amy Jonathan Angela Stephen Shirley Larry Anna Justin Brenda Scott Pamela Frank Emma Benjamin Nicole Samuel Helen Gregory Samantha Alexander Katherine Patrick Christine Jack Debra".split(" ");
  const last="Smith Johnson Williams Brown Jones Garcia Miller Davis Rodriguez Martinez Hernandez Lopez Gonzalez Wilson Anderson Thomas Taylor Moore Jackson Martin Lee Perez Thompson White Harris Sanchez Clark Ramirez Lewis Robinson Walker Young Allen King Wright Scott Torres Nguyen Hill Flores Green Adams Nelson Baker Hall Rivera Campbell Mitchell Carter Roberts".split(" ");
  const n=Math.min(100,Math.max(1,num("count")||10));
  return outText(Array.from({length:n},()=>first[Math.floor(Math.random()*first.length)]+" "+
    last[Math.floor(Math.random()*last.length)]).join("\n"))});
reg("business-name-generator",()=>{const kw=T().trim().toLowerCase().replace(/[^a-z0-9 ]/g,"").split(/\s+/).join("")||"brand";
  const cap=kw[0].toUpperCase()+kw.slice(1);
  const names=[cap+"Hub",cap+"ly",cap+"Works",cap+"Lab","Get"+cap,cap+"Pro",cap+"Nest",cap+"Forge",
    cap+"Mint",cap+"Wave","Hello"+cap,cap+"Base",cap+"Loop",cap+"Craft",cap+"Peak","The "+cap+" Co."];
  return outText(names.join("\n"))+"\nCheck domain and trademark availability before using a name."});
reg("blog-title-generator",()=>{const topic=T().trim()||"your topic";
  const cap=topic[0].toUpperCase()+topic.slice(1);
  return outText([`How to Get Started with ${cap}: A Beginner's Guide`,
   `10 ${cap} Tips Most People Learn Too Late`,
   `${cap} Explained: What It Is and Why It Matters`,
   `The Complete ${cap} Checklist for 2026`,
   `7 Common ${cap} Mistakes (and How to Avoid Them)`,
   `${cap} vs the Alternatives: An Honest Comparison`,
   `What Nobody Tells You About ${cap}`,
   `${cap} for Beginners: Step by Step`].join("\n"))});
reg("email-signature-generator",()=>{const name=val("name");if(!name)return"Enter your name.";
  return outText(lines([name,val("role")&&val("company")?`${val("role")} | ${val("company")}`:(val("role")||val("company")),
    val("email"),val("phone"),val("website")]))});
reg("random-color-generator",()=>{const n=Math.min(50,Math.max(1,num("count")||8));
  const buf=new Uint32Array(n);crypto.getRandomValues(buf);
  return outText([...buf].map(x=>"#"+(x&0xFFFFFF).toString(16).padStart(6,"0").toUpperCase()).join("\n"))});
reg("rgb-to-hex-converter",()=>{const r=num("r"),g=num("g"),b=num("b");
  if([r,g,b].some(v=>isNaN(v)||v<0||v>255))return"Enter red, green and blue values from 0 to 255.";
  const hex="#"+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,"0")).join("").toUpperCase();
  return `<span class="big">${hex}</span>\nrgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`});
function parseHex(s){const m=String(s).trim().replace(/^#/,"");
  if(!/^[0-9a-fA-F]{6}$/.test(m))return null;
  return[0,2,4].map(i=>parseInt(m.slice(i,i+2),16))}
reg("color-contrast-checker",()=>{const fg=parseHex(val("fg")),bg=parseHex(val("bg"));
  if(!fg||!bg)return"Enter two 6-digit hex colors, e.g. #111111 and #ffffff.";
  const lum=rgb=>{const f=c=>{c/=255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4)};
    return 0.2126*f(rgb[0])+0.7152*f(rgb[1])+0.0722*f(rgb[2])};
  const l1=lum(fg),l2=lum(bg),ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
  const verdict=(need,label)=>`${label}: ${ratio>=need?"Pass ✓":"Fail ✗"}`;
  return lines([`<span class="big">Contrast ratio: ${fmt(ratio,2)} : 1</span>`,
   verdict(4.5,"WCAG AA normal text"),verdict(3,"WCAG AA large text"),verdict(7,"WCAG AAA normal text")])});
reg("css-box-shadow-generator",()=>{const x=num("x")||0,y=num("y")||0,blur=num("blur")||0,spread=num("spread")||0;
  const color=val("color")||"#000000";
  return outText(`box-shadow: ${x}px ${y}px ${blur}px ${spread}px ${color};`)});
reg("json-to-yaml-converter",()=>{let data;try{data=JSON.parse(T())}catch(e){return"Invalid JSON: "+esc(e.message)}
  const scalar=v=>v===null?"null":typeof v==="string"?( /[:#\[\]{}&*!|>'"%@`,]/.test(v)||v===""?JSON.stringify(v):v):String(v);
  const render=(v,indent)=>{
    if(Array.isArray(v)){if(!v.length)return" []";
      return"\n"+v.map(item=>{const r=render(item,indent+1);
        return"  ".repeat(indent)+"- "+(r.startsWith("\n")?r.slice(1).replace(/^ +/,""):r.trim())}).join("\n")}
    if(v&&typeof v==="object"){const keys=Object.keys(v);if(!keys.length)return" {}";
      return"\n"+keys.map(k=>"  ".repeat(indent)+k+":"+render(v[k],indent+1)).join("\n")}
    return" "+scalar(v)};
  return outText(render(data,0).trim())});
reg("markdown-to-html-converter",()=>{const inline=s=>esc(s)
    .replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/\*([^*]+)\*/g,"<em>$1</em>")
    .replace(/`([^`]+)`/g,"<code>$1</code>")
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g,'<a href="$2">$1</a>');
  const out=[];let inList=false;
  for(const line of T().split("\n")){
    const h=line.match(/^(#{1,6})\s+(.*)/),li=line.match(/^\s*[-*]\s+(.*)/);
    if(li){if(!inList){out.push("<ul>");inList=true}out.push(`<li>${inline(li[1])}</li>`);continue}
    if(inList){out.push("</ul>");inList=false}
    if(h)out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
    else if(line.trim())out.push(`<p>${inline(line.trim())}</p>`)}
  if(inList)out.push("</ul>");
  return outText(out.join("\n"))});
reg("text-diff-checker",()=>{const a=T2("a"),b=T2("b");
  function T2(id){return val(id).split("\n")}
  const setA=new Set(a),setB=new Set(b);
  const removed=a.filter(l=>!setB.has(l)),added=b.filter(l=>!setA.has(l));
  if(!removed.length&&!added.length)return`<span class="big">No differences — the texts match line for line.</span>`;
  return outText(lines([removed.length?`Removed lines (${removed.length}):`:"",
    ...removed.map(l=>"- "+l),added.length?`Added lines (${added.length}):`:"",
    ...added.map(l=>"+ "+l)]))});
reg("cron-expression-generator",()=>{const freq=val("freq"),h=Math.min(23,Math.max(0,num("hour")||0)),
  m=Math.min(59,Math.max(0,num("minute")||0));
  const map={every5:"*/5 * * * *",every15:"*/15 * * * *",hourly:`${m} * * * *`,
    daily:`${m} ${h} * * *`,weekdays:`${m} ${h} * * 1-5`,weekly:`${m} ${h} * * 1`,monthly:`${m} ${h} 1 * *`};
  return outText(map[freq]||map.daily)+"\nFields: minute hour day-of-month month day-of-week."});
reg("faq-schema-generator",()=>{const blocks=T().split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);
  const entities=[];
  for(const block of blocks){const parts=block.split("|").map(s=>s.trim());
    if(parts.length<2)return"Use one block per Q&A, separated by a blank line, like:\nWhat is X? | X is …";
    entities.push({"@type":"Question",name:parts[0],
      acceptedAnswer:{"@type":"Answer",text:parts.slice(1).join(" | ")}})}
  if(!entities.length)return"Enter at least one Question | Answer block.";
  const schema={"@context":"https://schema.org","@type":"FAQPage",mainEntity:entities};
  return outText('<script type="application/ld+json">\n'+JSON.stringify(schema,null,2)+"\n</scr"+"ipt>")});
reg("youtube-thumbnail-grabber",()=>{const raw=T().trim();
  const m=raw.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/)||raw.match(/^([A-Za-z0-9_-]{11})$/);
  if(!m)return"Paste a YouTube video URL or its 11-character video ID.";
  const id=m[1];
  return outText([`Max resolution: https://img.youtube.com/vi/${id}/maxresdefault.jpg`,
    `High quality: https://img.youtube.com/vi/${id}/hqdefault.jpg`,
    `Medium: https://img.youtube.com/vi/${id}/mqdefault.jpg`,
    `Standard: https://img.youtube.com/vi/${id}/sddefault.jpg`].join("\n"))+
    "\nOpen a link to view/save the image. Only reuse thumbnails you have rights to."});
reg("rem-to-px-converter",()=>{const rem=num("rem"),base=num("base")||16;
  if(isNaN(rem))return"Enter a rem value.";
  return `<span class="big">${fmt(rem*base,2)} px</span>\nAt a root font size of ${base}px.`});
reg("ppi-calculator",()=>{const w=num("width"),h=num("height"),d=num("diagonal");
  if(!(w>0&&h>0&&d>0))return"Enter resolution and diagonal size in inches.";
  return `<span class="big">${fmt(Math.hypot(w,h)/d,0)} PPI</span>\nPixel pitch: ${fmt(25.4/(Math.hypot(w,h)/d),3)} mm`});
reg("download-time-calculator",()=>{const size=num("size"),unit=val("unit"),speed=num("speed");
  if(!(size>0&&speed>0))return"Enter file size and connection speed in Mbps.";
  const mb=size*(unit==="GB"?1000:unit==="KB"?0.001:1),seconds=mb*8/speed;
  const human=seconds<60?fmt(seconds,0)+" seconds":seconds<3600?fmt(seconds/60,1)+" minutes":fmt(seconds/3600,2)+" hours";
  return lines([`<span class="big">About ${human}</span>`,
   `At a steady ${speed} Mbps. Real downloads vary with server and network load.`])});
reg("paper-size-lookup",()=>{const sizes={A0:[841,1189],A1:[594,841],A2:[420,594],A3:[297,420],A4:[210,297],A5:[148,210],
    Letter:[215.9,279.4],Legal:[215.9,355.6],Tabloid:[279.4,431.8]};
  const s=sizes[val("size")];if(!s)return"Choose a paper size.";
  return lines([`<span class="big">${esc(val("size"))}: ${s[0]} × ${s[1]} mm</span>`,
   `= ${fmt(s[0]/25.4,2)} × ${fmt(s[1]/25.4,2)} inches`])});
reg("ratio-calculator",()=>{const a=num("a"),b=num("b"),scale=num("scale");
  if(!(a>0&&b>0))return"Enter both parts of the ratio.";
  const gcd=(x,y)=>y?gcd(y,x%y):x;
  const g=Number.isInteger(a)&&Number.isInteger(b)?gcd(a,b):1;
  return lines([`<span class="big">Simplified: ${fmt(a/g,2)} : ${fmt(b/g,2)}</span>`,
   isNaN(scale)?"":`Scaled to ${fmt(scale,2)} : ${fmt(scale*b/a,2)}`])});
reg("prime-factorization-calculator",()=>{let n=num("number");
  if(!Number.isInteger(n)||n<2)return"Enter a whole number of 2 or more.";
  const factors=[];let x=n;
  for(let p=2;p*p<=x;p++){while(x%p===0){factors.push(p);x/=p}}
  if(x>1)factors.push(x);
  return `<span class="big">${fmt(n,0)} = ${factors.join(" × ")}</span>`});
reg("factors-calculator",()=>{const n=num("number");
  if(!Number.isInteger(n)||n<1)return"Enter a positive whole number.";
  const factors=[];for(let i=1;i<=Math.sqrt(n);i++)if(n%i===0){factors.push(i);if(i!==n/i)factors.push(n/i)}
  factors.sort((a,b)=>a-b);
  return lines([`<span class="big">${factors.length} factor(s)</span>`,factors.join(", ")])});
reg("mean-median-mode-calculator",()=>{const nums=T().split(/[\s,]+/).map(Number).filter(n=>!isNaN(n));
  if(!nums.length)return"Enter numbers separated by spaces or commas.";
  const sorted=[...nums].sort((a,b)=>a-b),mid=Math.floor(nums.length/2);
  const median=nums.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
  const counts={};for(const n of nums)counts[n]=(counts[n]||0)+1;
  const maxCount=Math.max(...Object.values(counts));
  const modes=Object.keys(counts).filter(k=>counts[k]===maxCount);
  return lines([`<span class="big">Mean ${fmt(nums.reduce((a,b)=>a+b,0)/nums.length,4)} · Median ${fmt(median,4)}</span>`,
   `Mode: ${maxCount>1?modes.join(", "):"none (all values appear once)"} · Range: ${fmt(sorted[sorted.length-1]-sorted[0],4)}`])});
reg("scientific-notation-converter",()=>{const raw=T().trim().toLowerCase().replace(/,/g,"");
  const n=Number(raw);
  if(!raw||isNaN(n))return"Enter a number like 45000 or 4.5e4.";
  if(/e/.test(raw))return `<span class="big">${fmt(n,10)}</span>\nStandard form of ${esc(raw)}.`;
  return `<span class="big">${n.toExponential().replace("e"," × 10^")}</span>`});
reg("rounding-calculator",()=>{const n=num("number"),places=Math.min(10,Math.max(0,num("places")||0));
  if(isNaN(n))return"Enter a number.";
  return lines([`<span class="big">${fmt(Number(n.toFixed(places)),places)} (${places} decimal place${places===1?"":"s"})</span>`,
   `Nearest whole: ${fmt(Math.round(n),0)} · Nearest ten: ${fmt(Math.round(n/10)*10,0)} · Nearest hundred: ${fmt(Math.round(n/100)*100,0)}`])});

/* ---------- image tools (canvas, fully local) ---------- */
function loadImage(file){return new Promise((res,rej)=>{const img=new Image();
  img.onload=()=>res(img);img.onerror=rej;img.src=URL.createObjectURL(file)})}
async function imageTool(draw){
  const fileEl=$("image-file");if(!fileEl||!fileEl.files.length)return"Choose an image first.";
  const img=await loadImage(fileEl.files[0]);
  const canvas=$("preview");const ctx=canvas.getContext("2d");
  const info=draw(img,canvas,ctx);
  canvas.style.display="block";
  const link=$("download");const type=val("format")||"image/png";
  const quality=(num("quality")||90)/100;
  canvas.toBlob(blob=>{if(link){link.href=URL.createObjectURL(blob);
    link.download="tool-output."+(type.split("/")[1]||"png").replace("jpeg","jpg");
    link.style.display="inline-block";
    show(info+`\nOutput size: ${fmt(blob.size/1024,1)} KB — use the Download button below.`)}},type,quality);
  return info+"\nProcessing…";
}
const IMG={
 "image-compressor":()=>imageTool((img,c,ctx)=>{const scale=Math.min(1,(num("maxwidth")||1600)/img.width);
   c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
   ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
   return`Compressed to ${c.width}×${c.height}px.`}),
 "image-resizer":()=>imageTool((img,c,ctx)=>{c.width=Math.max(1,num("width")||img.width);
   c.height=num("height")>0?num("height"):Math.round(img.height*c.width/img.width);
   ctx.drawImage(img,0,0,c.width,c.height);return`Resized to ${c.width}×${c.height}px.`}),
 "image-format-converter":()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
   ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0);
   return`Converted ${img.width}×${img.height}px image. Pick PNG, JPG or WebP, then download.`}),
 "image-cropper":()=>imageTool((img,c,ctx)=>{const w=Math.min(img.width,num("width")||img.width),
   h=Math.min(img.height,num("height")||img.height);
   c.width=w;c.height=h;ctx.drawImage(img,(img.width-w)/2,(img.height-h)/2,w,h,0,0,w,h);
   return`Centre-cropped to ${w}×${h}px.`}),
 "passport-photo-maker":()=>imageTool((img,c,ctx)=>{const ratio=35/45;
   let w=img.width,h=w/ratio;if(h>img.height){h=img.height;w=h*ratio}
   c.width=413;c.height=531;ctx.drawImage(img,(img.width-w)/2,0,w,h,0,0,413,531);
   return"Passport size 35×45 mm (413×531 px at 300 dpi). Check your country's exact photo rules before submitting."}),
 "image-rotator":()=>imageTool((img,c,ctx)=>{const deg=num("degrees")||90,rad=deg*Math.PI/180;
   const swap=Math.abs(Math.sin(rad))>0.5;c.width=swap?img.height:img.width;c.height=swap?img.width:img.height;
   ctx.translate(c.width/2,c.height/2);ctx.rotate(rad);ctx.drawImage(img,-img.width/2,-img.height/2);
   return`Rotated ${deg}°.`}),
 "image-flipper":()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
   if(val("mode")==="vertical"){ctx.translate(0,c.height);ctx.scale(1,-1)}
   else{ctx.translate(c.width,0);ctx.scale(-1,1)}
   ctx.drawImage(img,0,0);return"Flipped image ready."}),
 "grayscale-image-converter":()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
   ctx.filter="grayscale(100%)";ctx.drawImage(img,0,0);return"Black & white version ready."}),
 "image-watermark-tool":()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
   ctx.drawImage(img,0,0);const text=val("text")||"© My Photo";
   ctx.font=`bold ${Math.max(18,Math.round(img.width/18))}px sans-serif`;
   ctx.fillStyle="rgba(255,255,255,0.85)";ctx.strokeStyle="rgba(0,0,0,0.5)";
   ctx.textAlign="right";const x=c.width-16,y=c.height-16;
   ctx.strokeText(text,x,y);ctx.fillText(text,x,y);return"Watermark added at bottom-right."}),
 "image-to-base64-converter":async()=>{const fileEl=$("image-file");
   if(!fileEl||!fileEl.files.length)return"Choose an image first.";
   const dataUrl=await new Promise(res=>{const r=new FileReader();
     r.onload=()=>res(r.result);r.readAsDataURL(fileEl.files[0])});
   return outText(dataUrl)+`\n${fmt(dataUrl.length/1024,1)} KB of Base64 text.`},
 "base64-to-image-converter":()=>{const img=$("preview-img");if(!img)return"";
   img.src=T().trim().startsWith("data:")?T().trim():"data:image/png;base64,"+T().trim();
   img.style.display="block";return"Image preview below. Right-click / long-press to save it."},
};

/* ---------- page init ---------- */
document.addEventListener("DOMContentLoaded",()=>{
  initConverter();
  const btn=$("run-btn");
  if(btn){btn.addEventListener("click",async()=>{
    const slug=btn.dataset.tool;
    try{const fn=C[slug]||IMG[slug];
      show(fn?await fn():"This tool is not available.");}
    catch(e){show("Something went wrong: "+esc(e.message))}
  })}
  const copyBtn=$("copy-btn");
  if(copyBtn)copyBtn.addEventListener("click",()=>{
    const o=$("output");if(o){o.select();navigator.clipboard&&navigator.clipboard.writeText(o.value);
      copyBtn.textContent="Copied ✓";setTimeout(()=>copyBtn.textContent="Copy result",1500)}});
  /* homepage / category search */
  const search=$("site-search"),results=$("search-results");
  if(search&&results&&window.SEARCH_INDEX){
    search.addEventListener("input",()=>{
      const q=search.value.trim().toLowerCase();
      if(q.length<2){results.innerHTML="";return}
      const hits=window.SEARCH_INDEX.filter(t=>
        t.title.toLowerCase().includes(q)||t.keywords.includes(q)).slice(0,12);
      results.innerHTML=hits.length?hits.map(t=>
        `<a href="${t.url}">${esc(t.title)}<small>${esc(t.category)}</small></a>`).join("")
        :`<a>No tool found for “${esc(q)}”</a>`;
    });
  }
});

/* ---------- batch 4 (17 Dec 2026): distinct international tools ---------- */
reg("debt-to-income-ratio-calculator",()=>{const d=num("debt"),i=num("income");
  if(!(i>0)||isNaN(d))return"Enter monthly debt payments and gross monthly income.";
  const r=d/i*100;const note=r<=36?"Within the 36% guideline many lenders use.":r<=43?"Above 36% — some lenders may still accept up to about 43%.":"Above 43% — many mortgage lenders would decline at this level.";
  return lines([`<span class="big">DTI ratio: ${fmt(r,1)}%</span>`,note,`Estimate only — lender rules vary.`])});
reg("emergency-fund-calculator",()=>{const e=num("expenses"),m=num("months")||6,have=num("have")||0,save=num("monthly");
  if(!(e>0))return"Enter monthly essential expenses.";
  const target=e*m,left=Math.max(0,target-have);
  return lines([`<span class="big">Target fund: ${money(target)}</span>`,`Still to save: ${money(left)}`,
   save>0?`At ${money(save)}/month you reach it in about ${fmt(Math.ceil(left/save),0)} months.`:""])});
reg("net-worth-calculator",()=>{const a=num("assets"),l=num("liabilities");
  if(isNaN(a)||isNaN(l))return"Enter total assets and total debts.";
  return lines([`<span class="big">Net worth: ${money(a-l)}</span>`,`Assets ${money(a)} − debts ${money(l)}`])});
reg("stock-profit-calculator",()=>{const n=num("shares"),b=num("buy"),s=num("sell"),f=num("fees")||0;
  if(!(n>0)||isNaN(b)||isNaN(s))return"Enter shares, buy price and sell price.";
  const profit=n*(s-b)-f,invested=n*b+f;
  return lines([`<span class="big">${profit>=0?"Profit":"Loss"}: ${money(Math.abs(profit))}</span>`,
   invested>0?`Return: ${fmt(profit/invested*100,2)}% on ${money(invested)} invested (incl. fees).`:"",
   `Before tax. Not investment advice.`])});
reg("dividend-yield-calculator",()=>{const d=num("dividend"),p=num("price");
  if(!(p>0)||isNaN(d))return"Enter annual dividend per share and share price.";
  return lines([`<span class="big">Dividend yield: ${fmt(d/p*100,2)}%</span>`,`Not investment advice; dividends can be cut.`])});
reg("apy-calculator",()=>{const apr=num("apr")/100,n=parseFloat(val("freq"))||12;
  if(isNaN(apr))return"Enter the nominal yearly rate (APR %).";
  const apy=Math.pow(1+apr/n,n)-1;
  return `<span class="big">APY: ${fmt(apy*100,3)}%</span>\nEffective yearly yield with compounding ${n}× per year.`});
reg("present-value-calculator",()=>{const f=num("future"),r=num("rate")/100,y=num("years");
  if(isNaN(f)||isNaN(r)||isNaN(y))return"Enter future amount, discount rate % and years.";
  return `<span class="big">Present value: ${money(f/Math.pow(1+r,y))}</span>\n${money(f)} in ${fmt(y,2)} years at ${fmt(r*100,2)}% yearly.`});
reg("rule-of-72-calculator",()=>{const r=num("rate");
  if(!(r>0))return"Enter a yearly return % above zero.";
  const exact=Math.log(2)/Math.log(1+r/100);
  return lines([`<span class="big">Money doubles in about ${fmt(72/r,1)} years</span>`,`Exact formula: ${fmt(exact,2)} years at ${fmt(r,2)}% yearly, before tax and fees.`])});
reg("rent-affordability-calculator",()=>{const i=num("income"),rent=num("rent");
  if(!(i>0))return"Enter gross monthly income.";
  const guide=i*0.30;
  return lines([`<span class="big">Guideline rent budget: ${money(guide)}/month</span>`,`30% of gross income.`,
   rent>0?`${money(rent)} rent is ${fmt(rent/i*100,1)}% of your income; landlords often ask for income of about ${money(rent*3)}/month for it.`:""])});
reg("down-payment-calculator",()=>{const p=num("price"),pct=num("percent"),have=num("have")||0,y=num("years");
  if(!(p>0)||isNaN(pct))return"Enter home price and down payment %.";
  const target=p*pct/100,left=Math.max(0,target-have);
  return lines([`<span class="big">Down payment: ${money(target)}</span>`,`Still to save: ${money(left)}`,
   y>0?`Save about ${money(left/(y*12))} per month for ${fmt(y,1)} years (ignoring interest).`:""])});
reg("blood-glucose-converter",()=>{const v=num("value");if(isNaN(v))return"Enter a glucose value.";
  if(val("from")==="mgdl")return `<span class="big">${fmt(v,1)} mg/dL = ${fmt(v/18.01559,2)} mmol/L</span>\nFor information only — follow your clinician's advice.`;
  return `<span class="big">${fmt(v,2)} mmol/L = ${fmt(v*18.01559,1)} mg/dL</span>\nFor information only — follow your clinician's advice.`});
reg("cholesterol-converter",()=>{const v=num("value");if(isNaN(v))return"Enter a value.";
  const f=val("type")==="trig"?88.57:38.67;
  if(val("from")==="mgdl")return `<span class="big">${fmt(v,1)} mg/dL = ${fmt(v/f,2)} mmol/L</span>\nFor information only.`;
  return `<span class="big">${fmt(v,2)} mmol/L = ${fmt(v*f,1)} mg/dL</span>\nFor information only.`});
reg("a1c-converter",()=>{const v=num("value");if(!(v>0))return"Enter an HbA1c value.";
  let pct,ifcc;
  if(val("from")==="percent"){pct=v;ifcc=(v-2.15)*10.929}else{ifcc=v;pct=v/10.929+2.15}
  const eag=28.7*pct-46.7;
  return lines([`<span class="big">HbA1c ${fmt(pct,1)}% (NGSP) = ${fmt(ifcc,0)} mmol/mol (IFCC)</span>`,
   `Estimated average glucose: ${fmt(eag,0)} mg/dL (${fmt(eag/18.01559,1)} mmol/L).`,`For information only — not a diagnosis.`])});
reg("calories-burned-calculator",()=>{const met=parseFloat(val("activity")),w=num("weight"),mins=num("minutes");
  if(!(w>0&&mins>0))return"Enter body weight (kg) and duration (minutes).";
  const kcal=met*w*mins/60;
  return lines([`<span class="big">About ${fmt(kcal,0)} kcal burned</span>`,`${fmt(met,1)} MET × ${fmt(w,1)} kg × ${fmt(mins/60,2)} hours. Estimates vary.`])});
reg("protein-intake-calculator",()=>{const w=num("weight"),g=parseFloat(val("goal"));
  if(!(w>0))return"Enter body weight (kg).";
  return lines([`<span class="big">About ${fmt(w*g,0)} g protein per day</span>`,`At ${fmt(g,1)} g per kg for ${fmt(w,1)} kg body weight. General guidance, not medical advice.`])});
reg("lean-body-mass-calculator",()=>{const w=num("weight"),h=num("height");
  if(!(w>0&&h>0))return"Enter weight (kg) and height (cm).";
  const lbm=val("sex")==="male"?0.407*w+0.267*h-19.2:0.252*w+0.473*h-48.3;
  return lines([`<span class="big">Lean body mass ≈ ${fmt(lbm,1)} kg</span>`,`Fat mass ≈ ${fmt(w-lbm,1)} kg (${fmt((w-lbm)/w*100,1)}%). Boer formula estimate.`])});
reg("body-surface-area-calculator",()=>{const w=num("weight"),h=num("height");
  if(!(w>0&&h>0))return"Enter weight (kg) and height (cm).";
  return `<span class="big">BSA ≈ ${fmt(Math.sqrt(h*w/3600),2)} m²</span>\nMosteller formula. For information only.`});
reg("child-height-predictor",()=>{const f=num("father"),m=num("mother");
  if(!(f>0&&m>0))return"Enter both parents' heights (cm).";
  const mid=val("sex")==="boy"?(f+m+13)/2:(f+m-13)/2;
  return lines([`<span class="big">Predicted adult height ≈ ${fmt(mid,0)} cm</span>`,`Typical range about ${fmt(mid-8.5,0)}–${fmt(mid+8.5,0)} cm. Genetics and nutrition vary — rough estimate only.`])});
reg("wallpaper-calculator",()=>{const per=num("perimeter"),h=num("height"),rw=num("rollwidth")||0.53,rl=num("rolllength")||10.05,rep=(num("repeat")||0)/100;
  if(!(per>0&&h>0&&rw>0&&rl>0))return"Enter wall length, height and roll size.";
  const stripLen=rep>0?Math.ceil(h/rep)*rep:h;
  const stripsPerRoll=Math.max(1,Math.floor(rl/stripLen));
  const strips=Math.ceil(per/rw),rolls=Math.ceil(strips/stripsPerRoll);
  return lines([`<span class="big">You need about ${rolls} roll(s)</span>`,`${strips} strips of ${fmt(stripLen,2)} m; ${stripsPerRoll} strip(s) per roll. Buy a spare roll from the same batch.`])});
reg("gravel-calculator",()=>{const l=num("length"),w=num("width"),d=(num("depth")||10)/100;
  if(!(l>0&&w>0&&d>0))return"Enter length, width and depth.";
  const vol=l*w*d;
  return lines([`<span class="big">Volume: ${fmt(vol,2)} m³ · Weight ≈ ${fmt(vol*1.6,2)} tonnes</span>`,`At about 1.6 tonnes/m³ — actual density varies by stone and compaction.`])});
reg("square-footage-calculator",()=>{const l=num("length"),w=num("width"),p=num("price")||0;
  if(!(l>0&&w>0))return"Enter length and width in feet.";
  const sqft=l*w;
  return lines([`<span class="big">${fmt(sqft,1)} sq ft</span>`,`= ${fmt(sqft*0.09290304,2)} m² · ${fmt(sqft/9,2)} sq yd`,
   p>0?`Cost at ${money(p)}/sq ft: ${money(sqft*p)}`:""])});
reg("stair-calculator",()=>{const h=num("height"),target=num("riser")||18,tread=num("tread")||25;
  if(!(h>0&&target>0&&tread>0))return"Enter floor-to-floor height (cm).";
  const risers=Math.max(1,Math.round(h/target)),riser=h/risers,treads=risers-1;
  return lines([`<span class="big">${risers} risers of ${fmt(riser,1)} cm</span>`,`${treads} treads × ${fmt(tread,0)} cm = total run ${fmt(treads*tread/100,2)} m.`,
   `Comfort check (2×riser + tread): ${fmt(2*riser+tread,0)} cm (about 60–65 cm is typical). Check local building codes.`])});
reg("roof-pitch-calculator",()=>{const rise=num("rise"),run=num("run");
  if(!(run>0)||isNaN(rise))return"Enter rise and run in the same units.";
  const ratio=rise/run,deg=Math.atan(ratio)*180/Math.PI;
  return lines([`<span class="big">Pitch angle: ${fmt(deg,1)}°</span>`,`Slope: ${fmt(ratio*100,1)}% · Ratio 1 : ${fmt(1/ratio,2)} (rise : run)`])});
reg("board-foot-calculator",()=>{const t=num("thickness"),w=num("width"),l=num("length"),n=num("boards")||1;
  if(!(t>0&&w>0&&l>0))return"Enter thickness, width (inches) and length (feet).";
  const bf=t*w*l/12*n;
  return lines([`<span class="big">${fmt(bf,2)} board feet</span>`,`For ${fmt(n,0)} board(s). 1 board foot = 144 cubic inches.`])});
reg("air-conditioner-btu-calculator",()=>{const area=num("area"),f=parseFloat(val("sun"))||1;
  if(!(area>0))return"Enter room area in square feet.";
  const btu=area*20*f;
  return lines([`<span class="big">About ${fmt(Math.round(btu/100)*100,0)} BTU/h (${fmt(btu/12000,2)} ton)</span>`,
   `Rule of thumb: ~20 BTU/h per sq ft. Insulation, ceiling height, windows and occupants change the real need — get a proper load calculation for large rooms.`])});
reg("fence-calculator",()=>{const l=num("length"),p=num("panel")||1.83;
  if(!(l>0&&p>0))return"Enter fence length and panel width (m).";
  const panels=Math.ceil(l/p);
  return lines([`<span class="big">${panels} panel(s) and ${panels+1} posts</span>`,`For a straight ${fmt(l,1)} m fence with ${fmt(p,2)} m panels. Corners and gates need extra posts.`])});
reg("decking-calculator",()=>{const l=num("length"),w=num("width"),bw=(num("boardwidth")||145)/1000,bl=num("boardlength")||3.6,waste=num("waste")||0;
  if(!(l>0&&w>0&&bw>0&&bl>0))return"Enter deck size and board size.";
  const area=l*w,boardArea=bw*bl,boards=Math.ceil(area/boardArea*(1+waste/100));
  return lines([`<span class="big">About ${boards} boards</span>`,`Deck area ${fmt(area,1)} m², each board covers ${fmt(boardArea,2)} m², including ${fmt(waste,0)}% waste. Gaps between boards reduce the count slightly.`])});
reg("garden-plant-spacing-calculator",()=>{const l=num("length"),w=num("width"),s=(num("spacing"))/100;
  if(!(l>0&&w>0&&s>0))return"Enter bed length, width and spacing (cm).";
  const rows=Math.max(1,Math.floor(w/s)),perRow=Math.max(1,Math.floor(l/s));
  return lines([`<span class="big">About ${rows*perRow} plants</span>`,`${rows} row(s) × ${perRow} plants at ${fmt(s*100,0)} cm spacing (square grid, edges excluded).`])});
reg("car-co2-emissions-calculator",()=>{const f=parseFloat(val("fuel")),liters=num("liters"),dist=num("distance"),eco=num("economy");
  let used=liters;
  if(!(used>0)&&dist>0&&eco>0)used=dist/eco;
  if(!(used>0))return"Enter fuel used, or distance plus fuel economy (km/litre).";
  return lines([`<span class="big">About ${fmt(used*f,1)} kg CO₂</span>`,`From ${fmt(used,1)} litres at ≈${fmt(f,2)} kg CO₂/litre (tailpipe only, approximate).`])});
reg("appliance-energy-cost-calculator",()=>{const w=num("watts"),h=num("hours"),p=num("price"),days=num("days")||30;
  if(!(w>0&&h>=0)||isNaN(p))return"Enter wattage, hours per day and price per kWh.";
  const kwhDay=w/1000*h;
  return lines([`<span class="big">Cost: ${money(kwhDay*p)} per day · ${money(kwhDay*p*days)} per month</span>`,
   `Uses ${fmt(kwhDay,2)} kWh/day (${fmt(kwhDay*days,1)} kWh over ${fmt(days,0)} days).`])});
reg("fraction-calculator",()=>{const a1=num("a1"),b1=num("b1"),a2=num("a2"),b2=num("b2"),op=val("op");
  if([a1,b1,a2,b2].some(isNaN)||b1===0||b2===0)return"Enter both fractions (denominators cannot be zero).";
  let n,d;
  if(op==="+"){n=a1*b2+a2*b1;d=b1*b2}else if(op==="-"){n=a1*b2-a2*b1;d=b1*b2}
  else if(op==="*"){n=a1*a2;d=b1*b2}else{n=a1*b2;d=b1*a2}
  if(d===0)return"Cannot divide by a zero fraction.";
  const g=(function gcd(x,y){return y?gcd(y,x%y):Math.abs(x)})(n,d)||1;
  let sn=n/g,sd=d/g;if(sd<0){sn=-sn;sd=-sd}
  return lines([`<span class="big">${fmt(a1,0)}/${fmt(b1,0)} ${op} ${fmt(a2,0)}/${fmt(b2,0)} = ${fmt(sn,0)}/${fmt(sd,0)}</span>`,`Decimal: ${fmt(sn/sd,6)}`])});
reg("exponent-calculator",()=>{const b=num("base"),e=num("exp");
  if(isNaN(b)||isNaN(e))return"Enter base and exponent.";
  const r=Math.pow(b,e);
  return `<span class="big">${fmt(b,6)} ^ ${fmt(e,6)} = ${fmt(r,10)}</span>`});
reg("logarithm-calculator",()=>{const v=num("value"),b=num("base")||10;
  if(!(v>0&&b>0&&b!==1))return"Enter a positive number and a base other than 1.";
  return lines([`<span class="big">log base ${fmt(b,5)} of ${fmt(v,6)} = ${fmt(Math.log(v)/Math.log(b),6)}</span>`,
   `Natural log ln(${fmt(v,6)}) = ${fmt(Math.log(v),6)} · log₁₀ = ${fmt(Math.log10(v),6)}`])});
reg("trigonometry-calculator",()=>{const a=num("angle");if(isNaN(a))return"Enter an angle.";
  const rad=val("unit")==="deg"?a*Math.PI/180:a;
  return lines([`<span class="big">sin = ${fmt(Math.sin(rad),6)} · cos = ${fmt(Math.cos(rad),6)} · tan = ${fmt(Math.tan(rad),6)}</span>`,
   `Angle: ${fmt(rad*180/Math.PI,4)}° = ${fmt(rad,6)} rad`])});
reg("slope-calculator",()=>{const x1=num("x1"),y1=num("y1"),x2=num("x2"),y2=num("y2");
  if([x1,y1,x2,y2].some(isNaN))return"Enter both points.";
  if(x2===x1)return"Vertical line — slope is undefined.";
  const m=(y2-y1)/(x2-x1);
  return lines([`<span class="big">Slope m = ${fmt(m,6)}</span>`,`Angle: ${fmt(Math.atan(m)*180/Math.PI,2)}° · Distance between points: ${fmt(Math.hypot(x2-x1,y2-y1),4)}`,
   `Line: y = ${fmt(m,4)}x + ${fmt(y1-m*x1,4)}`])});
reg("distance-formula-calculator",()=>{const x1=num("x1"),y1=num("y1"),x2=num("x2"),y2=num("y2");
  if([x1,y1,x2,y2].some(isNaN))return"Enter both points.";
  return `<span class="big">Distance = ${fmt(Math.hypot(x2-x1,y2-y1),6)}</span>`});
reg("midpoint-calculator",()=>{const x1=num("x1"),y1=num("y1"),x2=num("x2"),y2=num("y2");
  if([x1,y1,x2,y2].some(isNaN))return"Enter both points.";
  return `<span class="big">Midpoint = (${fmt((x1+x2)/2,4)}, ${fmt((y1+y2)/2,4)})</span>`});
reg("sphere-calculator",()=>{const r=num("radius");if(!(r>0))return"Enter the radius.";
  return lines([`<span class="big">Volume = ${fmt(4/3*Math.PI*r**3,4)}</span>`,`Surface area = ${fmt(4*Math.PI*r*r,4)} (same units as radius)`])});
reg("cylinder-calculator",()=>{const r=num("radius"),h=num("height");
  if(!(r>0&&h>0))return"Enter radius and height.";
  return lines([`<span class="big">Volume = ${fmt(Math.PI*r*r*h,4)}</span>`,`Total surface area = ${fmt(2*Math.PI*r*(r+h),4)}`])});
reg("cone-calculator",()=>{const r=num("radius"),h=num("height");
  if(!(r>0&&h>0))return"Enter radius and height.";
  const slant=Math.hypot(r,h);
  return lines([`<span class="big">Volume = ${fmt(Math.PI*r*r*h/3,4)}</span>`,`Slant height = ${fmt(slant,4)} · Total surface area = ${fmt(Math.PI*r*(r+slant),4)}`])});
reg("percent-error-calculator",()=>{const e=num("experimental"),a=num("accepted");
  if(isNaN(e)||!(a!==0))return"Enter experimental and accepted values.";
  return lines([`<span class="big">Percent error: ${fmt(Math.abs(e-a)/Math.abs(a)*100,3)}%</span>`,`Absolute error: ${fmt(Math.abs(e-a),6)}`])});
reg("hex-to-rgb-converter",()=>{const m=T().trim().replace(/^#/,"");
  if(!/^[0-9a-fA-F]{6}$/.test(m)&&!/^[0-9a-fA-F]{3}$/.test(m))return"Enter a hex color like #ff5733 or #f53.";
  const full=m.length===3?m.split("").map(c=>c+c).join(""):m;
  const r=parseInt(full.slice(0,2),16),g=parseInt(full.slice(2,4),16),b=parseInt(full.slice(4,6),16);
  return lines([`<span class="big">rgb(${r}, ${g}, ${b})</span>`,`CSS: color: rgb(${r}, ${g}, ${b});`])});
reg("hsl-color-converter",()=>{let h=((num("h")%360)+360)%360;const s=num("s")/100,l=num("l")/100;
  if(isNaN(h)||isNaN(s)||isNaN(l))return"Enter hue, saturation % and lightness %.";
  const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
  let r,g,b;if(h<60)[r,g,b]=[c,x,0];else if(h<120)[r,g,b]=[x,c,0];else if(h<180)[r,g,b]=[0,c,x];
  else if(h<240)[r,g,b]=[0,x,c];else if(h<300)[r,g,b]=[x,0,c];else[r,g,b]=[c,0,x];
  const R=Math.round((r+m)*255),G=Math.round((g+m)*255),B=Math.round((b+m)*255);
  const hex="#"+[R,G,B].map(v=>v.toString(16).padStart(2,"0")).join("");
  return lines([`<span class="big">${hex} · rgb(${R}, ${G}, ${B})</span>`,`HSL(${fmt(h,0)}, ${fmt(s*100,0)}%, ${fmt(l*100,0)}%)`])});
reg("css-border-radius-generator",()=>{const r=num("radius"),r2=num("radius2");
  if(isNaN(r))return"Enter a corner radius in px.";
  const css=isNaN(r2)||r2===r?`border-radius: ${fmt(r,0)}px;`:`border-radius: ${fmt(r,0)}px ${fmt(r2,0)}px;`;
  return outText(css)});
reg("css-text-shadow-generator",()=>{const x=num("x")||0,y=num("y")||0,blur=num("blur")||0,color=val("color")||"#000000";
  return outText(`text-shadow: ${fmt(x,0)}px ${fmt(y,0)}px ${fmt(blur,0)}px ${color};`)});
reg("binary-to-text-converter",()=>{const bits=T().replace(/[^01]/g,"");
  if(!bits||bits.length%8!==0)return"Enter binary in groups of 8 bits, e.g. 01001000 01101001.";
  let s="";for(let i=0;i<bits.length;i+=8)s+=String.fromCharCode(parseInt(bits.slice(i,i+8),2));
  return outText(s)});
reg("hex-text-converter",()=>{const input=T();
  if(val("mode")==="encode"){const bytes=new TextEncoder().encode(input);
    return outText([...bytes].map(b=>b.toString(16).padStart(2,"0")).join(" "))}
  const hex=input.replace(/[^0-9a-fA-F]/g,"");
  if(!hex||hex.length%2)return"Enter hex bytes, e.g. 48 69 or 4869.";
  const bytes=new Uint8Array(hex.length/2);
  for(let i=0;i<bytes.length;i++)bytes[i]=parseInt(hex.slice(i*2,i*2+2),16);
  return outText(new TextDecoder().decode(bytes))});
reg("base32-converter",()=>{const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  if(val("mode")==="encode"){const bytes=new TextEncoder().encode(T());let bits=0,value=0,out="";
    for(const b of bytes){value=(value<<8)|b;bits+=8;while(bits>=5){out+=alphabet[(value>>>(bits-5))&31];bits-=5}}
    if(bits>0)out+=alphabet[(value<<(5-bits))&31];
    while(out.length%8)out+="=";return outText(out)}
  const clean=T().toUpperCase().replace(/=+$/,"").replace(/\s/g,"");
  if(!/^[A-Z2-7]*$/.test(clean))return"Enter valid Base32 (A–Z, 2–7).";
  let bits=0,value=0;const bytes=[];
  for(const ch of clean){value=(value<<5)|alphabet.indexOf(ch);bits+=5;
    if(bits>=8){bytes.push((value>>>(bits-8))&255);bits-=8}}
  return outText(new TextDecoder().decode(new Uint8Array(bytes)))});
reg("sha512-hash-generator",async()=>{const data=new TextEncoder().encode(T());
  const hash=await crypto.subtle.digest("SHA-512",data);
  return outText([...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,"0")).join(""))});
reg("password-entropy-calculator",()=>{const p=T();if(!p)return"Type a password pattern to test — never a real password.";
  let pool=0;
  if(/[a-z]/.test(p))pool+=26;if(/[A-Z]/.test(p))pool+=26;if(/[0-9]/.test(p))pool+=10;
  if(/[^A-Za-z0-9]/.test(p))pool+=33;
  const bits=p.length*Math.log2(pool||1);
  const rating=bits<40?"Weak":bits<60?"Fair":bits<80?"Strong":"Very strong";
  return lines([`<span class="big">Entropy ≈ ${fmt(bits,1)} bits — ${rating}</span>`,
   `Length ${p.length}, character pool about ${pool}. Length matters most; use a unique password per site with a password manager.`])});
reg("remove-accents-from-text",()=>outText(T().normalize("NFD").replace(/[\u0300-\u036f]/g,"")));
reg("extract-numbers-from-text",()=>{const nums=T().match(/-?\d+(?:[.,]\d+)?/g)||[];
  if(!nums.length)return"No numbers found in that text.";
  const values=nums.map(n=>parseFloat(n.replace(",",".")));
  return outText(nums.join("\n"))+`\nFound ${nums.length} number(s). Sum: ${fmt(values.reduce((a,b)=>a+b,0),4)}`});
reg("random-word-generator",()=>{const words="apple river mountain silver garden window bridge ocean forest happy bright quick gentle brave clever curious golden harbor island jungle kitchen lemon market needle orange pencil quiet rabbit sunset tiger umbrella valley winter yellow zebra anchor basket candle dolphin engine feather guitar hammer ivory jacket ladder magnet napkin orchard palace rocket saddle temple velvet walnut meadow breeze castle desert ember falcon glacier harvest inkwell juniper kettle lagoon marble nectar onyx prairie quartz ribbon sapphire tundra urban violet willow xenon yarn zephyr almond beacon cedar dagger eclipse fjord granite horizon indigo jasper krill lotus mosaic nutmeg opal pebble quiver raven saffron topaz urchin vortex whisper yonder zenith".split(" ");
  const n=Math.min(200,Math.max(1,num("count")||10));
  const out=[];for(let i=0;i<n;i++)out.push(words[Math.floor(Math.random()*words.length)]);
  return outText(out.join(" "))});
reg("meta-robots-tag-generator",()=>{const parts=[val("index"),val("follow")];
  if(val("extra"))parts.push(val("extra"));
  return outText(`<meta name="robots" content="${parts.join(", ")}">`)});
reg("hreflang-tag-generator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!rows.length)return"Enter one line per language: en | https://example.com/";
  const tags=[];
  for(const row of rows){const parts=row.split("|").map(s=>s.trim());
    if(parts.length!==2||!/^https?:\/\//.test(parts[1]))return`Could not read line "${esc(row)}". Use: en | https://example.com/`;
    tags.push(`<link rel="alternate" hreflang="${esc(parts[0])}" href="${esc(parts[1])}">`)}
  return outText(tags.join("\n"))});
reg("json-to-xml-converter",()=>{let data;
  try{data=JSON.parse(T())}catch(e){return"Invalid JSON: "+esc(e.message)}
  const root=(val("root")||"root").replace(/[^A-Za-z0-9_-]/g,"")||"root";
  const escXml=s=>String(s).replace(/[<>&'"]/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;","'":"&apos;",'"':"&quot;"}[c]));
  function toXml(value,name){
    if(Array.isArray(value))return value.map(v=>toXml(v,name)).join("\n");
    if(value&&typeof value==="object"){
      const inner=Object.entries(value).map(([k,v])=>toXml(v,k.replace(/[^A-Za-z0-9_-]/g,"_"))).join("\n");
      return `<${name}>\n${inner}\n</${name}>`}
    return `<${name}>${escXml(value===null?"":value)}</${name}>`}
  return outText(`<?xml version="1.0" encoding="UTF-8"?>\n`+toXml(data,root))});
IMG["sepia-image-filter"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.filter="sepia(80%)";ctx.drawImage(img,0,0);return"Sepia version ready."});
IMG["invert-image-colors"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.filter="invert(100%)";ctx.drawImage(img,0,0);return"Inverted (negative) version ready."});
IMG["image-brightness-contrast-adjuster"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.filter=`brightness(${num("brightness")||100}%) contrast(${num("contrast")||100}%)`;
  ctx.drawImage(img,0,0);return"Adjusted image ready."});
IMG["image-blur-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.filter=`blur(${Math.max(0,num("radius")||8)}px)`;ctx.drawImage(img,0,0);
  return"Blurred image ready. Note: blur is not secure redaction for sensitive data."});
reg("age-difference-calculator",()=>{const d1=new Date(val("dob1")),d2=new Date(val("dob2"));
  if(isNaN(d1)||isNaN(d2))return"Enter both dates of birth.";
  const older=d1<d2?d1:d2,younger=d1<d2?d2:d1;
  const a=ageParts(older,younger),days=Math.round((younger-older)/864e5);
  return lines([`<span class="big">Age gap: ${a.y} years, ${a.m} months, ${a.d} days</span>`,`Total ${fmt(days,0)} days between the two birthdays.`])});
reg("zodiac-sign-calculator",()=>{const d=new Date(val("dob"));if(isNaN(d))return"Enter a date of birth.";
  const md=(d.getMonth()+1)*100+d.getDate();
  const signs=[[120,"Capricorn","Dec 22 – Jan 19","Earth"],[219,"Aquarius","Jan 20 – Feb 18","Air"],
   [320,"Pisces","Feb 19 – Mar 20","Water"],[420,"Aries","Mar 21 – Apr 19","Fire"],
   [521,"Taurus","Apr 20 – May 20","Earth"],[621,"Gemini","May 21 – Jun 20","Air"],
   [723,"Cancer","Jun 21 – Jul 22","Water"],[823,"Leo","Jul 23 – Aug 22","Fire"],
   [923,"Virgo","Aug 23 – Sep 22","Earth"],[1023,"Libra","Sep 23 – Oct 22","Air"],
   [1122,"Scorpio","Oct 23 – Nov 21","Water"],[1222,"Sagittarius","Nov 22 – Dec 21","Fire"],
   [1232,"Capricorn","Dec 22 – Jan 19","Earth"]];
  const s=signs.find(([limit])=>md<limit)||signs[0];
  return lines([`<span class="big">${s[1]}</span>`,`${s[2]} · ${s[3]} sign. For entertainment.`])});
reg("chinese-zodiac-calculator",()=>{const y=num("year");if(!(y>0))return"Enter a birth year.";
  const animals=["Rat","Ox","Tiger","Rabbit","Dragon","Snake","Horse","Goat","Monkey","Rooster","Dog","Pig"];
  const elements=["Metal","Metal","Water","Water","Wood","Wood","Fire","Fire","Earth","Earth"];
  const animal=animals[((y-4)%12+12)%12],element=elements[((y%10)+10)%10];
  return lines([`<span class="big">${element} ${animal}</span>`,
   `For births before Lunar New Year in ${fmt(y,0)}, the previous year's sign applies. For entertainment.`])});
reg("iso-week-number-calculator",()=>{const d=new Date(val("date"));if(isNaN(d))return"Enter a date.";
  const date=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));
  const day=(date.getUTCDay()+6)%7; /* Mon=0 */
  const monday=new Date(date);monday.setUTCDate(date.getUTCDate()-day);
  const thursday=new Date(date);thursday.setUTCDate(date.getUTCDate()-day+3);
  const yearStart=new Date(Date.UTC(thursday.getUTCFullYear(),0,1));
  const week=1+Math.round(((thursday-yearStart)/864e5-3+((yearStart.getUTCDay()+6)%7))/7);
  return lines([`<span class="big">ISO week ${week} of ${thursday.getUTCFullYear()}</span>`,
   `Week starts Monday ${monday.toDateString()}.`])});
reg("day-of-year-calculator",()=>{const d=new Date(val("date"));if(isNaN(d))return"Enter a date.";
  const start=new Date(d.getFullYear(),0,0);
  const day=Math.floor((d-start)/864e5);
  const leap=(d.getFullYear()%4===0&&d.getFullYear()%100!==0)||d.getFullYear()%400===0;
  const total=leap?366:365;
  return lines([`<span class="big">Day ${day} of ${total}</span>`,`${total-day} day(s) remain after this date in ${d.getFullYear()}.`])});
reg("moon-phase-calculator",()=>{const d=val("date")?new Date(val("date")):new Date();
  if(isNaN(d))return"Enter a date.";
  const synodic=29.530588853;
  const knownNew=Date.UTC(2000,0,6,18,14); /* new moon 6 Jan 2000 */
  const age=((d-knownNew)/864e5)%synodic;
  const phaseAge=age<0?age+synodic:age;
  const illum=(1-Math.cos(2*Math.PI*phaseAge/synodic))/2*100;
  const names=["New Moon","Waxing Crescent","First Quarter","Waxing Gibbous","Full Moon","Waning Gibbous","Last Quarter","Waning Crescent"];
  const name=names[Math.floor(((phaseAge/synodic)*8+0.5))%8];
  return lines([`<span class="big">${name} — about ${fmt(illum,0)}% illuminated</span>`,
   `Moon age about ${fmt(phaseAge,1)} days. Approximate; exact phase times vary.`])});

/* ---------- batch 5 (17 Dec 2026): distinct international tools ---------- */
/* finance */
reg("loan-to-value-calculator",()=>{const loan=num("loan"),value=num("value");
  if(!(loan>=0&&value>0))return"Enter loan amount and property value.";
  const ltv=loan/value*100;
  return lines([`<span class="big">LTV: ${fmt(ltv,1)}%</span>`,`Equity: ${money(value-loan)} (${fmt(100-ltv,1)}%)`,
   ltv<=80?"At or under 80% — usually the best mortgage rates, no PMI in the US.":"Above 80% — expect higher rates and possibly mortgage insurance (PMI)."])});
reg("closing-costs-calculator",()=>{const price=num("price"),pct=num("percent"),fixed=num("fixed")||0;
  if(!(price>0)||isNaN(pct))return"Enter home price and closing-cost %.";
  const total=price*pct/100+fixed;
  return lines([`<span class="big">Estimated closing costs: ${money(total)}</span>`,
   `${fmt(pct,2)}% of price = ${money(price*pct/100)} plus fixed fees ${money(fixed)}.`,
   `Total cash needed with price: ${money(price+total)} (before any deposit/down payment split). Actual costs vary by location and lender.`])});
reg("property-tax-calculator",()=>{const a=num("assessed"),r=num("rate"),ex=num("exemption")||0;
  if(!(a>0)||isNaN(r))return"Enter assessed value and tax rate %.";
  const taxable=Math.max(0,a-ex),yearly=taxable*r/100;
  return lines([`<span class="big">Property tax: ${money(yearly)} per year</span>`,
   `Monthly escrow equivalent: ${money(yearly/12)}`,`Taxable value after exemption: ${money(taxable)} at ${fmt(r,3)}%.`])});
reg("refinance-break-even-calculator",()=>{const cur=num("current"),nw=num("new"),costs=num("costs");
  if(!(cur>0&&nw>0)||isNaN(costs))return"Enter current payment, new payment and closing costs.";
  const saving=cur-nw;
  if(saving<=0)return lines([`<span class="big">No monthly saving</span>`,`The new payment is not lower, so closing costs are never recovered from payment savings alone. A shorter term can still save interest overall.`]);
  const months=costs/saving;
  return lines([`<span class="big">Break-even in about ${fmt(Math.ceil(months),0)} months (${fmt(months/12,1)} years)</span>`,
   `Monthly saving: ${money(saving)} · Closing costs: ${money(costs)}`,
   `Refinancing only pays off if you keep the loan longer than the break-even point.`])});
reg("extra-mortgage-payment-calculator",()=>{const bal=num("balance"),rate=num("rate"),years=num("years"),extra=num("extra");
  if(!(bal>0&&years>0&&extra>0)||isNaN(rate))return"Enter balance, interest %, years remaining and extra monthly payment.";
  const r=rate/1200,pay=emi(bal,rate,years);
  let b=bal,months=0,interest=0;
  while(b>0&&months<1200){const i=b*r;interest+=i;b=b+i-pay-extra;months++}
  const baseInterest=pay*years*12-bal;
  return lines([`<span class="big">Debt-free in ${fmt(months,0)} months (${fmt(months/12,1)} years)</span>`,
   `Regular payment ${money(pay)} + extra ${money(extra)} = ${money(pay+extra)}/month`,
   `Interest paid: ${money(interest)} — saving about ${money(baseInterest-interest)} and ${fmt(years*12-months,0)} months.`,
   `Estimate; check your lender's prepayment rules.`])});
reg("credit-utilization-calculator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean);
  let bal=0,lim=0;
  for(const row of rows){const p=row.split(/[,;\s]+/).map(Number);
    if(p.length<2||p.some(isNaN)||p[1]<=0)return`Could not read line "${esc(row)}". Use: balance,limit — one card per line.`;
    bal+=p[0];lim+=p[1]}
  if(!lim)return"Enter one card per line: balance,limit";
  const u=bal/lim*100;
  return lines([`<span class="big">Utilization: ${fmt(u,1)}%</span>`,
   `${money(bal)} used of ${money(lim)} total limit across ${rows.length} card(s).`,
   u<10?"Excellent — under 10% is ideal for credit scores.":u<30?"Under the 30% guideline; under 10% is better still.":"Above 30% — paying balances down usually helps credit scores."])});
reg("debt-payoff-calculator",()=>{const bal=num("balance"),rate=num("rate"),pay=num("payment");
  if(!(bal>0&&pay>0)||isNaN(rate))return"Enter balance, APR % and monthly payment.";
  const r=rate/1200;
  if(r>0&&pay<=bal*r)return lines([`<span class="big">Payment too small</span>`,
    `Monthly interest alone is about ${money(bal*r)}, so a ${money(pay)} payment never clears the debt. Increase the payment.`]);
  let b=bal,months=0,interest=0;
  while(b>0&&months<1200){const i=b*r;interest+=i;b=Math.min(b+i,b+i);b=b+i-pay;months++}
  return lines([`<span class="big">Debt-free in ${fmt(months,0)} months (${fmt(months/12,1)} years)</span>`,
   `Total interest: ${money(interest)} · Total paid: ${money(bal+interest)}`])});
reg("real-return-calculator",()=>{const n=num("nominal")/100,i=num("inflation")/100;
  if(isNaN(n)||isNaN(i)||i<=-1)return"Enter nominal return % and inflation %.";
  const real=(1+n)/(1+i)-1;
  return lines([`<span class="big">Real return: ${fmt(real*100,2)}% per year</span>`,
   `Fisher equation: (1 + nominal) ÷ (1 + inflation) − 1. Before tax and fees.`])});
reg("bond-current-yield-calculator",()=>{const face=num("face"),coupon=num("coupon"),price=num("price");
  if(!(face>0&&price>0)||isNaN(coupon))return"Enter face value, coupon % and market price.";
  const annual=face*coupon/100;
  return lines([`<span class="big">Current yield: ${fmt(annual/price*100,2)}%</span>`,
   `Annual coupon income: ${money(annual)} on a price of ${money(price)}.`,
   `Current yield ignores price gains/losses at maturity (yield to maturity). Not investment advice.`])});
reg("average-stock-cost-calculator",()=>{const s1=num("shares1"),p1=num("price1"),s2=num("shares2"),p2=num("price2");
  if(!(s1>0&&s2>0)||isNaN(p1)||isNaN(p2))return"Enter shares and price for both purchases.";
  const total=s1+s2,cost=s1*p1+s2*p2;
  return lines([`<span class="big">Average cost: ${money(cost/total)} per share</span>`,
   `Total shares: ${fmt(total,4)} · Total invested: ${money(cost)} (before fees and tax).`])});
reg("sales-commission-calculator",()=>{const sales=num("sales"),rate=num("rate"),base=num("base")||0;
  if(isNaN(sales)||isNaN(rate))return"Enter total sales and commission %.";
  const commission=sales*rate/100;
  return lines([`<span class="big">Commission: ${money(commission)}</span>`,
   base?`Total pay with base salary: ${money(base+commission)}`:""])});
reg("freelance-hourly-rate-calculator",()=>{const income=num("income"),hours=num("hours"),weeks=num("weeks"),exp=num("expenses")||0,tax=num("tax")||0;
  if(!(income>0&&hours>0&&weeks>0))return"Enter target income, billable hours/week and weeks/year.";
  const keep=1-(exp+tax)/100;
  if(keep<=0)return"Expenses + tax must be under 100% of revenue.";
  const revenue=income/keep,billable=hours*weeks;
  return lines([`<span class="big">Charge at least ${money(revenue/billable)} per billable hour</span>`,
   `You need ${money(revenue)} yearly revenue to take home ${money(income)} after ${fmt(exp,1)}% expenses and ${fmt(tax,1)}% tax.`,
   `Based on ${fmt(billable,0)} billable hours/year. Add a buffer for unpaid admin, holidays and late payments.`])});
reg("budget-50-30-20-calculator",()=>{const income=num("income");
  if(!(income>0))return"Enter monthly take-home pay.";
  return lines([`<span class="big">Needs (50%): ${money(income*0.5)}</span>`,
   `Wants (30%): ${money(income*0.3)}`,`Savings & extra debt payoff (20%): ${money(income*0.2)}`,
   `A guideline, not a rule — high-rent cities often need a different split.`])});
reg("annuity-payout-calculator",()=>{const p=num("principal"),r=num("rate")/1200,years=num("years");
  if(!(p>0&&years>0)||isNaN(r))return"Enter lump sum, yearly return % and payout years.";
  const n=Math.round(years*12),pay=r===0?p/n:p*r/(1-Math.pow(1+r,-n));
  return lines([`<span class="big">Monthly payout: ${money(pay)}</span>`,
   `Total paid out over ${fmt(years,1)} years: ${money(pay*n)}`,
   `Assumes a steady return and payments at each month-end. Estimate only, not financial advice.`])});
reg("npv-calculator",()=>{const initial=num("initial"),rate=num("rate")/100;
  const flows=T().split("\n").map(s=>parseFloat(s.replace(/[$,]/g,""))).filter(v=>!isNaN(v));
  if(isNaN(initial)||isNaN(rate)||!flows.length)return"Enter initial investment, discount rate % and yearly cash flows (one per line).";
  let npv=-initial;
  flows.forEach((cf,i)=>{npv+=cf/Math.pow(1+rate,i+1)});
  return lines([`<span class="big">NPV: ${money(npv)}</span>`,
   npv>0?"Positive NPV — the project beats the discount rate on these assumptions.":"Negative NPV — the project does not beat the discount rate on these assumptions.",
   `Cash flows counted: ${flows.length} year(s).`])});
reg("car-lease-calculator",()=>{const price=num("price"),resPct=num("residual"),factor=num("factor"),down=num("down")||0,months=num("months");
  if(!(price>0&&months>0)||isNaN(resPct)||isNaN(factor))return"Enter car price, residual %, money factor and term.";
  const residual=price*resPct/100,cap=price-down;
  const depreciation=(cap-residual)/months,finance=(cap+residual)*factor;
  return lines([`<span class="big">Estimated lease payment: ${money(depreciation+finance)}/month</span>`,
   `Depreciation part: ${money(depreciation)} · Finance part: ${money(finance)}`,
   `Residual value: ${money(residual)} · Money factor ${factor} ≈ ${fmt(factor*2400,2)}% APR. Excludes tax, fees and mileage charges.`])});
/* health */
reg("waist-to-hip-ratio-calculator",()=>{const waist=num("waist"),hip=num("hip");
  if(!(waist>0&&hip>0))return"Enter waist and hip measurements (cm).";
  const r=waist/hip,limit=val("sex")==="male"?0.90:0.85;
  return lines([`<span class="big">Waist-to-hip ratio: ${fmt(r,2)}</span>`,
   r<limit?`Under the WHO cut-off of ${limit} for ${val("sex")==="male"?"men":"women"}.`:`At or above the WHO cut-off of ${limit} for ${val("sex")==="male"?"men":"women"} — associated with higher health risk.`,
   `For information only; talk to a clinician about your overall risk.`])});
reg("blood-pressure-category-checker",()=>{const s=num("systolic"),d=num("diastolic");
  if(!(s>0&&d>0))return"Enter systolic and diastolic readings.";
  let cat;
  if(s>180||d>120)cat="Hypertensive crisis — seek medical care promptly, especially with symptoms";
  else if(s>=140||d>=90)cat="Stage 2 hypertension";
  else if(s>=130||d>=80)cat="Stage 1 hypertension";
  else if(s>=120&&d<80)cat="Elevated";
  else cat="Normal";
  return lines([`<span class="big">${fmt(s,0)}/${fmt(d,0)} mmHg — ${cat}</span>`,
   `American Heart Association categories. One reading is not a diagnosis; measure correctly and repeat, and talk to a clinician.`])});
reg("blood-alcohol-content-calculator",()=>{const drinks=num("drinks"),weight=num("weight"),hours=num("hours")||0;
  if(!(drinks>=0&&weight>0))return"Enter standard drinks and weight (kg).";
  const r=val("sex")==="male"?0.68:0.55;
  const bac=Math.max(0,drinks*14/(weight*10*r)-0.015*hours);
  return lines([`<span class="big">Estimated BAC: ${fmt(bac,3)}%</span>`,
   `Widmark estimate (1 standard drink = 14 g alcohol). Food, medication and individual differences change this a lot.`,
   `Never use this to decide whether to drive — if you have been drinking, do not drive.`])});
reg("caffeine-remaining-calculator",()=>{const mg=num("mg"),hours=num("hours"),half=num("halflife")||5;
  if(!(mg>=0&&hours>=0&&half>0))return"Enter caffeine (mg) and hours since consuming.";
  const left=mg*Math.pow(0.5,hours/half);
  return lines([`<span class="big">About ${fmt(left,0)} mg remaining</span>`,
   `From ${fmt(mg,0)} mg after ${fmt(hours,1)} hours at a ${fmt(half,1)}-hour half-life. Half-life varies (roughly 3–7 hours) with genetics, pregnancy and medication.`])});
reg("sleep-debt-calculator",()=>{const needed=num("needed"),actual=num("actual"),nights=num("nights")||7;
  if(!(needed>0)||isNaN(actual))return"Enter sleep needed and sleep you get per night.";
  const debt=(needed-actual)*nights;
  return lines([`<span class="big">${debt>0?`Sleep debt: ${fmt(debt,1)} hours`:"No sleep debt on these numbers"}</span>`,
   `Over ${fmt(nights,0)} nights at ${fmt(actual,1)} h vs ${fmt(needed,1)} h needed. Catching up gradually (extra 1–2 h/night) works better than one huge lie-in.`])});
reg("steps-to-distance-calories-calculator",()=>{const steps=num("steps"),stride=num("stride")||76,weight=num("weight");
  if(!(steps>0)||isNaN(weight))return"Enter steps, stride length (cm) and weight (kg).";
  const km=steps*stride/100000;
  return lines([`<span class="big">Distance: ${fmt(km,2)} km (${fmt(km*0.621371,2)} miles)</span>`,
   `Estimated calories: about ${fmt(km*weight*0.75,0)} kcal (rough walking estimate; pace and terrain matter).`])});
reg("met-calorie-calculator",()=>{const met=num("met"),weight=num("weight"),minutes=num("minutes");
  if(!(met>0&&weight>0&&minutes>0))return"Enter MET value, weight (kg) and duration (minutes).";
  const kcal=met*3.5*weight/200*minutes;
  return lines([`<span class="big">About ${fmt(kcal,0)} kcal burned</span>`,
   `${fmt(met,1)} METs × ${fmt(weight,1)} kg for ${fmt(minutes,0)} minutes. MET values: slow walking ≈2.8, brisk walking ≈4.3, cycling ≈7.5, running ≈9.8.`])});
reg("next-period-calculator",()=>{const lmp=new Date(val("lmp")),cycle=num("cycle")||28;
  if(isNaN(lmp)||!(cycle>0))return"Enter the first day of your last period and cycle length.";
  let next=new Date(lmp.getTime()+cycle*864e5);const today=new Date();
  while(next<today)next=new Date(next.getTime()+cycle*864e5);
  const dates=[0,1,2].map(i=>new Date(next.getTime()+i*cycle*864e5).toDateString());
  return lines([`<span class="big">Next period around ${dates[0]}</span>`,
   `Following cycles: ${dates[1]} and ${dates[2]}.`,
   `Estimate only; cycles vary. Not a contraception method.`])});
reg("cholesterol-ratio-calculator",()=>{const total=num("total"),hdl=num("hdl");
  if(!(total>0&&hdl>0))return"Enter total and HDL cholesterol (same units).";
  const r=total/hdl;
  return lines([`<span class="big">Total/HDL ratio: ${fmt(r,2)}</span>`,
   r<5?"Under the common guideline of 5.":"At or above the common guideline of 5 — worth discussing with a clinician.",
   `For information only; overall risk depends on much more than one ratio.`])});
reg("egfr-calculator",()=>{const scr=num("creatinine"),age=num("age");
  if(!(scr>0&&age>0))return"Enter creatinine (mg/dL) and age.";
  const female=val("sex")==="female",k=female?0.7:0.9,alpha=female?-0.241:-0.302;
  let egfr=142*Math.pow(Math.min(scr/k,1),alpha)*Math.pow(Math.max(scr/k,1),-1.200)*Math.pow(0.9938,age);
  if(female)egfr*=1.012;
  return lines([`<span class="big">eGFR: ${fmt(egfr,0)} mL/min/1.73 m²</span>`,
   `CKD-EPI 2021 (race-free) estimate. For information only — kidney staging needs repeat tests and clinical context.`])});
reg("creatinine-clearance-calculator",()=>{const age=num("age"),weight=num("weight"),scr=num("creatinine");
  if(!(age>0&&weight>0&&scr>0))return"Enter age, weight (kg) and creatinine (mg/dL).";
  let crcl=((140-age)*weight)/(72*scr);
  if(val("sex")==="female")crcl*=0.85;
  return lines([`<span class="big">Creatinine clearance: ${fmt(crcl,0)} mL/min</span>`,
   `Cockcroft–Gault estimate. For information only; drug dosing must be checked by a clinician/pharmacist.`])});
reg("mean-arterial-pressure-calculator",()=>{const s=num("systolic"),d=num("diastolic");
  if(!(s>0&&d>0))return"Enter systolic and diastolic pressure (mmHg).";
  return lines([`<span class="big">MAP: ${fmt((s+2*d)/3,1)} mmHg</span>`,
   `Pulse pressure: ${fmt(s-d,0)} mmHg. A MAP of about 65 mmHg or above is a common clinical target in critical care.`])});
/* home & everyday */
reg("drywall-calculator",()=>{const l=num("length"),w=num("width"),h=num("height"),sheet=parseFloat(val("sheet")),waste=num("waste")||0;
  if(!(l>0&&w>0&&h>0))return"Enter room length, width and wall height (m).";
  const area=2*(l+w)*h,sheets=Math.ceil(area*(1+waste/100)/sheet);
  return lines([`<span class="big">About ${sheets} drywall sheets</span>`,
   `Wall area ${fmt(area,1)} m² (doors/windows not deducted) plus ${fmt(waste,0)}% waste.`])});
reg("insulation-calculator",()=>{const area=num("area"),cov=num("coverage"),waste=num("waste")||0;
  if(!(area>0&&cov>0))return"Enter area to insulate and coverage per roll/pack (m²).";
  return lines([`<span class="big">Buy ${Math.ceil(area*(1+waste/100)/cov)} rolls/packs</span>`,
   `Covers ${fmt(area,1)} m² plus ${fmt(waste,0)}% waste at ${fmt(cov,2)} m² per roll.`])});
reg("plywood-sheet-calculator",()=>{const l=num("length"),w=num("width"),sheet=parseFloat(val("sheet")),waste=num("waste")||0;
  if(!(l>0&&w>0))return"Enter area length and width (m).";
  const area=l*w;
  return lines([`<span class="big">About ${Math.ceil(area*(1+waste/100)/sheet)} plywood sheets</span>`,
   `Area ${fmt(area,2)} m² plus ${fmt(waste,0)}% cutting waste.`])});
reg("brick-calculator",()=>{const l=num("length"),h=num("height"),bl=num("blength"),bh=num("bheight"),mortar=num("mortar")||0,waste=num("waste")||0;
  if(!(l>0&&h>0&&bl>0&&bh>0))return"Enter wall and brick dimensions.";
  const face=(bl+mortar/10)*(bh+mortar/10)/10000; /* m² per brick incl. joint */
  const count=Math.ceil(l*h/face*(1+waste/100));
  return lines([`<span class="big">About ${fmt(count,0)} bricks</span>`,
   `Wall area ${fmt(l*h,2)} m² at about ${fmt(1/face,0)} bricks/m² including ${fmt(mortar,0)} mm joints, plus ${fmt(waste,0)}% waste. Openings not deducted.`])});
reg("concrete-block-calculator",()=>{const l=num("length"),h=num("height"),bl=num("blength"),bh=num("bheight"),waste=num("waste")||0;
  if(!(l>0&&h>0&&bl>0&&bh>0))return"Enter wall and block dimensions.";
  const face=bl*bh/10000,count=Math.ceil(l*h/face*(1+waste/100));
  return lines([`<span class="big">About ${fmt(count,0)} concrete blocks</span>`,
   `Wall area ${fmt(l*h,2)} m², about ${fmt(1/face,1)} blocks/m², plus ${fmt(waste,0)}% waste. Block size should include mortar joints.`])});
reg("asphalt-calculator",()=>{const l=num("length"),w=num("width"),t=num("thickness"),density=num("density")||2.4;
  if(!(l>0&&w>0&&t>0))return"Enter length, width (m) and thickness (cm).";
  const volume=l*w*t/100;
  return lines([`<span class="big">About ${fmt(volume*density,2)} tonnes of asphalt</span>`,
   `Volume ${fmt(volume,2)} m³ at ${fmt(density,2)} t/m³ compacted density.`])});
reg("roofing-shingles-calculator",()=>{const area=num("area"),waste=num("waste")||0;
  if(!(area>0))return"Enter roof area (m²).";
  const squares=area*(1+waste/100)/9.290304;
  return lines([`<span class="big">About ${fmt(squares,1)} roofing squares — ${Math.ceil(squares*3)} bundles</span>`,
   `1 square = 100 sq ft ≈ 9.29 m²; about 3 bundles per square for standard shingles (check your product). Includes ${fmt(waste,0)}% waste.`])});
reg("siding-calculator",()=>{const l=num("length"),h=num("height"),open=num("openings")||0,cov=num("coverage"),waste=num("waste")||0;
  if(!(l>0&&h>0&&cov>0))return"Enter wall length, height and coverage per panel.";
  const area=Math.max(0,l*h-open);
  return lines([`<span class="big">About ${Math.ceil(area*(1+waste/100)/cov)} siding panels</span>`,
   `Net wall area ${fmt(area,1)} m² plus ${fmt(waste,0)}% waste.`])});
reg("carpet-calculator",()=>{const l=num("length"),w=num("width"),roll=num("roll"),price=num("price")||0;
  if(!(l>0&&w>0&&roll>0))return"Enter room length, width and carpet roll width (m).";
  const a=Math.ceil(w/roll)*roll*l,b=Math.ceil(l/roll)*roll*w,area=Math.min(a,b);
  return lines([`<span class="big">Order about ${fmt(area,2)} m² of carpet</span>`,
   `Room area ${fmt(l*w,2)} m²; full roll-width strips in the better direction need ${fmt(area,2)} m².`,
   price?`Estimated cost at ${money(price)}/m²: ${money(area*price)} (fitting and underlay extra).`:""])});
reg("curtain-fabric-calculator",()=>{const width=num("width"),drop=num("drop"),full=parseFloat(val("fullness")),fabric=num("fabric");
  if(!(width>0&&drop>0&&fabric>0))return"Enter window width, drop and fabric width (cm).";
  const widths=Math.ceil(width*full/fabric),total=widths*(drop+20)/100;
  return lines([`<span class="big">Buy about ${fmt(total,2)} m of fabric</span>`,
   `${widths} fabric width(s) for ${fmt(full,1)}× fullness, each ${fmt(drop+20,0)} cm long including hems. Pattern matching needs extra.`])});
reg("battery-storage-calculator",()=>{const daily=num("daily"),days=num("days")||1,dod=num("dod")||90,voltage=num("voltage")||48;
  if(!(daily>0&&dod>0&&voltage>0))return"Enter daily energy use (kWh).";
  const usable=daily*days,nameplate=usable/(dod/100);
  return lines([`<span class="big">Battery size: about ${fmt(nameplate,1)} kWh (${fmt(nameplate*1000/voltage,0)} Ah at ${fmt(voltage,0)} V)</span>`,
   `Usable energy needed: ${fmt(usable,1)} kWh at ${fmt(dod,0)}% depth of discharge. Inverter losses and cloudy-day margin not included.`])});
reg("generator-size-calculator",()=>{const running=num("running"),surge=num("surge")||0,margin=num("margin")||0;
  if(!(running>0))return"Enter total running watts.";
  const watts=(running+surge)*(1+margin/100);
  return lines([`<span class="big">Generator size: about ${fmt(watts,0)} W (${fmt(watts/1000/0.8,1)} kVA at 0.8 power factor)</span>`,
   `Running ${fmt(running,0)} W + surge ${fmt(surge,0)} W + ${fmt(margin,0)}% margin. Have an electrician verify critical loads and transfer switching.`])});
reg("voltage-drop-calculator",()=>{const current=num("current"),length=num("length"),area=num("area"),voltage=num("voltage")||230;
  if(!(current>0&&length>0&&area>0&&voltage>0))return"Enter current, one-way length and conductor area (mm²).";
  const resistance=1.72e-8*2*length/(area*1e-6),drop=current*resistance;
  return lines([`<span class="big">Voltage drop: ${fmt(drop,2)} V (${fmt(drop/voltage*100,2)}%)</span>`,
   `Copper conductor, round trip ${fmt(2*length,0)} m. Many codes aim to keep drop under about 3–5%; check local rules.`])});
reg("ohms-law-calculator",()=>{let v=num("voltage"),i=num("current"),r=num("resistance");
  const known=[v,i,r].filter(x=>x>0).length;
  if(known<2)return"Enter any two of voltage, current and resistance.";
  if(!(v>0))v=i*r; if(!(i>0))i=v/r; if(!(r>0))r=v/i;
  return lines([`<span class="big">${fmt(v,4)} V · ${fmt(i,4)} A · ${fmt(r,4)} Ω</span>`,
   `Power: ${fmt(v*i,4)} W`])});
reg("resistor-color-code-calculator",()=>{const d1=parseInt(val("band1")),d2=parseInt(val("band2")),mult=parseInt(val("multiplier")),tol=parseFloat(val("tolerance"));
  const ohms=(d1*10+d2)*Math.pow(10,mult);
  const shown=ohms>=1e6?fmt(ohms/1e6,3)+" MΩ":ohms>=1000?fmt(ohms/1000,3)+" kΩ":fmt(ohms,2)+" Ω";
  return lines([`<span class="big">${shown} ±${fmt(tol,0)}%</span>`,
   `Range: ${fmt(ohms*(1-tol/100),2)} Ω to ${fmt(ohms*(1+tol/100),2)} Ω`])});
reg("led-resistor-calculator",()=>{const supply=num("supply"),led=num("led"),ma=num("current");
  if(!(supply>led&&led>0&&ma>0))return"Supply voltage must exceed LED forward voltage; enter current in mA.";
  const amps=ma/1000,r=(supply-led)/amps,power=amps*amps*r;
  return lines([`<span class="big">Resistor: ${fmt(r,1)} Ω</span>`,
   `Power dissipated: ${fmt(power,3)} W — use a resistor rated at least ${power<=0.125?"0.25":power<=0.25?"0.5":"1"} W for safety margin. Nearest standard values: check the E12/E24 series.`])});
/* developer / text / image */
reg("xml-formatter",()=>{const src=T().trim();if(!src)return"Paste XML first.";
  const tokens=src.split(/(<[^>]+>)/).filter(t=>t.trim()!=="");
  const stack=[];let depth=0;const out=[];
  for(const tok of tokens){
    if(tok.startsWith("<?")||tok.startsWith("<!")){out.push("  ".repeat(depth)+tok);continue}
    if(tok.startsWith("</")){const name=tok.slice(2,-1).trim();depth--;
      if(stack.pop()!==name)return`Mismatched closing tag &lt;/${esc(name)}&gt;. Check the XML structure.`;
      out.push("  ".repeat(Math.max(0,depth))+tok);continue}
    if(tok.startsWith("<")){out.push("  ".repeat(depth)+tok);
      if(!tok.endsWith("/>")){stack.push(tok.slice(1).split(/[\s>]/)[0]);depth++}
      continue}
    out.push("  ".repeat(depth)+tok.trim())}
  if(stack.length)return`Unclosed tag(s): ${esc(stack.join(", "))}. Check the XML structure.`;
  return outText(out.join("\n"))});
function parseCsv(src,delim){const rows=[];let row=[],cell="",quoted=false;
  for(let i=0;i<src.length;i++){const c=src[i];
    if(quoted){if(c==='"'){if(src[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=c}
    else if(c==='"')quoted=true;
    else if(c===delim){row.push(cell);cell=""}
    else if(c==="\n"){row.push(cell);rows.push(row);row=[];cell=""}
    else if(c!=="\r")cell+=c}
  if(cell!==""||row.length){row.push(cell);rows.push(row)}
  return rows.filter(r=>r.some(c=>c.trim()!==""))}
reg("csv-to-markdown-table-converter",()=>{const rows=parseCsv(T(),val("delimiter"));
  if(!rows.length)return"Paste CSV with a header row first.";
  const cols=Math.max(...rows.map(r=>r.length));
  const clean=c=>String(c??"").trim().replace(/\|/g,"\\|").replace(/\n/g," ");
  const line=r=>"| "+Array.from({length:cols},(_,i)=>clean(r[i])).join(" | ")+" |";
  const out=[line(rows[0]),"| "+Array(cols).fill("---").join(" | ")+" |",...rows.slice(1).map(line)];
  return outText(out.join("\n"))});
reg("html-to-markdown-converter",()=>{let s=T();if(!s.trim())return"Paste HTML first.";
  s=s.replace(/<script[\s\S]*?<\/script>/gi,"").replace(/<style[\s\S]*?<\/style>/gi,"");
  for(let n=6;n>=1;n--)s=s.replace(new RegExp(`<h${n}[^>]*>([\\s\\S]*?)<\\/h${n}>`,"gi"),"\n"+"#".repeat(n)+" $1\n");
  s=s.replace(/<a[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi,"[$2]($1)");
  s=s.replace(/<img[^>]*alt=["']([^"']*)["'][^>]*src=["']([^"']*)["'][^>]*>/gi,"![$1]($2)");
  s=s.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi,"**$2**");
  s=s.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi,"*$2*");
  s=s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi,"`$1`");
  s=s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi,"- $1\n");
  s=s.replace(/<br\s*\/?>/gi,"\n").replace(/<\/(p|div|ul|ol|tr|blockquote)>/gi,"\n\n");
  s=s.replace(/<[^>]+>/g,"");
  s=s.replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&nbsp;/g," ");
  s=s.replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
  return outText(s)});
reg("unicode-code-point-converter",()=>{const src=T();if(!src.trim())return"Paste text or code points first.";
  if(val("mode")==="encode")return outText([...src].map(ch=>"U+"+ch.codePointAt(0).toString(16).toUpperCase().padStart(4,"0")).join(" "));
  const points=src.match(/(?:U\+)?[0-9A-Fa-f]{4,6}/g);
  if(!points)return"Enter code points like U+0048 U+0069.";
  try{return outText(points.map(p=>String.fromCodePoint(parseInt(p.replace(/U\+/i,""),16))).join(""))}
  catch(e){return"One of those code points is out of range."}});
reg("url-query-parser",()=>{let raw=T().trim();if(!raw)return"Paste a full URL first.";
  let url;try{url=new URL(raw)}catch(e){try{url=new URL("https://"+raw)}catch(e2){return"That does not look like a valid URL."}}
  const params=[...url.searchParams.entries()];
  return outText(lines([`Protocol: ${url.protocol}`,`Host: ${url.host}`,`Path: ${url.pathname}`,
    url.hash?`Fragment: ${url.hash}`:"",
    params.length?`Query parameters (${params.length}):`:"No query parameters.",
    ...params.map(([k,v])=>`  ${k} = ${v}`)]))});
reg("http-status-code-lookup",()=>{const code=parseInt(val("code"),10);
  const map={100:"Continue",101:"Switching Protocols",200:"OK — request succeeded",201:"Created",202:"Accepted",204:"No Content",206:"Partial Content",
   301:"Moved Permanently",302:"Found (temporary redirect)",303:"See Other",304:"Not Modified",307:"Temporary Redirect",308:"Permanent Redirect",
   400:"Bad Request",401:"Unauthorized — authentication needed",403:"Forbidden",404:"Not Found",405:"Method Not Allowed",408:"Request Timeout",
   409:"Conflict",410:"Gone",413:"Payload Too Large",414:"URI Too Long",415:"Unsupported Media Type",418:"I'm a teapot",422:"Unprocessable Content",
   429:"Too Many Requests — rate limited",451:"Unavailable For Legal Reasons",
   500:"Internal Server Error",501:"Not Implemented",502:"Bad Gateway",503:"Service Unavailable",504:"Gateway Timeout"};
  if(!(code in map))return"Enter a standard HTTP status code, e.g. 200, 301, 404 or 500.";
  const cls=code<200?"Informational (1xx)":code<300?"Success (2xx)":code<400?"Redirection (3xx)":code<500?"Client error (4xx)":"Server error (5xx)";
  return `<span class="big">${code} — ${map[code]}</span>\nClass: ${cls}`});
reg("chmod-calculator",()=>{const digits=[val("owner"),val("group"),val("others")];
  const sym=d=>{const n=parseInt(d);return (n&4?"r":"-")+(n&2?"w":"-")+(n&1?"x":"-")};
  const symbolic=digits.map(sym).join("");
  return lines([`<span class="big">chmod ${digits.join("")} — ${symbolic}</span>`,
   `Example: chmod ${digits.join("")} filename`,
   `Owner ${sym(digits[0])} · Group ${sym(digits[1])} · Others ${sym(digits[2])}`])});
reg("ipv4-address-converter",()=>{const raw=T().trim();
  const parts=raw.split(".");
  if(parts.length!==4||parts.some(p=>!/^\d+$/.test(p)||Number(p)>255))return"Enter a valid IPv4 address, e.g. 192.168.1.1 (each part 0–255).";
  const nums=parts.map(Number);
  const int=((nums[0]*256+nums[1])*256+nums[2])*256+nums[3];
  return lines([`<span class="big">${raw} = ${int}</span>`,
   `Binary: ${nums.map(n=>n.toString(2).padStart(8,"0")).join(".")}`,
   `Hex: 0x${int.toString(16).toUpperCase().padStart(8,"0")}`,
   nums[0]===10||(nums[0]===172&&nums[1]>=16&&nums[1]<=31)||(nums[0]===192&&nums[1]===168)?"This is a private (LAN) address range.":""])});
reg("css-flexbox-generator",()=>{const css=lines([".container {","  display: flex;",
  `  flex-direction: ${val("direction")};`,`  justify-content: ${val("justify")};`,
  `  align-items: ${val("align")};`,`  flex-wrap: ${val("wrap")};`,
  `  gap: ${Math.max(0,num("gap")||0)}px;`,"}"]);
  return outText(css)});
reg("css-grid-generator",()=>{const cols=Math.max(1,Math.round(num("columns")||1)),rows=Math.max(1,Math.round(num("rows")||1)),gap=Math.max(0,num("gap")||0);
  return outText(lines([".container {","  display: grid;",
   `  grid-template-columns: repeat(${cols}, 1fr);`,
   `  grid-template-rows: repeat(${rows}, 1fr);`,`  gap: ${gap}px;`,"}"]))});
reg("breadcrumb-schema-generator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!rows.length)return"Enter one line per level: Name | https://example.com/";
  const items=[];
  for(let i=0;i<rows.length;i++){const parts=rows[i].split("|").map(s=>s.trim());
    if(parts.length!==2||!/^https?:\/\//.test(parts[1]))return`Could not read line "${esc(rows[i])}". Use: Name | https://example.com/`;
    items.push({"@type":"ListItem",position:i+1,name:parts[0],item:parts[1]})}
  const data={"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:items};
  return outText('<script type="application/ld+json">\n'+JSON.stringify(data,null,2)+"\n</"+"script>")});
reg("base58-encoder-decoder",()=>{const alphabet="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  if(val("mode")==="encode"){const bytes=new TextEncoder().encode(T());
    if(!bytes.length)return"Paste text to encode.";
    let zeros=0;while(zeros<bytes.length&&bytes[zeros]===0)zeros++;
    let n=0n;for(const b of bytes)n=n*256n+BigInt(b);
    let out="";while(n>0n){out=alphabet[Number(n%58n)]+out;n/=58n}
    return outText("1".repeat(zeros)+out)}
  const clean=T().trim();
  if(!clean||[...clean].some(c=>!alphabet.includes(c)))return"Enter valid Base58 (Bitcoin alphabet — no 0, O, I or l).";
  let zeros=0;while(zeros<clean.length&&clean[zeros]==="1")zeros++;
  let n=0n;for(const c of clean)n=n*58n+BigInt(alphabet.indexOf(c));
  const bytes=[];while(n>0n){bytes.unshift(Number(n%256n));n/=256n}
  return outText(new TextDecoder().decode(new Uint8Array([...Array(zeros).fill(0),...bytes])))});
reg("nanoid-generator",()=>{const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
  const length=Math.min(64,Math.max(4,Math.round(num("length")||21)));
  const count=Math.min(100,Math.max(1,Math.round(num("count")||5)));
  const ids=[];
  for(let i=0;i<count;i++){const rand=new Uint8Array(length);crypto.getRandomValues(rand);
    ids.push([...rand].map(b=>alphabet[b&63]).join(""))}
  return outText(ids.join("\n"))});
reg("readability-score-calculator",()=>{const text=T().trim();if(!text)return"Paste some English text first.";
  const sentences=Math.max(1,(text.match(/[.!?]+/g)||[]).length);
  const words=text.split(/\s+/).filter(Boolean);
  const syllables=words.reduce((sum,w)=>{const clean=w.toLowerCase().replace(/[^a-z]/g,"");
    if(!clean)return sum;const groups=clean.match(/[aeiouy]+/g)||[];
    let n=groups.length;if(clean.endsWith("e")&&n>1)n--;return sum+Math.max(1,n)},0);
  const wps=words.length/sentences,spw=syllables/words.length;
  const ease=206.835-1.015*wps-84.6*spw,grade=0.39*wps+11.8*spw-15.59;
  const label=ease>=80?"Very easy":ease>=60?"Plain English":ease>=50?"Fairly difficult":ease>=30?"Difficult":"Very difficult / academic";
  return lines([`<span class="big">Flesch Reading Ease: ${fmt(ease,0)} — ${label}</span>`,
   `Flesch–Kincaid grade level: about ${fmt(Math.max(0,grade),1)}`,
   `${fmt(words.length,0)} words · ${fmt(sentences,0)} sentences · ${fmt(wps,1)} words/sentence`])});
reg("extractive-text-summarizer",()=>{const text=T().trim();
  const sentences=text.match(/[^.!?]+[.!?]+/g)?.map(s=>s.trim()).filter(s=>s.length>20)||[];
  if(sentences.length<2)return"Paste at least a few full sentences to summarize.";
  const stop=new Set("the a an and or but if of at by for with to in on is are was were be been it its this that as from".split(" "));
  const freq={};
  for(const w of text.toLowerCase().match(/[a-z']+/g)||[])if(!stop.has(w))freq[w]=(freq[w]||0)+1;
  const scored=sentences.map((s,i)=>{const words=s.toLowerCase().match(/[a-z']+/g)||[];
    const score=words.reduce((sum,w)=>sum+(freq[w]||0),0)/Math.max(1,words.length);
    return{s,i,score}});
  const count=Math.min(sentences.length,Math.max(1,Math.round(num("count")||3)));
  const picked=scored.sort((a,b)=>b.score-a.score).slice(0,count).sort((a,b)=>a.i-b.i);
  return outText(picked.map(p=>p.s).join(" "))});
reg("scrabble-score-calculator",()=>{const word=T().trim().toUpperCase().replace(/[^A-Z]/g,"");
  if(!word)return"Type a word.";
  const values={A:1,B:3,C:3,D:2,E:1,F:4,G:2,H:4,I:1,J:8,K:5,L:1,M:3,N:1,O:1,P:3,Q:10,R:1,S:1,T:1,U:1,V:4,W:4,X:8,Y:4,Z:10};
  const score=[...word].reduce((sum,c)=>sum+values[c],0);
  return lines([`<span class="big">${esc(word)} = ${score} points</span>`,
   `Letter scores: ${[...word].map(c=>c+values[c]).join(" + ")} (before board bonuses).`])});
IMG["image-pixelator"]=()=>imageTool((img,c,ctx)=>{const size=Math.max(2,Math.round(num("size")||12));
  const small=document.createElement("canvas");
  small.width=Math.max(1,Math.round(img.width/size));small.height=Math.max(1,Math.round(img.height/size));
  small.getContext("2d").drawImage(img,0,0,small.width,small.height);
  c.width=img.width;c.height=img.height;ctx.imageSmoothingEnabled=false;
  ctx.drawImage(small,0,0,c.width,c.height);
  return`Pixelated with ${size}px blocks. Note: pixelation is not secure redaction for sensitive data.`});
IMG["image-border-adder"]=()=>imageTool((img,c,ctx)=>{const b=Math.max(0,Math.round(num("border")||20));
  c.width=img.width+2*b;c.height=img.height+2*b;
  ctx.fillStyle=val("color")||"#000000";ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(img,b,b);
  return`Added a ${b}px border. New size ${c.width}×${c.height}px.`});
IMG["image-rounded-corners"]=()=>imageTool((img,c,ctx)=>{const r=Math.max(0,Math.round(num("radius")||40));
  c.width=img.width;c.height=img.height;
  ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(0,0,c.width,c.height,r);
  else{ctx.moveTo(r,0);ctx.arcTo(c.width,0,c.width,c.height,r);ctx.arcTo(c.width,c.height,0,c.height,r);
    ctx.arcTo(0,c.height,0,0,r);ctx.arcTo(0,0,c.width,0,r);ctx.closePath()}
  ctx.clip();ctx.drawImage(img,0,0);
  return`Rounded corners (${r}px). Download PNG/WebP to keep transparency.`});
IMG["favicon-generator"]=async()=>{const size=parseInt(val("size"),10)||64;
  const canvas=$("preview");if(!canvas)return"Preview not available.";
  canvas.width=size;canvas.height=size;const ctx=canvas.getContext("2d");
  ctx.fillStyle=val("bg")||"#2563eb";ctx.fillRect(0,0,size,size);
  ctx.font=`${Math.round(size*0.72)}px sans-serif`;ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillStyle="#ffffff";ctx.fillText((val("symbol")||"⭐").trim()||"⭐",size/2,size/2+size*0.04);
  canvas.style.display="block";
  const link=$("download");
  await new Promise(res=>canvas.toBlob(blob=>{if(link&&blob){link.href=URL.createObjectURL(blob);
    link.download=`favicon-${size}x${size}.png`;link.style.display="inline-block"}res()},"image/png"));
  return`Favicon ${size}×${size}px ready — use the Download button below. Rename to favicon.png for your site root.`};
/* number & maths */
reg("triangle-solver-calculator",()=>{const a=num("a"),b=num("b"),c=num("c");
  if(!(a>0&&b>0&&c>0))return"Enter all three side lengths.";
  if(a+b<=c||a+c<=b||b+c<=a)return"Those sides cannot form a triangle (triangle inequality).";
  const angle=(x,y,z)=>Math.acos(Math.min(1,Math.max(-1,(y*y+z*z-x*x)/(2*y*z))))*180/Math.PI;
  const s=(a+b+c)/2,area=Math.sqrt(s*(s-a)*(s-b)*(s-c));
  const type=a===b&&b===c?"Equilateral":(a===b||b===c||a===c)?"Isosceles":"Scalene";
  return lines([`<span class="big">Area: ${fmt(area,4)} · Perimeter: ${fmt(a+b+c,4)}</span>`,
   `Angles: A ${fmt(angle(a,b,c),2)}° · B ${fmt(angle(b,a,c),2)}° · C ${fmt(angle(c,a,b),2)}°`,
   `Type: ${type} (same units as sides; area in square units).`])});
reg("regular-polygon-calculator",()=>{const n=Math.round(num("sides")),s=num("length");
  if(!(n>=3&&s>0))return"Enter number of sides (3 or more) and side length.";
  const area=n*s*s/(4*Math.tan(Math.PI/n));
  return lines([`<span class="big">Area: ${fmt(area,4)} · Perimeter: ${fmt(n*s,4)}</span>`,
   `Interior angle: ${fmt((n-2)*180/n,2)}° · Exterior angle: ${fmt(360/n,2)}°`])});
reg("ellipse-area-calculator",()=>{const a=num("a"),b=num("b");
  if(!(a>0&&b>0))return"Enter semi-major axis (a) and semi-minor axis (b).";
  const area=Math.PI*a*b;
  const circ=Math.PI*(3*(a+b)-Math.sqrt((3*a+b)*(a+3*b)));
  return lines([`<span class="big">Area: ${fmt(area,4)}</span>`,
   `Circumference ≈ ${fmt(circ,4)} (Ramanujan approximation; same units as axes).`])});
reg("rectangular-prism-calculator",()=>{const l=num("length"),w=num("width"),h=num("height");
  if(!(l>0&&w>0&&h>0))return"Enter length, width and height.";
  return lines([`<span class="big">Volume: ${fmt(l*w*h,4)}</span>`,
   `Surface area: ${fmt(2*(l*w+l*h+w*h),4)} · Space diagonal: ${fmt(Math.sqrt(l*l+w*w+h*h),4)}`])});
reg("linear-equation-solver",()=>{const a=num("a"),b=num("b");
  if(isNaN(a)||isNaN(b))return"Enter a and b for ax + b = 0.";
  if(a===0)return b===0?"Every x is a solution (0 = 0).":"No solution (a = 0 but b ≠ 0).";
  return `<span class="big">x = ${fmt(-b/a,6)}</span>\n${fmt(a,4)}x + ${fmt(b,4)} = 0`});
reg("system-of-equations-solver",()=>{const a1=num("a1"),b1=num("b1"),c1=num("c1"),a2=num("a2"),b2=num("b2"),c2=num("c2");
  if([a1,b1,c1,a2,b2,c2].some(isNaN))return"Enter all six coefficients.";
  const det=a1*b2-a2*b1;
  if(det===0)return"No unique solution — the lines are parallel or identical.";
  const x=(c1*b2-c2*b1)/det,y=(a1*c2-a2*c1)/det;
  return `<span class="big">x = ${fmt(x,6)} · y = ${fmt(y,6)}</span>`});
reg("arithmetic-sequence-calculator",()=>{const a=num("first"),d=num("difference"),n=Math.round(num("n"));
  if(isNaN(a)||isNaN(d)||!(n>=1))return"Enter first term, common difference and n.";
  const nth=a+(n-1)*d,sum=n*(2*a+(n-1)*d)/2;
  return lines([`<span class="big">Term ${n}: ${fmt(nth,4)}</span>`,`Sum of first ${n} terms: ${fmt(sum,4)}`])});
reg("geometric-sequence-calculator",()=>{const a=num("first"),r=num("ratio"),n=Math.round(num("n"));
  if(isNaN(a)||isNaN(r)||!(n>=1))return"Enter first term, common ratio and n.";
  const nth=a*Math.pow(r,n-1),sum=r===1?a*n:a*(Math.pow(r,n)-1)/(r-1);
  return lines([`<span class="big">Term ${n}: ${fmt(nth,4)}</span>`,`Sum of first ${n} terms: ${fmt(sum,4)}`])});
function choose(n,r){if(r<0||r>n)return 0;r=Math.min(r,n-r);let result=1;
  for(let i=1;i<=r;i++)result=result*(n-r+i)/i;return result}
reg("permutation-combination-calculator",()=>{const n=Math.round(num("n")),r=Math.round(num("r"));
  if(!(n>=0&&r>=0&&r<=n))return"Enter n and r with 0 ≤ r ≤ n (whole numbers).";
  let perm=1;for(let i=0;i<r;i++)perm*=n-i;
  return lines([`<span class="big">C(${n}, ${r}) = ${fmt(choose(n,r),0)}</span>`,
   `P(${n}, ${r}) = ${fmt(perm,0)} (order matters)`])});
reg("probability-calculator",()=>{const f=num("favorable"),t=num("total");
  if(!(t>0&&f>=0&&f<=t))return"Enter favourable outcomes (0 to total) and total outcomes.";
  const p=f/t;
  return lines([`<span class="big">Probability: ${fmt(p*100,4)}% (${fmt(f,0)}/${fmt(t,0)})</span>`,
   `As a decimal: ${fmt(p,6)} · Complement (not happening): ${fmt((1-p)*100,4)}%`,
   f>0&&f<t?`Odds in favour: ${fmt(f,0)} : ${fmt(t-f,0)}`:""])});
reg("odds-converter",()=>{const d=num("decimal");
  if(!(d>1))return"Enter decimal odds above 1.00, e.g. 2.50.";
  const x=d-1;let numr=1,den=1,best=1e9;
  for(let q=1;q<=100;q++){const p=Math.round(x*q),err=Math.abs(p/q-x);
    if(err<best){best=err;numr=p;den=q}}
  const american=d>=2?"+"+fmt(x*100,0):fmt(-100/x,0);
  return lines([`<span class="big">Decimal ${fmt(d,2)} = ${numr}/${den} fractional ≈ ${american} American</span>`,
   `Implied probability: ${fmt(1/d*100,2)}% (before bookmaker margin). Gambling involves risk.`])});
function erf(x){const t=1/(1+0.3275911*Math.abs(x));
  const y=1-((((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x);
  return x<0?-y:y}
reg("z-score-calculator",()=>{const x=num("value"),mean=num("mean"),sd=num("sd");
  if(isNaN(x)||isNaN(mean)||!(sd>0))return"Enter value, mean and standard deviation (above 0).";
  const z=(x-mean)/sd,percentile=(1+erf(z/Math.SQRT2))/2*100;
  return lines([`<span class="big">z-score: ${fmt(z,4)}</span>`,
   `About the ${fmt(percentile,2)}th percentile of a normal distribution (${fmt(Math.abs(z),2)} standard deviations ${z>=0?"above":"below"} the mean).`])});
reg("confidence-interval-calculator",()=>{const mean=num("mean"),sd=num("sd"),n=num("n"),z=parseFloat(val("level"));
  if(isNaN(mean)||!(sd>=0&&n>0))return"Enter sample mean, standard deviation and sample size.";
  const margin=z*sd/Math.sqrt(n);
  return lines([`<span class="big">${fmt(mean-margin,4)} to ${fmt(mean+margin,4)}</span>`,
   `Margin of error: ±${fmt(margin,4)} (z-based; for small samples a t-interval is wider).`])});
reg("sample-size-calculator",()=>{const margin=num("margin")/100,z=parseFloat(val("level")),p=(num("proportion")||50)/100;
  if(!(margin>0&&p>0&&p<1))return"Enter margin of error % and expected proportion %.";
  const n=Math.ceil(z*z*p*(1-p)/(margin*margin));
  return lines([`<span class="big">Sample size needed: ${fmt(n,0)}</span>`,
   `For ±${fmt(margin*100,1)}% margin of error at the chosen confidence level. Assumes a large population and random sampling.`])});
reg("weighted-average-calculator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean);
  let sum=0,weights=0;
  for(const row of rows){const p=row.split(/[,;\s]+/).map(Number);
    if(p.length<2||p.some(isNaN))return`Could not read line "${esc(row)}". Use: value,weight — one per line.`;
    sum+=p[0]*p[1];weights+=p[1]}
  if(!weights)return"Enter value,weight pairs, one per line.";
  return lines([`<span class="big">Weighted average: ${fmt(sum/weights,4)}</span>`,
   `Total weight: ${fmt(weights,4)} across ${rows.length} value(s).`])});
reg("lottery-odds-calculator",()=>{const n=Math.round(num("n")),k=Math.round(num("k"));
  if(!(n>=k&&k>=1))return"Enter n (numbers to choose from) and k (numbers you pick), with n ≥ k.";
  const combos=choose(n,k);
  return lines([`<span class="big">Jackpot odds: 1 in ${fmt(combos,0)}</span>`,
   `Probability: ${fmt(100/combos,8)}% per ticket. Every combination is equally likely; play responsibly.`])});

/* ---------- batch 6 (17 Dec 2026): distinct international tools ---------- */
function parseNums(s){return String(s).split(/[\s,]+/).map(Number).filter(n=>!isNaN(n))}
reg("irr-calculator",()=>{const cf=T().split(/\n/).map(s=>parseFloat(s.replace(/,/g,""))).filter(n=>!isNaN(n));
  if(cf.length<2)return"Enter cash flows, one per line (first usually negative).";
  const npv=r=>cf.reduce((s,c,t)=>s+c/Math.pow(1+r,t),0);
  let lo=-0.9999,hi=10;if(npv(lo)*npv(hi)>0)return"No IRR found — cash flows must change sign (money out, then money in).";
  for(let i=0;i<200;i++){const mid=(lo+hi)/2;if(npv(lo)*npv(mid)<=0)hi=mid;else lo=mid}
  const irr=(lo+hi)/2;
  return lines([`<span class="big">IRR: ${fmt(irr*100,2)}% per year</span>`,
   `Based on ${cf.length} yearly cash flows. Estimate only, not financial advice.`])});
reg("payback-period-calculator",()=>{const cost=num("cost"),flows=T().split(/\n/).map(s=>parseFloat(s.replace(/,/g,""))).filter(n=>!isNaN(n));
  if(!(cost>0)||!flows.length)return"Enter the initial cost and yearly cash inflows, one per line.";
  let cum=0;for(let i=0;i<flows.length;i++){if(cum+flows[i]>=cost){const frac=(cost-cum)/flows[i];
    return lines([`<span class="big">Payback: ${fmt(i+frac,2)} years</span>`,
     `The cost is recovered during year ${i+1}. Undiscounted estimate only.`])}cum+=flows[i]}
  return lines([`<span class="big">Not paid back within ${flows.length} years</span>`,
   `Total inflows ${money(cum)} vs cost ${money(cost)} (shortfall ${money(cost-cum)}).`])});
reg("current-ratio-calculator",()=>{const a=num("assets"),l=num("liabilities");
  if(isNaN(a)||!(l>0))return"Enter current assets and current liabilities.";
  const r=a/l;return lines([`<span class="big">Current ratio: ${fmt(r,2)}</span>`,
   r>=2?"At or above the traditional 2.0 comfort level.":r>=1?"Above 1.0 — short-term bills are covered, but with a thin cushion.":"Below 1.0 — current liabilities exceed current assets."])});
reg("quick-ratio-calculator",()=>{const a=num("assets"),inv=num("inventory")||0,l=num("liabilities");
  if(isNaN(a)||!(l>0))return"Enter current assets, inventory and current liabilities.";
  const r=(a-inv)/l;return lines([`<span class="big">Quick ratio: ${fmt(r,2)}</span>`,
   r>=1?"At or above 1.0 — liquid assets cover short-term bills without selling inventory.":"Below 1.0 — the business may need to sell inventory to pay short-term bills."])});
reg("inventory-turnover-calculator",()=>{const c=num("cogs"),i=num("inventory");
  if(!(c>0&&i>0))return"Enter cost of goods sold and average inventory.";
  const t=c/i;return lines([`<span class="big">Turnover: ${fmt(t,2)}× per year</span>`,
   `Days of inventory: ${fmt(365/t,0)} days on average before stock sells.`])});
reg("accounts-receivable-days-calculator",()=>{const r=num("receivables"),s=num("sales");
  if(isNaN(r)||!(s>0))return"Enter accounts receivable and yearly credit sales.";
  return lines([`<span class="big">DSO: ${fmt(r/s*365,0)} days</span>`,
   `Receivables are ${fmt(r/s*100,1)}% of yearly credit sales.`])});
reg("price-to-earnings-calculator",()=>{const p=num("price"),e=num("eps");
  if(!(p>0)||isNaN(e)||e===0)return"Enter share price and earnings per share.";
  if(e<0)return lines([`<span class="big">P/E: not meaningful (negative earnings)</span>`,
   `EPS is ${money(e)}, so the company is loss-making on this measure.`]);
  return lines([`<span class="big">P/E ratio: ${fmt(p/e,2)}</span>`,
   `Earnings yield: ${fmt(e/p*100,2)}%. Information only, not investment advice.`])});
reg("eps-calculator",()=>{const i=num("income"),p=num("preferred")||0,s=num("shares");
  if(isNaN(i)||!(s>0))return"Enter net income and shares outstanding.";
  return `<span class="big">EPS: ${money((i-p)/s)}</span>\n(${money(i)} − ${money(p)}) ÷ ${fmt(s,0)} shares.`});
reg("dividend-payout-ratio-calculator",()=>{const d=num("dividends"),e=num("earnings");
  if(isNaN(d)||!(e>0))return"Enter dividends and earnings (both per share or both total).";
  const r=d/e*100;return lines([`<span class="big">Payout ratio: ${fmt(r,1)}%</span>`,
   r>100?"Over 100% — paying out more than it earns, which is rarely sustainable.":`Retention ratio: ${fmt(100-r,1)}% of earnings kept in the business.`])});
reg("stock-split-calculator",()=>{const s=num("shares"),p=num("price"),n=num("new");
  if(!(s>0&&p>0&&n>0))return"Enter shares, price and new shares per old share.";
  return lines([`<span class="big">You will hold ${fmt(s*n,2)} shares at about ${money(p/n)} each</span>`,
   `Total value is unchanged by the split itself: ${money(s*p)} before and after (market moves aside).`])});
function normCdf(x){return (1+erf(x/Math.SQRT2))/2}
reg("black-scholes-calculator",()=>{const S=num("spot"),K=num("strike"),m=num("months"),r=(num("rate")||0)/100,v=(num("vol")||0)/100;
  if(!(S>0&&K>0&&m>0&&v>0))return"Enter stock price, strike, months to expiry and volatility.";
  const t=m/12,d1=(Math.log(S/K)+(r+v*v/2)*t)/(v*Math.sqrt(t)),d2=d1-v*Math.sqrt(t);
  const call=S*normCdf(d1)-K*Math.exp(-r*t)*normCdf(d2);
  const put=K*Math.exp(-r*t)*normCdf(-d2)-S*normCdf(-d1);
  const price=val("type")==="put"?put:call;
  return lines([`<span class="big">${val("type")==="put"?"Put":"Call"} price ≈ ${money(price)} per share</span>`,
   `Per contract (100 shares): ≈ ${money(price*100)}. Model estimate only — real prices differ. Not financial advice.`])});
reg("mortgage-points-calculator",()=>{const loan=num("loan"),pts=num("points"),save=num("saving");
  if(!(loan>0&&pts>0&&save>0))return"Enter loan amount, points bought and monthly saving.";
  const cost=loan*pts/100,months=cost/save;
  return lines([`<span class="big">Break-even: ${fmt(months,0)} months (${fmt(months/12,1)} years)</span>`,
   `Points cost ${money(cost)}. Worth it only if you keep this loan longer than the break-even. Estimate only.`])});
reg("student-loan-payoff-calculator",()=>{let bal=num("balance");const rate=num("rate")/100/12,pay=num("payment"),extra=num("extra")||0;
  if(!(bal>0)||isNaN(rate)||!(pay>0))return"Enter balance, interest rate and monthly payment.";
  if(pay+extra<=bal*rate)return"The payment does not cover monthly interest — the balance would grow. Increase the payment.";
  let months=0,interest=0;while(bal>0&&months<1200){const i=bal*rate;interest+=i;bal=bal+i-(pay+extra);months++}
  return lines([`<span class="big">Debt-free in ${fmt(months,0)} months (${fmt(months/12,1)} years)</span>`,
   `Total interest: ${money(interest)}. Estimate only; check your servicer for exact figures.`])});
reg("college-savings-calculator",()=>{const mo=num("monthly"),y=num("years"),r=(num("rate")||0)/100/12,target=num("target")||0,have=num("have")||0;
  if(isNaN(mo)||!(y>0))return"Enter monthly saving and years until college.";
  const n=y*12,fv=have*Math.pow(1+r,n)+(r===0?mo*n:mo*(Math.pow(1+r,n)-1)/r);
  return lines([`<span class="big">Projected fund: ${money(fv)}</span>`,
   `You put in ${money(have+mo*n)}; growth adds about ${money(fv-have-mo*n)}.`,
   target>0?(fv>=target?`That covers the ${money(target)} target.`:`Short of the ${money(target)} target by ${money(target-fv)}.`):"",
   "Estimate only, not financial advice."])});
reg("target-heart-rate-calculator",()=>{const age=num("age"),rest=num("resting"),lo=num("low")||60,hi=num("high")||80;
  if(!(age>0&&rest>0))return"Enter age and resting heart rate.";
  const max=220-age,hrr=max-rest;
  return lines([`<span class="big">Target zone: ${fmt(rest+hrr*lo/100,0)}–${fmt(rest+hrr*hi/100,0)} bpm</span>`,
   `Estimated max heart rate ${fmt(max,0)} bpm (220 − age). General fitness estimate, not medical advice.`])});
reg("ponderal-index-calculator",()=>{const w=num("weight"),h=num("height")/100;
  if(!(w>0&&h>0))return"Enter weight (kg) and height (cm).";
  return lines([`<span class="big">Ponderal index: ${fmt(w/(h*h*h),1)} kg/m³</span>`,
   `For comparison, BMI is ${fmt(w/(h*h),1)}. A rough guide only.`])});
reg("relative-fat-mass-calculator",()=>{const h=num("height"),w=num("waist");
  if(!(h>0&&w>0))return"Enter height and waist in cm.";
  const rfm=(val("sex")==="female"?76:64)-20*(h/w);
  return lines([`<span class="big">Estimated body fat: ${fmt(rfm,1)}%</span>`,
   "Relative Fat Mass estimate only, not medical advice."])});
reg("fat-free-mass-index-calculator",()=>{const w=num("weight"),h=num("height")/100,f=num("fat");
  if(!(w>0&&h>0)||isNaN(f))return"Enter weight, height and body fat %.";
  const ffm=w*(1-f/100),ffmi=ffm/(h*h),adj=ffmi+6.1*(1.8-h);
  return lines([`<span class="big">FFMI: ${fmt(ffmi,1)} (height-adjusted ${fmt(adj,1)})</span>`,
   `Fat-free mass: ${fmt(ffm,1)} kg. Estimate only.`])});
reg("blood-volume-calculator",()=>{const h=num("height")/100,w=num("weight");
  if(!(h>0&&w>0))return"Enter height (cm) and weight (kg).";
  const v=val("sex")==="female"?0.3561*h*h*h+0.03308*w+0.1833:0.3669*h*h*h+0.03219*w+0.6041;
  return lines([`<span class="big">Estimated blood volume: ${fmt(v,2)} liters</span>`,
   "Nadler formula estimate only, not medical advice."])});
reg("corrected-calcium-calculator",()=>{const ca=num("calcium"),alb=num("albumin");
  if(isNaN(ca)||isNaN(alb))return"Enter measured calcium (mg/dL) and albumin (g/dL).";
  const corr=ca+0.8*(4.0-alb);
  return lines([`<span class="big">Corrected calcium: ${fmt(corr,2)} mg/dL (${fmt(corr*0.2495,2)} mmol/L)</span>`,
   "Payne formula. For information only — follow your clinician's interpretation."])});
reg("anion-gap-calculator",()=>{const na=num("sodium"),cl=num("chloride"),hco3=num("bicarb"),k=num("potassium")||0;
  if(isNaN(na)||isNaN(cl)||isNaN(hco3))return"Enter sodium, chloride and bicarbonate.";
  const gap=na+k-(cl+hco3);
  return lines([`<span class="big">Anion gap: ${fmt(gap,0)} mmol/L</span>`,
   k>0?"Calculated including potassium.":"Calculated without potassium.",
   "For information only, not medical advice."])});
reg("serum-osmolality-calculator",()=>{const na=num("sodium"),g=num("glucose"),bun=num("bun");
  if(isNaN(na)||isNaN(g)||isNaN(bun))return"Enter sodium, glucose and BUN.";
  return lines([`<span class="big">Estimated osmolality: ${fmt(2*na+g/18+bun/2.8,0)} mOsm/kg</span>`,
   "For information only, not medical advice."])});
reg("pack-years-calculator",()=>{const p=num("packs"),y=num("years");
  if(!(p>0&&y>0))return"Enter packs per day and years smoked.";
  const py=p*y;return lines([`<span class="big">${fmt(py,1)} pack-years</span>`,
   py>=20?"At or above 20 pack-years — the level where many guidelines suggest discussing lung-cancer screening with a doctor.":"Below 20 pack-years. Quitting still helps at any level — ask a doctor about support."])});
reg("uk-alcohol-units-calculator",()=>{const v=num("volume"),abv=num("abv");
  if(!(v>0&&abv>=0))return"Enter drink volume (ml) and ABV %.";
  const units=v*abv/1000;
  return lines([`<span class="big">${fmt(units,1)} UK units</span>`,
   `About ${fmt(units*8,0)} g of pure alcohol, roughly ${fmt(units*56,0)} alcohol calories (mixers extra). UK guidance: no more than 14 units a week.`])});
reg("sweat-loss-hydration-calculator",()=>{const b=num("before"),a=num("after"),drank=num("drank")||0,h=num("hours");
  if(!(b>0&&a>0&&h>0))return"Enter weight before/after (kg) and duration (hours).";
  const loss=(b-a)+drank;
  return lines([`<span class="big">Sweat rate: ${fmt(loss/h,2)} liters/hour</span>`,
   `Total sweat loss about ${fmt(loss,2)} L. Aim to replace roughly 1.25–1.5 L per kg of body mass lost, with electrolytes after long sessions. General guidance only.`])});
reg("ftp-watts-per-kg-calculator",()=>{const ftp=num("ftp"),w=num("weight");
  if(!(ftp>0&&w>0))return"Enter FTP watts and body weight (kg).";
  const r=ftp/w;const cat=r>=5.5?"elite / pro level":r>=4.5?"very strong (Cat 1–2 range)":r>=3.5?"strong club rider":r>=2.5?"trained recreational rider":"developing fitness";
  return lines([`<span class="big">${fmt(r,2)} W/kg</span>`,`Rough guide: ${cat}. Categories vary by age and sex.`])});
reg("concrete-bags-calculator",()=>{const l=num("length"),w=num("width"),d=num("depth"),yieldFt=parseFloat(val("bag"));
  if(!(l>0&&w>0&&d>0))return"Enter length, width (ft) and depth (inches).";
  const vol=l*w*d/12,bags=Math.ceil(vol/yieldFt*1.05);
  return lines([`<span class="big">About ${fmt(bags,0)} bags</span>`,
   `Volume ${fmt(vol,2)} ft³ (${fmt(vol/27,2)} yd³), including 5% extra for waste and uneven ground.`])});
reg("topsoil-calculator",()=>{const l=num("length"),w=num("width"),d=num("depth");
  if(!(l>0&&w>0&&d>0))return"Enter length, width (ft) and depth (inches).";
  const ft3=l*w*d/12,yd3=ft3/27;
  return lines([`<span class="big">${fmt(yd3,2)} cubic yards</span>`,
   `${fmt(ft3,0)} ft³, roughly ${fmt(yd3*1.2,1)}–${fmt(yd3*1.4,1)} tons depending on moisture. Add ~10% for settling.`])});
reg("sod-rolls-calculator",()=>{const area=num("area"),roll=num("roll")||10,waste=num("waste")||0;
  if(!(area>0&&roll>0))return"Enter lawn area (sq ft) and area per roll.";
  const rolls=Math.ceil(area*(1+waste/100)/roll);
  return lines([`<span class="big">About ${fmt(rolls,0)} rolls</span>`,
   `Roughly ${fmt(rolls/50,1)} pallets (at ~50 rolls per pallet; suppliers vary). Includes ${fmt(waste,0)}% waste.`])});
reg("paver-calculator",()=>{const l=num("length"),w=num("width"),pl=num("plength"),pw=num("pwidth"),waste=num("waste")||0;
  if(!(l>0&&w>0&&pl>0&&pw>0))return"Enter patio size (ft) and paver size (inches).";
  const area=l*w,paverArea=pl*pw/144,count=Math.ceil(area*(1+waste/100)/paverArea);
  return lines([`<span class="big">About ${fmt(count,0)} pavers</span>`,
   `Patio area ${fmt(area,0)} sq ft. Base gravel (4 in deep): about ${fmt(area*4/12/27,2)} yd³. Includes ${fmt(waste,0)}% waste.`])});
reg("retaining-wall-blocks-calculator",()=>{const l=num("length"),h=num("height"),bl=num("blength"),bh=num("bheight");
  if(!(l>0&&h>0&&bl>0&&bh>0))return"Enter wall length/height (ft) and block size (inches).";
  const rows=Math.ceil(h*12/bh),perRow=Math.ceil(l*12/bl),caps=perRow;
  return lines([`<span class="big">About ${fmt(rows*perRow,0)} blocks + ${fmt(caps,0)} capstones</span>`,
   `${fmt(rows,0)} rows × ${fmt(perRow,0)} blocks. Add 5–10% for cuts and breakage. Walls over about 4 ft usually need engineering and permits.`])});
reg("wall-studs-calculator",()=>{const l=num("length"),spacing=parseFloat(val("spacing")),corners=num("corners")||0;
  if(!(l>0))return"Enter wall length in feet.";
  const studs=Math.ceil(l*12/spacing)+1+corners*2;
  return lines([`<span class="big">About ${fmt(studs,0)} studs</span>`,
   `Plus top and bottom plates: ${fmt(l*2,0)} linear ft of plate lumber (double top plate adds another ${fmt(l,0)} ft). Follow local building codes.`])});
reg("baseboard-trim-calculator",()=>{const l=num("length"),w=num("width"),doors=num("doors")||0,board=num("board")||12;
  if(!(l>0&&w>0&&board>0))return"Enter room length and width in feet.";
  const perimeter=2*(l+w)-doors*3,boards=Math.ceil(perimeter*1.1/board);
  return lines([`<span class="big">About ${fmt(perimeter,0)} ft of baseboard — ${fmt(boards,0)} boards</span>`,
   `Perimeter minus ~3 ft per door, plus 10% for cuts and mitres, in ${fmt(board,0)} ft boards.`])});
reg("ceiling-fan-size-calculator",()=>{const l=num("length"),w=num("width"),ceil=num("ceiling")||8;
  if(!(l>0&&w>0))return"Enter room length and width in feet.";
  const area=l*w;const size=area<=75?"29–36 inch":area<=144?"36–42 inch":area<=225?"44 inch":area<=400?"50–54 inch":"56 inch or larger (or two fans)";
  return lines([`<span class="big">Recommended fan: ${size}</span>`,
   `Room area ${fmt(area,0)} sq ft. Keep blades at least 7 ft above the floor${ceil>9?"; with a "+fmt(ceil,0)+" ft ceiling, use a downrod so blades sit 8–9 ft up":""}.`])});
reg("hvac-tonnage-calculator",()=>{const area=num("area"),per=parseFloat(val("climate")),ceil=num("ceiling")||8;
  if(!(area>0))return"Enter floor area in sq ft.";
  const btu=area*per*(ceil/8);
  return lines([`<span class="big">About ${fmt(btu/12000,1)} tons (${fmt(btu,0)} BTU/h)</span>`,
   "Rule-of-thumb only. Insulation, windows and climate matter a lot — get a proper Manual J load calculation before buying."])});
reg("pool-chlorine-calculator",()=>{const gal=num("gallons"),raise=num("raise"),strength=num("strength")||12.5;
  if(!(gal>0&&raise>0&&strength>0))return"Enter pool gallons, ppm rise and chlorine strength %.";
  const oz=gal*raise*0.000133* (12.5/strength) *128/10;
  const flOz=gal/10000*raise*10.7*(12.5/strength);
  return lines([`<span class="big">About ${fmt(flOz,0)} fl oz (${fmt(flOz/128,2)} gallons) of ${fmt(strength,1)}% liquid chlorine</span>`,
   "Rule of thumb: ~10.7 fl oz of 12.5% liquid chlorine raises 10,000 gallons by 1 ppm. Always follow the product label and retest."])});
reg("aquarium-volume-weight-calculator",()=>{const l=num("length"),w=num("width"),h=num("height");
  if(!(l>0&&w>0&&h>0))return"Enter tank dimensions in inches.";
  const gal=l*w*h/231,liters=gal*3.785411784,weight=gal*8.34;
  return lines([`<span class="big">${fmt(gal,1)} US gallons (${fmt(liters,0)} liters)</span>`,
   `Water alone weighs about ${fmt(weight,0)} lb (${fmt(weight*0.45359237,0)} kg); add glass, gravel and decor. Use a stand rated well above this.`])});
reg("moving-boxes-calculator",()=>{const rooms=num("rooms"),factor=parseFloat(val("stuff"));
  if(!(rooms>0))return"Enter the number of rooms.";
  const total=Math.round(rooms*12*factor);
  return lines([`<span class="big">About ${fmt(total,0)} boxes</span>`,
   `Rough split: ${fmt(total*0.4,0)} small, ${fmt(total*0.4,0)} medium, ${fmt(total*0.2,0)} large, plus 2–4 wardrobe boxes. Estimates vary with how much you own.`])});
reg("storage-unit-size-calculator",()=>{const map={closet:["5 × 5 ft","25 sq ft, about 200 ft³ — boxes, a bike, small furniture."],
  studio:["5 × 10 ft","50 sq ft, about 400 ft³ — a studio flat's contents."],
  onebed:["10 × 10 ft","100 sq ft, about 800 ft³ — a 1-bedroom home."],
  twobed:["10 × 15 ft","150 sq ft, about 1,200 ft³ — a 2-bedroom home."],
  threebed:["10 × 20 ft","200 sq ft, about 1,600 ft³ — a 3-bedroom home, garage-sized."],
  car:["10 × 30 ft","300 sq ft — a car plus household goods, or a large home."]};
  const s=map[val("home")];if(!s)return"Choose what you are storing.";
  return lines([`<span class="big">Recommended unit: ${s[0]}</span>`,s[1],
   "Packing tightly (stacking, disassembling) can drop you a size."])});
reg("renters-insurance-calculator",()=>{const total=(num("furniture")||0)+(num("electronics")||0)+(num("clothes")||0)+(num("other")||0);
  if(!(total>0))return"Enter the replacement value of your belongings.";
  const rounded=Math.ceil(total*1.1/5000)*5000;
  return lines([`<span class="big">Suggested contents cover: about ${money(rounded)}</span>`,
   `Your estimate totals ${money(total)}; rounded up with a 10% buffer. Liability cover (often $100k+) is separate. Estimate only — get quotes.`])});
reg("cgpa-to-percentage-calculator",()=>{const cgpa=num("cgpa"),mult=num("multiplier")||9.5;
  if(isNaN(cgpa))return"Enter your CGPA out of 10.";
  return lines([`<span class="big">${fmt(cgpa*mult,2)}%</span>`,
   `Using CGPA × ${mult}. Some universities use a different formula — check yours.`])});
reg("percentage-to-gpa-calculator",()=>{const p=num("percent");
  if(isNaN(p))return"Enter your percentage grade.";
  const bands=[[93,4.0,"A"],[90,3.7,"A−"],[87,3.3,"B+"],[83,3.0,"B"],[80,2.7,"B−"],[77,2.3,"C+"],[73,2.0,"C"],[70,1.7,"C−"],[67,1.3,"D+"],[63,1.0,"D"],[60,0.7,"D−"],[0,0,"F"]];
  const b=bands.find(x=>p>=x[0]);
  return lines([`<span class="big">GPA ${fmt(b[1],1)} (letter ${b[2]})</span>`,
   "Common US bands. Schools vary — check your institution's scale."])});
reg("study-time-planner",()=>{const topics=num("topics"),hrs=num("hours")||2,days=num("days"),buffer=num("buffer")||0;
  if(!(topics>0&&days>0))return"Enter topics and days until the exam.";
  const studyDays=Math.max(1,days-buffer),perDay=topics*hrs/studyDays;
  return lines([`<span class="big">Study about ${fmt(perDay,1)} hours per day</span>`,
   `${fmt(topics,0)} topics × ${fmt(hrs,1)} h = ${fmt(topics*hrs,0)} hours over ${fmt(studyDays,0)} study days, keeping ${fmt(buffer,0)} day(s) for revision.`,
   perDay>8?"That is a heavy load — prioritise high-yield topics and protect sleep.":""])});
reg("reading-speed-calculator",()=>{const words=num("words"),mins=num("minutes"),book=num("book")||80000;
  if(!(words>0&&mins>0))return"Enter words read and minutes taken.";
  const wpm=words/mins;
  return lines([`<span class="big">${fmt(wpm,0)} words per minute</span>`,
   `At that pace a ${fmt(book,0)}-word book takes about ${fmt(book/wpm/60,1)} hours of reading. Average adult silent reading is roughly 200–250 wpm.`])});
reg("typing-speed-calculator",()=>{const chars=num("chars"),errors=num("errors")||0,mins=num("minutes");
  if(!(chars>0&&mins>0))return"Enter characters typed and minutes taken.";
  const gross=chars/5/mins,net=Math.max(0,(chars/5-errors)/mins),acc=Math.max(0,(chars-errors)/chars*100);
  return lines([`<span class="big">Net speed: ${fmt(net,0)} WPM</span>`,
   `Gross ${fmt(gross,0)} WPM · Accuracy ${fmt(acc,1)}%. Average typing is about 40 WPM.`])});
reg("essay-word-count-pages-calculator",()=>{const words=num("words");
  if(!(words>0))return"Enter the word count.";
  return lines([`<span class="big">Double-spaced: ${fmt(words/250,1)} pages</span>`,
   `1.5-spaced: ${fmt(words/375,1)} pages · Single-spaced: ${fmt(words/500,1)} pages (12 pt Times, 1-inch margins).`])});
reg("apa-citation-generator",()=>{const author=val("author").trim(),year=val("year").trim()||"n.d.",title=val("title").trim(),source=val("source").trim(),url=val("url").trim();
  if(!author||!title)return"Enter at least author and title.";
  const sentenceTitle=title.charAt(0).toUpperCase()+title.slice(1);
  let ref=`${author} (${year}). ${sentenceTitle}.`;
  if(val("type")==="book"){if(source)ref+=` ${source}.`}
  else{if(source)ref+=` ${source}.`;if(url)ref+=` ${url}`}
  return outText(ref)+"\nSimple APA 7th-style reference — check your institution's exact guide (italics for book/site titles are added in your document)."});
reg("attendance-percentage-calculator",()=>{const att=num("attended"),total=num("total"),target=(num("target")||75)/100,rem=num("remaining")||0;
  if(!(total>0)||isNaN(att))return"Enter classes attended and classes held.";
  const pct=att/total*100;let advice="";
  if(rem>0){const need=Math.ceil(target*(total+rem)-att);
    advice=need<=0?`You can miss all ${fmt(rem,0)} remaining classes and still hit ${fmt(target*100,0)}%.`:
      need>rem?`Even attending all ${fmt(rem,0)} remaining classes you would reach only ${fmt((att+rem)/(total+rem)*100,1)}%.`:
      `Attend at least ${fmt(need,0)} of the ${fmt(rem,0)} remaining classes to reach ${fmt(target*100,0)}% (you can miss ${fmt(rem-need,0)}).`}
  else{const canMiss=Math.floor(att/target-total);
    advice=canMiss>=0?`You could miss ${fmt(canMiss,0)} more class(es) and stay at or above ${fmt(target*100,0)}% (if no new classes are added beyond those).`:
      `You are below ${fmt(target*100,0)}% — attend upcoming classes to recover.`}
  return lines([`<span class="big">Attendance: ${fmt(pct,1)}%</span>`,advice])});
function tsType(v,indent){
  if(v===null)return"null";if(Array.isArray(v))return v.length?tsType(v[0],indent)+"[]":"unknown[]";
  const t=typeof v;if(t==="object"){const pad="  ".repeat(indent+1),close="  ".repeat(indent);
    const fields=Object.entries(v).map(([k,val])=>`${pad}${/^[A-Za-z_$][\w$]*$/.test(k)?k:JSON.stringify(k)}: ${tsType(val,indent+1)};`);
    return"{\n"+fields.join("\n")+"\n"+close+"}"}
  return t==="number"?"number":t==="boolean"?"boolean":"string"}
reg("json-to-typescript-generator",()=>{let obj;try{obj=JSON.parse(T())}catch(e){return"Invalid JSON: "+esc(e.message)}
  const name=(val("name").trim()||"Root").replace(/[^\w$]/g,"");
  if(typeof obj!=="object"||obj===null||Array.isArray(obj))return outText(`type ${name} = ${tsType(obj,0)};`);
  return outText(`interface ${name} ${tsType(obj,0)}`)});
function parseCsv(text,delim){const rows=[];let row=[],field="",quoted=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else quoted=false}else field+=c}
    else if(c==='"')quoted=true;
    else if(c===delim){row.push(field);field=""}
    else if(c==="\n"){row.push(field);rows.push(row);row=[];field=""}
    else if(c!=="\r")field+=c}
  if(field!==""||row.length){row.push(field);rows.push(row)}
  return rows.filter(r=>r.length>1||r[0].trim()!=="")}
function csvCell(s,delim){return /["\n]/.test(s)||s.includes(delim)?'"'+s.replace(/"/g,'""')+'"':s}
reg("csv-delimiter-converter",()=>{const from=val("from")==="\\t"?"\t":val("from"),to=val("to")==="\\t"?"\t":val("to");
  if(!T().trim())return"Paste CSV first.";
  const rows=parseCsv(T(),from);
  return outText(rows.map(r=>r.map(c=>csvCell(c,to)).join(to)).join("\n"))});
reg("sql-insert-generator",()=>{if(!T().trim())return"Paste CSV with a header row.";
  const rows=parseCsv(T(),",");if(rows.length<2)return"Need a header row plus at least one data row.";
  const table=(val("table").trim()||"my_table").replace(/[^\w]/g,"_");
  const cols=rows[0].map(c=>"`"+c.trim().replace(/`/g,"")+"`").join(", ");
  const sqlVal=s=>{const t=s.trim();if(t==="")return"NULL";
    return /^-?\d+(\.\d+)?$/.test(t)?t:"'"+t.replace(/'/g,"''")+"'"};
  const stmts=rows.slice(1).map(r=>`INSERT INTO ${table} (${cols}) VALUES (${r.map(sqlVal).join(", ")});`);
  return outText(stmts.join("\n"))});
reg("regex-escape-tool",()=>{if(!T())return"Paste text to escape.";
  return outText(T().replace(/[.*+?^${}()|[\]\\]/g,"\\$&"))});
reg("string-escape-unescape-tool",()=>{if(!T())return"Paste text first.";
  if(val("mode")==="escape")return outText(JSON.stringify(T()).slice(1,-1));
  try{return outText(JSON.parse('"'+T().replace(/"/g,'\\"').replace(/\\\\"/g,'\\"')+'"'))}
  catch(e){try{return outText(JSON.parse('"'+T()+'"'))}catch(e2){return"Could not unescape that string — check the escape sequences."}}});
reg("css-clamp-generator",()=>{const min=num("min"),max=num("max"),minvw=num("minvw"),maxvw=num("maxvw");
  if(!(min>0&&max>min&&maxvw>minvw))return"Enter min/max font sizes and viewport widths (max above min).";
  const slope=(max-min)/(maxvw-minvw),intercept=min-slope*minvw;
  return outText(`font-size: clamp(${fmt(min/16,3)}rem, ${fmt(intercept/16,3)}rem + ${fmt(slope*100,3)}vw, ${fmt(max/16,3)}rem);`)+
   `\nScales from ${fmt(min,0)}px at ${fmt(minvw,0)}px viewport to ${fmt(max,0)}px at ${fmt(maxvw,0)}px (16px root).`});
function schemaOut(obj){return outText('<script type="application/ld+json">\n'+JSON.stringify(obj,null,2)+"\n</scr"+"ipt>")}
reg("product-schema-generator",()=>{const name=val("name").trim(),price=num("price");
  if(!name||isNaN(price))return"Enter product name and price.";
  const obj={"@context":"https://schema.org","@type":"Product",name,
    offers:{"@type":"Offer",price:price.toFixed(2),priceCurrency:(val("currency").trim()||"USD").toUpperCase(),
      availability:"https://schema.org/"+val("availability")}};
  if(val("brand").trim())obj.brand={"@type":"Brand",name:val("brand").trim()};
  return schemaOut(obj)});
reg("article-schema-generator",()=>{const headline=val("headline").trim();
  if(!headline)return"Enter the headline.";
  const obj={"@context":"https://schema.org","@type":"Article",headline};
  if(val("author").trim())obj.author={"@type":"Person",name:val("author").trim()};
  if(val("date").trim())obj.datePublished=val("date").trim();
  if(val("publisher").trim())obj.publisher={"@type":"Organization",name:val("publisher").trim()};
  return schemaOut(obj)});
reg("local-business-schema-generator",()=>{const name=val("name").trim();
  if(!name)return"Enter the business name.";
  const obj={"@context":"https://schema.org","@type":"LocalBusiness",name,
    address:{"@type":"PostalAddress",streetAddress:val("street").trim(),addressLocality:val("city").trim(),
      postalCode:val("postcode").trim(),addressCountry:(val("country").trim()||"US").toUpperCase()}};
  if(val("phone").trim())obj.telephone=val("phone").trim();
  return schemaOut(obj)});
reg("htaccess-redirect-generator",()=>{const code=val("code");
  const rules=T().split("\n").map(s=>s.trim()).filter(Boolean).map(line=>{
    const p=line.split("|").map(s=>s.trim());if(p.length<2)return"# skipped (use: /old | /new): "+line;
    return`Redirect ${code} ${p[0]} ${p[1]}`});
  if(!rules.length)return"Enter one redirect per line: /old-page | /new-page";
  return outText(rules.join("\n"))});
reg("uuid-validator",()=>{const s=T().trim();
  const m=s.match(/^[0-9a-f]{8}-[0-9a-f]{4}-([0-9a-f])[0-9a-f]{3}-([89ab])[0-9a-f]{3}-[0-9a-f]{12}$/i);
  if(!m)return lines([`<span class="big">Not a valid UUID</span>`,
   "Expected format: xxxxxxxx-xxxx-Mxxx-Nxxx-xxxxxxxxxxxx with hex digits."]);
  const versions={"1":"1 (time-based)","2":"2 (DCE security)","3":"3 (name-based, MD5)","4":"4 (random)","5":"5 (name-based, SHA-1)","6":"6 (reordered time)","7":"7 (Unix time + random)","8":"8 (custom)"};
  return lines([`<span class="big">Valid UUID — version ${versions[m[1]]||m[1]}</span>`,
   "Variant: RFC 4122."])});
reg("ulid-generator",()=>{const count=Math.min(100,Math.max(1,Math.round(num("count")||5)));
  const alphabet="0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const out=[];for(let n=0;n<count;n++){let t=Date.now(),timePart="";
    for(let i=0;i<10;i++){timePart=alphabet[t%32]+timePart;t=Math.floor(t/32)}
    const rand=new Uint8Array(16);crypto.getRandomValues(rand);
    let randPart="";for(let i=0;i<16;i++)randPart+=alphabet[rand[i]%32];
    out.push(timePart+randPart)}
  return outText(out.join("\n"))});
reg("semver-compare-tool",()=>{const parse=s=>{const m=String(s).trim().replace(/^v/i,"").match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
    return m?[+m[1],+m[2],+m[3],m[4]||""]:null};
  const a=parse(val("a")),b=parse(val("b"));
  if(!a||!b)return"Enter versions like 1.4.2 and 1.10.0.";
  for(let i=0;i<3;i++){if(a[i]!==b[i]){const newer=a[i]>b[i]?val("a"):val("b");
    return `<span class="big">${esc(newer)} is newer</span>`}}
  if(a[3]===b[3])return`<span class="big">Same version</span>`;
  const newer=a[3]===""?val("a"):b[3]===""?val("b"):(a[3]>b[3]?val("a"):val("b"));
  return `<span class="big">${esc(newer)} is newer</span>\nA release outranks its pre-releases.`});
reg("gitignore-generator",()=>{const templates={
  node:"# Node\nnode_modules/\nnpm-debug.log*\nyarn-error.log*\n.env\n.env.local\ndist/\nbuild/\ncoverage/\n.DS_Store",
  python:"# Python\n__pycache__/\n*.py[cod]\n.venv/\nvenv/\n.env\ndist/\nbuild/\n*.egg-info/\n.pytest_cache/\n.DS_Store",
  wordpress:"# WordPress\nwp-config.php\nwp-content/uploads/\nwp-content/cache/\nwp-content/backup*/\n.env\n.DS_Store\n*.log",
  java:"# Java / Maven\ntarget/\n*.class\n*.jar\n*.war\n.idea/\n*.iml\n.settings/\n.classpath\n.project",
  os:"# OS files\n.DS_Store\nThumbs.db\ndesktop.ini\n$RECYCLE.BIN/\n*.swp\n*~"};
  return outText(templates[val("stack")]||templates.node)});
reg("shuffle-lines-tool",()=>{const linesArr=T().split("\n").filter(s=>s.trim()!=="");
  if(linesArr.length<2)return"Paste at least two lines.";
  for(let i=linesArr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));
    [linesArr[i],linesArr[j]]=[linesArr[j],linesArr[i]]}
  return outText(linesArr.join("\n"))});
reg("reverse-lines-tool",()=>{if(!T().trim())return"Paste lines first.";
  return outText(T().split("\n").reverse().join("\n"))});
reg("extract-hashtags-mentions-tool",()=>{const tags=[...new Set(T().match(/#[\p{L}\p{N}_]+/gu)||[])];
  const mentions=[...new Set(T().match(/@[\p{L}\p{N}_.]+/gu)||[])];
  if(!tags.length&&!mentions.length)return"No hashtags or mentions found.";
  return outText([tags.length?`Hashtags (${tags.length}):\n${tags.join(" ")}`:"",
    mentions.length?`Mentions (${mentions.length}):\n${mentions.join(" ")}`:""].filter(Boolean).join("\n\n"))});
function countSyllables(word){const w=word.toLowerCase().replace(/[^a-z]/g,"");
  if(!w)return 0;if(w.length<=3)return 1;
  const groups=w.replace(/e$/,"").match(/[aeiouy]+/g);return Math.max(1,groups?groups.length:1)}
reg("syllable-counter",()=>{const words=T().trim().split(/\s+/).filter(Boolean);
  if(!words.length||!T().trim())return"Paste a word or text.";
  const total=words.reduce((s,w)=>s+countSyllables(w),0);
  return lines([`<span class="big">${fmt(total,0)} syllable(s)</span>`,
   words.length===1?`"${esc(words[0])}" has about ${fmt(total,0)} syllable(s).`:`Across ${fmt(words.length,0)} words (heuristic estimate).`])});
reg("pangram-checker",()=>{const letters=new Set(T().toLowerCase().replace(/[^a-z]/g,""));
  if(!letters.size)return"Paste a sentence.";
  const missing="abcdefghijklmnopqrstuvwxyz".split("").filter(c=>!letters.has(c));
  return lines([`<span class="big">${missing.length?"Not a pangram":"Yes — it's a pangram! 🎉"}</span>`,
   missing.length?`Missing letters: ${missing.join(", ")}`:"Every letter a–z appears at least once."])});
reg("compare-word-lists-tool",()=>{const a=[...new Set(val("a").split("\n").map(s=>s.trim()).filter(Boolean))];
  const b=[...new Set(val("b").split("\n").map(s=>s.trim()).filter(Boolean))];
  if(!a.length||!b.length)return"Paste both lists, one item per line.";
  const inB=new Set(b),inA=new Set(a);
  const both=a.filter(x=>inB.has(x)),onlyA=a.filter(x=>!inB.has(x)),onlyB=b.filter(x=>!inA.has(x));
  return outText([`In both (${both.length}):\n${both.join("\n")||"—"}`,
    `Only in A (${onlyA.length}):\n${onlyA.join("\n")||"—"}`,
    `Only in B (${onlyB.length}):\n${onlyB.join("\n")||"—"}`].join("\n\n"))});
reg("remove-duplicate-sentences-tool",()=>{const sentences=T().match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g);
  if(!sentences)return"Paste text first.";
  const seen=new Set(),kept=[];let removed=0;
  for(const s of sentences){const key=s.trim().toLowerCase();
    if(!key)continue;if(seen.has(key)){removed++;continue}seen.add(key);kept.push(s.trim())}
  return outText(kept.join(" "))+"\n"+`Removed ${removed} duplicate sentence(s).`});
reg("alternating-case-converter",()=>{if(!T())return"Paste text first.";
  let i=0;return outText([...T()].map(c=>/[a-z]/i.test(c)?(i++%2?c.toUpperCase():c.toLowerCase()):c).join(""))});
reg("acrostic-generator",()=>{const word=T().trim().replace(/\s+/g,"");
  if(!word)return"Enter a word or name.";
  return outText([...word].map(c=>c.toUpperCase()+" — ").join("\n"))+
   "\nFill each line with a word or phrase starting with that letter."});
reg("zalgo-text-generator",()=>{if(!T())return"Paste text first.";
  const marks=["\u0300","\u0301","\u0302","\u0303","\u0304","\u0306","\u0307","\u0308","\u030a","\u030b","\u030c","\u0313","\u0314","\u0334","\u0335","\u0336","\u034f","\u035c","\u0360","\u0361"];
  const level=parseInt(val("level"),10)||5;
  return outText([...T()].map(c=>{if(c===" "||c==="\n")return c;
    let s=c;for(let i=0;i<level;i++)s+=marks[Math.floor(Math.random()*marks.length)];return s}).join(""))});
IMG["image-saturation-hue-adjuster"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.filter=`saturate(${num("saturation")||100}%) hue-rotate(${num("hue")||0}deg)`;
  ctx.drawImage(img,0,0);return"Adjusted image ready."});
IMG["image-sharpen-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const a=Math.min(2,Math.max(0.2,num("amount")||1));
  const src=ctx.getImageData(0,0,c.width,c.height),out=ctx.createImageData(c.width,c.height);
  const kernel=[0,-a,0,-a,1+4*a,-a,0,-a,0],w=c.width,h=c.height;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const idx=(y*w+x)*4;
    for(let ch=0;ch<3;ch++){let sum=0;
      for(let ky=-1;ky<=1;ky++)for(let kx=-1;kx<=1;kx++){
        const px=Math.min(w-1,Math.max(0,x+kx)),py=Math.min(h-1,Math.max(0,y+ky));
        sum+=src.data[(py*w+px)*4+ch]*kernel[(ky+1)*3+(kx+1)]}
      out.data[idx+ch]=Math.min(255,Math.max(0,sum))}
    out.data[idx+3]=src.data[idx+3]}
  ctx.putImageData(out,0,0);return"Sharpened image ready."});
IMG["image-remove-white-background"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const threshold=Math.min(255,Math.max(200,num("threshold")||240));
  const data=ctx.getImageData(0,0,c.width,c.height);
  for(let i=0;i<data.data.length;i+=4){
    const min=Math.min(data.data[i],data.data[i+1],data.data[i+2]);
    if(min>=threshold)data.data[i+3]=0;
    else if(min>threshold-30)data.data[i+3]=Math.round(255*(threshold-min)/30)}
  ctx.putImageData(data,0,0);
  return"White background removed. Download as PNG/WebP to keep transparency."});
IMG["dominant-color-extractor"]=()=>imageTool((img,c,ctx)=>{
  const scale=Math.min(1,120/img.width);c.width=Math.max(1,Math.round(img.width*scale));
  c.height=Math.max(1,Math.round(img.height*scale));ctx.drawImage(img,0,0,c.width,c.height);
  const data=ctx.getImageData(0,0,c.width,c.height).data,buckets={};
  for(let i=0;i<data.length;i+=4){if(data[i+3]<128)continue;
    const key=[data[i]>>5,data[i+1]>>5,data[i+2]>>5].join(",");
    if(!buckets[key])buckets[key]={n:0,r:0,g:0,b:0};
    const bk=buckets[key];bk.n++;bk.r+=data[i];bk.g+=data[i+1];bk.b+=data[i+2]}
  const count=Math.min(10,Math.max(1,Math.round(num("count")||5)));
  const top=Object.values(buckets).sort((x,y)=>y.n-x.n).slice(0,count);
  const hexes=top.map(bk=>"#"+[bk.r,bk.g,bk.b].map(v=>Math.round(v/bk.n).toString(16).padStart(2,"0")).join(""));
  return"Dominant colors: "+hexes.join("  ")});
reg("matrix-determinant-calculator",()=>{const size=parseInt(val("size"),10)||2;
  const vals=parseNums(T());
  if(vals.length<size*size)return`Enter ${size*size} numbers row by row for a ${size}×${size} matrix.`;
  let det;if(size===2)det=vals[0]*vals[3]-vals[1]*vals[2];
  else{const[a,b,c,d,e,f,g,h,i]=vals;det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g)}
  return lines([`<span class="big">Determinant: ${fmt(det,4)}</span>`,
   det===0?"Singular matrix — it has no inverse.":"The matrix is invertible."])});
reg("complex-number-calculator",()=>{const a=num("a"),b=num("b"),c=num("c"),d=num("d");
  if([a,b,c,d].some(isNaN))return"Enter both complex numbers (real and imaginary parts).";
  let r,i;const op=val("op");
  if(op==="add"){r=a+c;i=b+d}else if(op==="sub"){r=a-c;i=b-d}
  else if(op==="mul"){r=a*c-b*d;i=a*d+b*c}
  else{const den=c*c+d*d;if(den===0)return"Cannot divide by 0 + 0i.";r=(a*c+b*d)/den;i=(b*c-a*d)/den}
  const sign=i<0?"−":"+";
  return lines([`<span class="big">${fmt(r,4)} ${sign} ${fmt(Math.abs(i),4)}i</span>`,
   `Modulus: ${fmt(Math.hypot(r,i),4)} · Argument: ${fmt(Math.atan2(i,r)*180/Math.PI,2)}°`])});
reg("vector-calculator",()=>{const A=[num("ax"),num("ay"),num("az")||0],B=[num("bx"),num("by"),num("bz")||0];
  if(A.some(isNaN)||B.some(isNaN))return"Enter both vectors (x, y, z).";
  const dot=A[0]*B[0]+A[1]*B[1]+A[2]*B[2];
  const cross=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]];
  const magA=Math.hypot(...A),magB=Math.hypot(...B);
  const angle=magA&&magB?Math.acos(Math.min(1,Math.max(-1,dot/(magA*magB))))*180/Math.PI:NaN;
  return lines([`<span class="big">Dot product: ${fmt(dot,4)}</span>`,
   `Cross product: (${cross.map(v=>fmt(v,4)).join(", ")})`,
   `|A| = ${fmt(magA,4)} · |B| = ${fmt(magB,4)} · Angle between: ${fmt(angle,2)}°`])});
reg("polar-rectangular-converter",()=>{const a=num("a"),b=num("b");
  if(isNaN(a)||isNaN(b))return"Enter both values.";
  if(val("mode")==="p2r"){const rad=b*Math.PI/180;
    return `<span class="big">x = ${fmt(a*Math.cos(rad),4)}, y = ${fmt(a*Math.sin(rad),4)}</span>`}
  return `<span class="big">r = ${fmt(Math.hypot(a,b),4)}, θ = ${fmt(Math.atan2(b,a)*180/Math.PI,2)}°</span>`});
reg("birthday-paradox-calculator",()=>{const n=Math.round(num("people"));
  if(!(n>=1))return"Enter the number of people.";
  if(n>365)return`<span class="big">100% — with ${fmt(n,0)} people a shared birthday is guaranteed</span>`;
  let noMatch=1;for(let i=0;i<n;i++)noMatch*=(365-i)/365;
  return lines([`<span class="big">${fmt((1-noMatch)*100,1)}% chance of a shared birthday</span>`,
   `With ${fmt(n,0)} people. Just 23 people already pass 50%.`])});
reg("modulo-calculator",()=>{const a=num("a"),b=num("b");
  if(isNaN(a)||isNaN(b)||b===0)return"Enter a and a non-zero b.";
  const r=((a%b)+Math.abs(b))%Math.abs(b);
  return lines([`<span class="big">${fmt(a,4)} mod ${fmt(b,4)} = ${fmt(r,4)}</span>`,
   `Quotient: ${fmt(Math.floor(a/Math.abs(b))*(b<0?-1:1),4)} (mathematical modulo, result is never negative).`])});
reg("fibonacci-generator",()=>{const count=Math.min(200,Math.max(1,Math.round(num("count")||15)));
  const seq=[];let a=0n,b=1n,sum=0n;
  for(let i=0;i<count;i++){seq.push(a.toString());sum+=a;const t=a+b;a=b;b=t}
  return outText(seq.join(", "))+"\n"+`Sum of the first ${count}: ${sum.toString()}`});
reg("prime-list-generator",()=>{const limit=Math.min(100000,Math.round(num("limit")||100));
  if(!(limit>=2))return"Enter a limit of 2 or more.";
  const sieve=new Array(limit+1).fill(true);sieve[0]=sieve[1]=false;
  for(let p=2;p*p<=limit;p++)if(sieve[p])for(let m=p*p;m<=limit;m+=p)sieve[m]=false;
  const primes=[];for(let i=2;i<=limit;i++)if(sieve[i])primes.push(i);
  return outText(primes.join(", "))+"\n"+`${primes.length} prime(s) up to ${fmt(limit,0)}.`});

/* ---------- batch 7 (17 Dec 2026): distinct international tools ---------- */
reg("future-value-annuity-calculator",()=>{const p=num("deposit"),r=num("rate")/1200,y=num("years");
  if(!(p>0&&y>0)||isNaN(r))return"Enter monthly deposit, yearly rate and years.";
  const n=Math.round(y*12),fv=r===0?p*n:p*((Math.pow(1+r,n)-1)/r);
  return lines([`<span class="big">Future value: ${money(fv)}</span>`,`You deposit: ${money(p*n)}`,`Interest earned: ${money(fv-p*n)}`,
   `Hypothetical estimate — returns are not guaranteed.`])});
reg("balloon-loan-calculator",()=>{const p=num("principal"),r=num("rate"),y=num("years"),a=num("amort")||30;
  if(!(p>0&&y>0&&a>y)||isNaN(r))return"Enter loan amount, rate, term, and an amortisation period longer than the term.";
  const m=emi(p,r,a),mr=r/1200,n=Math.round(y*12);
  const bal=mr===0?p-m*n:p*Math.pow(1+mr,n)-m*((Math.pow(1+mr,n)-1)/mr);
  return lines([`<span class="big">Monthly payment: ${money(m)}</span>`,`Balloon payment after ${fmt(y,1)} years: ${money(Math.max(0,bal))}`,
   `Estimate only — check your loan documents.`])});
reg("interest-only-loan-calculator",()=>{const p=num("principal"),r=num("rate"),y=num("years");
  if(!(p>0&&y>0)||isNaN(r))return"Enter loan amount, yearly rate and interest-only years.";
  const m=p*r/1200;
  return lines([`<span class="big">Monthly interest-only payment: ${money(m)}</span>`,
   `Total interest over ${fmt(y,1)} years: ${money(m*y*12)}`,`The full ${money(p)} principal is still owed at the end.`])});
reg("biweekly-mortgage-calculator",()=>{const p=num("principal"),r=num("rate"),y=num("years")||30;
  if(!(p>0&&y>0)||isNaN(r))return"Enter loan amount, yearly rate and term.";
  const m=emi(p,r,y),monthlyInterest=m*y*12-p;
  const half=m/2,rp=r/2600;
  const periods=rp===0?p/half:-Math.log(1-p*rp/half)/Math.log(1+rp);
  const biYears=periods/26,biInterest=half*periods-p;
  return lines([`<span class="big">Biweekly payment: ${money(half)} every 2 weeks</span>`,
   `Monthly plan: ${money(m)}/month, repaid in ${fmt(y,1)} years, interest ${money(monthlyInterest)}`,
   `Biweekly plan: repaid in about ${fmt(biYears,1)} years, interest about ${money(biInterest)}`,
   `Interest saved: about ${money(monthlyInterest-biInterest)} · Estimate only; check your lender allows biweekly payments without fees.`])});
reg("heloc-payment-calculator",()=>{const p=num("balance"),r=num("rate"),draw=num("draw")||10,repay=num("repay")||20;
  if(!(p>0)||isNaN(r))return"Enter amount borrowed and yearly rate.";
  const drawPay=p*r/1200,repayPay=emi(p,r,repay);
  return lines([`<span class="big">Draw period payment (interest only): ${money(drawPay)}/month</span>`,
   `Repayment period payment: ${money(repayPay)}/month for ${fmt(repay,0)} years`,
   `Estimate only — HELOC rates are usually variable.`])});
reg("certificate-of-deposit-calculator",()=>{const p=num("principal"),r=num("rate")/100,months=num("months"),pen=num("penalty")||0;
  if(!(p>0&&months>0)||isNaN(r))return"Enter deposit, rate and term in months.";
  const fv=p*Math.pow(1+r,months/12),interest=fv-p;
  const penaltyAmt=Math.min(interest,p*r*pen/12);
  return lines([`<span class="big">Maturity value: ${money(fv)}</span>`,`Interest earned: ${money(interest)}`,
   pen>0?`If withdrawn early with a ${fmt(pen,0)}-month interest penalty: about ${money(fv-penaltyAmt)}`:"",
   `Estimate only — check the bank's compounding and penalty terms.`])});
reg("bond-price-calculator",()=>{const face=num("face")||1000,coupon=num("coupon")/100,y=num("yield")/100,n=num("years");
  if(!(face>0&&n>0)||isNaN(coupon)||isNaN(y))return"Enter face value, coupon rate, market yield and years.";
  const c=face*coupon;
  const price=y===0?c*n+face:c*(1-Math.pow(1+y,-n))/y+face*Math.pow(1+y,-n);
  return lines([`<span class="big">Bond price: ${money(price)}</span>`,
   price>face?"Trading at a premium (coupon above market yield).":price<face?"Trading at a discount (coupon below market yield).":"Trading at par.",
   `Annual coupons assumed. Estimate only — not investment advice.`])});
reg("yield-to-maturity-calculator",()=>{const price=num("price"),face=num("face")||1000,coupon=num("coupon")/100,n=num("years");
  if(!(price>0&&face>0&&n>0)||isNaN(coupon))return"Enter price, face value, coupon rate and years.";
  const c=face*coupon,ytm=(c+(face-price)/n)/((face+price)/2)*100;
  return lines([`<span class="big">Approximate yield to maturity: ${fmt(ytm,2)}%</span>`,
   `Coupon income per year: ${money(c)}`,`Approximation only — not investment advice.`])});
reg("dividend-reinvestment-calculator",()=>{let shares=num("shares"),price=num("price");const y=num("yield")/100,g=(num("growth")||0)/100,years=Math.round(num("years"));
  if(!(shares>0&&price>0&&years>0)||isNaN(y))return"Enter shares, share price, dividend yield and years.";
  const startShares=shares;
  for(let i=0;i<years;i++){shares*=1+y;price*=1+g}
  return lines([`<span class="big">Value after ${years} years: ${money(shares*price)}</span>`,
   `Shares grow from ${fmt(startShares,2)} to about ${fmt(shares,2)} at ${money(price)} each`,
   `Hypothetical — assumes steady yield and price growth; real dividends and prices vary.`])});
reg("mutual-fund-fee-calculator",()=>{const p=num("principal"),r=num("return")/100,fee=num("fee")/100,y=num("years");
  if(!(p>0&&y>0)||isNaN(r)||isNaN(fee))return"Enter investment, return, expense ratio and years.";
  const noFee=p*Math.pow(1+r,y),withFee=p*Math.pow(1+r-fee,y);
  return lines([`<span class="big">With fees: ${money(withFee)}</span>`,`Without fees: ${money(noFee)}`,
   `Fees cost you about ${money(noFee-withFee)} over ${fmt(y,0)} years (hypothetical estimate).`])});
reg("pension-breakeven-calculator",()=>{const lump=num("lump"),monthly=num("monthly");
  if(!(lump>0&&monthly>0))return"Enter the lump sum and monthly pension.";
  const months=lump/monthly;
  return lines([`<span class="big">Break-even: ${fmt(months,0)} months (${fmt(months/12,1)} years)</span>`,
   `Monthly payments total ${money(monthly*120)} in 10 years and ${money(monthly*240)} in 20 years.`,
   `Ignores investment returns, tax and inflation — get advice for big decisions.`])});
reg("social-security-breakeven-calculator",()=>{const ea=num("earlyamt"),eage=num("earlyage")||62,la=num("lateamt"),lage=num("lateage")||67;
  if(!(ea>0&&la>ea&&lage>eage))return"Enter both monthly amounts and ages (later amount and age must be higher).";
  const headStart=ea*(lage-eage)*12,months=headStart/(la-ea);
  return lines([`<span class="big">Break-even age: about ${fmt(lage+months/12,1)}</span>`,
   `Claiming early pays ${money(headStart)} before the later start age; the extra ${money(la-ea)}/month catches up after about ${fmt(months/12,1)} more years.`,
   `Estimate only, ignoring cost-of-living adjustments and tax — check your official statement.`])});
reg("capital-gains-tax-calculator",()=>{const buy=num("buy"),sell=num("sell"),rate=num("rate");
  if(isNaN(buy)||isNaN(sell)||isNaN(rate))return"Enter purchase price, sale price and your tax rate.";
  const gain=sell-buy,tax=Math.max(0,gain)*rate/100;
  return lines([`<span class="big">${gain>=0?"Gain":"Loss"}: ${money(Math.abs(gain))}</span>`,
   gain>0?`Estimated tax at ${fmt(rate,1)}%: ${money(tax)} · You keep ${money(sell-tax)} of the sale price`:
   `No capital gains tax on a loss (losses may offset other gains — rules vary).`,
   `Estimate only — not tax advice.`])});
reg("rental-property-cash-flow-calculator",()=>{const rent=num("rent"),exp=num("expenses")||0,mort=num("mortgage")||0,price=num("price"),cash=num("cash");
  if(!(rent>0&&price>0))return"Enter monthly rent and property price.";
  const noi=(rent-exp)*12,cf=rent-exp-mort;
  return lines([`<span class="big">Monthly cash flow: ${money(cf)}</span>`,
   `Cap rate: ${fmt(noi/price*100,2)}% (net operating income ${money(noi)}/year)`,
   cash>0?`Cash-on-cash return: ${fmt(cf*12/cash*100,2)}% per year`:"",
   `Estimate only — allow for vacancies, repairs and tax.`])});
reg("eoq-reorder-point-calculator",()=>{const d=num("demand"),s=num("ordercost"),h=num("holding"),lead=num("lead")||0,safety=num("safety")||0;
  if(!(d>0&&s>0&&h>0))return"Enter yearly demand, cost per order and holding cost per unit per year.";
  const eoq=Math.sqrt(2*d*s/h),daily=d/365;
  return lines([`<span class="big">Economic order quantity: ${fmt(eoq,0)} units</span>`,
   `Orders per year: ${fmt(d/eoq,1)} · Order cycle: about ${fmt(365/(d/eoq),0)} days`,
   `Reorder point: ${fmt(daily*lead+safety,0)} units (daily demand ${fmt(daily,1)} × ${fmt(lead,0)} days lead + ${fmt(safety,0)} safety stock)`])});
reg("advertising-metrics-calculator",()=>{const imp=num("impressions"),clicks=num("clicks"),cost=num("cost"),conv=num("conversions")||0,rev=num("revenue")||0;
  if(!(imp>0&&clicks>=0&&cost>=0))return"Enter impressions, clicks and ad spend.";
  return lines([`<span class="big">CTR: ${fmt(clicks/imp*100,2)}%</span>`,
   clicks>0?`CPC: ${money(cost/clicks)} · Conversion rate: ${fmt(conv/clicks*100,2)}%`:"",
   `CPM: ${money(cost/imp*1000)}`,
   conv>0?`Cost per conversion: ${money(cost/conv)}`:"",
   cost>0&&rev>0?`ROAS: ${fmt(rev/cost,2)}× · Return on ad spend: ${fmt((rev-cost)/cost*100,1)}%`:""])});
reg("customer-lifetime-value-calculator",()=>{const order=num("order"),freq=num("freq"),years=num("years"),margin=(num("margin")||100)/100;
  if(!(order>0&&freq>0&&years>0))return"Enter average order value, orders per year and customer lifespan.";
  const revenue=order*freq*years;
  return lines([`<span class="big">Lifetime value (gross profit): ${money(revenue*margin)}</span>`,
   `Lifetime revenue per customer: ${money(revenue)}`,
   `You can spend up to about ${money(revenue*margin)} acquiring a customer and still break even on gross profit.`])});
reg("waist-circumference-risk-calculator",()=>{const sex=val("sex"),w=num("waist");
  if(!(w>0))return"Enter waist circumference in cm.";
  const inc=sex==="male"?94:80,sub=sex==="male"?102:88;
  const cat=w<sub?(w>=inc?"Increased risk range":"Below the increased-risk threshold"):"Substantially increased risk range";
  return lines([`<span class="big">${cat}</span>`,
   `WHO thresholds for ${sex==="male"?"men":"women"}: increased risk from ${inc} cm, substantially increased from ${sub} cm.`,
   `General information only — not a diagnosis.`])});
reg("max-heart-rate-calculator",()=>{const age=num("age");if(!(age>0&&age<120))return"Enter your age.";
  const classic=220-age,tanaka=208-0.7*age;
  return lines([`<span class="big">Estimated max heart rate: ${fmt(tanaka,0)} bpm (Tanaka)</span>`,
   `Classic 220 − age formula: ${fmt(classic,0)} bpm`,
   `Moderate zone (50–70% of Tanaka max): ${fmt(tanaka*0.5,0)}–${fmt(tanaka*0.7,0)} bpm`,
   `Vigorous zone (70–85%): ${fmt(tanaka*0.7,0)}–${fmt(tanaka*0.85,0)} bpm · Estimates only — individual max varies.`])});
reg("pulse-pressure-calculator",()=>{const sys=num("systolic"),dia=num("diastolic");
  if(!(sys>dia&&dia>0))return"Enter systolic (higher) and diastolic blood pressure in mmHg.";
  const pp=sys-dia,map=dia+pp/3;
  return lines([`<span class="big">Pulse pressure: ${fmt(pp,0)} mmHg</span>`,
   `Mean arterial pressure: about ${fmt(map,0)} mmHg`,
   pp>60?"A pulse pressure above 60 mmHg is considered wide — discuss persistent readings with a clinician.":
   `General information only — not a diagnosis.`])});
reg("iv-drip-rate-calculator",()=>{const vol=num("volume"),hours=num("hours"),drop=num("drop")||20;
  if(!(vol>0&&hours>0&&drop>0))return"Enter volume (ml), infusion time (hours) and drop factor.";
  const gtt=vol*drop/(hours*60);
  return lines([`<span class="big">Drip rate: ${fmt(gtt,0)} drops per minute (gtt/min)</span>`,
   `Flow rate: ${fmt(vol/hours,1)} ml/hour · About 1 drop every ${fmt(60/gtt,1)} seconds`,
   `For education — always follow clinical protocols and double-check.`])});
reg("apgar-score-calculator",()=>{const total=["appearance","pulse","grimace","activity","respiration"]
    .reduce((s,id)=>s+parseInt(val(id),10),0);
  const cat=total>=7?"Generally reassuring":total>=4?"Moderately abnormal — may need support":"Low — needs urgent support";
  return lines([`<span class="big">APGAR score: ${total} / 10 — ${cat}</span>`,
   `Educational only — newborn assessment is done by trained clinical staff.`])});
reg("glasgow-coma-scale-calculator",()=>{const total=parseInt(val("eye"),10)+parseInt(val("verbal"),10)+parseInt(val("motor"),10);
  const cat=total>=13?"Mild range (13–15)":total>=9?"Moderate range (9–12)":"Severe range (3–8)";
  return lines([`<span class="big">GCS: ${total} / 15 — ${cat}</span>`,
   `Educational only — head injuries need urgent medical care.`])});
reg("cha2ds2-vasc-score-calculator",()=>{const age=num("age");if(!(age>=0))return"Enter age.";
  let score=(age>=75?2:age>=65?1:0)+(val("sex")==="female"?1:0);
  for(const id of["chf","htn","diabetes","stroke","vascular"])score+=parseInt(val(id),10)||0;
  return lines([`<span class="big">CHA₂DS₂-VASc score: ${score}</span>`,
   `Higher scores mean higher estimated stroke risk in atrial fibrillation.`,
   `Educational only — anticoagulation decisions need a clinician.`])});
reg("fib4-score-calculator",()=>{const age=num("age"),ast=num("ast"),alt=num("alt"),plt=num("platelets");
  if(!(age>0&&ast>0&&alt>0&&plt>0))return"Enter age, AST, ALT and platelet count.";
  const fib=age*ast/(plt*Math.sqrt(alt));
  const cat=fib<1.3?"Low range (< 1.3)":fib<=2.67?"Indeterminate range (1.3–2.67)":"High range (> 2.67)";
  return lines([`<span class="big">FIB-4: ${fmt(fib,2)} — ${cat}</span>`,
   `Screening estimate only, with age-related caveats — not a diagnosis.`])});
reg("homa-ir-calculator",()=>{const ins=num("insulin"),glu=num("glucose");
  if(!(ins>0&&glu>0))return"Enter fasting insulin (µU/ml) and fasting glucose (mg/dL).";
  const homa=ins*glu/405;
  return lines([`<span class="big">HOMA-IR: ${fmt(homa,2)}</span>`,
   `No single universal cutoff exists; values above roughly 2–2.5 are often used in studies to flag insulin resistance.`,
   `Estimate only — not a diagnosis.`])});
reg("ldl-cholesterol-calculator",()=>{const total=num("total"),hdl=num("hdl"),trig=num("trig");
  if(!(total>0&&hdl>0)||isNaN(trig))return"Enter total cholesterol, HDL and triglycerides (mg/dL).";
  const ldl=total-hdl-trig/5;
  return lines([`<span class="big">Estimated LDL: ${fmt(ldl,0)} mg/dL</span>`,
   `Non-HDL cholesterol: ${fmt(total-hdl,0)} mg/dL`,
   trig>=400?"Triglycerides at or above 400 mg/dL make the Friedewald estimate unreliable — a lab-measured LDL is preferred.":
   `Friedewald estimate only — labs may measure LDL directly.`])});
reg("fiber-intake-calculator",()=>{const cal=num("calories")||2000,cur=num("current")||0;
  if(!(cal>0))return"Enter daily calories.";
  const target=14*cal/1000;
  return lines([`<span class="big">Recommended fiber: about ${fmt(target,0)} g/day</span>`,
   cur>0?(cur>=target?`You already reach the target at ${fmt(cur,0)} g/day.`:
   `You are about ${fmt(target-cur,0)} g/day short of the target.`):"",
   `Based on about 14 g per 1,000 kcal. Increase gradually and drink enough water.`])});
reg("sodium-salt-converter",()=>{const amt=num("amount");if(!(amt>=0))return"Enter an amount.";
  if(val("mode")==="sodium")return lines([`<span class="big">${fmt(amt,0)} mg sodium = ${fmt(amt*2.5/1000,2)} g salt</span>`,
    `WHO recommends under 5 g of salt (about 2,000 mg sodium) per day for adults.`]);
  return lines([`<span class="big">${fmt(amt,2)} g salt = ${fmt(amt*400,0)} mg sodium</span>`,
    `WHO recommends under 5 g of salt (about 2,000 mg sodium) per day for adults.`])});
reg("rebar-calculator",()=>{const L=num("length"),W=num("width"),spacing=num("spacing")||18,d=num("bar")||0.5;
  if(!(L>0&&W>0&&spacing>0))return"Enter slab length, width and grid spacing.";
  const alongLength=Math.floor(W*12/spacing)+1,alongWidth=Math.floor(L*12/spacing)+1;
  const totalFt=alongLength*L+alongWidth*W,weight=totalFt*2.67*d*d;
  return lines([`<span class="big">Total rebar: about ${fmt(totalFt,0)} ft</span>`,
   `${alongLength} bars of ${fmt(L,1)} ft one way, ${alongWidth} bars of ${fmt(W,1)} ft the other`,
   `Estimated weight: ${fmt(weight,0)} lb (${fmt(weight*0.4536,0)} kg) at ${fmt(d,2)} inch bar diameter · Add laps and waste.`])});
reg("post-hole-concrete-calculator",()=>{const dia=num("diameter"),depth=num("depth"),post=num("post")||4,posts=Math.max(1,Math.round(num("posts")||1));
  if(!(dia>0&&depth>0))return"Enter hole diameter and depth in inches.";
  const perHole=(Math.PI*Math.pow(dia/2,2)*depth-post*post*depth)/1728;
  const total=Math.max(0,perHole)*posts;
  return lines([`<span class="big">Concrete needed: ${fmt(total,2)} cubic feet</span>`,
   `About ${fmt(Math.ceil(total/0.45),0)} × 60 lb bags (at roughly 0.45 cu ft per bag) for ${posts} post(s)`,
   `Allow extra for uneven holes and waste.`])});
reg("ramp-slope-calculator",()=>{const rise=num("rise"),run=num("run");
  if(!(rise>0&&run>0))return"Enter rise and run in inches.";
  const ratio=run/rise,angle=Math.atan(rise/run)*180/Math.PI;
  return lines([`<span class="big">Slope: 1 : ${fmt(ratio,1)} (${fmt(rise/run*100,1)}% grade, ${fmt(angle,1)}°)</span>`,
   `A gentle 1:12 ramp for this rise needs ${fmt(rise*12,0)} inches (${fmt(rise,0)} ft) of run.`,
   ratio>=12?"Meets the common 1:12 maximum-slope guideline.":"Steeper than the common 1:12 guideline — check local accessibility codes."])});
reg("room-lighting-lumens-calculator",()=>{const L=num("length"),W=num("width"),level=parseFloat(val("level"))||20,bulb=num("bulb")||800;
  if(!(L>0&&W>0))return"Enter room length and width in feet.";
  const lumens=L*W*level;
  return lines([`<span class="big">About ${fmt(lumens,0)} lumens total</span>`,
   `That is roughly ${fmt(Math.ceil(lumens/bulb),0)} bulb(s) of ${fmt(bulb,0)} lumens for a ${fmt(L*W,0)} sq ft room.`])});
reg("led-bulb-savings-calculator",()=>{const oldW=num("old"),ledW=num("led"),hours=num("hours"),price=num("price"),cost=num("cost")||0;
  if(!(oldW>ledW&&hours>0)||isNaN(price))return"Enter old bulb watts (higher than LED), hours per day and electricity price per kWh.";
  const kwh=(oldW-ledW)*hours*365/1000,saving=kwh*price;
  return lines([`<span class="big">You save about ${money(saving)} per year</span>`,
   `Energy saved: ${fmt(kwh,1)} kWh/year`,
   cost>0&&saving>0?`Payback on a ${money(cost)} LED: about ${fmt(cost/saving*12,1)} months`:""])});
reg("circuit-load-calculator",()=>{const watts=num("watts"),volts=num("volts")||120,breaker=num("breaker")||15;
  if(!(watts>0&&volts>0&&breaker>0))return"Enter total load in watts, voltage and breaker size.";
  const amps=watts/volts,limit=breaker*0.8;
  return lines([`<span class="big">Load: ${fmt(amps,1)} amps (${fmt(amps/breaker*100,0)}% of breaker)</span>`,
   `Continuous-load guideline (80%): keep under ${fmt(limit,1)} amps / ${fmt(volts*limit,0)} watts on this circuit.`,
   amps>limit?"⚠️ Above the 80% continuous guideline — reduce load or use another circuit.":"Within the 80% continuous guideline.",
   `Follow local electrical codes; hire a licensed electrician for wiring work.`])});
reg("rainwater-harvesting-calculator",()=>{const area=num("area"),rain=num("rain"),eff=(num("efficiency")||85)/100;
  if(!(area>0&&rain>0))return"Enter roof area (sq ft) and rainfall (inches).";
  const gallons=area*rain*0.623*eff;
  return lines([`<span class="big">About ${fmt(gallons,0)} US gallons (${fmt(gallons*3.785,0)} litres)</span>`,
   `From ${fmt(area,0)} sq ft of roof and ${fmt(rain,2)} inches of rain at ${fmt(eff*100,0)}% runoff efficiency.`])});
reg("raised-bed-soil-calculator",()=>{const L=num("length"),W=num("width"),depth=num("depth"),beds=Math.max(1,Math.round(num("beds")||1)),bag=num("bag")||1.5;
  if(!(L>0&&W>0&&depth>0))return"Enter bed length, width and soil depth.";
  const cuft=L*W*depth/12*beds;
  return lines([`<span class="big">Soil needed: ${fmt(cuft,1)} cubic feet (${fmt(cuft/27,2)} cubic yards)</span>`,
   `About ${fmt(Math.ceil(cuft/bag),0)} bag(s) of ${fmt(bag,1)} cubic ft for ${beds} bed(s). Soil settles — add a little extra.`])});
reg("fertilizer-npk-calculator",()=>{const area=num("area"),target=num("target")||1,n=num("nitrogen");
  if(!(area>0&&n>0))return"Enter area and the bag's nitrogen percentage (first NPK number).";
  const per1000=target/(n/100),total=per1000*area/1000;
  return lines([`<span class="big">Apply about ${fmt(total,1)} lb of product</span>`,
   `That is ${fmt(per1000,1)} lb per 1,000 sq ft to deliver ${fmt(target,2)} lb of nitrogen per 1,000 sq ft.`,
   `Follow the product label and local rules near waterways.`])});
reg("firewood-cord-calculator",()=>{const L=num("length"),H=num("height"),D=num("depth")||1.33;
  if(!(L>0&&H>0&&D>0))return"Enter stack length, height and log length in feet.";
  const vol=L*H*D;
  return lines([`<span class="big">${fmt(vol/128,2)} cords</span>`,
   `Stack volume: ${fmt(vol,0)} cubic feet · Face cords (4×8 ft face): ${fmt(L*H/32,2)}`,
   `A full cord is 128 cubic feet of stacked wood including air gaps.`])});
reg("attic-ventilation-calculator",()=>{const area=num("area");if(!(area>0))return"Enter attic floor area in sq ft.";
  const ventSqFt=area/300;
  return lines([`<span class="big">Net free vent area: about ${fmt(ventSqFt,1)} sq ft (${fmt(ventSqFt*144,0)} sq in)</span>`,
   `Split roughly half intake (soffit) and half exhaust (ridge/roof): about ${fmt(ventSqFt*72,0)} sq in each.`,
   `Based on the common 1:300 rule — check local building codes.`])});
reg("air-purifier-cadr-calculator",()=>{const L=num("length"),W=num("width"),H=num("ceiling")||8,ach=num("ach")||4;
  if(!(L>0&&W>0))return"Enter room length and width in feet.";
  const vol=L*W*H,cfm=vol*ach/60;
  return lines([`<span class="big">Recommended CADR: about ${fmt(cfm,0)} CFM (${fmt(cfm*1.699,0)} m³/h)</span>`,
   `For a ${fmt(vol,0)} cubic ft room at ${fmt(ach,1)} air changes per hour. Two-thirds of room area in sq ft is a common minimum-CADR rule of thumb.`])});
reg("weighted-grade-calculator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean);
  let wsum=0,total=0;const out=[];
  for(const row of rows){const parts=row.split(",").map(s=>s.trim());
    if(parts.length<3)continue;const w=parseFloat(parts[1]),score=parseFloat(parts[2]);
    if(isNaN(w)||isNaN(score))continue;wsum+=w;total+=w*score;out.push(`${parts[0]}: ${fmt(score,1)}% × ${fmt(w,1)}% weight`)}
  if(!wsum)return"Enter one category per line: Category, weight %, score %";
  const grade=total/wsum;
  return lines([`<span class="big">Weighted grade: ${fmt(grade,1)}%</span>`,...out,
   Math.abs(wsum-100)>0.01?`Weights sum to ${fmt(wsum,1)}%, so the result is normalised.`:""])});
reg("test-curve-calculator",()=>{const score=num("score");
  if(!(score>=0&&score<=100))return"Enter a raw score between 0 and 100%.";
  const curved=Math.min(100,Math.sqrt(score)*10);
  const table=[40,50,60,70,80,90].map(s=>`${s}% → ${fmt(Math.min(100,Math.sqrt(s)*10),0)}%`).join(" · ");
  return lines([`<span class="big">Curved score: ${fmt(curved,1)}%</span>`,`Square-root curve examples: ${table}`])});
reg("mla-citation-generator",()=>{const author=val("author").trim(),title=val("title").trim(),source=val("source").trim(),
    year=val("year").trim(),url=val("url").trim(),type=val("type");
  if(!author||!title)return"Enter at least author and title.";
  const cite=type==="book"?`${author}. ${title}. ${source}, ${year}.`:
    `${author}. "${title}." ${source}, ${year}${url?", "+url.replace(/^https?:\/\//,""):""}.`;
  return outText(cite)+"\nSimple MLA 9th-style entry — check your institution's style guide."});
reg("chicago-citation-generator",()=>{const author=val("author").trim(),title=val("title").trim(),place=val("place").trim(),
    publisher=val("publisher").trim(),year=val("year").trim(),url=val("url").trim(),type=val("type");
  if(!author||!title)return"Enter at least author and title.";
  const cite=type==="book"?`${author}. ${title}. ${place?place+": ":""}${publisher}, ${year}.`:
    `${author}. "${title}." ${publisher}. ${year}${url?". "+url:""}.`;
  return outText(cite)+"\nSimple Chicago bibliography entry — check your institution's style guide."});
reg("revision-timetable-generator",()=>{const subjects=T().split("\n").map(s=>s.trim()).filter(Boolean);
  const days=Math.min(60,Math.round(num("days"))),hours=Math.max(1,Math.round(num("hours")||3));
  if(!subjects.length||!(days>0))return"Enter subjects (one per line), days available and study hours per day.";
  const out=[];let slot=0;const counts={};
  for(let d=1;d<=days;d++){const todays=[];
    for(let h=0;h<hours;h++){const s=subjects[slot%subjects.length];slot++;counts[s]=(counts[s]||0)+1;todays.push(s+" (1h)")}
    out.push(`Day ${d}: ${todays.join(", ")}`)}
  out.push("",`Total: ${days*hours} study hours · `+subjects.map(s=>`${s}: ${counts[s]||0}h`).join(", "));
  return outText(out.join("\n"))});
reg("book-reading-planner",()=>{const pages=num("pages"),days=num("days"),speed=num("speed")||30;
  if(!(pages>0&&days>0))return"Enter total pages and days to finish in.";
  const perDay=pages/days,mins=perDay/speed*60;
  const finish=new Date(Date.now()+days*864e5);
  return lines([`<span class="big">Read about ${fmt(Math.ceil(perDay),0)} pages per day</span>`,
   `At ${fmt(speed,0)} pages/hour that is roughly ${fmt(mins,0)} minutes a day.`,
   `Start today and you finish around ${finish.toDateString()}.`])});
reg("tuition-total-cost-calculator",()=>{const annual=num("annual"),years=Math.round(num("years")),g=(num("increase")||0)/100,months=num("months")||0;
  if(!(annual>0&&years>0))return"Enter tuition per year and years of study.";
  const total=g===0?annual*years:annual*((Math.pow(1+g,years)-1)/g);
  return lines([`<span class="big">Total tuition: about ${money(total)}</span>`,
   `Over ${years} years starting at ${money(annual)}/year with ${fmt(g*100,1)}% yearly increases.`,
   months>0?`Saving for it all in ${fmt(months,0)} months means putting aside about ${money(total/months)}/month (before any interest).`:"",
   `Excludes housing, books and other living costs.`])});
reg("event-schema-generator",()=>{const name=val("name").trim(),date=val("date").trim();
  if(!name||!date)return"Enter event name and start date (YYYY-MM-DD).";
  const obj={"@context":"https://schema.org","@type":"Event",name,startDate:date,
    eventAttendanceMode:"https://schema.org/OfflineEventAttendanceMode"};
  const venue=val("venue").trim(),city=val("city").trim();
  if(venue||city)obj.location={"@type":"Place",name:venue||city,
    address:{"@type":"PostalAddress",addressLocality:city}};
  const price=num("price");
  if(price>0)obj.offers={"@type":"Offer",price:price.toFixed(2),priceCurrency:val("currency").trim()||"USD",
    availability:"https://schema.org/InStock"};
  return outText('<script type="application/ld+json">\n'+JSON.stringify(obj,null,2)+"\n</scr"+"ipt>")});
reg("recipe-schema-generator",()=>{const name=val("name").trim();
  if(!name)return"Enter the recipe name.";
  const obj={"@context":"https://schema.org","@type":"Recipe",name,
    recipeYield:val("servings").trim()||"4 servings",
    recipeIngredient:T().split("\n").map(s=>s.trim()).filter(Boolean)};
  const author=val("author").trim();if(author)obj.author={"@type":"Person",name:author};
  if(num("prep")>0)obj.prepTime="PT"+Math.round(num("prep"))+"M";
  if(num("cook")>0)obj.cookTime="PT"+Math.round(num("cook"))+"M";
  if(num("prep")>0&&num("cook")>0)obj.totalTime="PT"+Math.round(num("prep")+num("cook"))+"M";
  return outText('<script type="application/ld+json">\n'+JSON.stringify(obj,null,2)+"\n</scr"+"ipt>")});
reg("organization-schema-generator",()=>{const name=val("name").trim();
  if(!name)return"Enter the organization name.";
  const obj={"@context":"https://schema.org","@type":"Organization",name,url:val("url").trim()};
  const logo=val("logo").trim();if(logo)obj.logo=logo;
  const same=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(same.length)obj.sameAs=same;
  return outText('<script type="application/ld+json">\n'+JSON.stringify(obj,null,2)+"\n</scr"+"ipt>")});
reg("twitter-card-generator",()=>{const title=val("title").trim(),desc=val("description").trim();
  if(!title)return"Enter a card title.";
  const tags=[`<meta name="twitter:card" content="${esc(val("card"))}">`,
    `<meta name="twitter:title" content="${esc(title)}">`];
  if(desc)tags.push(`<meta name="twitter:description" content="${esc(desc)}">`);
  const image=val("image").trim();if(image)tags.push(`<meta name="twitter:image" content="${esc(image)}">`);
  const site=val("site").trim();if(site)tags.push(`<meta name="twitter:site" content="${esc(site.startsWith("@")?site:"@"+site)}">`);
  return outText(tags.join("\n"))});
reg("pwa-manifest-generator",()=>{const name=val("name").trim(),short=val("short").trim();
  if(!name||!short)return"Enter app name and short name.";
  const obj={name,short_name:short,start_url:val("start").trim()||"/",display:val("display"),
    theme_color:val("theme").trim()||"#0b6e4f",background_color:val("bg").trim()||"#ffffff",
    icons:[{src:"/icons/icon-192.png",sizes:"192x192",type:"image/png"},
           {src:"/icons/icon-512.png",sizes:"512x512",type:"image/png"}]};
  return outText(JSON.stringify(obj,null,2))+"\nSave as manifest.json and link it in your HTML head. Replace the icon paths with your real icons."});
reg("css-animation-generator",()=>{const effect=val("effect"),dur=num("duration")||1;
  const frames={fade:"from { opacity: 0; }\n  to { opacity: 1; }",
    slide:"from { opacity: 0; transform: translateY(24px); }\n  to { opacity: 1; transform: translateY(0); }",
    bounce:"0%, 100% { transform: translateY(0); }\n  50% { transform: translateY(-24px); }",
    pulse:"0%, 100% { transform: scale(1); }\n  50% { transform: scale(1.08); }",
    spin:"from { transform: rotate(0deg); }\n  to { transform: rotate(360deg); }"};
  const css=`.animate-${effect} {\n  animation: ${effect} ${dur}s ${val("timing")} ${val("iteration")};\n}\n@keyframes ${effect} {\n  ${frames[effect]}\n}`;
  return outText(css)});
reg("css-filter-generator",()=>{const parts=[];
  if(num("blur")>0)parts.push(`blur(${num("blur")}px)`);
  if(num("brightness")!==100)parts.push(`brightness(${num("brightness")}%)`);
  if(num("contrast")!==100)parts.push(`contrast(${num("contrast")}%)`);
  if(num("saturate")!==100)parts.push(`saturate(${num("saturate")}%)`);
  if(num("grayscale")>0)parts.push(`grayscale(${num("grayscale")}%)`);
  if(num("sepia")>0)parts.push(`sepia(${num("sepia")}%)`);
  return outText("filter: "+(parts.length?parts.join(" "):"none")+";")});
function parseHexColor(s){s=String(s).trim().replace(/^#/,"");
  if(/^[0-9a-fA-F]{3}$/.test(s))s=s.split("").map(c=>c+c).join("");
  if(!/^[0-9a-fA-F]{6}$/.test(s))return null;
  return[parseInt(s.slice(0,2),16),parseInt(s.slice(2,4),16),parseInt(s.slice(4,6),16)]}
function toHex(rgb){return"#"+rgb.map(v=>Math.round(Math.min(255,Math.max(0,v))).toString(16).padStart(2,"0")).join("")}
reg("color-shades-generator",()=>{const rgb=parseHexColor(T());
  if(!rgb)return"Enter a hex colour, e.g. #0b6e4f";
  const tints=[],shades=[];
  for(const p of[90,75,60,45,30,15])tints.push(toHex(rgb.map(v=>v+(255-v)*p/100)));
  for(const p of[15,30,45,60,75,90])shades.push(toHex(rgb.map(v=>v*(1-p/100))));
  return outText(`Base: ${toHex(rgb)}\nTints (toward white): ${tints.join("  ")}\nShades (toward black): ${shades.join("  ")}`)});
reg("color-mixer-tool",()=>{const a=parseHexColor(val("a")),b=parseHexColor(val("b")),ratio=num("ratio");
  if(!a||!b||isNaN(ratio))return"Enter two hex colours and the first colour's share %.";
  const w=Math.min(100,Math.max(0,ratio))/100;
  const mixed=a.map((v,i)=>v*w+b[i]*(1-w));
  return lines([`<span class="big">${toHex(mixed)}</span>`,
   `RGB: rgb(${mixed.map(v=>Math.round(v)).join(", ")}) — ${fmt(w*100,0)}% ${toHex(a)} + ${fmt((1-w)*100,0)}% ${toHex(b)}`])});
reg("svg-to-data-uri-converter",()=>{const svg=T().trim();
  if(!svg.includes("<svg"))return"Paste SVG markup starting with <svg …>.";
  const uri="data:image/svg+xml,"+encodeURIComponent(svg).replace(/'/g,"%27").replace(/"/g,"%22");
  return outText(`background-image: url("${uri}");`)+`\nData URI length: ${fmt(uri.length,0)} characters.`});
reg("sha1-hash-generator",async()=>{const buf=await crypto.subtle.digest("SHA-1",new TextEncoder().encode(T()));
  const hex=[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
  return outText(hex)+"\nNote: SHA-1 is broken for security use — prefer SHA-256."});
reg("iban-validator",()=>{const iban=T().replace(/\s+/g,"").toUpperCase();
  if(!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban))return"That does not look like an IBAN (2-letter country, 2 check digits, then account).";
  const rearranged=iban.slice(4)+iban.slice(0,4);
  let remainder=0;
  for(const ch of rearranged){const digits=/[A-Z]/.test(ch)?String(ch.charCodeAt(0)-55):ch;
    for(const d of digits)remainder=(remainder*10+Number(d))%97}
  const valid=remainder===1;
  return lines([`<span class="big">${valid?"✅ Valid IBAN checksum":"❌ Invalid IBAN checksum"}</span>`,
   `Country: ${iban.slice(0,2)} · Length: ${iban.length} characters`,
   `A valid checksum does not guarantee the account exists. Checked locally — nothing was sent.`])});
reg("ean13-barcode-check-digit",()=>{const digits=T().replace(/\D/g,"");
  if(digits.length!==12&&digits.length!==13)return"Enter 12 digits (to calculate the check digit) or a full 13-digit EAN-13.";
  let sum=0;for(let i=0;i<12;i++)sum+=Number(digits[i])*((i+1)%2===0?3:1);
  const check=(10-sum%10)%10;
  if(digits.length===12)return lines([`<span class="big">Check digit: ${check}</span>`,
    `Full EAN-13: ${digits}${check}`]);
  const valid=Number(digits[12])===check;
  return lines([`<span class="big">${valid?"✅ Valid EAN-13":"❌ Invalid — check digit should be "+check}</span>`,
    `Barcode: ${digits}`])});
reg("dmarc-record-generator",()=>{const policy=val("policy"),email=val("email").trim(),pct=Math.min(100,Math.max(1,Math.round(num("pct")||100)));
  let record=`v=DMARC1; p=${policy}; pct=${pct}`;
  if(email)record+=`; rua=mailto:${email}`;
  return outText(record)+"\nAdd this as a DNS TXT record on the _dmarc subdomain of your domain. Start with p=none to monitor before enforcing."});
reg("leetspeak-converter",()=>{if(!T())return"Paste text first.";
  const light={a:"4",e:"3",i:"1",o:"0",s:"5",t:"7"};
  const heavy={...light,b:"8",g:"6",l:"1",z:"2",c:"(",h:"#",k:"|<",x:"><"};
  const map=val("level")==="heavy"?heavy:light;
  return outText([...T()].map(c=>map[c.toLowerCase()]||c).join(""))});
reg("pig-latin-translator",()=>{if(!T().trim())return"Paste text first.";
  const convert=word=>{const lower=word.toLowerCase();let out;
    if(/^[aeiou]/.test(lower))out=lower+"way";
    else{const m=lower.match(/^(qu|[^aeiou]+)(.*)$/);out=m?m[2]+m[1]+"ay":lower+"ay"}
    if(/^[A-Z]/.test(word))out=out[0].toUpperCase()+out.slice(1);
    return out};
  return outText(T().replace(/[A-Za-z]+/g,convert))});
reg("nato-phonetic-converter",()=>{if(!T().trim())return"Paste text first.";
  const nato={a:"Alfa",b:"Bravo",c:"Charlie",d:"Delta",e:"Echo",f:"Foxtrot",g:"Golf",h:"Hotel",i:"India",
    j:"Juliett",k:"Kilo",l:"Lima",m:"Mike",n:"November",o:"Oscar",p:"Papa",q:"Quebec",r:"Romeo",s:"Sierra",
    t:"Tango",u:"Uniform",v:"Victor",w:"Whiskey",x:"X-ray",y:"Yankee",z:"Zulu",
    "0":"Zero","1":"One","2":"Two","3":"Three","4":"Four","5":"Five","6":"Six","7":"Seven","8":"Eight","9":"Nine"};
  return outText([...T()].map(c=>nato[c.toLowerCase()]||(c===" "?"(space)":c)).join(" · "))});
reg("braille-translator",()=>{if(!T().trim())return"Paste text first.";
  const map={a:"⠁",b:"⠃",c:"⠉",d:"⠙",e:"⠑",f:"⠋",g:"⠛",h:"⠓",i:"⠊",j:"⠚",k:"⠅",l:"⠇",m:"⠍",
    n:"⠝",o:"⠕",p:"⠏",q:"⠟",r:"⠗",s:"⠎",t:"⠞",u:"⠥",v:"⠧",w:"⠺",x:"⠭",y:"⠽",z:"⠵",
    ",":"⠂",".":"⠲","?":"⠦","!":"⠖","'":"⠄","-":"⠤",":":"⠒",";":"⠆"," ":" "};
  const digits={"1":"⠁","2":"⠃","3":"⠉","4":"⠙","5":"⠑","6":"⠋","7":"⠛","8":"⠓","9":"⠊","0":"⠚"};
  let out="",inNumber=false;
  for(const c of T()){const lower=c.toLowerCase();
    if(digits[c]){if(!inNumber){out+="⠼";inNumber=true}out+=digits[c]}
    else{inNumber=false;
      if(/[A-Z]/.test(c))out+="⠠"+(map[lower]||c);
      else out+=map[lower]!==undefined?map[lower]:c}}
  return outText(out)+"\nUncontracted (Grade 1) braille; ⠼ marks numbers and ⠠ marks capitals."});
reg("remove-stop-words-tool",()=>{if(!T().trim())return"Paste text first.";
  const stop=new Set(("a an the and or but if then else when at by for with about against between into through during before after above below to from up down in out on off over under again further once here there all any both each few more most other some such no nor not only own same so than too very can will just should now i you he she it we they me him her us them my your his its our their this that these those am is are was were be been being have has had do does did as of").split(" "));
  const words=T().split(/\s+/).filter(Boolean);
  const kept=words.filter(w=>!stop.has(w.toLowerCase().replace(/[^a-z']/g,"")));
  return outText(kept.join(" "))+"\n"+`Removed ${words.length-kept.length} stop word(s) of ${words.length}.`});
reg("wrap-text-tool",()=>{if(!T().trim())return"Paste text first.";
  const width=Math.max(10,Math.round(num("width")||72)),out=[];
  for(const para of T().split("\n")){let line="";
    for(const word of para.split(/\s+/).filter(Boolean)){
      if(line&&line.length+1+word.length>width){out.push(line);line=word}
      else line=line?line+" "+word:word}
    out.push(line)}
  return outText(out.join("\n"))});
reg("lines-to-comma-list-converter",()=>{if(!T().trim())return"Paste a list first.";
  const q=val("quotes")==="double"?'"':val("quotes")==="single"?"'":"";
  if(val("mode")==="join"){const items=T().split("\n").map(s=>s.trim()).filter(Boolean);
    return outText(items.map(s=>q+s+q).join(", "))}
  const items=T().split(",").map(s=>s.trim().replace(/^["']|["']$/g,"")).filter(Boolean);
  return outText(items.join("\n"))});
reg("prefix-suffix-lines-tool",()=>{if(!T())return"Paste lines first.";
  const prefix=val("prefix"),suffix=val("suffix");
  return outText(T().split("\n").map(s=>s.trim()?prefix+s+suffix:s).join("\n"))});
reg("random-team-splitter",()=>{const names=T().split("\n").map(s=>s.trim()).filter(Boolean);
  const teams=Math.max(2,Math.round(num("teams")||2));
  if(names.length<teams)return"Enter at least as many names as teams, one per line.";
  for(let i=names.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[names[i],names[j]]=[names[j],names[i]]}
  const groups=Array.from({length:teams},()=>[]);
  names.forEach((name,i)=>groups[i%teams].push(name));
  return outText(groups.map((g,i)=>`Team ${i+1}: ${g.join(", ")}`).join("\n"))});
reg("text-similarity-checker",()=>{const words=s=>new Set(s.toLowerCase().match(/[a-z0-9']+/g)||[]);
  const a=words(val("a")),b=words(val("b"));
  if(!a.size||!b.size)return"Paste both texts.";
  const common=[...a].filter(w=>b.has(w)),union=new Set([...a,...b]).size;
  return lines([`<span class="big">Similarity: ${fmt(common.length/union*100,1)}% (Jaccard)</span>`,
   `${common.length} shared unique words out of ${union} total unique words.`,
   common.length?`Shared: ${esc(common.slice(0,30).join(", "))}${common.length>30?"…":""}`:""])});
IMG["image-vignette-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const strength=Math.min(100,Math.max(0,num("strength")||60))/100;
  const r=Math.hypot(c.width,c.height)/2;
  const grad=ctx.createRadialGradient(c.width/2,c.height/2,r*0.45,c.width/2,c.height/2,r);
  grad.addColorStop(0,"rgba(0,0,0,0)");
  grad.addColorStop(1,`rgba(0,0,0,${strength})`);
  ctx.fillStyle=grad;ctx.fillRect(0,0,c.width,c.height);
  return"Vignette added."});
IMG["image-posterize-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const levels=Math.min(16,Math.max(2,Math.round(num("levels")||4))),step=255/(levels-1);
  const data=ctx.getImageData(0,0,c.width,c.height);
  for(let i=0;i<data.data.length;i+=4)for(let ch=0;ch<3;ch++)
    data.data[i+ch]=Math.round(Math.round(data.data[i+ch]/step)*step);
  ctx.putImageData(data,0,0);return`Posterized to ${levels} levels per channel.`});
IMG["image-threshold-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const threshold=Math.min(255,Math.max(0,num("threshold")||128));
  const data=ctx.getImageData(0,0,c.width,c.height);
  for(let i=0;i<data.data.length;i+=4){
    const gray=0.299*data.data[i]+0.587*data.data[i+1]+0.114*data.data[i+2];
    const v=gray>=threshold?255:0;
    data.data[i]=data.data[i+1]=data.data[i+2]=v}
  ctx.putImageData(data,0,0);return"Black & white threshold applied."});
IMG["image-caption-maker"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const drawCaption=(text,y)=>{if(!text.trim())return;
    let size=Math.max(20,Math.round(c.width/10));
    ctx.textAlign="center";ctx.textBaseline="middle";
    const setFont=()=>ctx.font=`bold ${size}px Impact, 'Arial Black', sans-serif`;
    setFont();
    while(ctx.measureText(text.toUpperCase()).width>c.width*0.94&&size>14){size-=2;setFont()}
    ctx.lineWidth=Math.max(2,size/8);ctx.strokeStyle="#000";ctx.fillStyle="#fff";
    ctx.strokeText(text.toUpperCase(),c.width/2,y);
    ctx.fillText(text.toUpperCase(),c.width/2,y)};
  drawCaption(val("top"),Math.max(24,c.height*0.08));
  drawCaption(val("bottom"),c.height-Math.max(24,c.height*0.08));
  return"Caption added."});
reg("linear-regression-calculator",()=>{const pairs=T().split("\n").map(s=>s.trim()).filter(Boolean)
    .map(s=>s.split(/[,\s]+/).map(Number)).filter(p=>p.length>=2&&!isNaN(p[0])&&!isNaN(p[1]));
  if(pairs.length<2)return"Enter at least two data pairs, one per line: x, y";
  const n=pairs.length,mx=pairs.reduce((s,p)=>s+p[0],0)/n,my=pairs.reduce((s,p)=>s+p[1],0)/n;
  let sxy=0,sxx=0,syy=0;
  for(const[x,y]of pairs){sxy+=(x-mx)*(y-my);sxx+=(x-mx)*(x-mx);syy+=(y-my)*(y-my)}
  if(sxx===0)return"All x values are the same — no line can be fitted.";
  const slope=sxy/sxx,intercept=my-slope*mx,r=syy===0?0:sxy/Math.sqrt(sxx*syy);
  const predict=num("predict");
  return lines([`<span class="big">y = ${fmt(slope,4)}x ${intercept>=0?"+":"−"} ${fmt(Math.abs(intercept),4)}</span>`,
   `Correlation r = ${fmt(r,4)} · R² = ${fmt(r*r,4)} · ${n} data points`,
   isNaN(predict)?"":`Predicted y at x = ${fmt(predict,4)}: ${fmt(slope*predict+intercept,4)}`])});
reg("binomial-probability-calculator",()=>{const n=Math.round(num("n")),k=Math.round(num("k")),p=num("p");
  if(!(n>=0&&k>=0&&k<=n&&p>=0&&p<=1))return"Enter trials n, successes k (0–n) and probability p (0–1).";
  const pmf=i=>{let logC=0;for(let j=1;j<=i;j++)logC+=Math.log(n-i+j)-Math.log(j);
    return Math.exp(logC+i*Math.log(p||1e-300)+(n-i)*Math.log(1-p||1e-300))};
  let cdf=0;for(let i=0;i<=k;i++)cdf+=pmf(i);
  return lines([`<span class="big">P(X = ${k}) = ${fmt(pmf(k)*100,2)}%</span>`,
   `P(X ≤ ${k}) = ${fmt(cdf*100,2)}% · P(X ≥ ${k}) = ${fmt((1-cdf+pmf(k))*100,2)}%`,
   `Expected successes: ${fmt(n*p,2)} of ${n}`])});
reg("bayes-theorem-calculator",()=>{const prior=num("prior")/100,sens=num("sensitivity")/100,fp=num("falsepos")/100;
  if([prior,sens,fp].some(v=>isNaN(v)||v<0||v>1))return"Enter prior, sensitivity and false-positive rate as percentages.";
  const posterior=sens*prior/(sens*prior+fp*(1-prior));
  return lines([`<span class="big">Posterior probability: ${fmt(posterior*100,1)}%</span>`,
   `Given a positive result, the chance the condition is really present rises from ${fmt(prior*100,1)}% to ${fmt(posterior*100,1)}%.`,
   `Base rates matter — rare conditions produce many false positives.`])});
reg("half-life-calculator",()=>{const initial=num("initial"),hl=num("halflife"),time=num("time");
  if(!(initial>0&&hl>0&&time>=0))return"Enter initial amount, half-life and elapsed time (same time unit).";
  const remaining=initial*Math.pow(0.5,time/hl);
  return lines([`<span class="big">Remaining: ${fmt(remaining,4)}</span>`,
   `Decayed: ${fmt(initial-remaining,4)} (${fmt((1-remaining/initial)*100,1)}%) after ${fmt(time/hl,2)} half-lives.`])});
reg("tire-size-calculator",()=>{const size=(w,a,r)=>{const sidewall=w*a/100,diameter=r+2*sidewall/25.4;
    return{sidewall,diameter,circ:Math.PI*diameter}};
  const w=num("width"),a=num("aspect"),r=num("rim");
  if(!(w>0&&a>0&&r>0))return"Enter tire width (mm), aspect ratio (%) and rim diameter (inches).";
  const t=size(w,a,r);
  const out=[`<span class="big">Overall diameter: ${fmt(t.diameter,2)} inches (${fmt(t.diameter*25.4,0)} mm)</span>`,
   `Sidewall height: ${fmt(t.sidewall,0)} mm · Circumference: ${fmt(t.circ,1)} inches`,
   `Revolutions: ${fmt(63360/t.circ,0)} per mile · ${fmt(39370.1/t.circ,0)} per km`];
  const w2=num("width2"),a2=num("aspect2"),r2=num("rim2");
  if(w2>0&&a2>0&&r2>0){const t2=size(w2,a2,r2),diff=(t2.diameter-t.diameter)/t.diameter*100;
    out.push(`New size diameter: ${fmt(t2.diameter,2)} inches (${diff>=0?"+":""}${fmt(diff,1)}%)`,
      `Speedometer: at an indicated 60 mph you would actually travel about ${fmt(60*t2.diameter/t.diameter,1)} mph.`)}
  return lines(out)});
reg("latitude-longitude-distance-calculator",()=>{const lat1=num("lat1"),lon1=num("lon1"),lat2=num("lat2"),lon2=num("lon2");
  if([lat1,lon1,lat2,lon2].some(isNaN))return"Enter both latitude/longitude points in decimal degrees.";
  const rad=d=>d*Math.PI/180,R=6371;
  const dLat=rad(lat2-lat1),dLon=rad(lon2-lon1);
  const h=Math.sin(dLat/2)**2+Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLon/2)**2;
  const dist=2*R*Math.asin(Math.sqrt(h));
  const y=Math.sin(dLon)*Math.cos(rad(lat2));
  const x=Math.cos(rad(lat1))*Math.sin(rad(lat2))-Math.sin(rad(lat1))*Math.cos(rad(lat2))*Math.cos(dLon);
  const bearing=(Math.atan2(y,x)*180/Math.PI+360)%360;
  return lines([`<span class="big">Distance: ${fmt(dist,1)} km (${fmt(dist*0.621371,1)} miles)</span>`,
   `Initial bearing: ${fmt(bearing,0)}° (0° = north, 90° = east) · Great-circle estimate.`])});
reg("dew-point-calculator",()=>{const t=num("temp"),rh=num("rh");
  if(isNaN(t)||!(rh>0&&rh<=100))return"Enter air temperature (°C) and relative humidity (1–100%).";
  const a=17.27,b=237.7,alpha=Math.log(rh/100)+a*t/(b+t),dew=b*alpha/(a-alpha);
  const absHum=216.7*(rh/100*6.112*Math.exp(17.67*t/(t+243.5))/(273.15+t));
  return lines([`<span class="big">Dew point: ${fmt(dew,1)} °C (${fmt(dew*9/5+32,1)} °F)</span>`,
   `Absolute humidity: about ${fmt(absHum,1)} g/m³ · Magnus formula estimate.`])});
reg("heat-index-calculator",()=>{const t=num("temp"),rh=num("rh");
  if(isNaN(t)||!(rh>=0&&rh<=100))return"Enter air temperature (°F) and relative humidity (%).";
  let hi=0.5*(t+61+(t-68)*1.2+rh*0.094);
  hi=(hi+t)/2;
  if(hi>=80){hi=-42.379+2.04901523*t+10.14333127*rh-0.22475541*t*rh-0.00683783*t*t
      -0.05481717*rh*rh+0.00122874*t*t*rh+0.00085282*t*rh*rh-0.00000199*t*t*rh*rh;
    if(rh<13&&t>=80&&t<=112)hi-=((13-rh)/4)*Math.sqrt((17-Math.abs(t-95))/17);
    if(rh>85&&t>=80&&t<=87)hi+=((rh-85)/10)*((87-t)/5)}
  const cat=hi<80?"No heat-index caution range":hi<90?"Caution — fatigue possible with prolonged exposure":
    hi<103?"Extreme caution — heat cramps and exhaustion possible":
    hi<125?"Danger — heat exhaustion likely, heat stroke possible":"Extreme danger — heat stroke highly likely";
  return lines([`<span class="big">Heat index: ${fmt(hi,0)} °F (${fmt((hi-32)*5/9,0)} °C)</span>`,
   cat+". Take official heat warnings seriously."])});

/* ---------- batch 8 (17 Dec 2026): distinct international tools ---------- */
reg("loan-comparison-calculator",()=>{const loan=(a,r,y)=>{const m=emi(a,r,y);return{m,interest:m*y*12-a,total:m*y*12}};
  const a1=num("amount1"),r1=num("rate1"),y1=num("years1"),a2=num("amount2"),r2=num("rate2"),y2=num("years2");
  if(!(a1>0&&y1>0&&a2>0&&y2>0)||isNaN(r1)||isNaN(r2))return"Enter amount, yearly rate and term for both loans.";
  const l1=loan(a1,r1,y1),l2=loan(a2,r2,y2);
  const cheaper=l1.total===l2.total?"Both loans cost the same overall.":`Loan ${l1.total<l2.total?1:2} costs ${money(Math.abs(l1.total-l2.total))} less overall.`;
  return lines([`<span class="big">${cheaper}</span>`,
   `Loan 1: ${money(l1.m)}/month · interest ${money(l1.interest)} · total ${money(l1.total)}`,
   `Loan 2: ${money(l2.m)}/month · interest ${money(l2.interest)} · total ${money(l2.total)}`,
   `Estimate only — fees and charges are not included.`])});
reg("credit-card-minimum-payment-calculator",()=>{let bal=num("balance");const apr=num("apr"),pct=num("pct")||1,floor=num("floor")||25;
  if(!(bal>0)||isNaN(apr))return"Enter card balance and APR %.";
  const firstInterest=bal*apr/1200,firstPay=Math.min(bal+firstInterest,Math.max(floor,firstInterest+bal*pct/100));
  let months=0,totalInterest=0;
  while(bal>0.005&&months<1200){const interest=bal*apr/1200;totalInterest+=interest;
    const pay=Math.min(bal+interest,Math.max(floor,interest+bal*pct/100));
    bal=bal+interest-pay;months++;
    if(pay<=interest&&bal>0.005)return lines([`<span class="big">Minimum payment this month: ${money(firstPay)}</span>`,
      `At this rate the payment does not cover the interest — the balance would not clear. Paying more than the minimum is essential.`])}
  return lines([`<span class="big">Minimum payment this month: ${money(firstPay)}</span>`,
   months>=1200?`Paying only the minimum would take over 100 years at this rate.`:
   `Paying only the minimum clears the card in about ${months} months (${fmt(months/12,1)} years), with about ${money(totalInterest)} of interest.`,
   `Estimate only — check your statement for the issuer's exact formula.`])});
reg("double-discount-calculator",()=>{const p=num("price"),a=num("first"),b=num("second");
  if(isNaN(p)||isNaN(a)||isNaN(b))return"Enter price and both discount percentages.";
  const final=p*(1-a/100)*(1-b/100),equiv=(1-final/p)*100;
  return lines([`<span class="big">You pay ${money(final)}</span>`,
   `Total saved: ${money(p-final)} — the two discounts together equal a single ${fmt(equiv,1)}% discount, not ${fmt(a+b,1)}%.`])});
reg("marginal-tax-bracket-calculator",()=>{const income=num("income");
  const brackets=T().split("\n").map(s=>s.trim()).filter(Boolean)
    .map(s=>s.split(/[,:\s]+/).map(Number)).filter(p=>p.length>=2&&!isNaN(p[0])&&!isNaN(p[1]))
    .sort((x,y)=>x[0]-y[0]);
  if(isNaN(income)||!brackets.length)return"Enter taxable income and brackets, one per line: income-from, rate %. Example:\n0, 0\n12570, 20\n50270, 40";
  let tax=0;const rows=[];
  brackets.forEach(([from,rate],i)=>{const to=i+1<brackets.length?brackets[i+1][0]:Infinity;
    const taxable=Math.max(0,Math.min(income,to)-from);
    if(taxable>0){tax+=taxable*rate/100;rows.push(`${fmt(rate,1)}% on ${money(taxable)} = ${money(taxable*rate/100)}`)}});
  const marginal=[...brackets].reverse().find(([from])=>income>=from);
  return lines([`<span class="big">Tax: ${money(tax)}</span>`,
   `Take-home from this income: ${money(income-tax)} · Effective rate: ${income>0?fmt(tax/income*100,1):0}% · Marginal rate: ${marginal?fmt(marginal[1],1):0}%`,
   ...rows,`Uses only the brackets you entered — confirm current official rates and allowances.`])});
reg("rent-increase-calculator",()=>{const rent=num("rent"),pct=num("pct");
  if(!(rent>0)||isNaN(pct))return"Enter current monthly rent and increase %.";
  const increase=rent*pct/100;
  return lines([`<span class="big">New rent: ${money(rent+increase)}/month</span>`,
   `Increase: ${money(increase)}/month · ${money(increase*12)} extra per year`])});
reg("subscription-cost-calculator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean)
    .map(s=>{const p=s.split(",").map(x=>x.trim());return{name:p[0],cost:parseFloat(p[1]),per:(p[2]||"m").toLowerCase()}})
    .filter(r=>r.name&&!isNaN(r.cost));
  if(!rows.length)return"One per line: Name, cost, m or y. Example:\nMusic, 10.99, m\nCloud storage, 99, y";
  let monthly=0;const out=rows.map(r=>{const m=r.per.startsWith("y")?r.cost/12:r.cost;monthly+=m;
    return`${esc(r.name)}: ${money(m)}/month (${money(m*12)}/year)`});
  return lines([`<span class="big">Total: ${money(monthly)}/month · ${money(monthly*12)}/year</span>`,...out])});
reg("freelance-project-price-calculator",()=>{const h=num("hours"),r=num("rate"),e=num("expenses")||0,margin=num("margin")||0,tax=num("tax")||0;
  if(!(h>0&&r>0))return"Enter estimated hours and your hourly rate.";
  const base=h*r+e,withMargin=base*(1+margin/100),taxReserve=withMargin*tax/100;
  return lines([`<span class="big">Quote: ${money(withMargin+taxReserve)}</span>`,
   `Labour ${money(h*r)} + expenses ${money(e)} = ${money(base)} · Profit margin adds ${money(withMargin-base)}`,
   tax>0?`Tax reserve (${fmt(tax,0)}%): ${money(taxReserve)} — set this aside, it is not profit.`:"",
   `Estimate only — adjust for revisions, rush fees and your market.`])});
reg("volumetric-weight-calculator",()=>{const l=num("length"),w=num("width"),h=num("height"),actual=num("actual")||0,divisor=parseFloat(val("divisor"))||5000;
  if(!(l>0&&w>0&&h>0))return"Enter parcel length, width and height in cm.";
  const vol=l*w*h/divisor,chargeable=Math.max(vol,actual);
  return lines([`<span class="big">Volumetric weight: ${fmt(vol,2)} kg</span>`,
   actual>0?`Actual weight ${fmt(actual,2)} kg — chargeable weight is the greater: ${fmt(chargeable,2)} kg.`:"",
   `Divisor ${divisor} used — check your courier's divisor and rounding rules.`])});
reg("freight-cbm-calculator",()=>{const l=num("length"),w=num("width"),h=num("height"),qty=num("qty")||1;
  if(!(l>0&&w>0&&h>0&&qty>0))return"Enter carton dimensions in cm and quantity.";
  const each=l*w*h/1e6,total=each*qty;
  return lines([`<span class="big">Total: ${fmt(total,3)} CBM (cubic metres)</span>`,
   `Per carton: ${fmt(each,4)} CBM · ${fmt(total*35.3147,1)} cubic feet total`,
   `Freight is often rounded up (e.g. to the nearest 0.01-0.1 CBM) — confirm with your forwarder.`])});
reg("portfolio-rebalancing-calculator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean)
    .map(s=>{const p=s.split(",").map(x=>x.trim());return{name:p[0],value:parseFloat(p[1]),target:parseFloat(p[2])}})
    .filter(r=>r.name&&!isNaN(r.value)&&!isNaN(r.target));
  if(rows.length<2)return"One per line: Name, current value, target %. Example:\nStocks, 7000, 60\nBonds, 3000, 40";
  const total=rows.reduce((s,r)=>s+r.value,0),targetSum=rows.reduce((s,r)=>s+r.target,0);
  const out=rows.map(r=>{const goal=total*r.target/100,diff=goal-r.value;
    return`${esc(r.name)}: now ${money(r.value)} (${fmt(r.value/total*100,1)}%) → target ${money(goal)} (${fmt(r.target,1)}%) — ${diff>=0?"buy":"sell"} ${money(Math.abs(diff))}`});
  return lines([`<span class="big">Portfolio total: ${money(total)}</span>`,...out,
   Math.abs(targetSum-100)>0.01?`Note: your targets add to ${fmt(targetSum,1)}%, not 100% — check them.`:"",
   `Not financial advice — consider taxes and trading costs before rebalancing.`])});
reg("invoice-late-fee-calculator",()=>{const amt=num("amount"),rate=num("rate"),days=num("days");
  if(!(amt>0)||isNaN(rate)||isNaN(days))return"Enter invoice amount, monthly late-fee % and days late.";
  const fee=amt*rate/100*days/30;
  return lines([`<span class="big">Late fee: ${money(fee)}</span>`,
   `Total now due: ${money(amt+fee)} (${fmt(days,0)} days late at ${fmt(rate,2)}% per month, pro-rated)`,
   `Check your contract and local law — late-fee limits vary.`])});
reg("salary-to-hourly-calculator",()=>{const s=num("salary"),h=num("hours")||40,w=num("weeks")||52;
  if(!(s>0&&h>0&&w>0))return"Enter yearly salary, hours per week and weeks worked per year.";
  return lines([`<span class="big">${money(s/(h*w))} per hour</span>`,
   `Weekly: ${money(s/w)} · Monthly (salary/12): ${money(s/12)} · Daily (${fmt(h/5,1)} h/day): ${money(s/(w*5))}`,
   `Gross pay before tax and deductions.`])});
reg("budget-variance-calculator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean)
    .map(s=>{const p=s.split(",").map(x=>x.trim());return{name:p[0],budget:parseFloat(p[1]),actual:parseFloat(p[2])}})
    .filter(r=>r.name&&!isNaN(r.budget)&&!isNaN(r.actual));
  if(!rows.length)return"One per line: Item, budget, actual. Example:\nRent, 1200, 1200\nFood, 400, 460";
  let tb=0,ta=0;const out=rows.map(r=>{tb+=r.budget;ta+=r.actual;const v=r.actual-r.budget;
    return`${esc(r.name)}: budget ${money(r.budget)}, actual ${money(r.actual)} — ${v>0?"over":v<0?"under":"on"} budget by ${money(Math.abs(v))}${r.budget!==0?` (${fmt(Math.abs(v/r.budget*100),1)}%)`:""}`});
  return lines([`<span class="big">Total variance: ${money(ta-tb)} (${tb!==0?fmt((ta-tb)/tb*100,1):0}%)</span>`,
   `Budget ${money(tb)} vs actual ${money(ta)}`,...out])});
reg("inventory-shrinkage-calculator",()=>{const book=num("book"),counted=num("counted"),cost=num("cost")||1;
  if(!(book>0)||isNaN(counted))return"Enter book inventory and counted inventory.";
  const lost=book-counted,rate=lost/book*100;
  return lines([`<span class="big">Shrinkage rate: ${fmt(rate,2)}%</span>`,
   `Missing: ${fmt(lost,2)} ${cost!==1?`units, worth about ${money(lost*cost)} at cost`:"(in the units you entered)"}`,
   lost<0?`Counted stock is higher than book stock — check for receiving or counting errors.`:
   `Retail shrinkage above about 2% is usually worth investigating.`])});
reg("bmi-prime-calculator",()=>{const w=num("weight"),h=num("height")/100;
  if(!(w>0&&h>0))return"Enter weight (kg) and height (cm).";
  const bmi=w/(h*h),prime=bmi/25;
  return lines([`<span class="big">BMI Prime: ${fmt(prime,2)}</span>`,
   `BMI ${fmt(bmi,1)} — BMI Prime under 1.0 is within the healthy BMI range; ${fmt(Math.abs(prime-1)*100,0)}% ${prime<1?"below":"above"} the upper healthy limit.`,
   `General information only — not a diagnosis.`])});
reg("body-adiposity-index-calculator",()=>{const hip=num("hip"),h=num("height")/100;
  if(!(hip>0&&h>0))return"Enter hip circumference (cm) and height (cm).";
  const bai=hip/Math.pow(h,1.5)-18;
  return lines([`<span class="big">Estimated body fat (BAI): ${fmt(bai,1)}%</span>`,
   `Body Adiposity Index from hip and height only — an estimate that varies with age, sex and build. Not a diagnosis.`])});
reg("estimated-average-glucose-calculator",()=>{const a1c=num("a1c");
  if(!(a1c>0))return"Enter HbA1c %.";
  const eag=28.7*a1c-46.7;
  return lines([`<span class="big">eAG: ${fmt(eag,0)} mg/dL (${fmt(eag/18.01559,1)} mmol/L)</span>`,
   `Estimated average glucose over the past 2-3 months for HbA1c ${fmt(a1c,1)}%.`,
   `General information only — discuss results with your clinician.`])});
reg("corrected-sodium-calculator",()=>{const na=num("sodium"),glu=num("glucose");
  if(isNaN(na)||isNaN(glu))return"Enter measured sodium (mmol/L) and glucose (mg/dL).";
  const corrected=na+1.6*Math.max(0,glu-100)/100;
  return lines([`<span class="big">Corrected sodium: ${fmt(corrected,1)} mmol/L</span>`,
   `Measured ${fmt(na,1)} mmol/L at glucose ${fmt(glu,0)} mg/dL (1.6 correction factor).`,
   `Educational only — clinical decisions need a clinician and repeat labs.`])});
reg("meld-score-calculator",()=>{const bili=Math.max(1,num("bilirubin")),inr=Math.max(1,num("inr"));
  let creat=Math.max(1,num("creatinine"));if(val("dialysis")==="yes")creat=4;creat=Math.min(4,creat);
  if([bili,inr,creat].some(isNaN))return"Enter bilirubin (mg/dL), INR and creatinine (mg/dL).";
  const meld=Math.round(3.78*Math.log(bili)+11.2*Math.log(inr)+9.57*Math.log(creat)+6.43);
  const capped=Math.min(40,Math.max(6,meld));
  return lines([`<span class="big">MELD score: ${capped}</span>`,
   `Higher scores mean more severe liver disease (scale 6-40). Values below 1.0 are set to 1.0; creatinine is capped at 4.0.`,
   `Educational only — transplant listing uses verified labs and specialist assessment.`])});
reg("child-pugh-score-calculator",()=>{const bili=num("bilirubin"),alb=num("albumin"),inr=num("inr");
  if([bili,alb,inr].some(isNaN))return"Enter bilirubin (mg/dL), albumin (g/dL) and INR.";
  const pts=(bili<2?1:bili<=3?2:3)+(alb>3.5?1:alb>=2.8?2:3)+(inr<1.7?1:inr<=2.3?2:3)
    +parseInt(val("ascites"),10)+parseInt(val("enceph"),10);
  const cls=pts<=6?"A (well-compensated)":pts<=9?"B (significant functional compromise)":"C (decompensated)";
  return lines([`<span class="big">Child-Pugh: ${pts} points — Class ${cls}</span>`,
   `Educational only — prognosis and treatment need specialist assessment.`])});
reg("qsofa-score-calculator",()=>{const resp=num("resp"),sbp=num("sbp"),mental=parseInt(val("mental"),10)||0;
  if(isNaN(resp)||isNaN(sbp))return"Enter respiratory rate and systolic blood pressure.";
  const score=(resp>=22?1:0)+(sbp<=100?1:0)+mental;
  return lines([`<span class="big">qSOFA score: ${score} of 3</span>`,
   score>=2?`2 or more points is associated with higher risk in suspected infection — urgent medical assessment is needed.`:
   `Under 2 points, but qSOFA alone does not rule out sepsis.`,
   `Educational only — suspected sepsis is a medical emergency.`])});
reg("wells-dvt-score-calculator",()=>{const ids=["cancer","paralysis","bedridden","tenderness","swelling","calf","edema","veins","previous","alternative"];
  const score=ids.reduce((s,id)=>s+(parseInt(val(id),10)||0),0);
  const risk=score<=0?"Low probability":score<=2?"Moderate probability":"High probability";
  return lines([`<span class="big">Wells DVT score: ${score} — ${risk}</span>`,
   `Educational only — a swollen, painful leg needs urgent medical assessment; scoring never replaces examination, D-dimer or ultrasound.`])});
reg("curb65-score-calculator",()=>{const urea=num("urea"),resp=num("resp"),sbp=num("sbp"),dbp=num("dbp"),age=num("age");
  if([urea,resp,sbp,dbp,age].some(isNaN))return"Enter urea, respiratory rate, blood pressures and age.";
  const score=(parseInt(val("confusion"),10)||0)+(urea>7?1:0)+(resp>=30?1:0)+((sbp<90||dbp<=60)?1:0)+(age>=65?1:0);
  const note=score<=1?"Lower severity — home treatment is often considered.":score===2?"Moderate severity — hospital assessment is usually advised.":"Higher severity — urgent hospital care is usually needed.";
  return lines([`<span class="big">CURB-65 score: ${score} of 5</span>`,note,
   `Educational only — pneumonia severity assessment needs a clinician.`])});
reg("alcohol-standard-drinks-converter",()=>{const vol=num("volume"),abv=num("abv"),count=num("count")||1;
  if(!(vol>0&&abv>=0))return"Enter drink volume (ml) and strength (% ABV).";
  const grams=vol*abv/100*0.789*count;
  return lines([`<span class="big">Pure alcohol: ${fmt(grams,1)} g</span>`,
   `US standard drinks (14 g): ${fmt(grams/14,2)} · UK units (8 g): ${fmt(grams/8,2)} · Australian standard drinks (10 g): ${fmt(grams/10,2)}`,
   `Drink responsibly and never drive after drinking.`])});
reg("smoking-cost-calculator",()=>{const perday=num("perday"),pack=num("packsize")||20,price=num("packprice"),years=num("years")||10;
  if(!(perday>0&&pack>0&&price>=0))return"Enter cigarettes per day, pack size and pack price.";
  const daily=perday/pack*price;
  return lines([`<span class="big">Smoking costs ${money(daily*365)} per year</span>`,
   `Per month: ${money(daily*30.44)} · Over ${fmt(years,0)} years: ${money(daily*365*years)}`,
   `Quitting saves this money as well as improving health — free quit support exists in most countries.`])});
reg("rowing-pace-watts-calculator",()=>{const split=(num("minutes")||0)*60+(num("seconds")||0);
  if(!(split>0))return"Enter your split pace per 500 m (minutes and seconds).";
  const watts=2.8/Math.pow(split/500,3);
  const twoK=split*4,mm=Math.floor(twoK/60),ss=Math.round(twoK%60);
  return lines([`<span class="big">Power: ${fmt(watts,0)} watts</span>`,
   `At this split, 2,000 m takes about ${mm}:${String(ss).padStart(2,"0")}. Concept2 pace-watts formula.`])});
reg("tile-grout-calculator",()=>{const area=num("area"),tw=num("tilew"),tl=num("tilel"),joint=num("joint"),depth=num("depth");
  if(!(area>0&&tw>0&&tl>0&&joint>0&&depth>0))return"Enter area, tile size, joint width and tile thickness.";
  const tileAreaSqFt=(tw+joint)*(tl+joint)/144,tiles=area/tileAreaSqFt;
  const groutVolCuIn=tiles*((tw+joint)*(tl+joint)-tw*tl)*depth;
  const lb=groutVolCuIn*0.045;
  return lines([`<span class="big">Grout needed: about ${fmt(lb,1)} lb (${fmt(lb*0.4536,1)} kg)</span>`,
   `About ${fmt(Math.ceil(tiles),0)} tiles including joints · Grout volume about ${fmt(groutVolCuIn/1728,2)} cubic feet`,
   `Estimate using typical grout density — check the bag's coverage chart and buy a little extra.`])});
reg("window-heat-loss-calculator",()=>{const areaFt=num("area"),u=num("uvalue"),inside=num("inside"),outside=num("outside");
  if(!(areaFt>0&&u>0)||isNaN(inside)||isNaN(outside))return"Enter window area (sq ft), U-value and inside/outside temperatures (°F).";
  const watts=u*(areaFt*0.09290304)*Math.abs(inside-outside)*5/9;
  return lines([`<span class="big">Heat loss: about ${fmt(watts,0)} W (${fmt(watts*3.412,0)} BTU/h)</span>`,
   `At a ${fmt(Math.abs(inside-outside),0)}°F temperature difference. Lower U-values (better glazing) lose less heat.`])});
reg("inverter-battery-backup-calculator",()=>{const v=num("volts")||12,ah=num("ah"),load=num("load"),eff=(num("efficiency")||85)/100,dod=(num("dod")||50)/100;
  if(!(ah>0&&load>0))return"Enter battery amp-hours and load in watts.";
  const usableWh=v*ah*dod*eff,hours=usableWh/load;
  return lines([`<span class="big">Backup time: about ${fmt(hours,1)} hours</span>`,
   `Usable energy about ${fmt(usableWh,0)} Wh from a ${fmt(v,0)}V ${fmt(ah,0)}Ah battery at ${fmt(dod*100,0)}% depth of discharge and ${fmt(eff*100,0)}% inverter efficiency.`,
   `Estimate only — battery age, temperature and load surges change real runtime.`])});
reg("pipe-volume-calculator",()=>{const d=num("diameter"),len=num("length");
  if(!(d>0&&len>0))return"Enter internal pipe diameter (inches) and length (ft).";
  const gallons=Math.PI*Math.pow(d/2,2)*(len*12)/231;
  return lines([`<span class="big">Pipe holds ${fmt(gallons,2)} US gallons (${fmt(gallons*3.78541,1)} litres)</span>`,
   `Per foot of pipe: ${fmt(gallons/len,3)} gallons. Use the internal diameter, not the nominal size.`])});
reg("water-tank-capacity-calculator",()=>{const shape=val("shape"),l=num("length"),w=num("width"),h=num("height");
  if(!(l>0&&h>0)||(shape==="rect"&&!(w>0)))return"Enter tank dimensions in feet.";
  const cuFt=shape==="rect"?l*w*h:Math.PI*Math.pow(l/2,2)*h;
  return lines([`<span class="big">Capacity: ${fmt(cuFt*28.3168,0)} litres (${fmt(cuFt*7.48052,0)} US gallons)</span>`,
   `Volume: ${fmt(cuFt,1)} cubic feet. Filled to the brim — allow freeboard in practice.`])});
reg("lawn-seed-calculator",()=>{const area=num("area"),rate=val("type")==="over"?4:8,bag=num("bag")||10;
  if(!(area>0))return"Enter lawn area in square feet.";
  const lb=area/1000*rate;
  return lines([`<span class="big">Seed needed: about ${fmt(lb,1)} lb (${fmt(lb*0.4536,1)} kg)</span>`,
   `That is ${fmt(Math.ceil(lb/bag),0)} × ${fmt(bag,0)} lb bags at ${rate} lb per 1,000 sq ft.`,
   `Rates vary by grass species — check the seed bag.`])});
reg("cement-mortar-calculator",()=>{const vol=num("volume"),c=num("cement")||1,s=num("sand")||4;
  if(!(vol>0&&c>0&&s>0))return"Enter wet mortar volume (cubic ft) and mix ratio.";
  const dry=vol*1.33,cementVol=dry*c/(c+s),sandVol=dry*s/(c+s);
  const bags=cementVol/1.25;
  return lines([`<span class="big">Cement: about ${fmt(bags,1)} bags (94 lb) · Sand: ${fmt(sandVol,1)} cubic ft</span>`,
   `Dry volume ${fmt(dry,1)} cubic ft for ${fmt(vol,1)} cubic ft wet mortar at 1:${fmt(s/c,1)} mix. Estimate — allow wastage.`])});
reg("plaster-calculator",()=>{const area=num("area"),thick=num("thickness")||0.5,c=num("cement")||1,s=num("sand")||4;
  if(!(area>0&&thick>0))return"Enter wall area (sq ft) and plaster thickness (inches).";
  const wet=area*thick/12,dry=wet*1.33,cementVol=dry*c/(c+s),sandVol=dry*s/(c+s);
  return lines([`<span class="big">Cement: about ${fmt(cementVol/1.25,1)} bags (94 lb) · Sand: ${fmt(sandVol,1)} cubic ft</span>`,
   `For ${fmt(area,0)} sq ft at ${fmt(thick,2)} inch thickness, 1:${fmt(s/c,1)} mix. Estimate — allow wastage and uneven walls.`])});
reg("tv-viewing-distance-calculator",()=>{const size=num("size"),dist=num("distance");
  if(!(size>0))return"Enter TV diagonal in inches.";
  const minFt=size*1.2/12,maxFt=size*1.6/12;
  return lines([`<span class="big">Sit about ${fmt(minFt,1)}-${fmt(maxFt,1)} ft from a ${fmt(size,0)} inch TV</span>`,
   dist>0?`At ${fmt(dist,1)} ft, a ${fmt(dist*12/1.6,0)}-${fmt(dist*12/1.2,0)} inch TV fits the usual 30-40° viewing-angle guidance.`:"",
   `4K screens can be watched closer than HD; comfort matters most.`])});
reg("projector-throw-calculator",()=>{const diag=num("diagonal"),ratio=num("ratio")||1.5;
  if(!(diag>0&&ratio>0))return"Enter screen diagonal (inches) and projector throw ratio.";
  const width=diag*0.8716,height=diag*0.4903,throwIn=width*ratio;
  return lines([`<span class="big">Throw distance: ${fmt(throwIn/12,1)} ft (${fmt(throwIn*2.54,0)} cm)</span>`,
   `16:9 screen ${fmt(diag,0)} inch diagonal = ${fmt(width,0)} × ${fmt(height,0)} inches wide/high.`,
   `Check your projector's zoom range — throw ratio varies with zoom.`])});
reg("decibel-distance-calculator",()=>{const db=num("db"),ref=num("ref"),dist=num("distance");
  if(isNaN(db)||!(ref>0&&dist>0))return"Enter sound level (dB), reference distance and new distance (ft).";
  const result=db-20*Math.log10(dist/ref);
  return lines([`<span class="big">About ${fmt(result,1)} dB at ${fmt(dist,0)} ft</span>`,
   `From ${fmt(db,0)} dB at ${fmt(ref,0)} ft. Outdoors, sound drops about 6 dB each time distance doubles; walls and ground change this.`])});
reg("cat-calorie-calculator",()=>{const w=num("weight"),factor=parseFloat(val("stage"))||1.2;
  if(!(w>0))return"Enter cat weight in kg.";
  const rer=70*Math.pow(w,0.75),mer=rer*factor;
  return lines([`<span class="big">About ${fmt(mer,0)} kcal per day</span>`,
   `Resting energy requirement ${fmt(rer,0)} kcal × ${factor} for the selected life stage.`,
   `General guidance only — body condition and your vet's advice come first.`])});
reg("harvard-citation-generator",()=>{const author=val("author").trim(),year=val("year").trim(),title=val("title").trim(),source=val("source").trim(),url=val("url").trim(),type=val("type");
  if(!author||!title)return"Enter author and title.";
  const today=new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});
  const ref=type==="book"?`${author} (${year}) ${title}. ${source}.`:
    `${author} (${year}) ${title}. ${source}. Available at: ${url||"[URL]"} (Accessed: ${today}).`;
  return outText(ref)+"\nCheck your institution's exact Harvard variant."});
reg("vancouver-citation-generator",()=>{const author=val("author").trim(),title=val("title").trim(),source=val("source").trim(),year=val("year").trim(),volume=val("volume").trim(),pages=val("pages").trim(),url=val("url").trim();
  if(!author||!title)return"Enter authors and title.";
  let ref=`1. ${author}. ${title}. ${source}. ${year}`;
  if(volume)ref+=`;${volume}`;
  if(pages)ref+=`:${pages}`;
  ref+=".";
  if(url)ref+=` Available from: ${url}`;
  return outText(ref)+"\nCheck your journal's exact Vancouver style."});
reg("spaced-repetition-scheduler",()=>{const start=new Date(val("start"));const topic=val("topic").trim();
  if(isNaN(start))return"Pick your first study date.";
  const intervals=[0,1,3,7,14,30,60,120];
  const rows=intervals.map((d,i)=>{const date=new Date(start.getTime()+d*864e5);
    return`${i===0?"Study":`Review ${i}`}: ${date.toDateString()}${d?` (+${d} days)`:""}`});
  return outText((topic?`Topic: ${topic}\n`:"")+rows.join("\n"))+
   "\nShorten intervals if recall is hard; lengthen them when recall is easy."});
reg("school-age-cutoff-calculator",()=>{const dob=new Date(val("dob")),cutoff=new Date(val("cutoff")),minAge=num("minage")||5;
  if(isNaN(dob)||isNaN(cutoff))return"Enter date of birth and the school cutoff date.";
  const a=ageParts(dob,cutoff);
  const birthday=new Date(dob);birthday.setFullYear(dob.getFullYear()+minAge);
  return lines([`<span class="big">Age on cutoff date: ${a.y} years, ${a.m} months, ${a.d} days</span>`,
   cutoff>=birthday?`Meets a minimum age of ${minAge} years on that date.`:`Does not yet meet a minimum age of ${minAge} years on that date.`,
   `Always confirm with the school's official entry rules.`])});
reg("semester-gpa-planner",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean)
    .map(s=>{const p=s.split(",").map(x=>x.trim());return{name:p[0],credits:parseFloat(p[1]),points:parseFloat(p[2])}})
    .filter(r=>r.name&&r.credits>0&&!isNaN(r.points));
  if(!rows.length)return"One per line: Course, credits, grade points. Example:\nMaths, 3, 4.0\nHistory, 3, 3.0";
  const credits=rows.reduce((s,r)=>s+r.credits,0),points=rows.reduce((s,r)=>s+r.credits*r.points,0);
  const cumGpa=num("cumgpa"),cumCredits=num("cumcredits");
  return lines([`<span class="big">Semester GPA: ${fmt(points/credits,2)}</span>`,
   `${fmt(credits,0)} credits this semester`,
   cumGpa>0&&cumCredits>0?`New cumulative GPA: ${fmt((cumGpa*cumCredits+points)/(cumCredits+credits),2)} over ${fmt(cumCredits+credits,0)} credits.`:""])});
reg("exam-points-calculator",()=>{const total=num("total"),q=num("questions"),target=num("target")||90;
  if(!(total>0&&q>0))return"Enter total points and number of questions.";
  return lines([`<span class="big">Each question: ${fmt(total/q,2)} points</span>`,
   `To score ${fmt(target,0)}% you need ${fmt(total*target/100,1)} of ${fmt(total,0)} points — you can miss about ${fmt(total*(1-target/100)/(total/q),1)} questions' worth.`])});
reg("credit-hours-graduation-calculator",()=>{const required=num("required"),done=num("done")||0,per=num("persem")||15;
  if(!(required>0&&per>0))return"Enter credits required and credits per semester.";
  const left=Math.max(0,required-done),sems=Math.ceil(left/per);
  return lines([`<span class="big">${fmt(left,0)} credits to go — about ${sems} semester${sems===1?"":"s"}</span>`,
   `At ${fmt(per,0)} credits per semester (${fmt(sems/2,1)} academic years of two semesters). Check required courses are offered when you need them.`])});
reg("spf-record-generator",()=>{const include=val("include"),ip=val("ip").trim(),policy=val("policy");
  const parts=["v=spf1"];
  if(include)parts.push("include:"+include);
  if(ip)parts.push((ip.includes("/")?"ip4:":"ip4:")+ip);
  parts.push(policy);
  return outText(parts.join(" "))+
   "\nPublish as a DNS TXT record at your root domain. Test with an SPF checker before relying on it — a wrong record can break email."});
reg("security-headers-generator",()=>{const server=val("server"),hsts=val("hsts")==="yes",frame=val("frame");
  const headers=[["X-Content-Type-Options","nosniff"],["X-Frame-Options",frame],
    ["Referrer-Policy","strict-origin-when-cross-origin"],
    ["Permissions-Policy","camera=(), microphone=(), geolocation=()"]];
  if(hsts)headers.unshift(["Strict-Transport-Security","max-age=31536000; includeSubDomains"]);
  let out;
  if(server==="nginx")out=headers.map(([k,v])=>`add_header ${k} "${v}" always;`).join("\n");
  else if(server==="apache")out=headers.map(([k,v])=>`Header always set ${k} "${v}"`).join("\n");
  else out=headers.map(([k,v])=>`${k}: ${v}`).join("\n");
  return outText(out)+"\nTest after deploying; HSTS should only be enabled when HTTPS works everywhere on the domain."});
reg("nginx-redirect-generator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean)
    .map(s=>s.split(/\s+/)).filter(p=>p.length>=2);
  if(!rows.length)return"One per line: /old-path /new-path";
  return outText(rows.map(([from,to])=>`location = ${from} { return 301 ${to}; }`).join("\n"))+
   "\nReload Nginx after adding these to your server block, then test each redirect."});
reg("docker-compose-generator",()=>{const service=(val("service").trim()||"app").replace(/[^a-zA-Z0-9_-]/g,"-"),
    image=val("image").trim()||"nginx:latest",ports=val("ports").trim(),volume=val("volume").trim();
  const env=val("env").split("\n").map(s=>s.trim()).filter(Boolean);
  const out=["services:",`  ${service}:`,`    image: ${image}`,"    restart: unless-stopped"];
  if(ports)out.push("    ports:",`      - "${ports}"`);
  if(env.length){out.push("    environment:");env.forEach(e=>out.push(`      - ${e}`))}
  if(volume)out.push("    volumes:",`      - ${volume}`);
  return outText(out.join("\n"))+"\nSave as docker-compose.yml and run: docker compose up -d"});
reg("env-file-generator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean)
    .map(s=>{const i=s.indexOf("=");return i<0?null:{key:s.slice(0,i).trim().toUpperCase().replace(/[^A-Z0-9_]/g,"_"),value:s.slice(i+1).trim()}})
    .filter(Boolean);
  if(!rows.length)return"One per line: KEY=value";
  return outText(rows.map(({key,value})=>`${key}=${/[\s#]/.test(value)?`"${value.replace(/"/g,'\\"')}"`:value}`).join("\n"))+
   "\nNever commit a real .env file with secrets to version control."});
reg("css-triangle-generator",()=>{const dir=val("direction"),size=num("size")||20,color=val("color").trim()||"#0b6e4f";
  const borders={up:`border-left: ${size}px solid transparent;\n  border-right: ${size}px solid transparent;\n  border-bottom: ${size*2}px solid ${color};`,
    down:`border-left: ${size}px solid transparent;\n  border-right: ${size}px solid transparent;\n  border-top: ${size*2}px solid ${color};`,
    left:`border-top: ${size}px solid transparent;\n  border-bottom: ${size}px solid transparent;\n  border-right: ${size*2}px solid ${color};`,
    right:`border-top: ${size}px solid transparent;\n  border-bottom: ${size}px solid transparent;\n  border-left: ${size*2}px solid ${color};`};
  return outText(`.triangle-${dir} {\n  width: 0;\n  height: 0;\n  ${borders[dir]}\n}`)});
reg("css-clip-path-generator",()=>{const shapes={triangle:"polygon(50% 0%, 0% 100%, 100% 100%)",
    diamond:"polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
    hexagon:"polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)",
    star:"polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)",
    arrow:"polygon(0% 20%, 60% 20%, 60% 0%, 100% 50%, 60% 100%, 60% 80%, 0% 80%)",
    circle:"circle(50% at 50% 50%)",
    parallelogram:"polygon(25% 0%, 100% 0%, 75% 100%, 0% 100%)"};
  const shape=val("shape");
  return outText(`.clipped-${shape} {\n  clip-path: ${shapes[shape]};\n}`)});
reg("cubic-bezier-generator",()=>{const x1=num("x1"),y1=num("y1"),x2=num("x2"),y2=num("y2");
  if([x1,y1,x2,y2].some(isNaN)||x1<0||x1>1||x2<0||x2>1)return"Enter x1 and x2 between 0 and 1, and any y values.";
  return outText(`transition-timing-function: cubic-bezier(${x1}, ${y1}, ${x2}, ${y2});\n\n/* presets */\n/* ease:        cubic-bezier(0.25, 0.1, 0.25, 1) */\n/* ease-in-out: cubic-bezier(0.42, 0, 0.58, 1) */\n/* snappy:      cubic-bezier(0.2, 0.9, 0.2, 1) */\n/* bounce-ish:  cubic-bezier(0.34, 1.56, 0.64, 1) */`)});
reg("cmyk-to-hex-converter",()=>{const c=num("c")/100,m=num("m")/100,y=num("y")/100,k=num("k")/100;
  if([c,m,y,k].some(v=>isNaN(v)||v<0||v>1))return"Enter CMYK percentages (0-100).";
  const rgb=[c,m,y].map(v=>Math.round(255*(1-v)*(1-k)));
  const hex="#"+rgb.map(v=>v.toString(16).padStart(2,"0")).join("").toUpperCase();
  return lines([`<span class="big">${hex}</span>`,`RGB ${rgb.join(", ")} — approximate screen equivalent; print colours vary.`])});
reg("hex-to-cmyk-converter",()=>{const match=T().trim().match(/^#?([0-9a-f]{6})$/i);
  if(!match)return"Enter a 6-digit hex colour, e.g. #0b6e4f.";
  const n=parseInt(match[1],16),r=((n>>16)&255)/255,g=((n>>8)&255)/255,b=(n&255)/255;
  const k=1-Math.max(r,g,b);
  const cmy=k===1?[0,0,0]:[(1-r-k)/(1-k),(1-g-k)/(1-k),(1-b-k)/(1-k)];
  return lines([`<span class="big">CMYK ${cmy.map(v=>fmt(v*100,0)).join("%, ")}%, ${fmt(k*100,0)}%</span>`,
   `Approximate print values — check a printed proof for brand colours.`])});
reg("isbn-validator-converter",()=>{const raw=T().replace(/[\s-]/g,"").toUpperCase();
  if(/^\d{9}[\dX]$/.test(raw)){let sum=0;for(let i=0;i<10;i++)sum+=(10-i)*(raw[i]==="X"?10:+raw[i]);
    const valid=sum%11===0;
    const core="978"+raw.slice(0,9);let s13=0;for(let i=0;i<12;i++)s13+=+core[i]*(i%2?3:1);
    const isbn13=core+((10-s13%10)%10);
    return lines([`<span class="big">ISBN-10 ${valid?"is valid":"checksum is INVALID"}</span>`,
      valid?`ISBN-13 equivalent: ${isbn13}`:"Check the digits and try again."])}
  if(/^\d{13}$/.test(raw)){let sum=0;for(let i=0;i<13;i++)sum+=+raw[i]*(i%2?3:1);
    return `<span class="big">ISBN-13 ${sum%10===0?"is valid":"checksum is INVALID"}</span>`}
  return"Enter an ISBN-10 or ISBN-13 (hyphens are fine)."});
reg("upc-check-digit-calculator",()=>{const digits=T().replace(/\D/g,"");
  if(digits.length!==11&&digits.length!==12)return"Enter 11 digits to calculate the check digit, or a full 12-digit UPC to validate.";
  const core=digits.slice(0,11);let sum=0;
  for(let i=0;i<11;i++)sum+=+core[i]*(i%2===0?3:1);
  const check=(10-sum%10)%10;
  return digits.length===11?
    lines([`<span class="big">Check digit: ${check}</span>`,`Full UPC-A: ${core}${check}`]):
    `<span class="big">UPC ${digits} is ${+digits[11]===check?"valid":"INVALID — check digit should be "+check}</span>`});
reg("luhn-checker",()=>{const digits=T().replace(/[\s-]/g,"");
  if(!/^\d{2,}$/.test(digits))return"Enter a test number (digits only). Never enter a real card number.";
  let sum=0;for(let i=0;i<digits.length;i++){let d=+digits[digits.length-1-i];
    if(i%2===1){d*=2;if(d>9)d-=9}sum+=d}
  return lines([`<span class="big">Luhn checksum: ${sum%10===0?"PASS":"FAIL"}</span>`,
    `This only checks the number's internal checksum — it does not mean an account exists or is valid.`])});
reg("snowflake-id-decoder",()=>{const raw=T().trim();
  if(!/^\d{10,}$/.test(raw))return"Paste a numeric Snowflake ID.";
  let id;try{id=BigInt(raw)}catch(e){return"That is not a valid numeric ID."}
  const epoch=val("platform")==="twitter"?1288834974657n:1420070400000n;
  const timestamp=Number((id>>22n)+epoch);
  const worker=Number((id>>17n)&31n),process=Number((id>>12n)&31n),sequence=Number(id&4095n);
  return lines([`<span class="big">Created: ${new Date(timestamp).toUTCString()}</span>`,
    `Worker ${worker} · Process ${process} · Sequence ${sequence}`,
    `Local time: ${new Date(timestamp).toString()}`])});
reg("vigenere-cipher",()=>{const text=T(),key=val("key").replace(/[^a-z]/gi,"").toLowerCase(),mode=val("mode");
  if(!text||!key)return"Paste text and enter a keyword (letters only).";
  let ki=0;const out=[...text].map(ch=>{if(!/[a-z]/i.test(ch))return ch;
    const base=ch<="Z"?65:97,shift=key.charCodeAt(ki++%key.length)-97;
    const moved=mode==="encrypt"?(ch.charCodeAt(0)-base+shift)%26:(ch.charCodeAt(0)-base-shift+26)%26;
    return String.fromCharCode(base+moved)}).join("");
  return outText(out)});
reg("rot47-converter",()=>{if(!T())return"Paste text first.";
  return outText([...T()].map(ch=>{const code=ch.charCodeAt(0);
    return code>=33&&code<=126?String.fromCharCode(33+(code-33+47)%94):ch}).join(""))});
reg("extract-dates-from-text",()=>{const patterns=[/\b\d{4}-\d{2}-\d{2}\b/g,/\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/g,
    /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\b/gi,
    /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/gi];
  const found=[...new Set(patterns.flatMap(p=>T().match(p)||[]))];
  return found.length?outText(found.join("\n"))+`\n${found.length} date(s) found.`:"No dates found in common formats."});
reg("extract-phone-numbers-from-text",()=>{const found=[...new Set((T().match(/\+?\d[\d\s().-]{6,}\d/g)||[])
    .map(s=>s.trim()).filter(s=>{const d=s.replace(/\D/g,"");return d.length>=7&&d.length<=15}))];
  return found.length?outText(found.join("\n"))+`\n${found.length} phone-number-like sequence(s) found.`:"No phone numbers found."});
reg("vowel-consonant-counter",()=>{const t=T();if(!t)return"Paste text first.";
  const vowels=(t.match(/[aeiou]/gi)||[]).length,consonants=(t.match(/[bcdfghjklmnpqrstvwxyz]/gi)||[]).length;
  const digits=(t.match(/\d/g)||[]).length,spaces=(t.match(/\s/g)||[]).length,letters=vowels+consonants;
  return lines([`<span class="big">${vowels} vowels · ${consonants} consonants</span>`,
   letters?`Vowels are ${fmt(vowels/letters*100,1)}% of letters.`:"",
   `Digits: ${digits} · Spaces: ${spaces} · Total characters: ${t.length}`])});
reg("longest-word-finder",()=>{const words=T().match(/[A-Za-z][A-Za-z'-]*/g)||[];
  if(!words.length)return"Paste text with words first.";
  const sorted=[...words].sort((a,b)=>b.length-a.length);
  const avg=words.reduce((s,w)=>s+w.length,0)/words.length;
  return lines([`<span class="big">Longest: “${esc(sorted[0])}” (${sorted[0].length} letters)</span>`,
   `Shortest: “${esc(sorted[sorted.length-1])}” (${sorted[sorted.length-1].length} letters) · Average word length: ${fmt(avg,1)} letters · ${words.length} words`])});
reg("acronym-generator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!rows.length)return"Paste a phrase (one per line for several).";
  return outText(rows.map(phrase=>{const all=phrase.split(/[^A-Za-z]+/).filter(Boolean);
    const skip=new Set(["a","an","the","and","of","for","to","in","on"]);
    const words=all.filter(w=>!skip.has(w.toLowerCase()));
    const acronym=(words.length?words:all).map(w=>w[0].toUpperCase()).join("");
    return`${acronym} — ${phrase}`}).join("\n"))});
reg("email-address-validator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!rows.length)return"Enter one email address per line.";
  const re=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const out=rows.map(email=>`${re.test(email)?"✓":"✗"} ${email} — ${re.test(email)?"format looks valid":"format looks invalid"}`);
  return outText(out.join("\n"))+"\nSyntax check only — this cannot confirm a mailbox exists or receives mail."});
reg("markdown-link-generator",()=>{const text=val("text").trim(),url=val("url").trim(),title=val("title").trim(),type=val("type");
  if(!text||!url)return"Enter link text and URL.";
  const md=`${type==="image"?"!":""}[${text}](${url}${title?` "${title.replace(/"/g,'\\"')}"`:""})`;
  return outText(md)});
reg("remove-duplicate-paragraphs",()=>{const paras=T().split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);
  if(!paras.length)return"Paste text with paragraphs first.";
  const seen=new Set(),kept=paras.filter(p=>{const key=p.toLowerCase().replace(/\s+/g," ");
    if(seen.has(key))return false;seen.add(key);return true});
  return outText(kept.join("\n\n"))+`\nRemoved ${paras.length-kept.length} duplicate paragraph(s); kept ${kept.length}.`});
IMG["image-circle-cropper"]=()=>imageTool((img,c,ctx)=>{const size=Math.min(img.width,img.height);
  c.width=size;c.height=size;
  ctx.beginPath();ctx.arc(size/2,size/2,size/2,0,Math.PI*2);ctx.closePath();ctx.clip();
  ctx.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,size,size);
  return`Circle-cropped to ${size}×${size}px with transparent corners.`});
IMG["image-opacity-adjuster"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  const opacity=Math.min(100,Math.max(0,num("opacity")||50))/100;
  ctx.globalAlpha=opacity;ctx.drawImage(img,0,0);
  return`Opacity set to ${fmt(opacity*100,0)}%. Download as PNG or WebP to keep transparency.`});
IMG["image-warm-cool-tint"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const warmth=Math.min(100,Math.max(-100,num("warmth")||0));
  const data=ctx.getImageData(0,0,c.width,c.height);
  for(let i=0;i<data.data.length;i+=4){
    data.data[i]=Math.min(255,Math.max(0,data.data[i]+warmth*0.6));
    data.data[i+2]=Math.min(255,Math.max(0,data.data[i+2]-warmth*0.6))}
  ctx.putImageData(data,0,0);
  return warmth>=0?`Warmed by ${warmth}.`:`Cooled by ${Math.abs(warmth)}.`});
IMG["image-noise-grain-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const amount=Math.min(100,Math.max(0,num("amount")||25));
  const data=ctx.getImageData(0,0,c.width,c.height);
  for(let i=0;i<data.data.length;i+=4){const noise=(Math.random()-0.5)*amount*2.55;
    data.data[i]+=noise;data.data[i+1]+=noise;data.data[i+2]+=noise}
  ctx.putImageData(data,0,0);return`Film grain added at strength ${amount}.`});
function parseNumbers(){return T().split(/[\s,;]+/).map(Number).filter(n=>!isNaN(n))}
function parsePairs(){return T().split("\n").map(s=>s.trim()).filter(Boolean)
  .map(s=>s.split(/[,:\s]+/).map(Number)).filter(p=>p.length>=2&&!isNaN(p[0])&&!isNaN(p[1]))}
reg("geometric-harmonic-mean-calculator",()=>{const nums=parseNumbers();
  if(!nums.length||nums.some(n=>n<=0))return"Enter positive numbers separated by commas or spaces.";
  const arith=nums.reduce((s,n)=>s+n,0)/nums.length;
  const geo=Math.exp(nums.reduce((s,n)=>s+Math.log(n),0)/nums.length);
  const harm=nums.length/nums.reduce((s,n)=>s+1/n,0);
  return lines([`<span class="big">Geometric mean: ${fmt(geo,4)}</span>`,
   `Arithmetic mean: ${fmt(arith,4)} · Harmonic mean: ${fmt(harm,4)} · ${nums.length} numbers`,
   `Geometric suits growth rates; harmonic suits rates like speed.`])});
reg("quartiles-iqr-calculator",()=>{const nums=parseNumbers().sort((a,b)=>a-b);
  if(nums.length<4)return"Enter at least four numbers.";
  const quantile=q=>{const pos=(nums.length-1)*q,base=Math.floor(pos),rest=pos-base;
    return nums[base]+(nums[base+1]!==undefined?rest*(nums[base+1]-nums[base]):0)};
  const q1=quantile(0.25),median=quantile(0.5),q3=quantile(0.75),iqr=q3-q1;
  const outliers=nums.filter(n=>n<q1-1.5*iqr||n>q3+1.5*iqr);
  return lines([`<span class="big">Q1 ${fmt(q1,2)} · Median ${fmt(median,2)} · Q3 ${fmt(q3,2)}</span>`,
   `IQR: ${fmt(iqr,2)} · Range: ${fmt(nums[0],2)} to ${fmt(nums[nums.length-1],2)}`,
   outliers.length?`Outliers (1.5×IQR rule): ${outliers.map(n=>fmt(n,2)).join(", ")}`:`No outliers by the 1.5×IQR rule.`])});
reg("correlation-calculator",()=>{const pairs=parsePairs();
  if(pairs.length<3)return"Enter at least three data pairs, one per line: x, y";
  const n=pairs.length,mx=pairs.reduce((s,p)=>s+p[0],0)/n,my=pairs.reduce((s,p)=>s+p[1],0)/n;
  let sxy=0,sxx=0,syy=0;
  for(const[x,y]of pairs){sxy+=(x-mx)*(y-my);sxx+=(x-mx)**2;syy+=(y-my)**2}
  if(sxx===0||syy===0)return"One variable never changes — correlation is undefined.";
  const r=sxy/Math.sqrt(sxx*syy),strength=Math.abs(r)>=0.7?"strong":Math.abs(r)>=0.4?"moderate":Math.abs(r)>=0.2?"weak":"very weak";
  return lines([`<span class="big">Pearson r = ${fmt(r,3)}</span>`,
   `${strength} ${r>=0?"positive":"negative"} linear relationship · R² = ${fmt(r*r,3)} · ${n} pairs`,
   `Correlation does not prove causation.`])});
reg("covariance-calculator",()=>{const pairs=parsePairs();
  if(pairs.length<2)return"Enter at least two data pairs, one per line: x, y";
  const n=pairs.length,mx=pairs.reduce((s,p)=>s+p[0],0)/n,my=pairs.reduce((s,p)=>s+p[1],0)/n;
  const sxy=pairs.reduce((s,[x,y])=>s+(x-mx)*(y-my),0);
  return lines([`<span class="big">Population covariance: ${fmt(sxy/n,4)}</span>`,
   `Sample covariance: ${fmt(sxy/(n-1),4)} · Means: x ${fmt(mx,2)}, y ${fmt(my,2)} · ${n} pairs`])});
reg("normal-distribution-calculator",()=>{const mean=num("mean")||0,sd=num("sd")||1,x=num("x"),x2=num("x2");
  if(!(sd>0)||isNaN(x))return"Enter mean, standard deviation and value x.";
  const cdf=z=>{const t=1/(1+0.2316419*Math.abs(z));
    const poly=t*(0.319381530+t*(-0.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
    const approx=1-Math.exp(-z*z/2)/Math.sqrt(2*Math.PI)*poly;
    return z>=0?approx:1-approx};
  const below=cdf((x-mean)/sd);
  return lines([`<span class="big">P(X ≤ ${fmt(x,2)}) = ${fmt(below*100,2)}%</span>`,
   `P(X > ${fmt(x,2)}) = ${fmt((1-below)*100,2)}% · z-score: ${fmt((x-mean)/sd,2)}`,
   isNaN(x2)?"":`P(between ${fmt(Math.min(x,x2),2)} and ${fmt(Math.max(x,x2),2)}) = ${fmt(Math.abs(cdf((x2-mean)/sd)-below)*100,2)}%`])});
reg("poisson-probability-calculator",()=>{const lambda=num("lambda"),k=Math.round(num("k"));
  if(!(lambda>0)||!(k>=0))return"Enter average rate λ and events k.";
  const pmf=i=>Math.exp(-lambda+i*Math.log(lambda)-[...Array(i).keys()].reduce((s,j)=>s+Math.log(j+1),0));
  let cdf=0;for(let i=0;i<=k;i++)cdf+=pmf(i);
  return lines([`<span class="big">P(X = ${k}) = ${fmt(pmf(k)*100,2)}%</span>`,
   `P(X ≤ ${k}) = ${fmt(cdf*100,2)}% · P(X ≥ ${k}) = ${fmt((1-cdf+pmf(k))*100,2)}%`,
   `Poisson distribution with mean ${fmt(lambda,2)}.`])});
function parseMatrix(id){const nums=val(id).split(/[\s,;]+/).map(Number).filter(n=>!isNaN(n));
  return nums.length===4?nums:null}
reg("matrix-multiplication-calculator",()=>{const A=parseMatrix("a"),B=parseMatrix("b");
  if(!A||!B)return"Enter each 2×2 matrix as four numbers, row by row.";
  const C=[A[0]*B[0]+A[1]*B[2],A[0]*B[1]+A[1]*B[3],A[2]*B[0]+A[3]*B[2],A[2]*B[1]+A[3]*B[3]];
  return lines([`<span class="big">A × B = [ ${fmt(C[0],2)}  ${fmt(C[1],2)} ;  ${fmt(C[2],2)}  ${fmt(C[3],2)} ]</span>`,
   `Top-left: ${fmt(A[0],2)}×${fmt(B[0],2)} + ${fmt(A[1],2)}×${fmt(B[2],2)} = ${fmt(C[0],2)}, and so on row-by-column.`])});
reg("matrix-inverse-calculator",()=>{const A=parseMatrix("a");
  if(!A)return"Enter the 2×2 matrix as four numbers, row by row.";
  const det=A[0]*A[3]-A[1]*A[2];
  if(det===0)return lines([`<span class="big">No inverse exists</span>`,`Determinant is 0 — the matrix is singular.`]);
  const inv=[A[3]/det,-A[1]/det,-A[2]/det,A[0]/det];
  return lines([`<span class="big">Inverse = [ ${fmt(inv[0],4)}  ${fmt(inv[1],4)} ;  ${fmt(inv[2],4)}  ${fmt(inv[3],4)} ]</span>`,
   `Determinant: ${fmt(det,4)}`])});
reg("collatz-sequence-generator",()=>{let n=Math.round(num("start"));
  if(!(n>=1&&n<=1e12))return"Enter a starting whole number (1 to 1 trillion).";
  const seq=[n];let peak=n;
  while(n!==1&&seq.length<10000){n=n%2===0?n/2:3*n+1;peak=Math.max(peak,n);seq.push(n)}
  return outText(seq.join(" → "))+
   `\n${seq.length-1} steps to reach 1 · Peak value ${fmt(peak,0)}.`});
reg("degrees-minutes-seconds-converter",()=>{const dec=num("decimal"),d=num("degrees"),m=num("minutes")||0,s=num("seconds")||0;
  const out=[];
  if(!isNaN(dec)){const sign=dec<0?"-":"",abs=Math.abs(dec),deg=Math.floor(abs),
      minFloat=(abs-deg)*60,min=Math.floor(minFloat),sec=(minFloat-min)*60;
    out.push(`<span class="big">${fmt(dec,6)}° = ${sign}${deg}° ${min}′ ${fmt(sec,2)}″</span>`)}
  if(!isNaN(d)){const sign=d<0?-1:1,decimal=sign*(Math.abs(d)+m/60+s/3600);
    out.push(`${fmt(d,0)}° ${fmt(m,0)}′ ${fmt(s,2)}″ = ${fmt(decimal,6)}°`)}
  return out.length?lines(out):"Enter decimal degrees, or DMS degrees/minutes/seconds."});
reg("wind-chill-calculator",()=>{const t=num("temp"),v=num("wind");
  if(isNaN(t)||!(v>=0))return"Enter air temperature (°F) and wind speed (mph).";
  if(t>50||v<3)return lines([`<span class="big">Wind chill formula does not apply</span>`,
    `It is defined for temperatures at or below 50°F with wind above 3 mph. Feels-like is close to ${fmt(t,0)}°F.`]);
  const wc=35.74+0.6215*t-35.75*Math.pow(v,0.16)+0.4275*t*Math.pow(v,0.16);
  const note=wc<=-18?"Frostbite possible in about 30 minutes on exposed skin.":wc<=-35?"Frostbite possible in about 10 minutes.":wc<=-48?"Frostbite possible in about 5 minutes.":"Dress warmly and cover exposed skin.";
  return lines([`<span class="big">Wind chill: ${fmt(wc,0)}°F (${fmt((wc-32)*5/9,0)}°C)</span>`,
   `At ${fmt(t,0)}°F with ${fmt(v,0)} mph wind. ${note}`])});

/* ---------- batch 9 distinct tools ---------- */
reg("contribution-margin-calculator",()=>{const p=num("price"),v=num("varcost"),f=num("fixed");
  if(isNaN(p)||isNaN(v))return"Enter selling price and variable cost per unit.";
  const cm=p-v;return lines([`<span class="big">Contribution margin: ${money(cm)} per unit (${p?fmt(cm/p*100,1):"—"}%)</span>`,
   isNaN(f)?"":cm>0?`Break-even: ${fmt(Math.ceil(f/cm),0)} units to cover fixed costs of ${money(f)}.`:"Price is at or below variable cost — fixed costs can never be covered."])});
reg("working-capital-calculator",()=>{const a=num("assets"),l=num("liabilities");
  if(isNaN(a)||isNaN(l))return"Enter current assets and current liabilities.";
  return lines([`<span class="big">Working capital: ${money(a-l)}</span>`,
   l?`Current ratio: ${fmt(a/l,2)} : 1`:"",a-l<0?"Negative working capital — short-term bills exceed short-term assets.":""])});
reg("debt-to-equity-ratio-calculator",()=>{const d=num("debt"),e=num("equity");
  if(isNaN(d)||!(e!==0))return"Enter total liabilities and equity.";
  return lines([`<span class="big">D/E ratio: ${fmt(d/e,2)}</span>`,`For every 1.00 of equity there is ${fmt(d/e,2)} of liabilities.`])});
reg("return-on-assets-calculator",()=>{const i=num("income"),a=num("assets");
  if(isNaN(i)||!(a>0))return"Enter net income and average total assets.";
  return `<span class="big">ROA: ${fmt(i/a*100,2)}%</span>\nNet income of ${money(i)} on average assets of ${money(a)}.`});
reg("return-on-equity-calculator",()=>{const i=num("income"),e=num("equity");
  if(isNaN(i)||!(e!==0))return"Enter net income and average equity.";
  return `<span class="big">ROE: ${fmt(i/e*100,2)}%</span>\nNet income of ${money(i)} on average equity of ${money(e)}.`});
reg("asset-turnover-calculator",()=>{const s=num("sales"),a=num("assets");
  if(isNaN(s)||!(a>0))return"Enter net sales and average total assets.";
  return `<span class="big">Asset turnover: ${fmt(s/a,2)}×</span>\nEach 1.00 of assets generated ${fmt(s/a,2)} of sales.`});
reg("price-elasticity-calculator",()=>{const q1=num("q1"),q2=num("q2"),p1=num("p1"),p2=num("p2");
  if(!(q1>0&&p1>0)||isNaN(q2)||isNaN(p2)||p2===p1)return"Enter quantities and prices before and after (price must change).";
  const e=((q2-q1)/q1)/((p2-p1)/p1);
  return lines([`<span class="big">Price elasticity: ${fmt(e,2)}</span>`,
   Math.abs(e)>1?"Elastic — quantity responds more than price.":Math.abs(e)<1?"Inelastic — quantity responds less than price.":"Unit elastic."])});
reg("churn-rate-calculator",()=>{const s=num("start"),l=num("lost"),g=num("gained");
  if(!(s>0)||isNaN(l))return"Enter customers at start and customers lost.";
  return lines([`<span class="big">Churn rate: ${fmt(l/s*100,2)}%</span>`,`Retention rate: ${fmt((s-l)/s*100,2)}%`,
   isNaN(g)?"":`Customers at end: ${fmt(s-l+g,0)} (net change ${g-l>=0?"+":""}${fmt(g-l,0)})`])});
reg("conversion-rate-calculator",()=>{const v=num("visitors"),c=num("conversions"),t=num("target");
  if(!(v>0)||isNaN(c))return"Enter visitors and conversions.";
  return lines([`<span class="big">Conversion rate: ${fmt(c/v*100,2)}%</span>`,
   isNaN(t)?"":`At ${fmt(t,2)}% you would need ${fmt(Math.ceil(v*t/100),0)} conversions from ${fmt(v,0)} visitors.`])});
reg("cost-per-hire-calculator",()=>{const ex=num("external")||0,inn=num("internal")||0,h=num("hires");
  if(!(h>0))return"Enter recruiting costs and number of hires.";
  return lines([`<span class="big">Cost per hire: ${money((ex+inn)/h)}</span>`,`Total recruiting cost: ${money(ex+inn)} for ${fmt(h,0)} hires.`])});
reg("employee-turnover-rate-calculator",()=>{const l=num("leavers"),s=num("start"),e=num("end");
  if(isNaN(l)||!(s+e>0))return"Enter leavers and start/end headcount.";
  const avg=(s+e)/2;return lines([`<span class="big">Turnover rate: ${fmt(l/avg*100,1)}%</span>`,`Average headcount: ${fmt(avg,1)} · Leavers: ${fmt(l,0)}`])});
reg("absenteeism-rate-calculator",()=>{const a=num("absent"),s=num("scheduled");
  if(isNaN(a)||!(s>0))return"Enter absent days and scheduled workdays.";
  return `<span class="big">Absenteeism rate: ${fmt(a/s*100,2)}%</span>\n${fmt(a,1)} absent days out of ${fmt(s,1)} scheduled.`});
reg("gratuity-calculator",()=>{const sal=num("salary"),y=num("years"),d=num("days")||21;
  if(!(sal>0&&y>0))return"Enter monthly basic salary and years of service.";
  const total=sal/30*d*y;
  return lines([`<span class="big">Estimated gratuity: ${money(total)}</span>`,
   `${fmt(d,0)} days of basic pay × ${fmt(y,1)} years, daily pay ${money(sal/30)}.`,
   `Rules, caps and eligibility vary by country and contract — check your official entitlement.`])});
reg("ppf-calculator",()=>{const y=num("yearly"),r=(num("rate")||7.1)/100,yrs=Math.round(num("years")||15);
  if(!(y>0&&yrs>0))return"Enter yearly deposit, rate and years.";
  let bal=0,deposited=0;for(let i=0;i<yrs;i++){bal=(bal+y)*(1+r);deposited+=y}
  return lines([`<span class="big">Estimated maturity: ${money(bal)}</span>`,
   `Deposited: ${money(deposited)} · Interest earned: ${money(bal-deposited)} over ${yrs} years.`,
   `Assumes deposit at the start of each year; actual PPF interest is calculated monthly and rates change.`])});
reg("weight-loss-date-calculator",()=>{const c=num("current"),t=num("target"),w=num("weekly")||0.5;
  if(!(c>t&&t>0&&w>0))return"Enter current weight, a lower target weight and weekly loss.";
  const weeks=(c-t)/w,date=new Date(Date.now()+weeks*7*864e5);
  return lines([`<span class="big">Target reached around ${date.toDateString()}</span>`,
   `${fmt(c-t,1)} kg to lose at ${fmt(w,2)} kg/week ≈ ${fmt(weeks,1)} weeks.`,
   w>1?"That is a fast rate — talk to a clinician about a safe plan.":"General guidance only."])});
reg("weight-loss-percentage-calculator",()=>{const s=num("start"),c=num("current");
  if(!(s>0)||isNaN(c))return"Enter starting and current weight.";
  return lines([`<span class="big">Lost ${fmt(s-c,1)} kg (${fmt((s-c)/s*100,1)}% of starting weight)</span>`,
   c<s?"A 5-10% loss is a common first health goal — well done getting started.":""])});
reg("body-roundness-index-calculator",()=>{const h=num("height")/100,w=num("waist")/100;
  if(!(h>0&&w>0))return"Enter height and waist (cm).";
  const inner=1-Math.pow(w/(2*Math.PI),2)/Math.pow(0.5*h,2);
  if(inner<0)return"Waist looks too large for height — check the measurements.";
  const bri=364.2-365.5*Math.sqrt(inner);
  return lines([`<span class="big">Body Roundness Index: ${fmt(bri,2)}</span>`,
   `Higher BRI means a rounder body shape and higher estimated visceral fat. An estimate, not a diagnosis.`])});
reg("a-body-shape-index-calculator",()=>{const w=num("waist")/100,wt=num("weight"),h=num("height")/100;
  if(!(w>0&&wt>0&&h>0))return"Enter waist, weight and height.";
  const bmi=wt/(h*h),absi=w/(Math.pow(bmi,2/3)*Math.sqrt(h));
  return lines([`<span class="big">ABSI: ${fmt(absi,4)}</span>`,`BMI ${fmt(bmi,1)} · Waist ${fmt(w*100,0)} cm. Higher ABSI is linked with higher risk in studies. An estimate, not a diagnosis.`])});
reg("visceral-adiposity-index-calculator",()=>{const sex=val("sex"),w=num("waist"),wt=num("weight"),h=num("height")/100,tg=num("tg"),hdl=num("hdl");
  if(!(w>0&&wt>0&&h>0&&tg>0&&hdl>0))return"Fill in waist, weight, height, triglycerides and HDL.";
  const bmi=wt/(h*h);let vai;
  if(sex==="male")vai=(w/(39.68+1.88*bmi))*(tg/1.03)*(1.31/hdl);
  else vai=(w/(36.58+1.89*bmi))*(tg/0.81)*(1.52/hdl);
  return lines([`<span class="big">Visceral Adiposity Index: ${fmt(vai,2)}</span>`,`BMI ${fmt(bmi,1)}. An estimate, not a diagnosis — discuss results with a clinician.`])});
reg("tyg-index-calculator",()=>{const tg=num("tg"),g=num("glucose");
  if(!(tg>0&&g>0))return"Enter fasting triglycerides and glucose (mg/dL).";
  const tyg=Math.log(tg*g/2);
  return lines([`<span class="big">TyG index: ${fmt(tyg,2)}</span>`,
   `Values around 8.5 and above are associated with insulin resistance in studies. An estimate, not a diagnosis.`])});
reg("fatty-liver-index-calculator",()=>{const wt=num("weight"),h=num("height")/100,w=num("waist"),tg=num("tg"),ggt=num("ggt");
  if(!(wt>0&&h>0&&w>0&&tg>0&&ggt>0))return"Fill in weight, height, waist, triglycerides and GGT.";
  const bmi=wt/(h*h),y=0.953*Math.log(tg)+0.139*bmi+0.718*Math.log(ggt)+0.053*w-15.745;
  const fli=Math.exp(y)/(1+Math.exp(y))*100;
  return lines([`<span class="big">Fatty Liver Index: ${fmt(fli,1)}</span>`,
   fli<30?"Below 30 — fatty liver unlikely in the original study.":fli>=60?"60 or above — fatty liver likely in the original study; see a clinician.":"Between 30 and 60 — indeterminate; see a clinician if concerned.",
   `A screening estimate, not a diagnosis.`])});
reg("news2-score-calculator",()=>{const rr=num("rr"),spo2=num("spo2"),sbp=num("sbp"),pulse=num("pulse"),alert=parseInt(val("alert"),10)||0,temp=num("temp");
  if([rr,spo2,sbp,pulse,temp].some(isNaN))return"Fill in all observations.";
  let s=alert;
  s+=rr<=8||rr>=25?3:rr>=21?2:rr<=11?1:0;
  s+=spo2<=91?3:spo2<=93?2:spo2<=95?1:0;
  s+=sbp<=90||sbp>=220?3:sbp<=100?2:sbp<=110?1:0;
  s+=pulse<=40||pulse>=131?3:pulse>=111?2:pulse<=50||pulse>=91?1:0;
  s+=temp<=35?3:temp>=39.1?2:temp<=36||temp>=38.1?1:0;
  const band=s>=7?"High — emergency response":s>=5?"Medium — urgent review":s>0?"Low-medium — increased monitoring":"Low — routine monitoring";
  return lines([`<span class="big">NEWS2 score: ${s} (${band})</span>`,
   `SpO2 scale 1 on air assumed. For trained staff — always follow local escalation protocol.`])});
reg("sirs-criteria-calculator",()=>{const t=num("temp"),hr=num("hr"),rr=num("rr"),wbc=num("wbc");
  if([t,hr,rr,wbc].some(isNaN))return"Fill in temperature, heart rate, respiratory rate and white cell count.";
  const crit=[t>38||t<36,hr>90,rr>20,wbc>12||wbc<4],n=crit.filter(Boolean).length;
  const names=["Temperature","Heart rate","Respiratory rate","White cell count"];
  return lines([`<span class="big">SIRS criteria met: ${n} of 4</span>`,
   names.map((x,i)=>`${crit[i]?"✓":"✗"} ${x}`).join(" · "),
   n>=2?"2 or more criteria = SIRS positive. Follow local sepsis protocol.":"Fewer than 2 criteria. Follow local protocol if infection is suspected."])});
reg("pregnancy-weight-gain-calculator",()=>{const wt=num("weight"),h=num("height")/100,g=num("gained");
  if(!(wt>0&&h>0))return"Enter pre-pregnancy weight and height.";
  const bmi=wt/(h*h);let range,cat;
  if(bmi<18.5){range=[12.5,18];cat="underweight"}else if(bmi<25){range=[11.5,16];cat="healthy weight"}
  else if(bmi<30){range=[7,11.5];cat="overweight"}else{range=[5,9];cat="obese"}
  return lines([`<span class="big">Recommended total gain: ${range[0]}–${range[1]} kg</span>`,
   `Pre-pregnancy BMI ${fmt(bmi,1)} (${cat}), singleton pregnancy.`,
   isNaN(g)?"":`Gained so far: ${fmt(g,1)} kg.`,
   `Confirm with your doctor or midwife — individual advice varies.`])});
reg("infant-feeding-calculator",()=>{const w=num("weight"),f=num("feeds")||8;
  if(!(w>0&&f>0))return"Enter baby weight and feeds per day.";
  const daily=w*150;
  return lines([`<span class="big">About ${fmt(daily,0)} ml per day</span>`,`About ${fmt(daily/f,0)} ml per feed at ${fmt(f,0)} feeds/day (150 ml/kg/day guide).`,
   `General guidance only — follow your pediatrician's advice and your baby's cues.`])});
reg("vitamin-d-converter",()=>{const iu=num("iu"),mcg=num("mcg"),out=[];
  if(!isNaN(iu))out.push(`<span class="big">${fmt(iu,0)} IU = ${fmt(iu/40,2)} mcg</span>`);
  if(!isNaN(mcg))out.push(`${fmt(mcg,2)} mcg = ${fmt(mcg*40,0)} IU`);
  return out.length?lines([...out,`1 microgram of vitamin D = 40 IU.`]):"Enter IU or micrograms."});

reg("steel-bar-weight-calculator",()=>{const d=num("diameter")/1000,l=num("length"),q=num("qty")||1;
  if(!(d>0&&l>0))return"Enter bar diameter (mm) and length (m).";
  const per=Math.PI*d*d/4*l*7850;
  return lines([`<span class="big">Total weight: ${fmt(per*q,2)} kg</span>`,`Per bar: ${fmt(per,2)} kg · ${fmt(d*1000,0)} mm bar, ${fmt(l,2)} m, quantity ${fmt(q,0)}.`])});
reg("sheet-metal-weight-calculator",()=>{const l=num("length"),w=num("width"),t=num("thickness")/1000,dens=parseFloat(val("material"));
  if(!(l>0&&w>0&&t>0))return"Enter length, width and thickness.";
  const kg=l*w*t*dens;
  return lines([`<span class="big">Sheet weight: ${fmt(kg,2)} kg (${fmt(kg*2.20462,2)} lb)</span>`,`Area ${fmt(l*w,2)} m² · Thickness ${fmt(t*1000,2)} mm.`])});
reg("lumber-weight-calculator",()=>{const l=num("length"),w=num("width"),t=num("thickness"),q=num("qty")||1,dens=parseFloat(val("wood"));
  if(!(l>0&&w>0&&t>0))return"Enter board length, width and thickness.";
  const volFt3=l*(w/12)*(t/12),kg=volFt3*0.0283168*dens*q;
  return lines([`<span class="big">Estimated weight: ${fmt(kg,1)} kg (${fmt(kg*2.20462,1)} lb)</span>`,
   `Board feet total: ${fmt(l*w*t/12*q,2)} · Moisture content changes real weight.`])});
reg("sand-quantity-calculator",()=>{const l=num("length"),w=num("width"),d=num("depth")/12;
  if(!(l>0&&w>0&&d>0))return"Enter length, width and depth.";
  const ft3=l*w*d,tons=ft3*100/2000;
  return lines([`<span class="big">Sand needed: ${fmt(ft3,2)} cubic ft ≈ ${fmt(tons,2)} US tons</span>`,
   `About ${fmt(ft3/27,2)} cubic yards. Dry sand ≈ 100 lb/cubic ft; wet sand weighs more.`])});
reg("aggregate-quantity-calculator",()=>{const l=num("length"),w=num("width"),d=num("depth")/100;
  if(!(l>0&&w>0&&d>0))return"Enter length, width and depth.";
  const vol=l*w*d,tonnes=vol*1.6;
  return lines([`<span class="big">Aggregate: ${fmt(vol,2)} m³ ≈ ${fmt(tonnes,2)} tonnes</span>`,
   `About ${fmt(Math.ceil(tonnes/0.85),0)} bulk bags (850 kg). Density varies by stone type and compaction.`])});
reg("concrete-footing-calculator",()=>{const l=num("length"),w=num("width")/12,d=num("depth")/12,waste=num("waste")||0;
  if(!(l>0&&w>0&&d>0))return"Enter footing length, width and depth.";
  const ft3=l*w*d*(1+waste/100);
  return lines([`<span class="big">Concrete: ${fmt(ft3,2)} cubic ft (${fmt(ft3/27,2)} cubic yards)</span>`,
   `About ${fmt(Math.ceil(ft3/0.6),0)} × 80 lb bags or ${fmt(Math.ceil(ft3/0.45),0)} × 60 lb bags, including ${fmt(waste,0)}% waste.`])});
reg("water-heater-size-calculator",()=>{const p=num("people"),b=num("bathrooms")||1;
  if(!(p>0))return"Enter people in household.";
  const gal=p<=2?30:p<=3?40:p<=4?50:p<=5?65:80;
  return lines([`<span class="big">Suggested tank: about ${gal} US gallons (${fmt(gal*3.785,0)} litres)</span>`,
   `For ${fmt(p,0)} people and ${fmt(b,0)} bathroom(s). High-demand homes (soaking tub, rain shower) may need the next size up — confirm with manufacturer guidance.`])});
reg("shower-water-usage-calculator",()=>{const f=num("flow")||9,m=num("minutes"),per=num("perday")||1;
  if(!(m>0))return"Enter minutes per shower.";
  const perShower=f*m,daily=perShower*per,kwh=daily*4.186*35/3600;
  return lines([`<span class="big">${fmt(perShower,0)} litres per shower</span>`,
   `Daily: ${fmt(daily,0)} L · Yearly: ${fmt(daily*365/1000,1)} m³ · Heating energy ≈ ${fmt(kwh,2)} kWh/day (35°C rise).`])});
reg("toilet-water-savings-calculator",()=>{const o=num("old"),n=num("new")||6,f=num("flushes"),price=num("price");
  if(!(o>0&&f>0))return"Enter old flush volume and flushes per day.";
  const savedDay=(o-n)*f,savedYear=savedDay*365;
  return lines([`<span class="big">Save about ${fmt(savedYear,0)} litres per year</span>`,
   `${fmt(savedDay,0)} L/day by switching from ${fmt(o,1)} L to ${fmt(n,1)} L per flush.`,
   isNaN(price)?"":`Water cost saved ≈ ${money(savedYear/1000*price)} per year.`])});
reg("led-lumens-watts-converter",()=>{const lm=num("lumens"),w=num("watts"),out=[];
  if(!isNaN(lm))out.push(`<span class="big">${fmt(lm,0)} lumens ≈ ${fmt(lm/100,1)} W LED</span>`,
    `≈ ${fmt(lm/60,1)} W CFL · ≈ ${fmt(lm/14,0)} W incandescent (typical efficacy).`);
  if(!isNaN(w))out.push(`${fmt(w,1)} W LED ≈ ${fmt(w*100,0)} lumens (at 100 lm/W).`);
  return out.length?lines(out):"Enter lumens or LED watts."});
reg("solar-battery-bank-calculator",()=>{const kwh=num("kwh"),v=num("volts")||12,days=num("days")||1,dod=(num("dod")||50)/100;
  if(!(kwh>0&&v>0&&dod>0))return"Enter daily energy use and system voltage.";
  const ah=kwh*1000*days/(v*dod);
  return lines([`<span class="big">Battery bank: about ${fmt(ah,0)} Ah at ${fmt(v,0)} V</span>`,
   `Usable energy ${fmt(kwh*days,1)} kWh over ${fmt(days,1)} day(s) at ${fmt(dod*100,0)}% depth of discharge. Add inverter losses and future growth.`])});
reg("dog-food-amount-calculator",()=>{const w=num("weight"),factor=parseFloat(val("activity")),kcal=num("kcal")||350;
  if(!(w>0&&kcal>0))return"Enter dog weight.";
  const rer=70*Math.pow(w,0.75),mer=rer*factor,grams=mer/(kcal/100);
  return lines([`<span class="big">About ${fmt(mer,0)} kcal/day ≈ ${fmt(grams,0)} g of food per day</span>`,
   `Resting energy ${fmt(rer,0)} kcal × factor ${factor}. Treats should be under 10% of calories. General guidance only — ask your vet.`])});
reg("ielts-band-score-calculator",()=>{const s=[num("listening"),num("reading"),num("writing"),num("speaking")];
  if(s.some(x=>isNaN(x)||x<0||x>9))return"Enter all four band scores (0-9).";
  const avg=s.reduce((a,b)=>a+b,0)/4,overall=Math.round(avg*2)/2;
  return lines([`<span class="big">Overall band: ${fmt(overall,1)}</span>`,`Average of sections: ${fmt(avg,2)} (IELTS rounds .25 up to the next half band, .75 up to the next whole band).`])});
reg("sat-score-calculator",()=>{const rw=num("rw"),m=num("math");
  if(!(rw>=200&&rw<=800&&m>=200&&m<=800))return"Enter section scores between 200 and 800.";
  return lines([`<span class="big">SAT total: ${fmt(rw+m,0)} / 1600</span>`,`Reading & Writing ${fmt(rw,0)} · Math ${fmt(m,0)} · Section average: ${fmt((rw+m)/2,0)}.`])});
reg("act-composite-score-calculator",()=>{const s=[num("english"),num("math"),num("reading"),num("science")];
  if(s.some(x=>isNaN(x)||x<1||x>36))return"Enter all four section scores (1-36).";
  const avg=s.reduce((a,b)=>a+b,0)/4;
  return lines([`<span class="big">ACT composite: ${Math.round(avg)}</span>`,`Average of sections: ${fmt(avg,2)} (classic four-section composite).`])});
reg("marks-needed-calculator",()=>{const done=num("done"),maxdone=num("maxdone"),rem=num("remaining"),target=num("target");
  if(isNaN(done)||!(maxdone>0&&rem>0)||isNaN(target))return"Fill in marks scored, maximums and target %.";
  const need=target/100*(maxdone+rem)-done;
  return lines([`<span class="big">${need<=0?"Target already secured":need>rem?"Target not reachable":"Need "+fmt(need,1)+" of "+fmt(rem,0)+" marks ("+fmt(need/rem*100,1)+"%)"}</span>`,
   `Current: ${fmt(done/maxdone*100,1)}% · Target overall: ${fmt(target,1)}%.`])});
reg("class-percentile-calculator",()=>{const r=num("rank"),t=num("total");
  if(!(r>=1&&t>=r))return"Enter rank and total students.";
  return lines([`<span class="big">Percentile: ${fmt((t-r)/t*100,1)}th</span>`,
   `Rank ${fmt(r,0)} of ${fmt(t,0)} — ahead of ${fmt((t-r)/t*100,1)}% of the class; top ${fmt(r/t*100,1)}%.`])});
reg("study-hours-per-credit-calculator",()=>{const c=num("credits"),per=num("percredit")||2.5;
  if(!(c>0))return"Enter credit hours.";
  return lines([`<span class="big">About ${fmt(c*per,1)} study hours per week</span>`,
   `Plus roughly ${fmt(c,0)} class hours = ${fmt(c+c*per,1)} hours/week total workload at ${fmt(per,1)} h per credit.`])});
reg("grade-boundary-calculator",()=>{const score=num("score");
  const rows=val("input").split("\n").map(l=>l.split(/[,\t]/).map(x=>x.trim())).filter(r=>r.length>=2&&!isNaN(parseFloat(r[1])))
    .map(r=>[r[0],parseFloat(r[1])]).sort((a,b)=>b[1]-a[1]);
  if(isNaN(score)||!rows.length)return"Enter your score and boundaries like: A, 90 (one per line).";
  const hit=rows.find(r=>score>=r[1]);
  return lines([`<span class="big">Grade: ${hit?esc(hit[0]):"Below lowest boundary"}</span>`,
   rows.map(r=>`${esc(r[0])} ≥ ${fmt(r[1],1)}%`).join(" · ")])});
reg("hex-dump-generator",()=>{const bytes=new TextEncoder().encode(T());const rows=[];
  for(let i=0;i<bytes.length;i+=16){const chunk=[...bytes.slice(i,i+16)];
    rows.push(i.toString(16).padStart(8,"0")+"  "+chunk.map(b=>b.toString(16).padStart(2,"0")).join(" ").padEnd(47)+"  "+
      chunk.map(b=>b>=32&&b<127?String.fromCharCode(b):".").join(""))}
  return outText(rows.join("\n")||"(empty)")});
reg("ascii-table-lookup",()=>{const raw=val("input").trim();if(!raw)return"Enter a character or code.";
  let code=/^\d+$/.test(raw)?parseInt(raw,10):raw.codePointAt(0);
  if(code<0||code>127)return"ASCII codes run 0-127. For higher code points use the Unicode tool.";
  const ch=code<32||code===127?"(control)":String.fromCharCode(code);
  return lines([`<span class="big">Code ${code} = ${esc(ch)}</span>`,`Hex: 0x${code.toString(16).toUpperCase().padStart(2,"0")} · Binary: ${code.toString(2).padStart(8,"0")} · Octal: ${code.toString(8)}`])});
reg("unicode-escape-converter",()=>{const t=T();
  if(val("mode")==="decode")return outText(t.replace(/\\u([0-9a-fA-F]{4})/g,(m,h)=>String.fromCharCode(parseInt(h,16))));
  let enc="";for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);
    enc+=c<128?t[i]:"\\u"+c.toString(16).padStart(4,"0")}
  return outText(enc)});
function punyDecode(label){
  const body=label.slice(4),lastDash=body.lastIndexOf("-");
  const output=(lastDash>0?body.slice(0,lastDash):"").split("").map(c=>c.charCodeAt(0));
  let idx=lastDash>0?lastDash+1:0,n=128,i=0,bias=72;
  const digit=c=>{const code=c.charCodeAt(0);
    return code>=48&&code<=57?code-22:code>=65&&code<=90?code-65:code>=97&&code<=122?code-97:-1};
  const adapt=(delta,numPoints,first)=>{delta=first?Math.floor(delta/700):Math.floor(delta/2);
    delta+=Math.floor(delta/numPoints);let k=0;
    while(delta>455){delta=Math.floor(delta/35);k+=36}
    return k+Math.floor(37*delta/(delta+38))};
  while(idx<body.length){const oldI=i;let w=1;
    for(let k=36;;k+=36){if(idx>=body.length)throw new Error("bad punycode");
      const d=digit(body[idx++]);if(d<0)throw new Error("bad punycode");
      i+=d*w;const t=k<=bias?1:k>=bias+26?26:k-bias;
      if(d<t)break;w*=36-t}
    const outLen=output.length+1;
    bias=adapt(i-oldI,outLen,oldI===0);
    n+=Math.floor(i/outLen);i%=outLen;
    output.splice(i,0,n);i++}
  return String.fromCodePoint(...output)}
reg("punycode-converter",()=>{const raw=val("input").trim();if(!raw)return"Enter a domain.";
  try{const host=new URL("https://"+raw.replace(/^https?:\/\//,"").split("/")[0]).hostname;
    if(host.split(".").some(l=>l.startsWith("xn--"))){
      const decoded=host.split(".").map(l=>l.startsWith("xn--")?punyDecode(l):l).join(".");
      return lines([`<span class="big">${esc(decoded)}</span>`,
       `Punycode (ASCII/DNS) form: ${esc(host)}`])}
    return lines([`<span class="big">${esc(host)}</span>`,
     "This domain is plain ASCII and needs no punycode."])}
  catch(e){return"That does not look like a valid domain."}});
reg("query-string-builder",()=>{const base=val("base").trim();
  const pairs=val("input").split("\n").map(l=>l.trim()).filter(Boolean).map(l=>{
    const i=l.indexOf("=");return i<0?[l,""]:[l.slice(0,i).trim(),l.slice(i+1).trim()]});
  if(!pairs.length)return"Enter key=value lines.";
  const qs=pairs.map(([k,v])=>encodeURIComponent(k)+"="+encodeURIComponent(v)).join("&");
  return outText(base?base+(base.includes("?")?"&":"?")+qs:qs)});
reg("cookie-header-parser",()=>{const t=T().replace(/^cookie:\s*/i,"").trim();if(!t)return"Paste a Cookie header value.";
  const pairs=t.split(";").map(s=>s.trim()).filter(Boolean).map(s=>{const i=s.indexOf("=");
    return i<0?[s,""]:[s.slice(0,i),s.slice(i+1)]});
  return outText(pairs.map(([k,v])=>k+" = "+v).join("\n"))+`\n${pairs.length} cookie(s). Parsed locally — nothing is sent anywhere.`});
reg("user-agent-parser",()=>{const ua=T();if(!ua.trim())return"Paste a user agent string.";
  const browser=/Edg\//.test(ua)?"Microsoft Edge":/OPR\//.test(ua)?"Opera":/Chrome\//.test(ua)?"Chrome":
    /Firefox\//.test(ua)?"Firefox":/Safari\//.test(ua)?"Safari":"Unknown browser";
  const os=/Windows/.test(ua)?"Windows":/Android/.test(ua)?"Android":/iPhone|iPad/.test(ua)?"iOS":
    /Mac OS/.test(ua)?"macOS":/Linux/.test(ua)?"Linux":"Unknown OS";
  const device=/iPad|Tablet/.test(ua)?"Tablet":/Mobile|Android|iPhone/.test(ua)?"Mobile":"Desktop";
  return lines([`<span class="big">${browser} on ${os} (${device})</span>`,`Best-effort detection from the string; user agents can be spoofed.`])});
const PORTS={21:"FTP",22:"SSH",23:"Telnet",25:"SMTP",53:"DNS",67:"DHCP server",68:"DHCP client",80:"HTTP",
 110:"POP3",123:"NTP",143:"IMAP",161:"SNMP",389:"LDAP",443:"HTTPS",445:"SMB",465:"SMTPS",587:"SMTP submission",
 636:"LDAPS",993:"IMAPS",995:"POP3S",1433:"Microsoft SQL Server",1521:"Oracle DB",2049:"NFS",3306:"MySQL",
 3389:"Remote Desktop (RDP)",5432:"PostgreSQL",5900:"VNC",6379:"Redis",8080:"HTTP alternate / proxy",
 8443:"HTTPS alternate",27017:"MongoDB"};
reg("port-number-lookup",()=>{const raw=val("input").trim().toLowerCase();if(!raw)return"Enter a port number or service name.";
  if(/^\d+$/.test(raw)){const p=parseInt(raw,10);
    return lines([`<span class="big">Port ${p}: ${PORTS[p]||"Not in the common list"}</span>`,
     p<1024?"Well-known port range (0-1023).":p<49152?"Registered port range (1024-49151).":"Dynamic/private port range (49152-65535)."])}
  const hits=Object.entries(PORTS).filter(([p,name])=>name.toLowerCase().includes(raw));
  return hits.length?lines([`<span class="big">${hits.map(([p,name])=>p+" ("+name+")").join(", ")}</span>`]):"No common service matched that name."});
const MIMES={html:"text/html",css:"text/css",js:"text/javascript",json:"application/json",xml:"application/xml",
 csv:"text/csv",txt:"text/plain",md:"text/markdown",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",
 gif:"image/gif",webp:"image/webp",svg:"image/svg+xml",ico:"image/x-icon",pdf:"application/pdf",
 zip:"application/zip",gz:"application/gzip",mp3:"audio/mpeg",wav:"audio/wav",mp4:"video/mp4",
 webm:"video/webm",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
 xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
 ppt:"application/vnd.ms-powerpoint",woff:"font/woff",woff2:"font/woff2",ttf:"font/ttf",wasm:"application/wasm"};
reg("mime-type-lookup",()=>{const raw=val("input").trim().toLowerCase().replace(/^\./,"");if(!raw)return"Enter an extension or MIME type.";
  if(MIMES[raw])return `<span class="big">.${esc(raw)} → ${MIMES[raw]}</span>`;
  const hits=Object.entries(MIMES).filter(([ext,m])=>m===raw||m.includes(raw));
  return hits.length?lines([`<span class="big">${hits.map(([ext,m])=>"."+ext+" → "+m).join("<br>")}</span>`]):
    "Not in the common list — check the IANA media types registry for the full list."});
reg("regex-replace-tool",()=>{const pattern=val("pattern");if(!pattern)return"Enter a regex pattern.";
  try{const flags=val("flags"),re=new RegExp(pattern,flags);
    const countRe=new RegExp(pattern,flags.includes("g")?flags:flags+"g");
    const matches=(T().match(countRe)||[]).length;
    const shown=flags.includes("g")?matches:Math.min(1,matches);
    return outText(T().replace(re,val("replace")))+`\n${shown} match(es) replaced.`}
  catch(e){return"Invalid regular expression: "+esc(e.message)}});
reg("css-unit-converter",()=>{const v=num("value"),from=val("from"),root=num("root")||16;
  if(isNaN(v))return"Enter a value.";
  const toPx={px:1,em:root,rem:root,pt:96/72,pc:16,in:96,cm:96/2.54,mm:96/25.4};
  const px=v*toPx[from];
  const rows=Object.entries(toPx).map(([u,f])=>`${u}: ${fmt(px/f,4)}${u}`).join(" · ");
  return lines([`<span class="big">${fmt(v,4)}${from} = ${fmt(px,2)}px</span>`,rows,
   `em/rem use root font size ${fmt(root,0)}px; print units use 96px per inch.`])});
reg("print-size-dpi-calculator",()=>{const w=num("width"),h=num("height"),dpi=num("dpi")||300;
  if(!(w>0&&h>0&&dpi>0))return"Enter pixel dimensions and DPI.";
  return lines([`<span class="big">Print size: ${fmt(w/dpi,2)} × ${fmt(h/dpi,2)} inches</span>`,
   `${fmt(w/dpi*2.54,1)} × ${fmt(h/dpi*2.54,1)} cm at ${fmt(dpi,0)} DPI.`,
   `For a 4×6 inch print at ${fmt(dpi,0)} DPI you need ${fmt(4*dpi,0)} × ${fmt(6*dpi,0)} px.`])});
reg("uptime-downtime-calculator",()=>{const u=num("uptime");
  if(!(u>0&&u<=100))return"Enter uptime % (e.g. 99.9).";
  const down=(100-u)/100,fmtDur=min=>min<1?fmt(min*60,1)+" seconds":min<60?fmt(min,1)+" minutes":
    min<1440?fmt(min/60,2)+" hours":fmt(min/1440,2)+" days";
  return lines([`<span class="big">${fmt(u,3)}% uptime allows ${fmtDur(down*30*1440)} downtime per 30-day month</span>`,
   `Per day: ${fmtDur(down*1440)} · Per week: ${fmtDur(down*7*1440)} · Per year: ${fmtDur(down*365*1440)}.`])});
reg("bandwidth-usage-calculator",()=>{const s=num("speed"),h=num("hours")||24,d=num("days")||30;
  if(!(s>0))return"Enter speed in Mbps.";
  const gb=s/8*3600*h*d/1000;
  const cap=num("cap");
  return lines([`<span class="big">Data transferred: ${fmt(gb,1)} GB</span>`,
   `At a sustained ${fmt(s,1)} Mbps for ${fmt(h,1)} h/day over ${fmt(d,0)} days (${fmt(gb/1000,3)} TB). Real usage is usually far below line speed.`,
   cap>0?`A ${fmt(cap,0)} GB cap allows an average of ${fmt(cap*8000/(h*d*3600),2)} Mbps over that period; at full speed it would be used in about ${fmt(cap/(gb/d),1)} day(s).`:""])});

function mapChars(t,upper,lower,digit){return [...t].map(ch=>{
  if(ch>="A"&&ch<="Z"&&upper)return String.fromCodePoint(upper+ch.charCodeAt(0)-65);
  if(ch>="a"&&ch<="z"&&lower)return String.fromCodePoint(lower+ch.charCodeAt(0)-97);
  if(ch>="0"&&ch<="9"&&digit)return String.fromCodePoint(digit+ch.charCodeAt(0)-48);
  return ch}).join("")}
reg("bold-text-generator",()=>outText(mapChars(T(),0x1D400,0x1D41A,0x1D7CE)));
reg("italic-text-generator",()=>outText(mapChars(T().replace(/h/g,"ℎ"),0x1D434,0x1D44E,null)));
reg("small-caps-text-generator",()=>{const map={a:"ᴀ",b:"ʙ",c:"ᴄ",d:"ᴅ",e:"ᴇ",f:"ꜰ",g:"ɢ",h:"ʜ",i:"ɪ",j:"ᴊ",k:"ᴋ",l:"ʟ",m:"ᴍ",n:"ɴ",o:"ᴏ",p:"ᴘ",q:"ꞯ",r:"ʀ",s:"ꜱ",t:"ᴛ",u:"ᴜ",v:"ᴠ",w:"ᴡ",x:"x",y:"ʏ",z:"ᴢ"};
  return outText([...T().toLowerCase()].map(ch=>map[ch]||ch).join(""))});
reg("bubble-text-generator",()=>outText([...T()].map(ch=>{
  if(ch>="A"&&ch<="Z")return String.fromCodePoint(0x24B6+ch.charCodeAt(0)-65);
  if(ch>="a"&&ch<="z")return String.fromCodePoint(0x24D0+ch.charCodeAt(0)-97);
  if(ch==="0")return "⓪";
  if(ch>="1"&&ch<="9")return String.fromCodePoint(0x2460+ch.charCodeAt(0)-49);
  return ch}).join("")));
reg("keyword-extractor-tool",()=>{const stop=new Set("the a an and or but if then else of at by for with about into through after over between out against during without before under around among is are was were be been being have has had do does did will would shall should can could may might must i you he she it we they this that these those my your his her its our their me him us them as to in on not no yes so too very just".split(" "));
  const freq={};(T().toLowerCase().match(/[a-z][a-z'-]{2,}/g)||[]).forEach(w=>{if(!stop.has(w))freq[w]=(freq[w]||0)+1});
  const top=Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,Math.max(1,num("count")||20));
  return top.length?outText(top.map(([w,n])=>w+" ("+n+")").join("\n")):"No keywords found — paste more text."});
reg("sentence-splitter-tool",()=>{const s=T().match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g)||[];
  const clean=s.map(x=>x.trim()).filter(Boolean);
  return outText(clean.map((x,i)=>(i+1)+". "+x).join("\n"))+`\n${clean.length} sentence(s).`});
reg("sort-words-alphabetically",()=>{let words=T().split(/\s+/).map(w=>w.trim()).filter(Boolean);
  if(val("unique")==="unique")words=[...new Set(words)];
  words.sort((a,b)=>a.toLowerCase().localeCompare(b.toLowerCase()));
  return outText(words.join("\n"))+`\n${words.length} word(s).`});
reg("remove-html-tags-tool",()=>{const doc=new DOMParser().parseFromString(T(),"text/html");
  return outText((doc.body.textContent||"").replace(/\n{3,}/g,"\n\n").trim())});
reg("strip-markdown-tool",()=>outText(T()
  .replace(/```[^\n]*\n?/g,"").replace(/`([^`]*)`/g,"$1")
  .replace(/!\[([^\]]*)\]\([^)]*\)/g,"$1").replace(/\[([^\]]*)\]\([^)]*\)/g,"$1")
  .replace(/^#{1,6}\s+/gm,"").replace(/(\*\*|__)(.*?)\1/g,"$2").replace(/(\*|_)(.*?)\1/g,"$2")
  .replace(/^>\s?/gm,"").replace(/^[-*+]\s+/gm,"").replace(/^\d+\.\s+/gm,"")
  .replace(/~~(.*?)~~/g,"$1").trim()));
reg("indent-text-tool",()=>{const n=Math.max(0,Math.round(num("spaces")||4)),pad=" ".repeat(n);
  if(val("mode")==="dedent")return outText(T().split("\n").map(l=>l.replace(new RegExp("^ {1,"+n+"}"),"")).join("\n"));
  return outText(T().split("\n").map(l=>l?pad+l:l).join("\n"))});
function hexRgb(s,fallback){const m=String(s).trim().replace(/^#/,"");
  if(!/^[0-9a-fA-F]{6}$/.test(m))return fallback;
  return[parseInt(m.slice(0,2),16),parseInt(m.slice(2,4),16),parseInt(m.slice(4,6),16)]}
IMG["image-duotone-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);const d=ctx.getImageData(0,0,c.width,c.height),px=d.data;
  const dark=hexRgb(val("dark"),[16,36,62]),light=hexRgb(val("light"),[242,193,78]);
  for(let i=0;i<px.length;i+=4){const lum=(0.2126*px[i]+0.7152*px[i+1]+0.0722*px[i+2])/255;
    for(let k=0;k<3;k++)px[i+k]=dark[k]+(light[k]-dark[k])*lum}
  ctx.putImageData(d,0,0);return"Duotone applied."});
IMG["image-solarize-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);const d=ctx.getImageData(0,0,c.width,c.height),px=d.data;
  const th=Math.min(255,Math.max(0,num("threshold")||128));
  for(let i=0;i<px.length;i+=4)for(let k=0;k<3;k++)if(px[i+k]>th)px[i+k]=255-px[i+k];
  ctx.putImageData(d,0,0);return`Solarized above threshold ${th}.`});
function convolve(img,c,ctx,kernel,divisor,offset){c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);const src=ctx.getImageData(0,0,c.width,c.height);
  const out=ctx.createImageData(c.width,c.height),sp=src.data,op=out.data,W=c.width,H=c.height;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let r=0,g=0,b=0;
    for(let ky=-1;ky<=1;ky++)for(let kx=-1;kx<=1;kx++){
      const xx=Math.min(W-1,Math.max(0,x+kx)),yy=Math.min(H-1,Math.max(0,y+ky));
      const idx=(yy*W+xx)*4,weight=kernel[(ky+1)*3+(kx+1)];
      r+=sp[idx]*weight;g+=sp[idx+1]*weight;b+=sp[idx+2]*weight}
    const o=(y*W+x)*4;
    op[o]=r/divisor+offset;op[o+1]=g/divisor+offset;op[o+2]=b/divisor+offset;op[o+3]=sp[o+3]}
  ctx.putImageData(out,0,0)}
IMG["image-emboss-tool"]=()=>imageTool((img,c,ctx)=>{
  convolve(img,c,ctx,[-2,-1,0,-1,1,1,0,1,2],1,128);return"Emboss effect applied."});
IMG["image-edge-detection-tool"]=()=>imageTool((img,c,ctx)=>{
  convolve(img,c,ctx,[-1,-1,-1,-1,8,-1,-1,-1,-1],1,0);return"Edges detected (Laplacian filter)."});
reg("basis-points-converter",()=>{const bps=num("bps"),pct=num("percent"),out=[];
  if(!isNaN(bps))out.push(`<span class="big">${fmt(bps,2)} bps = ${fmt(bps/100,4)}%</span>`,`Decimal: ${fmt(bps/10000,6)}`);
  if(!isNaN(pct))out.push(`${fmt(pct,4)}% = ${fmt(pct*100,2)} basis points`);
  return out.length?lines(out):"Enter basis points or percent."});
reg("proportion-solver",()=>{const a=num("a"),b=num("b"),c=num("c");
  if(isNaN(a)||a===0||isNaN(b)||isNaN(c))return"Enter a, b and c for a/b = c/x (a cannot be zero).";
  return lines([`<span class="big">x = ${fmt(b*c/a,4)}</span>`,`Check: ${fmt(a,4)}/${fmt(b,4)} = ${fmt(c,4)}/${fmt(b*c/a,4)} = ${fmt(a/b,4)}.`])});
reg("unit-rate-calculator",()=>{const a=num("amount"),q=num("qty"),a2=num("amount2"),q2=num("qty2");
  if(isNaN(a)||!(q>0))return"Enter total amount and quantity.";
  const r1=a/q;let cmp="";
  if(!isNaN(a2)&&q2>0){const r2=a2/q2;
    cmp=`Second offer: ${fmt(r2,4)} per unit — ${r1<r2?"first offer is cheaper per unit":r2<r1?"second offer is cheaper per unit":"both offers cost the same per unit"}.`}
  return lines([`<span class="big">Unit rate: ${fmt(r1,4)} per unit</span>`,cmp])});
reg("speed-distance-time-calculator",()=>{const d=num("distance"),s=num("speed"),t=num("time");
  const known=[!isNaN(d),!isNaN(s),!isNaN(t)].filter(Boolean).length;
  if(known<2)return"Enter any two of distance, speed and time (leave the third blank).";
  if(known===3)return lines([`<span class="big">${fmt(s,2)} km/h × ${fmt(t,2)} h = ${fmt(s*t,2)} km</span>`,
   Math.abs(s*t-d)<0.01?"Consistent with the distance entered.":`That differs from the ${fmt(d,2)} km entered — check the three values.`]);
  if(isNaN(d))return `<span class="big">Distance: ${fmt(s*t,2)} km</span>`;
  if(isNaN(s))return t?`<span class="big">Speed: ${fmt(d/t,2)} km/h</span>`:"Time cannot be zero.";
  return s?lines([`<span class="big">Time: ${fmt(d/s,2)} hours</span>`,`That is ${fmt(Math.floor(d/s),0)} h ${fmt(Math.round((d/s%1)*60),0)} min.`]):"Speed cannot be zero."});
reg("average-speed-calculator",()=>{const d1=num("d1"),s1=num("s1"),d2=num("d2"),s2=num("s2");
  if(!(d1>0&&s1>0&&d2>0&&s2>0))return"Enter both legs' distance and speed.";
  const avg=(d1+d2)/(d1/s1+d2/s2);
  return lines([`<span class="big">Average speed: ${fmt(avg,2)} km/h</span>`,
   `Total ${fmt(d1+d2,1)} km in ${fmt(d1/s1+d2/s2,2)} hours. (Not the simple mean of the two speeds.)`])});
reg("reverse-discount-calculator",()=>{const sale=num("sale"),d=num("discount");
  if(!(sale>=0)||!(d>=0&&d<100))return"Enter sale price and discount % (under 100).";
  const orig=sale/(1-d/100);
  return lines([`<span class="big">Original price: ${money(orig)}</span>`,`You saved ${money(orig-sale)} (${fmt(d,1)}% off).`])});
reg("dice-sum-probability-calculator",()=>{const sum=Math.round(num("sum"));
  if(!(sum>=2&&sum<=12))return"Enter a target sum between 2 and 12.";
  const combos=[];for(let a=1;a<=6;a++)for(let b=1;b<=6;b++)if(a+b===sum)combos.push(a+"+"+b);
  return lines([`<span class="big">P(sum = ${sum}) = ${combos.length}/36 = ${fmt(combos.length/36*100,2)}%</span>`,
   `Combinations: ${combos.join(", ")}.`])});
function bigIntInput(){const s=T().trim().replace(/,/g,"");return /^\d+$/.test(s)?BigInt(s):null}
reg("perfect-number-checker",()=>{const n=bigIntInput();
  if(n===null||n<1n)return"Enter a positive whole number.";
  if(n>1000000000000n)return"Please enter a number up to 1 trillion.";
  const numN=Number(n);let sum=0;const divs=[];
  for(let i=1;i*i<=numN;i++)if(numN%i===0){if(i<numN){sum+=i;divs.push(i)}
    const j=numN/i;if(j!==i&&j<numN){sum+=j;divs.push(j)}}
  const kind=sum===numN?"Perfect":sum>numN?"Abundant":"Deficient";
  return lines([`<span class="big">${fmt(numN,0)} is ${kind.toLowerCase()}</span>`,
   `Proper divisors sum to ${fmt(sum,0)}${divs.length<=20?" ("+divs.sort((a,b)=>a-b).join(" + ")+")":""}.`])});
reg("armstrong-number-checker",()=>{const n=bigIntInput();
  if(n===null)return"Enter a whole number.";
  const digits=n.toString().split("").map(Number),power=digits.length;
  const sum=digits.reduce((s,d)=>s+BigInt(d)**BigInt(power),0n);
  return lines([`<span class="big">${n.toString()} is ${sum===n?"an Armstrong number":"not an Armstrong number"}</span>`,
   digits.map(d=>d+"^"+power).join(" + ")+" = "+sum.toString()+"."])});
reg("digital-root-calculator",()=>{const n=bigIntInput();
  if(n===null)return"Enter a whole number.";
  let s=n.toString(),steps=[s];
  while(s.length>1){s=String(s.split("").reduce((a,d)=>a+Number(d),0));steps.push(s)}
  return lines([`<span class="big">Digital root: ${s}</span>`,`Steps: ${steps.join(" → ")}.`])});
reg("decimal-hours-converter",()=>{const dec=num("decimal"),h=num("hours"),m=num("minutes")||0,sec=num("seconds")||0,out=[];
  if(!isNaN(dec)){const totalSec=Math.round(dec*3600),hh=Math.floor(totalSec/3600),mm=Math.floor(totalSec%3600/60),ss=totalSec%60;
    out.push(`<span class="big">${fmt(dec,4)} hours = ${hh} h ${mm} min ${ss} sec</span>`)}
  if(!isNaN(h))out.push(`${fmt(h,0)} h ${fmt(m,0)} min ${fmt(sec,0)} sec = ${fmt(h+m/60+sec/3600,4)} decimal hours`);
  return out.length?lines(out):"Enter decimal hours, or hours, minutes and seconds."});

/* ---------- batch 10 (17 Dec 2026): distinct international tools ---------- */
reg("cash-conversion-cycle-calculator",()=>{const dio=num("dio"),dso=num("dso"),dpo=num("dpo");
  if(isNaN(dio)||isNaN(dso)||isNaN(dpo))return"Enter DIO, DSO and DPO in days.";
  const ccc=dio+dso-dpo;
  return lines([`<span class="big">Cash conversion cycle: ${fmt(ccc,1)} days</span>`,
   `${fmt(dio,1)} (inventory) + ${fmt(dso,1)} (receivables) − ${fmt(dpo,1)} (payables).`,
   ccc<0?"Negative: suppliers fund operations before customers pay — common in retail.":"Shorter is generally better: cash is tied up for fewer days."])});
reg("operating-margin-calculator",()=>{const oi=num("opinc"),rev=num("revenue");
  if(isNaN(oi)||!(rev!==0))return"Enter operating income and revenue.";
  return lines([`<span class="big">Operating margin: ${fmt(oi/rev*100,2)}%</span>`,
   `Operating profit of ${money(oi)} on revenue of ${money(rev)}.`])});
reg("return-on-invested-capital-calculator",()=>{const n=num("nopat"),cap=num("capital");
  if(isNaN(n)||!(cap!==0))return"Enter NOPAT and invested capital.";
  return lines([`<span class="big">ROIC: ${fmt(n/cap*100,2)}%</span>`,
   `Compare with the cost of capital (WACC): ROIC above WACC generally creates value.`])});
reg("debt-service-coverage-ratio-calculator",()=>{const noi=num("noi"),debt=num("debt");
  if(isNaN(noi)||!(debt>0))return"Enter net operating income and yearly debt service.";
  const r=noi/debt;
  return lines([`<span class="big">DSCR: ${fmt(r,2)}×</span>`,
   r>=1.25?"At or above 1.25× — the level many lenders require.":r>=1?"Above 1.00× but below the 1.25× many lenders require.":"Below 1.00× — income does not cover debt payments."])});
reg("interest-coverage-ratio-calculator",()=>{const ebit=num("ebit"),i=num("interest");
  if(isNaN(ebit)||!(i>0))return"Enter EBIT and interest expense.";
  return lines([`<span class="big">Interest coverage: ${fmt(ebit/i,2)}×</span>`,
   `EBIT covers interest expense ${fmt(ebit/i,2)} times over.`])});
reg("price-to-book-ratio-calculator",()=>{const p=num("price"),bv=num("bvps");
  if(isNaN(p)||!(bv!==0))return"Enter share price and book value per share.";
  return lines([`<span class="big">Price-to-book ratio: ${fmt(p/bv,2)}</span>`,
   bv<0?"Negative book value — the ratio is not meaningful in the usual way.":"Below 1 can mean the market values the company under its net assets; check why before judging."])});
reg("enterprise-value-calculator",()=>{const mc=num("mktcap"),debt=num("debt"),cash=num("cash");
  if(isNaN(mc)||isNaN(debt)||isNaN(cash))return"Enter market cap, total debt and cash.";
  return lines([`<span class="big">Enterprise value: ${money(mc+debt-cash)}</span>`,
   `Market cap ${money(mc)} + debt ${money(debt)} − cash ${money(cash)}.`])});
reg("free-cash-flow-calculator",()=>{const ocf=num("ocf"),capex=num("capex"),rev=num("revenue");
  if(isNaN(ocf)||isNaN(capex))return"Enter operating cash flow and capex.";
  const fcf=ocf-capex;
  return lines([`<span class="big">Free cash flow: ${money(fcf)}</span>`,
   rev>0?`Free-cash-flow margin: ${fmt(fcf/rev*100,2)}% of revenue.`:""])});
reg("burn-rate-runway-calculator",()=>{const cash=num("cash"),exp=num("expenses"),rev=num("revenue")||0;
  if(isNaN(cash)||isNaN(exp))return"Enter cash in bank and monthly expenses.";
  const burn=exp-rev;
  if(burn<=0)return lines([`<span class="big">Net burn: ${money(burn)}/month</span>`,
   `Revenue covers expenses — runway is not limited by burn at current rates.`]);
  const months=cash/burn,until=new Date(Date.now()+months*30.44*864e5);
  return lines([`<span class="big">Runway: ${fmt(months,1)} months</span>`,
   `Net burn ${money(burn)}/month (expenses ${money(exp)} − revenue ${money(rev)}). Cash lasts until about ${until.toDateString()} if nothing changes.`])});
reg("safety-stock-calculator",()=>{const avg=num("avgdaily"),sigma=num("sigma"),lead=num("lead"),z=parseFloat(val("service"));
  if(!(avg>=0&&sigma>=0&&lead>0))return"Enter average daily demand, its standard deviation and lead time.";
  const ss=z*sigma*Math.sqrt(lead);
  return lines([`<span class="big">Safety stock: ${fmt(Math.ceil(ss),0)} units</span>`,
   `Reorder point: ${fmt(Math.ceil(avg*lead+ss),0)} units (lead-time demand ${fmt(avg*lead,0)} + safety stock).`,
   `Assumes daily demand is roughly normally distributed and lead time is steady.`])});
reg("depreciation-calculator",()=>{const cost=num("cost"),salvage=num("salvage")||0,life=Math.round(num("life")),method=val("method");
  if(!(cost>0&&life>0)||salvage<0||salvage>=cost)return"Enter cost, salvage value (below cost) and useful life.";
  const rows=[];let book=cost;
  for(let y=1;y<=life;y++){let dep;
    if(method==="straight")dep=(cost-salvage)/life;
    else dep=Math.min(book-salvage,book*2/life);
    if(y===life)dep=book-salvage;
    book-=dep;rows.push(`Year ${y}: depreciation ${money(dep)}, book value ${money(book)}`)}
  return outText(rows.join("\n"))+`\n${method==="straight"?"Straight-line":"Double-declining balance"} over ${life} years. Tax depreciation rules vary by country — estimate only.`});
reg("house-flip-calculator",()=>{const arv=num("arv"),repairs=num("repairs"),price=num("price");
  if(!(arv>0)||isNaN(repairs))return"Enter after-repair value and repair costs.";
  const maxOffer=arv*0.7-repairs;
  return lines([`<span class="big">Maximum offer (70% rule): ${money(maxOffer)}</span>`,
   price>0?`At a purchase price of ${money(price)}: gross profit before financing, holding and selling costs ≈ ${money(arv-price-repairs)}.`:"",
   `Estimate only — financing, holding, taxes and selling costs reduce real profit.`])});
reg("forex-pip-value-calculator",()=>{const mode=val("mode"),lots=num("lots"),rate=num("rate");
  if(!(lots>0&&rate>0))return"Enter position size in units and the exchange rate.";
  const pip=mode==="jpy"?0.01:0.0001;
  const inQuote=lots*pip;
  const usd=mode==="usdquote"?inQuote:inQuote/rate;
  return lines([`<span class="big">One pip ≈ $${fmt(usd,2)}</span>`,
   `Position ${fmt(lots,0)} units, pip size ${pip}. A 50-pip move ≈ $${fmt(usd*50,2)} before spreads and fees.`])});
reg("gold-price-per-gram-calculator",()=>{const ounce=num("ounce"),karat=num("karat")||24;
  if(!(ounce>0&&karat>0&&karat<=24))return"Enter gold price per troy ounce and karat (up to 24).";
  const perGramPure=ounce/31.1034768,perGram=perGramPure*karat/24;
  return lines([`<span class="big">${fmt(karat,0)}K gold: ${money(perGram)} per gram</span>`,
   `Pure (24K) gold: ${money(perGramPure)} per gram. Per tola (11.66 g) at ${fmt(karat,0)}K: ${money(perGram*11.6638038)}.`,
   `Melt value only — jewellery prices add making charges and taxes.`])});
reg("wilks-score-calculator",()=>{const sex=val("sex"),bw=num("bw"),total=num("total");
  if(!(bw>0&&total>0))return"Enter bodyweight and total lifted in kg.";
  const c=sex==="male"?[-216.0475144,16.2606339,-0.002388645,-0.00113732,7.01863e-6,-1.291e-8]
    :[594.31747775582,-27.23842536447,0.82112226871,-0.00930733913,0.00004731582,-0.00000009054];
  const denom=c[0]+c[1]*bw+c[2]*bw**2+c[3]*bw**3+c[4]*bw**4+c[5]*bw**5;
  if(!(denom>0))return"Bodyweight is outside the range the Wilks formula covers.";
  return lines([`<span class="big">Wilks score: ${fmt(total*500/denom,1)}</span>`,
   `Coefficient ${fmt(500/denom,4)} at ${fmt(bw,1)} kg bodyweight. Rough guide: 300+ is competitive, 400+ is elite at most levels.`])});
reg("swimming-pace-calculator",()=>{const d=num("distance"),t=(num("minutes")||0)*60+(num("seconds")||0),
  pool=num("pool")||25,strokes=num("strokes");
  if(!(d>0&&t>0))return"Enter distance and time.";
  const pace100=t/d*100,pm=Math.floor(pace100/60),ps=Math.round(pace100%60);
  let swolf="";
  if(strokes>0&&pool>0){const perLength=t/(d/pool);swolf=`SWOLF: ${fmt(Math.round(perLength+strokes),0)} (${fmt(perLength,1)} s + ${fmt(strokes,0)} strokes per ${fmt(pool,0)} m length). Lower is more efficient.`}
  return lines([`<span class="big">Pace: ${pm}:${String(ps).padStart(2,"0")} per 100 m</span>`,
   `Speed: ${fmt(d/t*3.6,2)} km/h over ${fmt(d,0)} m.`,swolf])});
reg("contact-lens-vertex-calculator",()=>{const p=num("power"),vertex=(num("vertex")||12)/1000;
  if(isNaN(p))return"Enter the spectacle prescription power in diopters.";
  const fc=p/(1-vertex*p);
  return lines([`<span class="big">Contact lens power ≈ ${fc>=0?"+":""}${fmt(fc,2)} D</span>`,
   `From spectacle power ${p>=0?"+":""}${fmt(p,2)} D at ${fmt(vertex*1000,0)} mm vertex distance.`,
   `Lenses come in 0.25 D steps and fitting needs an eye exam — confirm with your optician.`])});
reg("testosterone-unit-converter",()=>{const ngdl=num("ngdl"),nmol=num("nmol"),out=[];
  if(!isNaN(ngdl))out.push(`<span class="big">${fmt(ngdl,0)} ng/dL = ${fmt(ngdl*0.0347,2)} nmol/L</span>`,`= ${fmt(ngdl/100,2)} ng/mL`);
  if(!isNaN(nmol))out.push(`${fmt(nmol,2)} nmol/L = ${fmt(nmol/0.0347,0)} ng/dL`);
  return out.length?lines([...out,`Reference ranges vary by lab, age and assay — discuss results with your doctor.`]):
    "Enter testosterone in ng/dL or nmol/L."});
reg("creatinine-unit-converter",()=>{const mgdl=num("mgdl"),umol=num("umol"),out=[];
  if(!isNaN(mgdl))out.push(`<span class="big">${fmt(mgdl,2)} mg/dL = ${fmt(mgdl*88.4,0)} µmol/L</span>`);
  if(!isNaN(umol))out.push(`${fmt(umol,0)} µmol/L = ${fmt(umol/88.4,2)} mg/dL`);
  return out.length?lines([...out,`Reference ranges vary by lab — discuss results with your doctor.`]):
    "Enter creatinine in mg/dL or µmol/L."});
reg("bilirubin-unit-converter",()=>{const mgdl=num("mgdl"),umol=num("umol"),out=[];
  if(!isNaN(mgdl))out.push(`<span class="big">${fmt(mgdl,2)} mg/dL = ${fmt(mgdl*17.1,1)} µmol/L</span>`);
  if(!isNaN(umol))out.push(`${fmt(umol,1)} µmol/L = ${fmt(umol/17.1,2)} mg/dL`);
  return out.length?lines([...out,`Reference ranges vary by lab — discuss results with your doctor.`]):
    "Enter bilirubin in mg/dL or µmol/L."});
reg("burn-area-calculator",()=>{const parts=[["head",9],["front",18],["back",18],["arm1",9],["arm2",9],["leg1",18],["leg2",18],["perineum",1]];
  const tbsa=parts.reduce((s,[id,pct])=>s+parseFloat(val(id))*pct,0);
  return lines([`<span class="big">Estimated burn area: ${fmt(tbsa,1)}% of body surface</span>`,
   tbsa>=10?"Burns over about 10% of body surface generally need urgent hospital assessment.":"Even small burns can be serious on the face, hands, joints or genitals.",
   `Adult rule-of-nines estimate only. For emergencies call your local emergency number.`])});
reg("parkland-formula-calculator",()=>{const w=num("weight"),tbsa=num("tbsa");
  if(!(w>0&&tbsa>0&&tbsa<=100))return"Enter body weight and burn size %.";
  const total=4*w*tbsa;
  return lines([`<span class="big">24-hour fluids ≈ ${fmt(total,0)} ml</span>`,
   `First 8 hours (from time of burn): ${fmt(total/2,0)} ml ≈ ${fmt(total/2/8,0)} ml/hour.`,
   `Next 16 hours: ${fmt(total/2,0)} ml ≈ ${fmt(total/2/16,0)} ml/hour.`,
   `Hospital estimate only — actual fluids are titrated to urine output and clinical response.`])});
reg("maintenance-fluids-calculator",()=>{const w=num("weight");
  if(!(w>0))return"Enter body weight in kg.";
  const rate=Math.min(w,10)*4+Math.min(Math.max(w-10,0),10)*2+Math.max(w-20,0)*1;
  return lines([`<span class="big">Maintenance rate: ${fmt(rate,0)} ml/hour</span>`,
   `About ${fmt(rate*24,0)} ml per day by the 4-2-1 (Holliday-Segar) rule. Clinical estimate only — confirm with local protocol.`])});
reg("drug-dose-calculator",()=>{const w=num("weight"),perkg=num("perkg"),perday=num("perday")||1,conc=num("conc");
  if(!(w>0&&perkg>0))return"Enter body weight and dose in mg per kg.";
  const dose=w*perkg;
  return lines([`<span class="big">Dose: ${fmt(dose,2)} mg per dose</span>`,
   conc>0?`Volume: ${fmt(dose/conc,2)} ml per dose at ${fmt(conc,2)} mg/ml.`:"",
   `Daily total at ${fmt(perday,0)} dose(s): ${fmt(dose*perday,2)} mg/day.`,
   `Always verify against the prescription, product label and maximum dose.`])});
reg("oxygen-tank-duration-calculator",()=>{const factor=parseFloat(val("size")),psi=num("psi"),flow=num("flow");
  if(!(psi>200&&flow>0))return"Enter cylinder pressure (above 200 psi) and flow rate.";
  const minutes=(psi-200)*factor/flow;
  return lines([`<span class="big">About ${fmt(minutes,0)} minutes (${fmt(minutes/60,1)} hours) of oxygen</span>`,
   `Leaves a 200 psi safety reserve. Approximate — check your cylinder markings and gauge.`])});
reg("qtc-interval-calculator",()=>{const qt=num("qt"),hr=num("hr");
  if(!(qt>0&&hr>0))return"Enter QT interval in ms and heart rate in bpm.";
  const rr=60/hr,bazett=qt/Math.sqrt(rr),frid=qt/Math.cbrt(rr);
  return lines([`<span class="big">QTc (Bazett): ${fmt(bazett,0)} ms</span>`,
   `QTc (Fridericia): ${fmt(frid,0)} ms. RR interval ${fmt(rr*1000,0)} ms.`,
   `QTc above about 450 ms (men) or 470 ms (women) is generally considered prolonged — discuss ECG findings with your doctor.`])});
reg("rafter-length-calculator",()=>{const span=num("span"),rise=num("rise"),overhang=num("overhang")||0;
  if(!(span>0)||isNaN(rise))return"Enter building span and roof pitch (rise per 12).";
  const run=span/2+overhang,rafter=run*Math.sqrt(1+(rise/12)**2),angle=Math.atan(rise/12)*180/Math.PI;
  return lines([`<span class="big">Rafter length: ${fmt(rafter,2)} ft (${fmt(Math.floor(rafter),0)} ft ${fmt((rafter%1)*12,1)} in)</span>`,
   `Roof angle ${fmt(angle,1)}°, horizontal run ${fmt(run,2)} ft. Add extra for ridge-board deduction and birdsmouth cuts.`])});
reg("baluster-calculator",()=>{const length=num("length"),width=num("width"),gap=num("gap")||4;
  if(!(length>0&&width>0&&gap>0))return"Enter rail length, baluster width and maximum gap in inches.";
  const n=Math.max(0,Math.ceil((length-gap)/(width+gap)));
  const actualGap=(length-n*width)/(n+1);
  return lines([`<span class="big">${fmt(n,0)} balusters needed</span>`,
   `Actual gap between balusters: ${fmt(actualGap,2)} inches. Centre-to-centre spacing: ${fmt(width+actualGap,2)} inches.`,
   `Check your local building code for maximum permitted gap.`])});
reg("miter-angle-calculator",()=>{const sides=Math.round(num("sides"));
  if(!(sides>=3))return"Enter the number of sides (3 or more).";
  const interior=(sides-2)*180/sides;
  return lines([`<span class="big">Miter cut angle: ${fmt(180/sides,2)}°</span>`,
   `Interior corner angle: ${fmt(interior,2)}°. Set the miter saw to ${fmt(180/sides,2)}° from square for each piece.`])});
reg("epoxy-resin-ratio-calculator",()=>{const total=num("total"),a=num("a"),b=num("b");
  if(!(total>0&&a>0&&b>0))return"Enter total volume and the A:B mix ratio.";
  return lines([`<span class="big">Part A (resin): ${fmt(total*a/(a+b),1)} ml · Part B (hardener): ${fmt(total*b/(a+b),1)} ml</span>`,
   `For ${fmt(total,0)} ml total at ${fmt(a,1)}:${fmt(b,1)}. If your product mixes by weight, weigh instead — densities differ.`])});
reg("candle-fragrance-load-calculator",()=>{const wax=num("wax"),load=num("load");
  if(!(wax>0&&load>=0))return"Enter wax weight and fragrance load %.";
  const fragrance=wax*load/100;
  return lines([`<span class="big">Fragrance oil: ${fmt(fragrance,1)} g</span>`,
   `Total candle weight: ${fmt(wax+fragrance,1)} g at ${fmt(load,1)}% load. Stay within your wax supplier's maximum load.`])});
reg("coffee-brew-ratio-calculator",()=>{const water=num("water"),coffee=num("coffee"),ratio=num("ratio")||16,out=[];
  if(water>0)out.push(`<span class="big">${fmt(water,0)} ml water needs ${fmt(water/ratio,1)} g coffee</span>`,
   `About ${fmt(water/ratio/6,1)} tablespoons (rough — weighing is more accurate).`);
  if(coffee>0)out.push(`${fmt(coffee,1)} g coffee needs ${fmt(coffee*ratio,0)} ml water.`);
  return out.length?lines([...out,`Ratio 1:${fmt(ratio,0)} — try 1:15 stronger, 1:17 milder.`]):
    "Enter water in ml or coffee in grams."});
reg("bakers-percentage-calculator",()=>{const flour=num("flour"),hydration=num("hydration"),salt=num("salt"),yeast=num("yeast");
  if(!(flour>0))return"Enter flour weight in grams.";
  const water=flour*hydration/100,s=flour*salt/100,y=flour*yeast/100;
  return lines([`<span class="big">Water: ${fmt(water,0)} g · Salt: ${fmt(s,1)} g · Yeast: ${fmt(y,1)} g</span>`,
   `Total dough: ${fmt(flour+water+s+y,0)} g at ${fmt(hydration,0)}% hydration.`])});
reg("pizza-dough-calculator",()=>{const count=num("count"),ball=num("ball"),hydration=num("hydration"),
  salt=num("salt"),yeast=num("yeast");
  if(!(count>0&&ball>0))return"Enter number of dough balls and weight per ball.";
  const total=count*ball,flour=total/(1+(hydration+salt+yeast)/100);
  return lines([`<span class="big">Flour: ${fmt(flour,0)} g · Water: ${fmt(flour*hydration/100,0)} g</span>`,
   `Salt: ${fmt(flour*salt/100,1)} g · Yeast: ${fmt(flour*yeast/100,1)} g. Total dough ${fmt(total,0)} g for ${fmt(count,0)} × ${fmt(ball,0)} g balls.`])});
reg("cake-pan-conversion-calculator",()=>{const from=num("from"),to=num("to");
  if(!(from>0&&to>0))return"Enter both pan diameters in inches.";
  const areaFrom=Math.PI*(from/2)**2,areaTo=Math.PI*(to/2)**2,scale=areaTo/areaFrom;
  return lines([`<span class="big">Scale recipe by ${fmt(scale,2)}×</span>`,
   `${fmt(from,1)}-inch pan area ${fmt(areaFrom,1)} sq in → ${fmt(to,1)}-inch pan ${fmt(areaTo,1)} sq in.`,
   scale>1?"With the same batter the cake will be thinner and bake faster — check early.":
   "With the same batter the cake will be deeper and need longer — check the centre with a skewer."])});
reg("homebrew-abv-calculator",()=>{const og=num("og"),fg=num("fg");
  if(!(og>1&&fg>=0.99&&fg<og))return"Enter original and final gravity, e.g. 1.050 and 1.010.";
  const abv=(og-fg)*131.25,attenuation=(og-fg)/(og-1)*100;
  const plato=sg=>-616.868+1111.14*sg-630.272*sg**2+135.997*sg**3;
  return lines([`<span class="big">ABV ≈ ${fmt(abv,2)}%</span>`,
   `Apparent attenuation: ${fmt(attenuation,1)}%. Original extract ≈ ${fmt(plato(og),1)} °Plato.`,
   `Standard homebrew estimate — hydrometer temperature correction not included.`])});
reg("ec-to-ppm-converter",()=>{const ec=num("ec"),ppm=num("ppm"),scale=parseFloat(val("scale")),out=[];
  if(!isNaN(ec))out.push(`<span class="big">${fmt(ec,2)} mS/cm = ${fmt(ec*scale,0)} PPM (${fmt(scale,0)} scale)</span>`,
   `= ${fmt(ec*1000,0)} µS/cm. On the other scale: ${fmt(ec*(scale===500?700:500),0)} PPM.`);
  if(!isNaN(ppm))out.push(`${fmt(ppm,0)} PPM = ${fmt(ppm/scale,2)} mS/cm (${fmt(scale,0)} scale).`);
  return out.length?lines(out):"Enter EC in mS/cm or PPM."});
reg("bleach-dilution-calculator",()=>{const target=num("target"),volume=num("volume"),strength=num("strength")||5;
  if(!(target>0&&volume>0&&strength>0))return"Enter target ppm, total volume and bleach strength %.";
  const stockPpm=strength*10000,bleachMl=target*volume/stockPpm*1000;
  if(bleachMl>volume*1000)return"Target is stronger than the bleach itself — lower the target ppm.";
  return lines([`<span class="big">Add ${fmt(bleachMl,1)} ml bleach, then water to ${fmt(volume,2)} litres</span>`,
   `For about ${fmt(target,0)} ppm available chlorine from ${fmt(strength,1)}% bleach.`,
   `Never mix bleach with acids or ammonia. Follow the product safety label and local guidance.`])});
reg("toefl-score-calculator",()=>{const s=[num("reading"),num("listening"),num("speaking"),num("writing")];
  if(s.some(x=>isNaN(x)||x<0||x>30))return"Enter all four section scores (0-30).";
  const total=s.reduce((a,b)=>a+b,0);
  return lines([`<span class="big">TOEFL total: ${fmt(total,0)} / 120</span>`,
   total>=100?"100+ is a strong score for most universities.":total>=80?"80-99 meets many university requirements — check your target schools.":"Check the minimum scores of your target schools; section minimums often apply too."])});
reg("gre-score-calculator",()=>{const v=num("verbal"),q=num("quant");
  if(!(v>=130&&v<=170&&q>=130&&q<=170))return"Enter Verbal and Quant scores (130-170 each).";
  return lines([`<span class="big">GRE total: ${fmt(v+q,0)} / 340</span>`,
   `Verbal ${fmt(v,0)} + Quant ${fmt(q,0)}. Analytical Writing (0-6) is reported separately.`])});
reg("mcat-score-calculator",()=>{const s=[num("chem"),num("cars"),num("bio"),num("psych")];
  if(s.some(x=>isNaN(x)||x<118||x>132))return"Enter all four section scores (118-132).";
  const total=s.reduce((a,b)=>a+b,0);
  return lines([`<span class="big">MCAT total: ${fmt(total,0)} / 528</span>`,
   `Section average ${fmt(total/4,1)}. 500 is the midpoint of the scale; competitive scores vary by school.`])});
reg("ib-diploma-points-calculator",()=>{const grades=T().split(/[,\s]+/).filter(Boolean).map(Number),core=num("core")||0;
  if(grades.length!==6||grades.some(g=>isNaN(g)||g<1||g>7))return"Enter six subject grades (1-7), comma separated.";
  if(core<0||core>3)return"Core points must be 0-3.";
  const total=grades.reduce((a,b)=>a+b,0)+core;
  return lines([`<span class="big">IB total: ${fmt(total,0)} / 45 points</span>`,
   `Subjects ${fmt(grades.reduce((a,b)=>a+b,0),0)} + core ${fmt(core,0)}. The diploma normally needs 24+ points plus other conditions (no grade 1, CAS, EE/TOK requirements).`])});
reg("ucas-tariff-points-calculator",()=>{const tokens=T().toUpperCase().replace(/,/g," ").split(/\s+/).filter(Boolean);
  const table={"A*":56,"A":48,"B":40,"C":32,"D":24,"E":16};
  if(!tokens.length||tokens.some(t=>!(t in table)))return"Enter grades like: A* A B";
  const factor=val("level")==="as"?0.5:1;
  const total=tokens.reduce((s,t)=>s+table[t]*factor,0);
  return lines([`<span class="big">UCAS tariff: ${fmt(total,0)} points</span>`,
   tokens.map(t=>`${t} = ${fmt(table[t]*factor,0)}`).join(" · ")+". Tariff values for A-levels; other qualifications differ."])});
reg("gpa-target-calculator",()=>{const current=num("current"),done=num("done"),target=num("target"),
  next=num("next"),scale=num("scale")||4;
  if(isNaN(current)||!(done>=0&&next>0)||isNaN(target))return"Enter current GPA, credits done, target GPA and next-term credits.";
  const needed=(target*(done+next)-current*done)/next;
  return lines([`<span class="big">You need a ${fmt(needed,2)} GPA next term</span>`,
   needed>scale?`That is above the ${fmt(scale,1)} scale maximum — the target needs more terms or a lower goal.`:
   needed<0?"Your cumulative GPA stays above target even with a 0 next term.":"Achievable on your scale — good luck!"])});
function normCdf(z){const t=1/(1+0.2316419*Math.abs(z));
  const d=0.3989422804014327*Math.exp(-z*z/2);
  const p=d*t*(0.31938153+t*(-0.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
  return z>0?1-p:p}
reg("iq-percentile-calculator",()=>{const iq=num("iq"),mean=num("mean")||100,sd=num("sd")||15;
  if(isNaN(iq)||!(sd>0))return"Enter an IQ score.";
  const z=(iq-mean)/sd,pct=normCdf(z)*100;
  return lines([`<span class="big">IQ ${fmt(iq,0)} ≈ ${fmt(pct,1)}th percentile</span>`,
   `Z-score ${fmt(z,2)} (mean ${fmt(mean,0)}, SD ${fmt(sd,0)}). About ${fmt(100-pct,1)}% of people score higher on this scale.`])});
function parseXml(s){let i=0;const n=s.length;
  function parseNodes(endTag){const nodes=[];
    while(i<n){if(s.startsWith("<!--",i)){const e=s.indexOf("-->",i);i=e<0?n:e+3;continue}
      if(s.startsWith("<![CDATA[",i)){const e=s.indexOf("]]>",i);
        nodes.push({text:s.slice(i+9,e<0?n:e)});i=e<0?n:e+3;continue}
      if(s.startsWith("<?",i)){const e=s.indexOf("?>",i);i=e<0?n:e+2;continue}
      if(s.startsWith("<!",i)){const e=s.indexOf(">",i);i=e<0?n:e+1;continue}
      if(s.startsWith("</",i)){const e=s.indexOf(">",i);const tag=s.slice(i+2,e).trim();i=e+1;
        if(endTag&&tag===endTag)return nodes;throw new Error("Unexpected closing tag </"+tag+">")}
      if(s[i]==="<"){const e=s.indexOf(">",i);if(e<0)throw new Error("Unclosed tag");
        let inside=s.slice(i+1,e);const selfClose=inside.endsWith("/");if(selfClose)inside=inside.slice(0,-1);
        const m=inside.match(/^([^\s/>]+)([\s\S]*)$/);if(!m)throw new Error("Bad tag");
        const node={tag:m[1],attrs:{},children:[]};
        const attrRe=/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;let am;
        while((am=attrRe.exec(m[2])))node.attrs[am[1]]=am[2]!==undefined?am[2]:am[3];
        i=e+1;
        if(!selfClose)node.children=parseNodes(node.tag);
        nodes.push(node);continue}
      const e=s.indexOf("<",i);const text=s.slice(i,e<0?n:e);i=e<0?n:e;
      if(text.trim())nodes.push({text:decodeXmlEntities(text.trim())})}
    if(endTag)throw new Error("Missing closing tag </"+endTag+">");
    return nodes}
  return parseNodes(null)}
function decodeXmlEntities(s){return s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,(m,e)=>{
  if(e==="amp")return"&";if(e==="lt")return"<";if(e==="gt")return">";
  if(e==="quot")return'"';if(e==="apos")return"'";
  const code=e.startsWith("#x")?parseInt(e.slice(2),16):parseInt(e.slice(1),10);
  return String.fromCodePoint(code)})}
function xmlNodeToJson(node){if(node.text!==undefined)return node.text;
  const obj={};
  for(const[k,v]of Object.entries(node.attrs))obj["@"+k]=decodeXmlEntities(v);
  for(const child of node.children){const key=child.tag||"#text";const value=xmlNodeToJson(child);
    if(key in obj){if(!Array.isArray(obj[key]))obj[key]=[obj[key]];obj[key].push(value)}
    else obj[key]=value}
  const keys=Object.keys(obj);
  if(keys.length===1&&keys[0]==="#text")return obj["#text"];
  return obj}
reg("xml-to-json-converter",()=>{const s=T().trim();if(!s)return"Paste XML.";
  try{const nodes=parseXml(s);const roots=nodes.filter(x=>x.tag);
    if(!roots.length)return"No XML elements found.";
    const obj={};for(const r of roots)obj[r.tag]=xmlNodeToJson(r);
    return outText(JSON.stringify(obj,null,2))}
  catch(e){return"Could not parse XML: "+esc(e.message)}});
function yamlScalar(s){s=s.trim();
  if(s===""||s==="~"||s==="null")return null;
  if(s==="true")return true;if(s==="false")return false;
  if(/^".*"$/.test(s)){try{return JSON.parse(s)}catch(e){return s.slice(1,-1)}}
  if(/^'.*'$/.test(s))return s.slice(1,-1).replace(/''/g,"'");
  if(/^-?\d+$/.test(s))return parseInt(s,10);
  if(/^-?(\d+\.\d*|\.\d+)([eE][-+]?\d+)?$/.test(s))return parseFloat(s);
  if(s.startsWith("[")&&s.endsWith("]")){const inner=s.slice(1,-1).trim();
    return inner?inner.split(",").map(yamlScalar):[]}
  return s}
function parseYaml(text){const rawLines=text.split("\n")
    .map(l=>l.replace(/\t/g,"  ")).filter(l=>l.trim()&&!l.trim().startsWith("#")&&l.trim()!=="---");
  const lines=rawLines.map(l=>({indent:l.length-l.trimStart().length,content:l.trim()}));
  let pos=0;
  function parseBlock(indent){if(pos>=lines.length)return null;
    if(lines[pos].content.startsWith("- ")||lines[pos].content==="-"){
      const arr=[];
      while(pos<lines.length&&lines[pos].indent===indent&&
        (lines[pos].content.startsWith("- ")||lines[pos].content==="-")){
        const rest=lines[pos].content.slice(1).trim();
        if(rest.includes(": ")||rest.endsWith(":")){
          lines[pos]={indent:indent+2,content:rest};arr.push(parseBlock(indent+2))}
        else if(rest){arr.push(yamlScalar(rest));pos++}
        else{pos++;arr.push(pos<lines.length&&lines[pos].indent>indent?parseBlock(lines[pos].indent):null)}}
      return arr}
    const obj={};
    while(pos<lines.length&&lines[pos].indent===indent&&!lines[pos].content.startsWith("- ")){
      const m=lines[pos].content.match(/^([^:]+):\s*(.*)$/);
      if(!m)throw new Error("Cannot parse line: "+lines[pos].content);
      const key=m[1].trim().replace(/^["']|["']$/g,""),rest=m[2].trim();pos++;
      if(rest)obj[key]=yamlScalar(rest);
      else if(pos<lines.length&&lines[pos].indent>indent)obj[key]=parseBlock(lines[pos].indent);
      else if(pos<lines.length&&lines[pos].indent===indent&&lines[pos].content.startsWith("- "))
        obj[key]=parseBlock(indent);
      else obj[key]=null}
    return obj}
  if(!lines.length)return null;
  return parseBlock(lines[0].indent)}
reg("yaml-to-json-converter",()=>{const s=T().trim();if(!s)return"Paste YAML.";
  try{return outText(JSON.stringify(parseYaml(s),null,2))}
  catch(e){return"Could not parse YAML: "+esc(e.message)+" (simple maps, lists and scalars are supported)"}});
function cssSpecificity(sel){sel=sel.trim();
  sel=sel.replace(/:where\([^)]*\)/gi,"");
  let best=[0,0,0];
  const functional=/:(is|not|has|matches)\(([^)]*)\)/i;let m;
  while((m=functional.exec(sel))){
    const args=m[2].split(",").map(a=>cssSpecificity(a));
    const max=args.sort((x,y)=>y[0]-x[0]||y[1]-x[1]||y[2]-x[2])[0]||[0,0,0];
    best=[best[0]+max[0],best[1]+max[1],best[2]+max[2]];
    sel=sel.slice(0,m.index)+" "+sel.slice(m.index+m[0].length)}
  const noStrings=sel.replace(/"[^"]*"|'[^']*'/g,"");
  const ids=(noStrings.match(/#[\w-]+/g)||[]).length;
  const classes=(noStrings.match(/\.[\w-]+/g)||[]).length;
  const attrs=(noStrings.match(/\[[^\]]*\]/g)||[]).length;
  const pseudoElements=(noStrings.match(/::[\w-]+/g)||[]).length;
  const pseudoClasses=(noStrings.replace(/::[\w-]+/g,"").match(/:[\w-]+/g)||[]).length;
  const elements=(noStrings.replace(/#[\w-]+/g," ").replace(/\.[\w-]+/g," ")
    .replace(/\[[^\]]*\]/g," ").replace(/::?[\w-]+(\([^)]*\))?/g," ")
    .split(/[\s>+~,*]+/).filter(t=>/^[a-zA-Z][\w-]*$/.test(t))).length;
  return[best[0]+ids,best[1]+classes+attrs+pseudoClasses,best[2]+elements+pseudoElements]}
reg("css-specificity-calculator",()=>{const sel=T().trim();if(!sel)return"Enter a CSS selector.";
  const[a,b,c]=cssSpecificity(sel);
  return lines([`<span class="big">Specificity: ${a}-${b}-${c}</span>`,
   `${a} ID(s), ${b} class/attribute/pseudo-class(es), ${c} element/pseudo-element(s). Higher wins; compare left to right.`])});
reg("utm-builder-calculator",()=>{let base=val("base").trim();
  if(!base)return"Enter your website URL.";
  if(!/^https?:\/\//i.test(base))base="https://"+base;
  const params=[["utm_source",val("source")],["utm_medium",val("medium")],
    ["utm_campaign",val("campaign")],["utm_term",val("term")],["utm_content",val("content")]]
    .filter(([,v])=>v.trim());
  if(!params.length)return"Enter at least a source, medium or campaign.";
  const qs=params.map(([k,v])=>k+"="+encodeURIComponent(v.trim())).join("&");
  return outText(base+(base.includes("?")?"&":"?")+qs)});
reg("url-parameter-remover",()=>{const raw=T().trim();if(!raw)return"Paste a URL.";
  try{const url=new URL(raw);
    if(val("mode")==="all")url.search="";
    else{const drop=[...url.searchParams.keys()].filter(k=>
      /^utm_/i.test(k)||["fbclid","gclid","dclid","gclsrc","msclkid","mc_cid","mc_eid","igshid","_ga","yclid","twclid"].includes(k.toLowerCase()));
      drop.forEach(k=>url.searchParams.delete(k));
      return outText(url.toString())+`\nRemoved ${drop.length} tracking parameter(s)${drop.length?": "+drop.join(", "):""}.`}
    return outText(url.toString())+"\nRemoved all query parameters."}
  catch(e){return"That does not look like a valid URL (include https://)."}});
reg("csp-generator",()=>{const parts=[["default-src",val("def")],["script-src",val("script")],
  ["style-src",val("style")],["img-src",val("img")],["font-src",val("font")],["connect-src",val("connect")]]
  .filter(([,v])=>v.trim()).map(([k,v])=>k+" "+v.trim());
  const policy=parts.join("; ");
  return outText("Content-Security-Policy: "+policy+"\n\n<meta http-equiv=\"Content-Security-Policy\" content=\""+policy+"\">")+
   "\nTest with Content-Security-Policy-Report-Only first so you do not break your site."});
reg("dns-record-generator",()=>{const name=val("name").trim()||"@",type=val("type"),
  value=val("value").trim(),ttl=Math.round(num("ttl")||3600),priority=Math.round(num("priority")||10);
  if(!value)return"Enter the record value.";
  const needsDot=["CNAME","MX"].includes(type)&&!value.endsWith(".");
  const line=type==="MX"?`${name} ${ttl} IN MX ${priority} ${value}${needsDot?".":""}`:
    type==="TXT"?`${name} ${ttl} IN TXT "${value.replace(/"/g,'\\"')}"`:
    `${name} ${ttl} IN ${type} ${value}${needsDot?".":""}`;
  return outText(line)+`\n${type} record for "${name}" with TTL ${ttl} seconds (${fmt(ttl/60,0)} minutes). DNS changes can take up to the old TTL to spread.`});
reg("subnet-calculator",()=>{const ipStr=val("ip").trim(),prefix=Math.round(num("prefix"));
  const parts=ipStr.split(".").map(Number);
  if(parts.length!==4||parts.some(p=>isNaN(p)||p<0||p>255))return"Enter a valid IPv4 address like 192.168.1.10.";
  if(!(prefix>=0&&prefix<=32))return"Enter a CIDR prefix between 0 and 32.";
  const ip=((parts[0]<<24)|(parts[1]<<16)|(parts[2]<<8)|parts[3])>>>0;
  const mask=prefix===0?0:(0xFFFFFFFF<<(32-prefix))>>>0;
  const network=(ip&mask)>>>0,broadcast=(network|(~mask>>>0))>>>0;
  const toIp=n=>[24,16,8,0].map(s=>(n>>>s)&255).join(".");
  const total=Math.pow(2,32-prefix);
  const usable=prefix>=31?total:total-2;
  return lines([`<span class="big">${toIp(network)}/${prefix}</span>`,
   `Netmask: ${toIp(mask)} · Wildcard: ${toIp(~mask>>>0)}`,
   `Broadcast: ${toIp(broadcast)}`,
   prefix>=31?`Host addresses: ${fmt(total,0)} (${prefix===32?"single host route":"point-to-point /31, both addresses usable"}).`:
   `Usable hosts: ${fmt(usable,0)} (${toIp(network+1)} – ${toIp(broadcast-1)}). Total addresses: ${fmt(total,0)}.`])});
reg("mac-address-tool",()=>{let hex=val("input").replace(/[^0-9a-fA-F]/g,"").toUpperCase();
  let generated=false;
  if(!hex){generated=true;const bytes=[0x02];
    for(let i=0;i<5;i++)bytes.push(Math.floor(Math.random()*256));
    hex=bytes.map(b=>b.toString(16).padStart(2,"0")).join("").toUpperCase()}
  if(hex.length!==12)return"Enter a 12-hex-digit MAC address, e.g. 00:1A:2B:3C:4D:5E — or leave empty to generate one.";
  const pairs=hex.match(/../g),first=parseInt(pairs[0],16);
  return lines([`<span class="big">${pairs.join(":")}</span>`,
   `Hyphen: ${pairs.join("-")} · Dot: ${hex.slice(0,4)}.${hex.slice(4,8)}.${hex.slice(8,12)}`,
   `OUI (vendor prefix): ${pairs.slice(0,3).join(":")} · ${first&1?"Multicast":"Unicast"} · ${first&2?"Locally administered":"Universally administered (factory)"}.`,
   generated?"Randomly generated locally-administered address — check it does not clash on your network.":""])});
reg("crc32-calculator",()=>{const bytes=new TextEncoder().encode(T());
  let crc=0xFFFFFFFF;
  for(const byte of bytes){crc^=byte;
    for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xEDB88320:0)}
  crc=(crc^0xFFFFFFFF)>>>0;
  let a=1,b=0;for(const byte of bytes){a=(a+byte)%65521;b=(b+a)%65521}
  const adler=((b<<16)|a)>>>0;
  return lines([`<span class="big">CRC32: ${crc.toString(16).toUpperCase().padStart(8,"0")}</span>`,
   `Adler-32: ${adler.toString(16).toUpperCase().padStart(8,"0")} · ${fmt(bytes.length,0)} byte(s) of UTF-8.`])});
reg("hmac-generator",async()=>{const key=val("key"),algo=val("algo");
  if(!key)return"Enter a secret key.";
  const enc=new TextEncoder();
  const cryptoKey=await crypto.subtle.importKey("raw",enc.encode(key),
    {name:"HMAC",hash:algo},false,["sign"]);
  const sig=await crypto.subtle.sign("HMAC",cryptoKey,enc.encode(T()));
  const bytes=[...new Uint8Array(sig)];
  const hex=bytes.map(b=>b.toString(16).padStart(2,"0")).join("");
  const b64=btoa(String.fromCharCode(...bytes));
  return outText(hex)+`\nHMAC-${algo.replace("SHA-","SHA")} · Base64: ${b64}. Computed locally — the key never leaves your browser.`});
reg("vin-check-digit-calculator",()=>{const vin=val("input").trim().toUpperCase();
  if(vin.length!==17)return"Enter a 17-character VIN.";
  if(/[IOQ]/.test(vin))return"VINs never contain the letters I, O or Q — check for typos (1, 0, 0).";
  const values={A:1,B:2,C:3,D:4,E:5,F:6,G:7,H:8,J:1,K:2,L:3,M:4,N:5,P:7,R:9,S:2,T:3,U:4,V:5,W:6,X:7,Y:8,Z:9};
  const weights=[8,7,6,5,4,3,2,10,0,9,8,7,6,5,4,3,2];
  let sum=0;
  for(let i=0;i<17;i++){const ch=vin[i];
    const v=/\d/.test(ch)?Number(ch):values[ch];
    if(v===undefined)return"Invalid character in VIN: "+esc(ch);
    sum+=v*weights[i]}
  const remainder=sum%11,expected=remainder===10?"X":String(remainder);
  const ok=vin[8]===expected;
  return lines([`<span class="big">${ok?"Valid check digit ✓":"Invalid check digit ✗"}</span>`,
   `Position 9 is "${esc(vin[8])}", calculated check digit is "${expected}".`,
   `World manufacturer identifier (first 3): ${esc(vin.slice(0,3))}. Check-digit rules apply to North American VINs.`])});
reg("ipv6-address-converter",()=>{let addr=val("input").trim().toLowerCase();
  if(!addr)return"Enter an IPv6 address.";
  addr=addr.replace(/^\[|\]$/g,"").split("/")[0].split("%")[0];
  let groups;
  try{if(addr.includes("::")){const[left,right]=addr.split("::");
      const l=left?left.split(":"):[],r=right?right.split(":"):[];
      if(l.length+r.length>7)throw new Error("too many groups");
      groups=[...l,...Array(8-l.length-r.length).fill("0"),...r]}
    else groups=addr.split(":");
    if(groups.length!==8)throw new Error("needs 8 groups");
    const nums=groups.map(g=>{if(!/^[0-9a-f]{1,4}$/.test(g))throw new Error("bad group "+g);
      return parseInt(g,16)});
    const expanded=nums.map(n=>n.toString(16).padStart(4,"0")).join(":");
    let bestStart=-1,bestLen=0,curStart=-1,curLen=0;
    nums.forEach((n,i)=>{if(n===0){if(curStart<0){curStart=i;curLen=1}else curLen++;
        if(curLen>bestLen){bestLen=curLen;bestStart=curStart}}
      else{curStart=-1;curLen=0}});
    let compressed;
    if(bestLen>=2){const left=nums.slice(0,bestStart).map(n=>n.toString(16)).join(":");
      const right=nums.slice(bestStart+bestLen).map(n=>n.toString(16)).join(":");
      compressed=left+"::"+right}
    else compressed=nums.map(n=>n.toString(16)).join(":");
    return lines([`<span class="big">${esc(compressed)}</span>`,`Expanded: ${esc(expanded)}`])}
  catch(e){return"That does not look like a valid IPv6 address ("+esc(e.message)+")."}});
reg("ab-test-significance-calculator",()=>{const va=num("visitorsa"),ca=num("conva"),
  vb=num("visitorsb"),cb=num("convb");
  if(!(va>0&&vb>0)||isNaN(ca)||isNaN(cb)||ca>va||cb>vb)return"Enter visitors and conversions for both variants.";
  const pa=ca/va,pb=cb/vb,p=(ca+cb)/(va+vb);
  const se=Math.sqrt(p*(1-p)*(1/va+1/vb));
  if(!(se>0))return"Not enough data to test (no variation in conversions).";
  const z=(pb-pa)/se,pValue=2*(1-normCdf(Math.abs(z)));
  const lift=pa>0?(pb-pa)/pa*100:NaN;
  return lines([`<span class="big">${pValue<0.05?"Statistically significant at 95% ✓":"Not significant at 95% yet"}</span>`,
   `A: ${fmt(pa*100,2)}% (${fmt(ca,0)}/${fmt(va,0)}) · B: ${fmt(pb*100,2)}% (${fmt(cb,0)}/${fmt(vb,0)}) · Lift: ${isNaN(lift)?"—":fmt(lift,1)+"%"}.`,
   `Z-score ${fmt(z,2)}, p-value ${fmt(pValue,4)}. Run tests to a pre-set sample size — peeking early inflates false positives.`])});
function mapWithTable(t,table){return[...t].map(ch=>table[ch]||table[ch.toLowerCase()]||ch).join("")}
reg("superscript-text-generator",()=>outText(mapWithTable(T(),
  {a:"ᵃ",b:"ᵇ",c:"ᶜ",d:"ᵈ",e:"ᵉ",f:"ᶠ",g:"ᵍ",h:"ʰ",i:"ⁱ",j:"ʲ",k:"ᵏ",l:"ˡ",m:"ᵐ",n:"ⁿ",o:"ᵒ",p:"ᵖ",r:"ʳ",s:"ˢ",t:"ᵗ",u:"ᵘ",v:"ᵛ",w:"ʷ",x:"ˣ",y:"ʸ",z:"ᶻ",
   "0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹","+":"⁺","-":"⁻","=":"⁼","(":"⁽",")":"⁾"})));
reg("subscript-text-generator",()=>{const table=
  {a:"ₐ",e:"ₑ",h:"ₕ",i:"ᵢ",j:"ⱼ",k:"ₖ",l:"ₗ",m:"ₘ",n:"ₙ",o:"ₒ",p:"ₚ",r:"ᵣ",s:"ₛ",t:"ₜ",u:"ᵤ",v:"ᵥ",x:"ₓ",
   "0":"₀","1":"₁","2":"₂","3":"₃","4":"₄","5":"₅","6":"₆","7":"₇","8":"₈","9":"₉","+":"₊","-":"₋","=":"₌","(":"₍",")":"₎"};
  return outText([...T()].map(ch=>table[ch]||ch).join(""))});
reg("monospace-text-generator",()=>outText(mapChars(T(),0x1D670,0x1D68A,0x1D7F6)));
reg("fraktur-text-generator",()=>{const exceptions={C:"ℭ",H:"ℌ",I:"ℑ",R:"ℜ",Z:"ℨ"};
  return outText([...T()].map(ch=>{
    if(exceptions[ch])return exceptions[ch];
    if(ch>="A"&&ch<="Z")return String.fromCodePoint(0x1D504+ch.charCodeAt(0)-65);
    if(ch>="a"&&ch<="z")return String.fromCodePoint(0x1D51E+ch.charCodeAt(0)-97);
    return ch}).join(""))});
reg("fullwidth-text-generator",()=>outText([...T()].map(ch=>{
  const code=ch.charCodeAt(0);
  if(code===32)return"　";
  if(code>=33&&code<=126)return String.fromCharCode(code+0xFEE0);
  return ch}).join("")));
reg("text-to-speech-tool",()=>{const text=T().trim();
  if(!text)return"Paste some text to read aloud.";
  if(typeof speechSynthesis==="undefined")return"Sorry — this browser does not support speech synthesis.";
  speechSynthesis.cancel();
  const utter=new SpeechSynthesisUtterance(text);
  utter.rate=Math.min(2,Math.max(0.5,num("rate")||1));
  utter.pitch=Math.min(2,Math.max(0,num("pitch")||1));
  utter.lang=val("lang").trim()||"en-US";
  speechSynthesis.speak(utter);
  return lines([`<span class="big">Reading aloud…</span>`,
   `${fmt(text.split(/\s+/).length,0)} word(s) at speed ${fmt(utter.rate,2)}×, language ${esc(utter.lang)}. Press the button again with new text to restart.`])});
reg("letter-frequency-counter",()=>{const letters=T().toLowerCase().replace(/[^a-z]/g,"");
  if(!letters.length)return"Paste some text with letters.";
  const counts={};for(const ch of letters)counts[ch]=(counts[ch]||0)+1;
  const rows=Object.entries(counts).sort((a,b)=>b[1]-a[1])
    .map(([ch,n])=>`${ch.toUpperCase()} ${"█".repeat(Math.max(1,Math.round(n/letters.length*40)))} ${n} (${fmt(n/letters.length*100,1)}%)`);
  return outText(rows.join("\n"))+`\n${fmt(letters.length,0)} letters total. Most common: ${rows[0].split(" ")[0]}.`});
reg("levenshtein-distance-calculator",()=>{const a=T(),b=val("input2");
  if(!a&&!b)return"Enter two texts to compare.";
  const dp=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);
  for(let j=0;j<=b.length;j++)dp[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
    dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  const dist=dp[a.length][b.length],maxLen=Math.max(a.length,b.length);
  return lines([`<span class="big">Edit distance: ${fmt(dist,0)}</span>`,
   maxLen?`Similarity: ${fmt((1-dist/maxLen)*100,1)}% (lengths ${fmt(a.length,0)} and ${fmt(b.length,0)} characters).`:""])});
reg("sentiment-analyzer-tool",()=>{const positive=new Set("good great excellent amazing awesome fantastic wonderful brilliant superb perfect best love loved happy joy joyful glad pleased delighted beautiful nice friendly helpful fast easy smooth quality recommend recommended thanks thank win winner success successful enjoy enjoyed fun pleasant impressive outstanding favourite favorite glad grateful proud exciting excited".split(" "));
  const negative=new Set("bad terrible awful horrible worst hate hated sad angry unhappy disappointed disappointing poor slow difficult hard broken fail failed failure problem problems error wrong ugly boring rude useless waste wasted refund scam fraud dirty noisy expensive overpriced late delay delayed cancel cancelled complaint complain damaged defective regret avoid never again".split(" "));
  const words=T().toLowerCase().match(/[a-z']+/g)||[];
  if(!words.length)return"Paste some text to analyse.";
  let score=0;const posHits=[],negHits=[];
  for(const w of words){if(positive.has(w)){score++;posHits.push(w)}
    else if(negative.has(w)){score--;negHits.push(w)}}
  const label=score>1?"Positive":score<-1?"Negative":score===1?"Slightly positive":score===-1?"Slightly negative":"Neutral";
  return lines([`<span class="big">${label} (score ${score>0?"+":""}${fmt(score,0)})</span>`,
   posHits.length?`Positive words: ${[...new Set(posHits)].join(", ")}.`:"",
   negHits.length?`Negative words: ${[...new Set(negHits)].join(", ")}.`:"",
   `Rough word-list estimate only — sarcasm and context are not detected.`])});
const ASCII_FONT={A:[" # ","# #","###","# #","# #"],B:["## ","# #","## ","# #","## "],
 C:[" ##","#  ","#  ","#  "," ##"],D:["## ","# #","# #","# #","## "],E:["###","#  ","## ","#  ","###"],
 F:["###","#  ","## ","#  ","#  "],G:[" ##","#  ","# #","# #"," ##"],H:["# #","# #","###","# #","# #"],
 I:["###"," # "," # "," # ","###"],J:["  #","  #","  #","# #"," # "],K:["# #","# #","## ","# #","# #"],
 L:["#  ","#  ","#  ","#  ","###"],M:["#   #","## ##","# # #","#   #","#   #"],
 N:["#  #","## #","# ##","#  #","#  #"],O:[" # ","# #","# #","# #"," # "],
 P:["## ","# #","## ","#  ","#  "],Q:[" # ","# #","# #","## #"," ##"],R:["## ","# #","## ","# #","# #"],
 S:[" ##","#  "," # ","  #","## "],T:["###"," # "," # "," # "," # "],U:["# #","# #","# #","# #","###"],
 V:["# #","# #","# #","# #"," # "],W:["#   #","#   #","# # #","## ##","#   #"],
 X:["# #","# #"," # ","# #","# #"],Y:["# #","# #"," # "," # "," # "],Z:["###","  #"," # ","#  ","###"],
 "0":["###","# #","# #","# #","###"],"1":[" # ","## "," # "," # ","###"],
 "2":["## ","  #"," # ","#  ","###"],"3":["## ","  #"," # ","  #","## "],
 "4":["# #","# #","###","  #","  #"],"5":["###","#  ","## ","  #","## "],
 "6":[" ##","#  ","## ","# #"," # "],"7":["###","  #"," # "," # "," # "],
 "8":[" # ","# #"," # ","# #"," # "],"9":[" # ","# #"," ##","  #","## "],
 " ":["   ","   ","   ","   ","   "],"!":[" # "," # "," # ","   "," # "],
 "?":["## ","  #"," # ","   "," # "],"-":["   ","   ","###","   ","   "],
 ".":["   ","   ","   ","   "," # "],"'":[" # "," # ","   ","   ","   "]};
reg("ascii-art-banner-generator",()=>{const text=T().toUpperCase().slice(0,24);
  if(!text.trim())return"Enter short text (A-Z, 0-9).";
  const rows=[0,1,2,3,4].map(r=>[...text].map(ch=>(ASCII_FONT[ch]||ASCII_FONT[" "])[r]).join(" "));
  return outText(rows.join("\n"))});
IMG["image-glitch-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);const src=ctx.getImageData(0,0,c.width,c.height);
  const out=ctx.createImageData(c.width,c.height),sp=src.data,op=out.data,W=c.width,H=c.height;
  const shift=Math.round(num("shift")||8);
  for(let y=0;y<H;y++){const sliceShift=(y%47<6)?shift*2:0;
    for(let x=0;x<W;x++){const o=(y*W+x)*4;
      const rx=Math.min(W-1,Math.max(0,x+shift+sliceShift));
      const bx=Math.min(W-1,Math.max(0,x-shift+sliceShift));
      op[o]=sp[(y*W+rx)*4];op[o+1]=sp[o+1];op[o+2]=sp[(y*W+bx)*4+2];op[o+3]=sp[o+3]}}
  ctx.putImageData(out,0,0);return`Glitch effect applied with ${shift}px RGB shift.`});
IMG["image-halftone-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  const cell=Math.max(3,Math.round(num("cell")||8));
  const tmp=document.createElement("canvas");tmp.width=c.width;tmp.height=c.height;
  const tctx=tmp.getContext("2d");tctx.drawImage(img,0,0);
  const data=tctx.getImageData(0,0,c.width,c.height).data;
  ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle="#111";
  for(let y=0;y<c.height;y+=cell)for(let x=0;x<c.width;x+=cell){
    const idx=((Math.min(c.height-1,y+cell/2|0))*c.width+Math.min(c.width-1,x+cell/2|0))*4;
    const lum=(0.2126*data[idx]+0.7152*data[idx+1]+0.0722*data[idx+2])/255;
    const radius=(1-lum)*cell*0.62;
    if(radius>0.4){ctx.beginPath();ctx.arc(x+cell/2,y+cell/2,radius,0,Math.PI*2);ctx.fill()}}
  return`Halftone dots every ${cell}px.`});
IMG["image-selective-color-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);const d=ctx.getImageData(0,0,c.width,c.height),px=d.data;
  const centers={red:0,orange:30,yellow:55,green:125,blue:220,purple:280};
  const center=centers[val("keep")]||0,tol=Math.max(5,num("tolerance")||35);
  for(let i=0;i<px.length;i+=4){const r=px[i]/255,g=px[i+1]/255,b=px[i+2]/255;
    const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;
    let hue=0;
    if(delta>0){if(max===r)hue=60*(((g-b)/delta)%6);else if(max===g)hue=60*((b-r)/delta+2);
      else hue=60*((r-g)/delta+4)}
    if(hue<0)hue+=360;
    let diff=Math.abs(hue-center);if(diff>180)diff=360-diff;
    const sat=max===0?0:delta/max;
    if(diff>tol||sat<0.18){const gray=Math.round(0.2126*px[i]+0.7152*px[i+1]+0.0722*px[i+2]);
      px[i]=px[i+1]=px[i+2]=gray}}
  ctx.putImageData(d,0,0);return`Kept ${val("keep")} tones, rest converted to black & white.`});
IMG["image-blur-region-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const x=c.width*Math.min(100,Math.max(0,num("x")||0))/100,
    y=c.height*Math.min(100,Math.max(0,num("y")||0))/100,
    w=c.width*Math.min(100,Math.max(1,num("w")||50))/100,
    h=c.height*Math.min(100,Math.max(1,num("h")||50))/100,
    radius=Math.max(2,num("radius")||18);
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  ctx.filter=`blur(${radius}px)`;
  for(let i=0;i<3;i++)ctx.drawImage(img,0,0);
  ctx.restore();
  return"Region blurred. Check the preview — increase blur strength or region size if details still show."});
reg("sudoku-solver",()=>{const digits=T().replace(/[^0-9.]/g,"");
  if(digits.length!==81)return"Enter 81 cells: 9 rows of digits, with . or 0 for empty cells.";
  const grid=[...digits].map(ch=>ch==="."?0:Number(ch));
  const ok=(pos,val)=>{const r=Math.floor(pos/9),c=pos%9;
    for(let i=0;i<9;i++){if(grid[r*9+i]===val||grid[i*9+c]===val)return false}
    const br=r-r%3,bc=c-c%3;
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(grid[(br+i)*9+bc+j]===val)return false;
    return true};
  for(let i=0;i<81;i++)if(grid[i]){const v=grid[i];grid[i]=0;
    if(!ok(i,v))return"That puzzle has conflicting givens — check the numbers.";grid[i]=v}
  function solve(){let best=-1,bestOptions=null;
    for(let i=0;i<81;i++)if(!grid[i]){
      const options=[];for(let v=1;v<=9;v++)if(ok(i,v))options.push(v);
      if(!options.length)return false;
      if(!bestOptions||options.length<bestOptions.length){best=i;bestOptions=options;
        if(options.length===1)break}}
    if(best<0)return true;
    for(const v of bestOptions){grid[best]=v;if(solve())return true;grid[best]=0}
    return false}
  if(!solve())return"That puzzle has no solution — check the numbers.";
  const rows=[];
  for(let r=0;r<9;r++){if(r===3||r===6)rows.push("------+-------+------");
    rows.push([0,1,2].map(b=>grid.slice(r*9+b*3,r*9+b*3+3).join(" ")).join(" | "))}
  return outText(rows.join("\n"))+"\nSolved ✓"});
reg("elo-rating-calculator",()=>{const a=num("a"),b=num("b"),score=parseFloat(val("result")),k=num("k")||32;
  if(isNaN(a)||isNaN(b))return"Enter both players' ratings.";
  const ea=1/(1+Math.pow(10,(b-a)/400)),eb=1-ea;
  return lines([`<span class="big">New ratings: A ${fmt(a+k*(score-ea),1)} · B ${fmt(b+k*((1-score)-eb),1)}</span>`,
   `Expected score before the game: A ${fmt(ea*100,1)}%, B ${fmt(eb*100,1)}% (K-factor ${fmt(k,0)}).`])});
reg("batting-average-calculator",()=>{const h=num("hits"),ab=num("ab"),bb=num("bb")||0,
  hbp=num("hbp")||0,sf=num("sf")||0,tb=num("tb");
  if(!(ab>0)||isNaN(h)||h>ab)return"Enter hits and at-bats (hits cannot exceed at-bats).";
  const avg=h/ab,obp=(h+bb+hbp)/(ab+bb+hbp+sf);
  const fmtAvg=x=>x>=1?fmt(x,3):"."+String(Math.round(x*1000)).padStart(3,"0");
  return lines([`<span class="big">Batting average: ${fmtAvg(avg)}</span>`,
   `On-base percentage: ${fmtAvg(obp)}.${tb>0?` Slugging: ${fmtAvg(tb/ab)}. OPS: ${fmtAvg(obp+tb/ab)}.`:""}`])});
reg("era-calculator",()=>{const er=num("er"),ipRaw=num("ip"),game=parseFloat(val("game"));
  if(isNaN(er)||!(ipRaw>0))return"Enter earned runs and innings pitched.";
  const whole=Math.floor(ipRaw),frac=Math.round((ipRaw-whole)*10);
  if(frac>2)return"In baseball notation innings end in .0, .1 (⅓) or .2 (⅔) — e.g. 6.1 means 6⅓ innings.";
  const innings=whole+frac/3;
  return lines([`<span class="big">ERA: ${fmt(er/innings*game,2)}</span>`,
   `${fmt(er,0)} earned runs in ${fmt(whole,0)}${frac===1?"⅓":frac===2?"⅔":""} innings, scaled to a ${fmt(game,0)}-inning game.`])});
reg("quarterback-rating-calculator",()=>{const att=num("att"),comp=num("comp"),yards=num("yards"),
  td=num("td"),inter=num("interceptions");
  if(!(att>0)||[comp,yards,td,inter].some(isNaN))return"Enter attempts, completions, yards, touchdowns and interceptions.";
  const cap=x=>Math.max(0,Math.min(2.375,x));
  const a=cap((comp/att-0.3)*5),b=cap((yards/att-3)*0.25),
    c=cap(td/att*20),d=cap(2.375-inter/att*25);
  const rating=(a+b+c+d)/6*100;
  return lines([`<span class="big">Passer rating: ${fmt(rating,1)}</span>`,
   `Completion ${fmt(comp/att*100,1)}%, ${fmt(yards/att,1)} yards/attempt. 158.3 is a perfect rating; about 90+ is strong in the modern NFL.`])});
reg("quadratic-formula-solver",()=>{const a=num("a"),b=num("b"),c=num("c");
  if(isNaN(a)||isNaN(b)||isNaN(c))return"Enter a, b and c.";
  if(a===0)return b!==0?`<span class="big">x = ${fmt(-c/b,4)}</span>\nWith a = 0 this is a linear equation.`:
    "With a = 0 and b = 0 there is no x to solve for.";
  const disc=b*b-4*a*c,vertexX=-b/(2*a),vertexY=a*vertexX*vertexX+b*vertexX+c;
  if(disc>=0){const r1=(-b+Math.sqrt(disc))/(2*a),r2=(-b-Math.sqrt(disc))/(2*a);
    return lines([`<span class="big">x = ${fmt(r1,4)}${disc>0?" or x = "+fmt(r2,4):" (double root)"}</span>`,
     `Discriminant ${fmt(disc,4)}. Vertex at (${fmt(vertexX,3)}, ${fmt(vertexY,3)}).`])}
  const real=-b/(2*a),imag=Math.sqrt(-disc)/(2*Math.abs(a));
  return lines([`<span class="big">x = ${fmt(real,4)} ± ${fmt(imag,4)}i</span>`,
   `Discriminant ${fmt(disc,4)} is negative, so the roots are complex. Vertex at (${fmt(vertexX,3)}, ${fmt(vertexY,3)}).`])});
reg("projectile-motion-calculator",()=>{const v=num("speed"),angle=num("angle"),
  h=num("height")||0,g=num("gravity")||9.81;
  if(!(v>0)||isNaN(angle)||!(g>0))return"Enter launch speed and angle.";
  const rad=angle*Math.PI/180,vx=v*Math.cos(rad),vy=v*Math.sin(rad);
  const time=(vy+Math.sqrt(vy*vy+2*g*h))/g,range=vx*time,maxH=h+vy*vy/(2*g);
  return lines([`<span class="big">Range: ${fmt(range,2)} m</span>`,
   `Flight time ${fmt(time,2)} s · Maximum height ${fmt(maxH,2)} m · Horizontal speed ${fmt(vx,2)} m/s, vertical ${fmt(vy,2)} m/s.`,
   `Ignores air resistance.`])});
reg("pendulum-period-calculator",()=>{const length=num("length"),g=num("gravity")||9.81;
  if(!(length>0&&g>0))return"Enter pendulum length in meters.";
  const period=2*Math.PI*Math.sqrt(length/g);
  return lines([`<span class="big">Period: ${fmt(period,3)} seconds</span>`,
   `Frequency ${fmt(1/period,3)} Hz (${fmt(60/period,1)} swings per minute). Small-swing approximation.`])});
const ATOMIC_WEIGHTS={H:1.008,He:4.003,Li:6.94,Be:9.012,B:10.81,C:12.011,N:14.007,O:15.999,
 F:18.998,Ne:20.180,Na:22.990,Mg:24.305,Al:26.982,Si:28.085,P:30.974,S:32.06,Cl:35.45,
 Ar:39.948,K:39.098,Ca:40.078,Sc:44.956,Ti:47.867,V:50.942,Cr:51.996,Mn:54.938,Fe:55.845,
 Co:58.933,Ni:58.693,Cu:63.546,Zn:65.38,Ga:69.723,Ge:72.630,As:74.922,Se:78.971,Br:79.904,
 Kr:83.798,Rb:85.468,Sr:87.62,Y:88.906,Zr:91.224,Nb:92.906,Mo:95.95,Tc:98,Ru:101.07,
 Rh:102.91,Pd:106.42,Ag:107.87,Cd:112.41,In:114.82,Sn:118.71,Sb:121.76,Te:127.60,I:126.90,
 Xe:131.29,Cs:132.91,Ba:137.33,La:138.91,Ce:140.12,W:183.84,Pt:195.08,Au:196.97,Hg:200.59,
 Pb:207.2,Bi:208.98,U:238.03};
reg("molar-mass-calculator",()=>{const formula=T().trim();
  if(!formula)return"Enter a chemical formula like H2O or Ca(OH)2.";
  let i=0;const counts={};
  function parseGroup(endChar){const local={};
    while(i<formula.length&&formula[i]!==endChar){
      if(formula[i]==="("||formula[i]==="["){const close=formula[i]==="("?")":"]";i++;
        const inner=parseGroup(close);
        if(formula[i]!==close)throw new Error("Unbalanced brackets");
        i++;let numStr="";while(i<formula.length&&/\d/.test(formula[i]))numStr+=formula[i++];
        const mult=numStr?parseInt(numStr,10):1;
        for(const[el,n]of Object.entries(inner))local[el]=(local[el]||0)+n*mult}
      else if(/[A-Z]/.test(formula[i])){let el=formula[i++];
        if(i<formula.length&&/[a-z]/.test(formula[i]))el+=formula[i++];
        if(!(el in ATOMIC_WEIGHTS))throw new Error("Unknown element symbol: "+el);
        let numStr="";while(i<formula.length&&/\d/.test(formula[i]))numStr+=formula[i++];
        local[el]=(local[el]||0)+(numStr?parseInt(numStr,10):1)}
      else if(formula[i]==="."||formula[i]==="·"){i++;
        let numStr="";while(i<formula.length&&/\d/.test(formula[i]))numStr+=formula[i++];
        const mult=numStr?parseInt(numStr,10):1;
        const inner=parseGroup(endChar);
        for(const[el,n]of Object.entries(inner))local[el]=(local[el]||0)+n*mult;
        return local}
      else throw new Error("Unexpected character: "+formula[i])}
    return local}
  try{const parsed=parseGroup(null);
    if(i<formula.length)throw new Error("Unexpected trailing characters");
    let total=0;const rows=[];
    for(const[el,n]of Object.entries(parsed)){const mass=ATOMIC_WEIGHTS[el]*n;total+=mass;
      rows.push(`${el} × ${n}: ${fmt(mass,3)} g/mol`)}
    return lines([`<span class="big">Molar mass: ${fmt(total,3)} g/mol</span>`,rows.join(" · "),
     `Using standard atomic weights.`])}
  catch(e){return"Could not parse that formula: "+esc(e.message)+". Use element symbols with capitals, e.g. Ca(OH)2."}});
reg("ph-calculator",()=>{const h=num("h"),phIn=num("ph");let ph;
  if(h>0)ph=-Math.log10(h);
  else if(!isNaN(phIn))ph=phIn;
  else return"Enter hydrogen-ion concentration [H+] in mol/L, or a pH value.";
  const poh=14-ph,hConc=Math.pow(10,-ph),ohConc=Math.pow(10,-poh);
  const kind=ph<6.5?"Acidic":ph>7.5?"Alkaline (basic)":"Near neutral";
  return lines([`<span class="big">pH ${fmt(ph,2)} — ${kind}</span>`,
   `pOH ${fmt(poh,2)} · [H+] = ${hConc.toExponential(2)} mol/L · [OH−] = ${ohConc.toExponential(2)} mol/L (at 25°C).`])});
reg("aqi-calculator",()=>{const pm=num("pm25");
  if(!(pm>=0))return"Enter a PM2.5 concentration in µg/m³.";
  const bands=[[0,9,0,50,"Good"],[9.1,35.4,51,100,"Moderate"],
    [35.5,55.4,101,150,"Unhealthy for sensitive groups"],[55.5,125.4,151,200,"Unhealthy"],
    [125.5,225.4,201,300,"Very unhealthy"],[225.5,325.4,301,400,"Hazardous"],
    [325.5,500.4,401,500,"Hazardous"]];
  const band=bands.find(([lo,hi])=>pm>=lo&&pm<=hi)||bands[bands.length-1];
  const[lo,hi,ilo,ihi,label]=band;
  const aqi=pm>500.4?500:Math.round((ihi-ilo)/(hi-lo)*(pm-lo)+ilo);
  return lines([`<span class="big">AQI ${fmt(aqi,0)} — ${label}</span>`,
   `PM2.5 ${fmt(pm,1)} µg/m³ on the US EPA scale (2024 breakpoints).`,
   aqi>100?"Sensitive groups should reduce prolonged outdoor exertion; check local air-quality guidance.":
   "Air quality is acceptable for most people at this level."])});

/* ---------- batch 11 (17 Dec 2026): 96 more distinct tools ---------- */
reg("gross-margin-calculator",()=>{const r=num("revenue"),c=num("cogs");
  if(!(r>0)||isNaN(c))return"Enter revenue and cost of goods sold.";
  return lines([`<span class="big">Gross margin: ${fmt((r-c)/r*100,2)}%</span>`,
   `Gross profit: ${money(r-c)} on revenue of ${money(r)}. Estimate only — not financial advice.`])});
reg("ebitda-calculator",()=>{const vals=["net","interest","tax","depreciation","amortisation"].map(num);
  if(vals.some(isNaN))return"Enter net income, interest, taxes, depreciation and amortisation (use 0 if none).";
  const e=vals.reduce((a,b)=>a+b,0);
  return lines([`<span class="big">EBITDA: ${money(e)}</span>`,
   `Net income ${money(vals[0])} + interest ${money(vals[1])} + taxes ${money(vals[2])} + depreciation ${money(vals[3])} + amortisation ${money(vals[4])}. Not financial advice.`])});
reg("debt-ratio-calculator",()=>{const l=num("liabilities"),a=num("assets");
  if(!(a>0)||isNaN(l))return"Enter total liabilities and total assets.";
  const r=l/a;return lines([`<span class="big">Debt ratio: ${fmt(r,3)} (${fmt(r*100,1)}%)</span>`,
   r<0.4?"Under 0.4 — a relatively low share of assets is debt-financed.":r<=0.6?"Between 0.4 and 0.6 — moderate leverage for many industries.":"Over 0.6 — high leverage; lenders may see more risk. Industry norms vary."])});
reg("equity-ratio-calculator",()=>{const e=num("equity"),a=num("assets");
  if(!(a>0)||isNaN(e))return"Enter total equity and total assets.";
  const r=e/a;return lines([`<span class="big">Equity ratio: ${fmt(r,3)} (${fmt(r*100,1)}%)</span>`,
   `Owners finance ${fmt(r*100,1)}% of assets; the rest is liabilities. Higher generally means lower financial risk.`])});
reg("fixed-asset-turnover-calculator",()=>{const s=num("sales"),a=num("assets");
  if(!(a>0)||isNaN(s))return"Enter net sales and average net fixed assets.";
  return lines([`<span class="big">Fixed asset turnover: ${fmt(s/a,2)}×</span>`,
   `Each 1 unit of fixed assets generated ${fmt(s/a,2)} units of sales. Compare within the same industry.`])});
reg("days-inventory-outstanding-calculator",()=>{const i=num("inventory"),c=num("cogs");
  if(!(c>0)||isNaN(i))return"Enter average inventory and yearly cost of goods sold.";
  return lines([`<span class="big">DIO: ${fmt(i/c*365,1)} days</span>`,
   `Inventory turns over about ${fmt(c/i,2)} times per year. Lower usually means stock moves faster.`])});
reg("days-payables-outstanding-calculator",()=>{const p=num("payables"),c=num("cogs");
  if(!(c>0)||isNaN(p))return"Enter average accounts payable and yearly cost of goods sold.";
  return lines([`<span class="big">DPO: ${fmt(p/c*365,1)} days</span>`,
   `On average suppliers are paid ${fmt(p/c*365,1)} days after purchase. Much longer than agreed terms can strain supplier relationships.`])});
reg("price-to-sales-ratio-calculator",()=>{const p=num("price"),r=num("revenue");
  if(!(r>0)||isNaN(p))return"Enter share price (or market cap) and revenue per share (or total revenue).";
  return lines([`<span class="big">P/S ratio: ${fmt(p/r,2)}</span>`,
   `Investors pay ${fmt(p/r,2)} for each 1 unit of yearly sales. Compare within the same industry. Not financial advice.`])});
reg("market-capitalization-calculator",()=>{const p=num("price"),s=num("shares");
  if(!(p>0&&s>0))return"Enter share price and shares outstanding.";
  const cap=p*s;const band=cap>=2e11?"Mega-cap":cap>=1e10?"Large-cap":cap>=2e9?"Mid-cap":cap>=3e8?"Small-cap":"Micro-cap";
  return lines([`<span class="big">Market cap: ${money(cap)} — ${band}</span>`,
   `${money(p)} × ${fmt(s,0)} shares. Bands are the common US convention. Not financial advice.`])});
reg("book-value-per-share-calculator",()=>{const e=num("equity"),pref=num("preferred")||0,s=num("shares");
  if(!(s>0)||isNaN(e))return"Enter total equity and common shares outstanding.";
  return lines([`<span class="big">Book value per share: ${money((e-pref)/s)}</span>`,
   `Compare with the share price for a price-to-book view. Not financial advice.`])});
reg("earnings-yield-calculator",()=>{const eps=num("eps"),p=num("price");
  if(!(p>0)||isNaN(eps))return"Enter earnings per share and share price.";
  return lines([`<span class="big">Earnings yield: ${fmt(eps/p*100,2)}%</span>`,
   eps>0?`Equivalent P/E ratio: ${fmt(p/eps,2)}.`:"Negative EPS — the company is loss-making, so P/E is not meaningful.",
   `Not financial advice.`])});
reg("peg-ratio-calculator",()=>{const pe=num("pe"),g=num("growth");
  if(!(g>0)||isNaN(pe))return"Enter P/E ratio and expected yearly EPS growth %.";
  const peg=pe/g;return lines([`<span class="big">PEG ratio: ${fmt(peg,2)}</span>`,
   peg<1?"Under 1 — often read as undervalued relative to growth.":peg<=2?"Between 1 and 2 — roughly in line with growth for many investors.":"Over 2 — expensive relative to expected growth. Rules of thumb only; not financial advice."])});
reg("sharpe-ratio-calculator",()=>{const r=num("ret"),rf=num("riskfree"),sd=num("sd");
  if(!(sd>0)||isNaN(r)||isNaN(rf))return"Enter portfolio return %, risk-free rate % and volatility %.";
  const s=(r-rf)/sd;return lines([`<span class="big">Sharpe ratio: ${fmt(s,2)}</span>`,
   s<0?"Negative — return below the risk-free rate.":s<1?"Under 1 — modest excess return per unit of risk.":s<2?"1 to 2 — good risk-adjusted return by common convention.":"Over 2 — very good risk-adjusted return by common convention.",
   `Past performance does not guarantee future results.`])});
reg("capm-calculator",()=>{const rf=num("riskfree"),beta=num("beta"),m=num("market");
  if(isNaN(rf)||isNaN(beta)||isNaN(m))return"Enter risk-free rate %, beta and expected market return %.";
  return lines([`<span class="big">Expected return: ${fmt(rf+beta*(m-rf),2)}% per year</span>`,
   `CAPM: ${fmt(rf,2)}% + ${fmt(beta,2)} × (${fmt(m,2)}% − ${fmt(rf,2)}%). A model estimate, not a guarantee.`])});
reg("wacc-calculator",()=>{const e=num("equity"),d=num("debt"),ce=num("costequity"),cd=num("costdebt"),t=num("tax");
  if(!(e+d>0)||[ce,cd,t].some(isNaN))return"Enter equity value, debt value, cost of equity %, cost of debt % and tax %.";
  const w=e/(e+d)*ce+d/(e+d)*cd*(1-t/100);
  return lines([`<span class="big">WACC: ${fmt(w,2)}% per year</span>`,
   `Capital mix: ${fmt(e/(e+d)*100,1)}% equity, ${fmt(d/(e+d)*100,1)}% debt. After-tax cost of debt: ${fmt(cd*(1-t/100),2)}%. Estimate only.`])});
reg("position-size-calculator",()=>{const acc=num("account"),risk=num("risk"),entry=num("entry"),stop=num("stop");
  if(!(acc>0&&risk>0&&entry>0&&stop>0)||entry===stop)return"Enter account size, risk %, entry price and a different stop-loss price.";
  const riskAmt=acc*risk/100,per=Math.abs(entry-stop),units=Math.floor(riskAmt/per);
  return lines([`<span class="big">Position size: ${fmt(units,0)} units (${money(units*entry)})</span>`,
   `Risking ${money(riskAmt)} (${fmt(risk,2)}% of account) with ${money(per)} risk per unit. Excludes fees and slippage. Not financial advice.`])});
reg("skinfold-body-fat-calculator",()=>{const sex=val("sex"),sum=num("site1")+num("site2")+num("site3"),age=num("age");
  if(!(sum>0&&age>0))return"Enter the three skinfold measurements (mm) and age.";
  const density=sex==="male"?1.10938-0.0008267*sum+0.0000016*sum*sum-0.0002574*age
    :1.0994921-0.0009929*sum+0.0000023*sum*sum-0.0001392*age;
  const bf=495/density-450;
  return lines([`<span class="big">Estimated body fat: ${fmt(bf,1)}%</span>`,
   `Jackson-Pollock 3-site method, skinfold sum ${fmt(sum,1)} mm. Estimate only — technique strongly affects results.`])});
reg("conception-date-calculator",()=>{const dueVal=val("due"),lmpVal=val("lmp"),cycle=num("cycle")||28;
  let conception,basis;
  if(dueVal){const due=new Date(dueVal);if(isNaN(due))return"Enter a valid due date.";
    conception=new Date(due.getTime()-266*864e5);basis="266 days before the due date (40 weeks minus 2)"}
  else if(lmpVal){const lmp=new Date(lmpVal);if(isNaN(lmp))return"Enter a valid last-period date.";
    conception=new Date(lmp.getTime()+(cycle-14)*864e5);basis=`ovulation about ${cycle-14} days after the last period started`}
  else return"Enter a due date, or the first day of the last period.";
  const f1=new Date(conception.getTime()-5*864e5),f2=new Date(conception.getTime()+864e5);
  return lines([`<span class="big">Estimated conception: ${conception.toDateString()}</span>`,
   `Likely fertile window: ${f1.toDateString()} – ${f2.toDateString()}. Based on ${basis}. Estimate only — confirm with your doctor or midwife.`])});
reg("clarks-rule-child-dose-calculator",()=>{const adult=num("adult"),w=num("weight");
  if(!(adult>0&&w>0))return"Enter adult dose (mg) and child weight (lb).";
  return lines([`<span class="big">Estimated child dose: ${fmt(adult*w/150,2)} mg</span>`,
   `Clark's rule: adult dose × weight (lb) ÷ 150. Estimate only — always follow the medicine label and your doctor or pharmacist; many medicines dose by age or mg/kg instead.`])});
reg("delta-gap-calculator",()=>{const na=num("na"),cl=num("cl"),h=num("hco3"),alb=num("albumin");
  if([na,cl,h].some(isNaN))return"Enter sodium, chloride and bicarbonate.";
  let ag=na-cl-h;const corrected=alb>0?ag+2.5*(4-alb):ag;
  const dg=corrected-12,dh=24-h,ratio=dh!==0?dg/dh:NaN;
  return lines([`<span class="big">Delta gap: ${fmt(dg,1)} mmol/L · Delta ratio: ${isNaN(ratio)?"—":fmt(ratio,2)}</span>`,
   `Anion gap ${fmt(ag,1)}${alb>0?`, albumin-corrected ${fmt(corrected,1)}`:""} mmol/L (reference about 12). Ratio under 0.4 suggests normal-gap acidosis; 1-2 pure high-gap; over 2 added metabolic alkalosis. Education only — not a diagnosis.`])});
reg("osmolar-gap-calculator",()=>{const meas=num("measured"),na=num("na"),glu=num("glucose"),bun=num("bun"),eth=num("ethanol")||0;
  if([meas,na,glu,bun].some(isNaN))return"Enter measured osmolality, sodium, glucose and BUN.";
  const calc=2*na+glu/18+bun/2.8+eth/4.6,gap=meas-calc;
  return lines([`<span class="big">Osmolar gap: ${fmt(gap,1)} mOsm/kg</span>`,
   `Calculated osmolality ${fmt(calc,1)} vs measured ${fmt(meas,1)}. A gap over about 10 can occur with toxic alcohols and other causes. Education only — suspected poisoning is an emergency.`])});
reg("alveolar-gas-equation-calculator",()=>{const fio2=num("fio2"),patm=num("patm")||760,paco2=num("paco2"),rq=num("rq")||0.8;
  if(!(fio2>0&&fio2<=1)||isNaN(paco2)||!(rq>0))return"Enter FiO2 (0.21-1), barometric pressure and PaCO2.";
  const pao2=fio2*(patm-47)-paco2/rq;
  return lines([`<span class="big">Alveolar PAO2: ${fmt(pao2,1)} mmHg</span>`,
   `FiO2 ${fmt(fio2,2)} × (${fmt(patm,0)} − 47 water vapour) − PaCO2 ${fmt(paco2,0)} ÷ RQ ${fmt(rq,2)}. Education only — not a diagnosis.`])});
reg("aa-gradient-calculator",()=>{const alv=num("pao2alv"),art=num("pao2art"),age=num("age");
  if(isNaN(alv)||isNaN(art))return"Enter alveolar PAO2 and arterial PaO2 (mmHg).";
  const g=alv-art;
  return lines([`<span class="big">A-a gradient: ${fmt(g,1)} mmHg</span>`,
   age>0?`Age-expected on room air is about ${fmt(age/4+4,1)} mmHg. A raised gradient points to a lung gas-exchange problem; a normal one to hypoventilation or low inspired oxygen.`:"On room air, a normal gradient is roughly age ÷ 4 + 4 mmHg.",
   `Education only — not a diagnosis.`])});
reg("fena-calculator",()=>{const una=num("una"),pna=num("pna"),ucr=num("ucr"),pcr=num("pcr");
  if(!(pna>0&&ucr>0)||isNaN(una)||isNaN(pcr))return"Enter urine/serum sodium and urine/serum creatinine.";
  const f=una*pcr/(pna*ucr)*100;
  return lines([`<span class="big">FENa: ${fmt(f,2)}%</span>`,
   f<1?"Under 1% — often pre-renal (low perfusion) in acute kidney injury.":f>2?"Over 2% — often intrinsic tubular injury.":"1-2% — indeterminate range.",
   `Diuretics and chronic kidney disease distort FENa. Education only — not a diagnosis.`])});
reg("urine-output-calculator",()=>{const v=num("volume"),h=num("hours"),w=num("weight");
  if(!(v>=0&&h>0&&w>0))return"Enter urine volume (ml), hours and body weight (kg).";
  const r=v/h/w;
  return lines([`<span class="big">Urine output: ${fmt(r,2)} ml/kg/h</span>`,
   r<0.5?"Under 0.5 ml/kg/h is oliguria — a warning sign needing medical assessment.":r<=3?"Within the usual adult range (about 0.5-3 ml/kg/h).":"Over 3 ml/kg/h is polyuria — worth medical assessment.",
   `Education only — not a diagnosis.`])});
reg("has-bled-score-calculator",()=>{const ids=["htn","renal","liver","stroke","bleeding","inr","elderly","drugs","alcohol"];
  const score=ids.reduce((a,id)=>a+(num(id)>0?1:0),0);
  return lines([`<span class="big">HAS-BLED score: ${score} / 9</span>`,
   score>=3?"3 or more — high bleeding risk; guidelines advise caution, regular review and fixing modifiable factors (blood pressure, alcohol, interacting drugs).":"Under 3 — lower bleeding risk, but keep modifiable factors controlled.",
   `Education only — never stop anticoagulation without your doctor.`])});
reg("wells-pe-score-calculator",()=>{const pts=[["dvt",3],["likely",3],["hr",1.5],["immobile",1.5],["previous",1.5],["haemoptysis",1],["cancer",1]];
  const score=pts.reduce((a,[id,p])=>a+(num(id)>0?p:0),0);
  const band=score>6?"High probability":score>=2?"Moderate probability":"Low probability";
  return lines([`<span class="big">Wells PE score: ${fmt(score,1)} — ${band}</span>`,
   `Traditional bands: under 2 low, 2-6 moderate, over 6 high. Education only — suspected pulmonary embolism is an emergency; seek care immediately.`])});
reg("centor-score-calculator",()=>{let score=["fever","cough","nodes","tonsils"].reduce((a,id)=>a+(num(id)>0?1:0),0);
  const age=num("age");if(!(age>=0))return"Enter age in years, plus 1/0 for each sign.";
  score+=age<15?1:age>44?-1:0;
  const risk=score<=0?"about 1-2.5%":score===1?"about 5-10%":score===2?"about 11-17%":score===3?"about 28-35%":"about 51-53%";
  return lines([`<span class="big">Modified Centor score: ${score}</span>`,
   `Estimated strep probability ${risk}. Education only — testing and treatment decisions need a clinician.`])});
reg("alvarado-score-calculator",()=>{const pts=[["migration",1],["anorexia",1],["nausea",1],["tenderness",2],["rebound",1],["temp",1],["wbc",2],["shift",1]];
  const score=pts.reduce((a,[id,p])=>a+(num(id)>0?p:0),0);
  const band=score<=4?"Appendicitis unlikely":score<=6?"Possible — observation / imaging usually advised":score<=8?"Probable appendicitis":"Very probable appendicitis";
  return lines([`<span class="big">Alvarado score: ${score} / 10 — ${band}</span>`,
   `Education only — severe or worsening abdominal pain needs urgent medical care.`])});
reg("bode-index-calculator",()=>{const bmi=num("bmi"),fev=num("fev1"),mmrc=num("mmrc"),walk=num("walk");
  if([bmi,fev,mmrc,walk].some(isNaN))return"Enter BMI, FEV1 % predicted, mMRC grade (0-4) and 6-minute walk meters.";
  const pBmi=bmi<=21?1:0,pFev=fev>=65?0:fev>=50?1:fev>=36?2:3,
    pMmrc=mmrc<=1?0:mmrc===2?1:mmrc===3?2:3,pWalk=walk>=350?0:walk>=250?1:walk>=150?2:3;
  const total=pBmi+pFev+pMmrc+pWalk;
  return lines([`<span class="big">BODE index: ${total} / 10</span>`,
   `Points — BMI ${pBmi}, FEV1 ${pFev}, breathlessness ${pMmrc}, walk distance ${pWalk}. Higher scores mean worse COPD prognosis in studies. Education only — not a diagnosis.`])});

reg("countertop-area-calculator",()=>{const len=num("length"),depth=num("depth")||25.5,island=num("island")||0,price=num("price");
  if(!(len>0))return"Enter total counter run length in feet.";
  const area=len*depth/12+island;
  return lines([`<span class="big">Countertop area: ${fmt(area,1)} sq ft (${fmt(area*0.09290304,2)} m²)</span>`,
   `Run ${fmt(len,1)} ft × ${fmt(depth,1)} in${island?` plus island ${fmt(island,1)} sq ft`:""}. Add about 10% for waste and cutouts when ordering.`,
   price>0?`Estimated material cost at ${money(price)}/sq ft: ${money(area*price)} (excludes fabrication and installation).`:""])});
reg("backsplash-tile-calculator",()=>{const len=num("length"),h=num("height")||18,tw=num("tilew"),th=num("tileh"),waste=num("waste")||0;
  if(!(len>0&&tw>0&&th>0))return"Enter backsplash length and tile width/height.";
  const areaSqIn=len*12*h,tiles=areaSqIn/(tw*th)*(1+waste/100);
  return lines([`<span class="big">Tiles needed: ${fmt(Math.ceil(tiles),0)}</span>`,
   `Backsplash area ${fmt(areaSqIn/144,1)} sq ft, tiles ${fmt(tw,2)}×${fmt(th,2)} in, including ${fmt(waste,0)}% waste. Buy a few spares for cuts and breakage.`])});
reg("french-drain-gravel-calculator",()=>{const len=num("length"),w=num("width"),d=num("depth"),pipe=num("pipe")||0;
  if(!(len>0&&w>0&&d>0))return"Enter trench length (feet), width and depth (inches).";
  let volFt3=len*(w/12)*(d/12);
  if(pipe>0)volFt3-=len*Math.PI*Math.pow(pipe/24,2);
  const tons=volFt3*105/2000; /* ~105 lb/ft3 washed gravel */
  return lines([`<span class="big">Gravel: ${fmt(volFt3,1)} cu ft (${fmt(volFt3/27,2)} cu yd)</span>`,
   `About ${fmt(tons,2)} US tons of washed gravel${pipe>0?`, after subtracting the ${fmt(pipe,1)}-inch pipe`:""}. Add 10% for settling and spillage.`])});
reg("gutter-flow-calculator",()=>{const area=num("area"),rain=num("rain"),cap=num("capacity")||20;
  if(!(area>0&&rain>0))return"Enter roof area (sq ft) and rainfall intensity (inches/hour).";
  const gpm=area*rain*0.01039; /* 1 in/hr over 1 sq ft ≈ 0.01039 gpm */
  return lines([`<span class="big">Runoff: ${fmt(gpm,1)} gallons/minute</span>`,
   `At ${fmt(cap,0)} gpm per downspout you need about ${fmt(Math.max(1,Math.ceil(gpm/cap)),0)} downspout(s) for this roof section. Estimate only — local storm intensity and gutter size matter.`])});
reg("shadow-length-calculator",()=>{const h=num("height"),angle=num("angle"),shadow=num("shadow");
  if(!(h>0))return"Enter object height in meters.";
  if(angle>0&&angle<90)return lines([`<span class="big">Shadow length: ${fmt(h/Math.tan(angle*Math.PI/180),2)} m</span>`,
    `For a ${fmt(h,2)} m object with the sun ${fmt(angle,1)}° above the horizon, on flat ground.`]);
  if(shadow>0)return lines([`<span class="big">Sun elevation angle: ${fmt(Math.atan(h/shadow)*180/Math.PI,1)}°</span>`,
    `Shadow length would be ${fmt(shadow,2)} m for this height and angle.`]);
  return"Enter either the sun elevation angle or a measured shadow length."});
reg("tree-height-shadow-calculator",()=>{const stick=num("stick"),ss=num("stickshadow"),ts=num("treeshadow");
  if(!(stick>0&&ss>0&&ts>0))return"Enter stick height and both shadow lengths, measured at the same time.";
  return lines([`<span class="big">Estimated tree height: ${fmt(stick*ts/ss,2)} m (${fmt(stick*ts/ss*3.28084,1)} ft)</span>`,
   `Similar triangles: height ratio equals shadow ratio. Works best on flat ground with sharp shadows.`])});
reg("ladder-length-calculator",()=>{const h=num("height"),ext=num("extension")||0;
  if(!(h>0))return"Enter the height to reach in feet.";
  const reach=h+ext,len=reach/Math.cos(Math.atan(1/4));
  const sizes=[16,20,24,28,32,36,40],buy=sizes.find(s=>s>=len);
  return lines([`<span class="big">Ladder length needed: ${fmt(len,1)} ft</span>`,
   `At the safe 4-to-1 angle (base 1 ft out per 4 ft up), reaching ${fmt(reach,1)} ft including ${fmt(ext,1)} ft extension.`,
   buy?`A ${buy} ft extension ladder covers this.`:"Beyond common extension-ladder sizes — consider a lift or professional."])});
reg("heater-wattage-room-calculator",()=>{const area=num("area"),per=parseFloat(val("insulation")),ceil=num("ceiling")||8;
  if(!(area>0))return"Enter room area in square feet.";
  const watts=area*per*(ceil/8);
  return lines([`<span class="big">Heater size: about ${fmt(Math.round(watts/100)*100,0)} watts</span>`,
   `${fmt(area,0)} sq ft at ${fmt(per,1)} W/sq ft, adjusted for ${fmt(ceil,1)} ft ceilings. Estimate only — very cold climates and large windows need more.`])});
reg("dehumidifier-size-calculator",()=>{const area=num("area"),damp=val("damp");
  if(!(area>0))return"Enter area in square feet.";
  const table={moderate:[[500,22],[1000,30],[1500,35],[2000,40],[2500,45],[3000,50],[1e9,60]],
    very:[[500,30],[1000,35],[1500,40],[2000,45],[2500,50],[3000,60],[1e9,70]],
    wet:[[500,35],[1000,40],[1500,45],[2000,50],[2500,60],[3000,70],[1e9,80]]};
  const pints=table[damp].find(([max])=>area<=max)[1];
  return lines([`<span class="big">Dehumidifier capacity: about ${pints} pints/day</span>`,
   `For ${fmt(area,0)} sq ft, ${damp==="moderate"?"moderately damp":damp==="very"?"very damp":"wet"} conditions (Energy Star style sizing). Fix water sources first; a drain hose avoids emptying.`])});
reg("air-changes-ach-calculator",()=>{const l=num("length"),w=num("width"),h=num("height")||8,cfm=num("cfm"),target=num("target");
  if(!(l>0&&w>0))return"Enter room length and width in feet.";
  const vol=l*w*h;
  if(cfm>0)return lines([`<span class="big">Air changes: ${fmt(cfm*60/vol,2)} ACH</span>`,
    `Room volume ${fmt(vol,0)} cu ft, airflow ${fmt(cfm,0)} CFM. Homes often aim for 0.35-1 ACH fresh air; workshops and gyms more.`]);
  if(target>0)return lines([`<span class="big">Airflow needed: ${fmt(target*vol/60,0)} CFM</span>`,
    `For ${fmt(target,2)} ACH in a ${fmt(vol,0)} cu ft room.`]);
  return"Enter either airflow (CFM) or a target ACH."});
reg("duct-size-cfm-calculator",()=>{const cfm=num("cfm"),vel=num("velocity")||700;
  if(!(cfm>0&&vel>0))return"Enter airflow in CFM.";
  const areaIn2=cfm/vel*144,diam=2*Math.sqrt(areaIn2/Math.PI);
  const std=[4,5,6,7,8,9,10,12,14,16,18,20,24],buy=std.find(s=>s>=diam);
  return lines([`<span class="big">Round duct diameter: ${fmt(diam,1)} inches</span>`,
   `Cross-section ${fmt(areaIn2,1)} sq in at ${fmt(vel,0)} ft/min.${buy?` Use a standard ${buy}-inch duct.`:""} Estimate only — static pressure and fittings need professional HVAC design.`])});
reg("pipe-flow-velocity-calculator",()=>{const gpm=num("flow"),d=num("diameter");
  if(!(gpm>0&&d>0))return"Enter flow rate (gallons/minute) and inside diameter (inches).";
  const vel=0.4085*gpm/(d*d); /* ft/s */
  return lines([`<span class="big">Velocity: ${fmt(vel,2)} ft/s (${fmt(vel*0.3048,2)} m/s)</span>`,
   vel>8?"Above 8 ft/s — noisy and erosive for household plumbing; a larger pipe is usually advised.":
   vel>=2?"Within the common 2-8 ft/s design range for water pipes.":"Under 2 ft/s — gentle flow; check for air-lock or sediment issues in some systems.",
   `Estimate only.`])});
reg("propane-tank-runtime-calculator",()=>{const size=num("size"),btu=num("btu"),full=num("full"),cur=num("current");
  const out=[];
  if(full>0&&cur>0){const tare=full-size,left=Math.max(0,cur-tare);
    out.push(`<span class="big">Propane remaining: about ${fmt(left,1)} lb (${fmt(left*4.24,1)} litres)</span>`);
    if(btu>0)out.push(`That runs a ${fmt(btu,0)} BTU/hour appliance for about ${fmt(left*21600/btu,1)} hours.`)}
  else if(size>0&&btu>0){out.push(`<span class="big">Runtime: about ${fmt(size*21600/btu,1)} hours</span>`);
    out.push(`A full ${fmt(size,0)} lb tank holds about ${fmt(size*21600,0)} BTU (21,600 BTU per lb). At ${fmt(btu,0)} BTU/hour that is ${fmt(size*21600/btu/24,2)} days of continuous use.`)}
  else return"Enter tank size and appliance BTU/hour, or full and current tank weights.";
  out.push("Estimate only — cold weather and partial fills reduce usable propane. Follow propane safety rules.");
  return lines(out)});
reg("wire-gauge-ampacity-lookup",()=>{const table={"14":[15,1.628],"12":[20,2.053],"10":[30,2.588],"8":[40,3.264],
   "6":[55,4.115],"4":[70,5.189],"2":[95,6.544],"1":[110,7.348],"0":[125,8.252],"00":[145,9.266],"000":[165,10.4],"0000":[195,11.68]};
  const amps=num("amps");
  const gaugeLabel=g=>/^0+$/.test(g)?g.length+"/0":g;
  if(amps>0){const order=["14","12","10","8","6","4","2","1","0","00","000","0000"];
    const g=order.find(k=>table[k][0]>=amps);
    return lines([`<span class="big">Minimum copper gauge for ${fmt(amps,0)} A: ${g?gaugeLabel(g)+" AWG":"larger than 4/0 AWG"}</span>`,
     `Based on typical 60°C ampacity. Breaker size, insulation rating, conduit fill and local code all matter — use a licensed electrician.`])}
  const g=val("gauge"),[amp,dia]=table[g];
  return lines([`<span class="big">${gaugeLabel(g)} AWG copper: about ${amp} A</span>`,
   `Conductor diameter about ${fmt(dia,2)} mm. Typical 60°C ampacity for general wiring; 75/90°C insulation allows more. General guide only — follow local electrical code.`])});
reg("pte-to-ielts-converter",()=>{const p=num("pte");
  if(!(p>=10&&p<=90))return"Enter a PTE Academic score between 10 and 90.";
  const bands=[[85,"8.5-9.0"],[76,"8.0"],[68,"7.5"],[58,"7.0"],[51,"6.5"],[42,"6.0"],[36,"5.5"],[30,"5.0"],[23,"4.5"],[0,"4.0 or below"]];
  const band=bands.find(([min])=>p>=min)[1];
  return lines([`<span class="big">PTE ${fmt(p,0)} ≈ IELTS ${band}</span>`,
   `Approximate concordance only — universities and visa rules set their own accepted scores.`])});
reg("duolingo-to-ielts-converter",()=>{const d=num("det");
  if(!(d>=10&&d<=160))return"Enter a Duolingo English Test score between 10 and 160.";
  const bands=[[145,"8.0-8.5"],[135,"7.5"],[125,"7.0"],[115,"6.5"],[105,"6.0"],[95,"5.5"],[85,"5.0"],[75,"4.5"],[0,"4.0 or below"]];
  const band=bands.find(([min])=>d>=min)[1];
  return lines([`<span class="big">Duolingo ${fmt(d,0)} ≈ IELTS ${band}</span>`,
   `Approximate concordance only — institutions set their own accepted scores.`])});
reg("ects-credit-hours-calculator",()=>{const c=num("credits"),h=num("hours")||28;
  if(!(c>0))return"Enter ECTS credits.";
  return lines([`<span class="big">${fmt(c,1)} ECTS ≈ ${fmt(c*h,0)} workload hours</span>`,
   `At ${fmt(h,0)} hours per credit (the usual range is 25-30). A full-time year is 60 ECTS, about ${fmt(60*h,0)} hours.`])});
reg("percentile-rank-calculator",()=>{const scores=T().split(/[\s,]+/).map(Number).filter(x=>!isNaN(x)),score=num("score");
  if(!scores.length||isNaN(score))return"Enter the list of scores and your score.";
  const below=scores.filter(s=>s<score).length,ties=scores.filter(s=>s===score).length;
  const pr=(below+0.5*ties)/scores.length*100;
  return lines([`<span class="big">Percentile rank: ${fmt(pr,1)}</span>`,
   `Score ${fmt(score,2)} is above ${below} of ${scores.length} scores (${ties} tied). Standard formula: (below + half of ties) ÷ total × 100.`])});
reg("stanine-score-converter",()=>{let z=num("z");const pct=num("percentile");
  if(isNaN(z)&&pct>0&&pct<100){const p=pct/100;
    const a=[-3.969683028665376e1,2.209460984245205e2,-2.759285984469534e2,1.383577518672690e2,-3.066479806614716e1,2.506628277459239];
    const b=[-5.447609879822406e1,1.615858368580409e2,-1.556989798598866e2,6.680131188771972e1,-1.328068155288572e1];
    const c=[-7.784894002430293e-3,-3.223964580411365e-1,-2.400758277161838,-2.549732539343734,4.374664141464968,2.938163982698783];
    const d=[7.784695709041462e-3,3.224671290700398e-1,2.445134137142996,3.754408661907416];
    const plow=0.02425;let q,r;
    if(p<plow){q=Math.sqrt(-2*Math.log(p));z=(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1)}
    else if(p<=1-plow){q=p-0.5;r=q*q;z=(((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1)}
    else{q=Math.sqrt(-2*Math.log(1-p));z=-(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1)}}
  if(isNaN(z))return"Enter a z-score, or a percentile between 0 and 100.";
  const bounds=[-1.75,-1.25,-0.75,-0.25,0.25,0.75,1.25,1.75];
  const stanine=bounds.filter(b=>z>=b).length+1;
  return lines([`<span class="big">Stanine: ${stanine} / 9</span>`,
   `Z-score ${fmt(z,2)}. Stanines 1-3 are below average, 4-6 average, 7-9 above average.`])});
reg("bibtex-generator",()=>{const type=val("type"),author=val("author").trim(),title=val("title").trim(),
   source=val("source").trim(),year=val("year").trim();
  if(!author||!title)return"Enter at least author and title.";
  let key=val("key").trim();
  if(!key){const surname=author.split(",")[0].split(/\s+/).pop().toLowerCase().replace(/[^a-z]/g,"");
    const word=(title.toLowerCase().match(/[a-z]{3,}/)||["work"])[0];
    key=surname+(year||"")+word}
  const field=type==="article"?"journal":type==="book"?"publisher":"howpublished";
  const rows=[`@${type}{${key},`,`  author = {${author}},`,`  title = {${title}},`];
  if(source)rows.push(`  ${field} = {${source}},`);
  if(year)rows.push(`  year = {${year}},`);
  rows.push("}");
  return outText(rows.join("\n"))});
reg("homework-time-calculator",()=>{const g=num("grade");
  if(!(g>=1&&g<=12))return"Enter a grade level from 1 to 12.";
  const mins=g*10;
  return lines([`<span class="big">About ${mins} minutes per night</span>`,
   `The 10-minute rule: 10 minutes × grade ${fmt(g,0)}. A guideline supported by the US NEA/PTA — actual school policies vary, and reading time is often extra.`])});
reg("grade-level-by-age-calculator",()=>{let age=num("age");const dobVal=val("dob");
  if(dobVal){const dob=new Date(dobVal);if(isNaN(dob))return"Enter a valid date of birth.";
    const now=new Date(),cutoff=new Date(now.getFullYear(),8,1); /* Sep 1 */
    age=cutoff.getFullYear()-dob.getFullYear()-((cutoff<new Date(cutoff.getFullYear(),dob.getMonth(),dob.getDate()))?1:0)}
  if(!(age>=3&&age<=19))return"Enter an age between 3 and 19, or a date of birth.";
  const grade=age-5;
  const label=grade<0?"Preschool":grade===0?"Kindergarten":grade>12?"Beyond 12th grade (college age)":
    grade+(grade===1?"st":grade===2?"nd":grade===3?"rd":"th")+" grade";
  return lines([`<span class="big">Age ${fmt(age,0)} ≈ ${label} (US)</span>`,
   `Using the common September 1 cutoff: kindergarten at 5, then one grade per year. Cutoffs and redshirting vary by state and district.`])});

function parseJsonInput(){try{return{ok:true,data:JSON.parse(T())}}catch(e){return{ok:false,err:e.message}}}
reg("json-path-extractor",()=>{const p=parseJsonInput();if(!p.ok)return"Invalid JSON: "+esc(p.err);
  const path=val("path").trim().replace(/^\$\.?/,"");
  if(!path)return outText(JSON.stringify(p.data,null,2));
  const parts=[];const re=/([^.[\]]+)|\[(\d+)\]|\["([^"]+)"\]|\['([^']+)'\]/g;let m;
  while((m=re.exec(path))!==null)parts.push(m[1]!==undefined?m[1]:m[2]!==undefined?Number(m[2]):m[3]!==undefined?m[3]:m[4]);
  let cur=p.data;
  for(const part of parts){if(cur===null||typeof cur!=="object"||!(part in cur))
    return`Path not found at "${esc(String(part))}". Check the path against your JSON structure.`;
    cur=cur[part]}
  return outText(typeof cur==="string"?cur:JSON.stringify(cur,null,2))});
function jsonSchemaOf(v){
  if(v===null)return{type:"null"};
  if(Array.isArray(v))return{type:"array",items:v.length?jsonSchemaOf(v[0]):{}};
  const t=typeof v;
  if(t==="object"){const props={},req=[];
    for(const[k,val2]of Object.entries(v)){props[k]=jsonSchemaOf(val2);req.push(k)}
    return{type:"object",properties:props,required:req,additionalProperties:false}}
  if(t==="number")return{type:Number.isInteger(v)?"integer":"number"};
  if(t==="boolean")return{type:"boolean"};
  return{type:"string"}}
reg("json-schema-generator",()=>{const p=parseJsonInput();if(!p.ok)return"Invalid JSON: "+esc(p.err);
  const schema=Object.assign({$schema:"https://json-schema.org/draft/2020-12/schema"},jsonSchemaOf(p.data));
  return outText(JSON.stringify(schema,null,2))});
function zodOf(v,indent){
  if(v===null)return"z.null()";
  if(Array.isArray(v))return`z.array(${v.length?zodOf(v[0],indent):"z.unknown()"})`;
  const t=typeof v;
  if(t==="object"){const rows=Object.entries(v).map(([k,val2])=>
      `${indent}  ${/^[A-Za-z_$][\w$]*$/.test(k)?k:JSON.stringify(k)}: ${zodOf(val2,indent+"  ")}`);
    return`z.object({\n${rows.join(",\n")}\n${indent}})`}
  if(t==="number")return Number.isInteger(v)?"z.number().int()":"z.number()";
  if(t==="boolean")return"z.boolean()";
  return"z.string()"}
reg("zod-schema-generator",()=>{const p=parseJsonInput();if(!p.ok)return"Invalid JSON: "+esc(p.err);
  const name=(val("name").trim()||"schema").replace(/[^\w$]/g,"");
  return outText(`import { z } from "zod";\n\nconst ${name} = ${zodOf(p.data,"")};\n\ntype ${name.charAt(0).toUpperCase()+name.slice(1)} = z.infer<typeof ${name}>;`)});
function parseCsv(text){
  const rows=[];let row=[],cell="",quoted=false;
  for(let i=0;i<text.length;i++){const ch=text[i];
    if(quoted){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=ch}
    else if(ch==='"')quoted=true;
    else if(ch===","){row.push(cell);cell=""}
    else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&text[i+1]==="\n")i++;
      row.push(cell);cell="";if(row.length>1||row[0]!=="")rows.push(row);row=[]}
    else cell+=ch}
  row.push(cell);if(row.length>1||row[0]!=="")rows.push(row);
  return rows}
reg("csv-to-html-table-converter",()=>{const rows=parseCsv(T().trim());
  if(!rows.length)return"Paste some CSV data first.";
  const tr=(cells,tag)=>"    <tr>"+cells.map(c=>`<${tag}>${esc(c)}</${tag}>`).join("")+"</tr>";
  const out=["<table>","  <thead>",tr(rows[0],"th"),"  </thead>","  <tbody>",
    ...rows.slice(1).map(r=>tr(r,"td")),"  </tbody>","</table>"];
  return outText(out.join("\n"))});
reg("markdown-table-to-csv-converter",()=>{const linesIn=T().split("\n").map(l=>l.trim()).filter(l=>l.startsWith("|"));
  if(linesIn.length<2)return"Paste a Markdown table (rows starting with |).";
  const rows=linesIn.filter(l=>!/^\|[\s:|-]+\|$/.test(l))
    .map(l=>l.replace(/^\||\|$/g,"").split("|").map(c=>c.trim()));
  const csvCell=c=>/[",\n]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c;
  return outText(rows.map(r=>r.map(csvCell).join(",")).join("\n"))});
reg("html-beautifier",()=>{const html=T().trim();if(!html)return"Paste HTML first.";
  const voidTags=new Set(["area","base","br","col","embed","hr","img","input","link","meta","source","track","wbr"]);
  const tokens=html.replace(/>\s+</g,"><").split(/(<[^>]+>)/).filter(Boolean);
  let depth=0;const out=[];
  for(const tok of tokens){
    if(tok.startsWith("</")){depth=Math.max(0,depth-1);out.push("  ".repeat(depth)+tok)}
    else if(tok.startsWith("<")){out.push("  ".repeat(depth)+tok);
      const name=(tok.match(/^<([a-zA-Z][\w-]*)/)||[])[1];
      if(name&&!voidTags.has(name.toLowerCase())&&!tok.endsWith("/>")&&!tok.startsWith("<!"))depth++}
    else out.push("  ".repeat(depth)+tok.trim())}
  return outText(out.join("\n"))});
reg("css-beautifier",()=>{const css=T().trim();if(!css)return"Paste CSS first.";
  let depth=0;const out=[];
  const cleaned=css.replace(/\s+/g," ").replace(/\s*([{}:;,])\s*/g,"$1");
  for(const part of cleaned.split(/([{};])/)){
    if(part==="{" ){out[out.length-1]+=" {";depth++}
    else if(part==="}"){depth=Math.max(0,depth-1);out.push("  ".repeat(depth)+"}")}
    else if(part===";"){out[out.length-1]+=";"}
    else if(part.trim()){const isDecl=depth>0&&part.includes(":");
      out.push("  ".repeat(depth)+(isDecl?part.replace(":",": "):part.trim()))}}
  return outText(out.join("\n"))});
reg("xml-validator",()=>{const xml=T().trim();if(!xml)return"Paste XML first.";
  const stack=[];let roots=0,i=0;
  const tagRe=/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/?([A-Za-z_][\w.:-]*)((?:\s+[A-Za-z_][\w.:-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  let m,lastIndex=0;
  while((m=tagRe.exec(xml))!==null){
    const between=xml.slice(lastIndex,m.index);
    if(between.includes("<"))return`Not well-formed: stray "<" in text near position ${lastIndex+between.indexOf("<")}. Escape it as &lt;.`;
    lastIndex=tagRe.lastIndex;
    if(!m[1])continue;
    const closing=m[0].startsWith("</"),selfClose=m[3]==="/";
    if(closing){const open=stack.pop();
      if(open!==m[1])return`Not well-formed: closing tag </${m[1]}> does not match ${open?"<"+open+">":"any open tag"}.`}
    else if(!selfClose){if(stack.length===0)roots++;stack.push(m[1])}
    else if(stack.length===0)roots++}
  if(xml.slice(lastIndex).includes("<"))return'Not well-formed: stray "<" at the end.';
  if(stack.length)return`Not well-formed: unclosed tag <${stack[stack.length-1]}>.`;
  if(roots!==1)return`Not well-formed: XML needs exactly one root element, found ${roots}.`;
  return`<span class="big">Well-formed XML ✓</span>\nTags balance and there is a single root element. (Schema/DTD validity not checked.)`});
reg("regex-pattern-generator",()=>{const patterns={
   email:["^[\\w.+-]+@[\\w-]+\\.[\\w.-]+$","Basic email shape; full RFC validation needs a parser or confirmation mail."],
   url:["^https?:\\/\\/[^\\s/$.?#].[^\\s]*$","http/https URL with a host."],
   phone:["^\\+?[1-9]\\d{7,14}$","International format: optional +, country code, 8-15 digits total (E.164)."],
   date:["^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$","YYYY-MM-DD shape; does not check month lengths."],
   ipv4:["^(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(\\.(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)){3}$","Dotted IPv4 with each octet 0-255."],
   hexcolor:["^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$","#RGB or #RRGGBB hex colour."],
   slug:["^[a-z0-9]+(?:-[a-z0-9]+)*$","Lowercase words joined by single hyphens."],
   username:["^[a-zA-Z0-9_]{3,20}$","3-20 letters, numbers or underscores."],
   password:["^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^\\w\\s]).{12,}$","12+ chars with lower, upper, digit and symbol. Length matters most."],
   creditcard:["^\\d{13,19}$","Digits only, 13-19 long; verify with the Luhn check, not regex alone."],
   uuid:["^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$","Canonical UUID with hyphens."],
   hashtag:["#[\\p{L}\\p{N}_]+","Hashtag with Unicode letters (use the u flag)."]};
  const[pattern,note]=patterns[val("pattern")];
  const test=val("test").trim();
  let verdict="";
  if(test){try{verdict=new RegExp(pattern,"u").test(test)?`Test "${test}": MATCH ✓`:`Test "${test}": no match.`}
    catch(e){verdict="Test could not run in this browser."}}
  return outText(pattern)+"\n"+note+(verdict?"\n"+verdict:"")});
reg("cron-to-systemd-timer-converter",()=>{const parts=T().trim().split(/\s+/);
  const name=(val("name").trim()||"my-job").replace(/[^\w-]/g,"-");
  if(parts.length!==5)return"Enter a 5-field cron expression, e.g. 30 2 * * * (minute hour day month weekday).";
  const[min,hour,dom,mon,dow]=parts;
  const num2=s=>s==="*"?"*":s.padStart(2,"0");
  let cal;
  if(min.startsWith("*/")&&hour==="*"&&dom==="*"&&mon==="*"&&dow==="*")
    cal=`*:0/${min.slice(2)}:00`;
  else if(/^\d+$/.test(min)&&hour==="*"&&dom==="*"&&mon==="*"&&dow==="*")
    cal=`*:${num2(min)}:00`;
  else if(/^\d+$/.test(min)&&/^\d+$/.test(hour)){
    const days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
    const dayPart=dow==="*"?"":(days[Number(dow)%7]||"")+" ";
    cal=`${dayPart}*-${num2(mon)}-${num2(dom)} ${num2(hour)}:${num2(min)}:00`}
  else return"That cron pattern is too complex for a direct conversion. systemd OnCalendar supports ranges and lists — convert manually or simplify the schedule.";
  return outText([`# /etc/systemd/system/${name}.timer`,"[Unit]",`Description=Timer for ${name}`,"",
    "[Timer]",`OnCalendar=${cal}`,"Persistent=true","",`[Install]`,"WantedBy=timers.target","",
    `# Enable with: systemctl enable --now ${name}.timer`,
    `# Check syntax with: systemd-analyze calendar "${cal}"`].join("\n"))});
reg("dockerfile-generator",()=>{const stack=val("stack"),port=num("port")||3000,start=val("start").trim();
  const templates={
   node:["FROM node:22-alpine","WORKDIR /app","COPY package*.json ./","RUN npm ci --omit=dev","COPY . .",
     "USER node",`EXPOSE ${port}`,`CMD ${JSON.stringify((start||"npm start").split(/\s+/))}`],
   python:["FROM python:3.13-slim","WORKDIR /app","COPY requirements.txt .",
     "RUN pip install --no-cache-dir -r requirements.txt","COPY . .",
     "RUN useradd --create-home appuser","USER appuser",`EXPOSE ${port}`,
     `CMD ${JSON.stringify((start||"python app.py").split(/\s+/))}`],
   go:["FROM golang:1.24-alpine AS build","WORKDIR /src","COPY . .",
     "RUN go build -o /app/server .","","FROM alpine:3.21","COPY --from=build /app/server /usr/local/bin/server",
     "USER nobody",`EXPOSE ${port}`,`CMD ${JSON.stringify((start||"server").split(/\s+/))}`],
   static:["FROM nginx:alpine","COPY . /usr/share/nginx/html","EXPOSE 80",
     'CMD ["nginx", "-g", "daemon off;"]']};
  return outText(templates[stack].join("\n"))+
    "\nStarter template — pin versions, add a .dockerignore, and test before production."});
reg("docker-run-to-compose-converter",()=>{let cmd=T().trim().replace(/\\\n/g," ");
  if(!cmd)return"Paste a docker run command.";
  cmd=cmd.replace(/^docker\s+(container\s+)?run\s+/,"");
  const tokens=[];const re=/"([^"]*)"|'([^']*)'|(\S+)/g;let m;
  while((m=re.exec(cmd))!==null)tokens.push(m[1]!==undefined?m[1]:m[2]!==undefined?m[2]:m[3]);
  const svc={};const ports=[],env=[],vols=[];let image="",command=[],name="app",restart="";
  for(let i=0;i<tokens.length;i++){const t=tokens[i];
    if(image){command.push(t);continue}
    if(t==="-d"||t==="--detach"||t==="--rm"||t==="-i"||t==="-t"||t==="-it")continue;
    else if(t==="--name")name=tokens[++i]||name;
    else if(t.startsWith("--name="))name=t.slice(7);
    else if(t==="-p"||t==="--publish")ports.push(tokens[++i]);
    else if(t.startsWith("-p")&&t.length>2)ports.push(t.slice(2));
    else if(t==="-e"||t==="--env")env.push(tokens[++i]);
    else if(t.startsWith("-e")&&t.length>2)env.push(t.slice(2));
    else if(t==="-v"||t==="--volume")vols.push(tokens[++i]);
    else if(t.startsWith("-v")&&t.length>2)vols.push(t.slice(2));
    else if(t==="--restart")restart=tokens[++i];
    else if(t.startsWith("--restart="))restart=t.slice(10);
    else if(t.startsWith("-")){/* unknown flag: skip its value if it looks like one */
      if(!t.includes("=")&&tokens[i+1]&&!tokens[i+1].startsWith("-")&&!/[:/]/.test(tokens[i+1]))i++}
    else image=t}
  if(!image)return"Could not find the image name in that command.";
  const rows=["services:",`  ${name}:`,`    image: ${image}`];
  if(command.length)rows.push(`    command: ${command.join(" ")}`);
  if(ports.length){rows.push("    ports:");ports.forEach(p=>rows.push(`      - "${p}"`))}
  if(env.length){rows.push("    environment:");env.forEach(e=>rows.push(`      - ${e}`))}
  if(vols.length){rows.push("    volumes:");vols.forEach(v=>rows.push(`      - ${v}`))}
  if(restart)rows.push(`    restart: ${restart}`);
  return outText(rows.join("\n"))+"\nCommon flags converted — review before use; unusual flags may be dropped."});
reg("caddyfile-generator",()=>{const domain=val("domain").trim(),mode=val("mode"),target=val("target").trim();
  if(!domain)return"Enter your domain, e.g. example.com.";
  const rows=[domain+" {"];
  if(mode==="proxy")rows.push(`\treverse_proxy localhost:${target||"3000"}`);
  else{rows.push(`\troot * ${target||"/var/www/html"}`,"\tfile_server","\tencode gzip")}
  rows.push("}");
  return outText(rows.join("\n"))+"\nCaddy obtains HTTPS certificates automatically once DNS points at your server."});
reg("llms-txt-generator",()=>{const name=val("name").trim(),summary=val("summary").trim();
  if(!name)return"Enter your site name.";
  const rows=[`# ${name}`,""];
  if(summary)rows.push(`> ${summary}`,"");
  const links=val("links").split("\n").map(l=>l.trim()).filter(Boolean);
  if(links.length){rows.push("## Key pages","");
    for(const l of links){const[title,url]=l.split("|").map(s=>s.trim());
      rows.push(url?`- [${title}](${url})`:`- ${title}`)}}
  return outText(rows.join("\n"))+"\nSave as /llms.txt at your site root."});
reg("api-key-generator",()=>{const count=Math.min(100,Math.max(1,Math.round(num("count")||5))),
   len=Math.min(256,Math.max(8,Math.round(num("length")||32))),format=val("format"),prefix=val("prefix");
  const bytes=new Uint8Array(len);const keys=[];
  for(let k=0;k<count;k++){crypto.getRandomValues(bytes);let key;
    if(format==="hex")key=[...bytes].map(b=>b.toString(16).padStart(2,"0")).join("").slice(0,len);
    else if(format==="base64url")key=btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"").slice(0,len);
    else{const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
      key=[...bytes].map(b=>chars[b%chars.length]).join("").slice(0,len)}
    keys.push(prefix+key)}
  return outText(keys.join("\n"))+"\nGenerated locally with secure randomness. Store keys in a secrets manager, never in code."});
reg("jwt-generator",async()=>{const p=parseJsonInput();if(!p.ok)return"Payload must be valid JSON: "+esc(p.err);
  const secret=val("secret");if(!secret)return"Enter a secret key (it never leaves your browser).";
  const payload=Object.assign({},p.data);
  const expiry=num("expiry");
  if(expiry>0)payload.exp=Math.floor(Date.now()/1000)+Math.round(expiry*60);
  const b64url=s=>btoa(unescape(encodeURIComponent(s))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  const unsigned=b64url(JSON.stringify({alg:"HS256",typ:"JWT"}))+"."+b64url(JSON.stringify(payload));
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),
    {name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(unsigned));
  const sigB64=btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  return outText(unsigned+"."+sigB64)+"\nHS256 token signed locally. Anyone with the secret can forge tokens — keep it private."});

function unicodeMapText(fn){return outText([...T()].map(fn).join(""))}
reg("double-struck-text-generator",()=>{const special={C:"ℂ",H:"ℍ",N:"ℕ",P:"ℙ",Q:"ℚ",R:"ℝ",Z:"ℤ"};
  return unicodeMapText(ch=>{
    if(special[ch])return special[ch];
    if(ch>="A"&&ch<="Z")return String.fromCodePoint(0x1D538+ch.charCodeAt(0)-65);
    if(ch>="a"&&ch<="z")return String.fromCodePoint(0x1D552+ch.charCodeAt(0)-97);
    if(ch>="0"&&ch<="9")return String.fromCodePoint(0x1D7D8+ch.charCodeAt(0)-48);
    return ch})});
reg("circled-text-generator",()=>unicodeMapText(ch=>{
  if(ch>="A"&&ch<="Z")return String.fromCodePoint(0x24B6+ch.charCodeAt(0)-65);
  if(ch>="a"&&ch<="z")return String.fromCodePoint(0x24D0+ch.charCodeAt(0)-97);
  if(ch>="1"&&ch<="9")return String.fromCodePoint(0x2460+ch.charCodeAt(0)-49);
  if(ch==="0")return"⓪";
  return ch}));
reg("squared-text-generator",()=>unicodeMapText(ch=>{
  const up=ch.toUpperCase();
  if(up>="A"&&up<="Z"&&/[A-Za-z]/.test(ch))return String.fromCodePoint(0x1F130+up.charCodeAt(0)-65);
  return ch}));
reg("parenthesized-text-generator",()=>unicodeMapText(ch=>{
  const low=ch.toLowerCase();
  if(low>="a"&&low<="z"&&/[A-Za-z]/.test(ch))return String.fromCodePoint(0x249C+low.charCodeAt(0)-97);
  if(ch>="1"&&ch<="9")return String.fromCodePoint(0x2474+ch.charCodeAt(0)-49);
  return ch}));
reg("underlined-text-generator",()=>unicodeMapText(ch=>ch===" "||ch==="\n"?ch:ch+"̲"));
reg("overlined-text-generator",()=>unicodeMapText(ch=>ch===" "||ch==="\n"?ch:ch+"̅"));
reg("wavy-text-generator",()=>unicodeMapText(ch=>ch===" "||ch==="\n"?ch:ch+"̴"));
reg("remove-emoji-from-text",()=>{const before=T();
  const cleaned=before.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F\u200D]/gu,"")
    .replace(/[ \t]{2,}/g," ").replace(/ +\n/g,"\n").trim();
  return outText(cleaned)+`\nRemoved ${[...before].length-[...cleaned].length} character(s).`});
reg("unique-word-counter",()=>{const words=T().toLowerCase().match(/[\p{L}\p{N}']+/gu)||[];
  if(!words.length)return"Paste some text first.";
  const counts=new Map();words.forEach(w=>counts.set(w,(counts.get(w)||0)+1));
  const top=[...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,10);
  return lines([`<span class="big">${fmt(counts.size,0)} unique words</span>`,
   `Total words: ${fmt(words.length,0)} · Vocabulary richness (unique ÷ total): ${fmt(counts.size/words.length*100,1)}%`,
   `Most repeated: ${top.map(([w,n])=>`${esc(w)} (${n})`).join(", ")}`])});
reg("sentence-case-converter",()=>{const text=T().trim();if(!text)return"Paste text first.";
  const lowered=text.toLowerCase().replace(/\bi\b/g,"I");
  const result=lowered.replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g,m=>m.toUpperCase());
  return outText(result)});
IMG["image-mirror-effect-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);const mode=val("mode");
  if(mode==="left"||mode==="right"){const half=Math.floor(c.width/2);
    ctx.save();ctx.translate(c.width,0);ctx.scale(-1,1);
    ctx.drawImage(c,mode==="left"?0:half,0,half,c.height,mode==="left"?0:half,0,half,c.height);ctx.restore()}
  else{const half=Math.floor(c.height/2);
    ctx.save();ctx.translate(0,c.height);ctx.scale(1,-1);
    ctx.drawImage(c,0,mode==="top"?0:half,c.width,half,0,mode==="top"?0:half,c.width,half);ctx.restore()}
  return"Mirror effect applied — symmetrical image ready."});
IMG["image-exif-remover"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0);
  return"Metadata stripped by re-encoding. The download contains no EXIF, GPS or camera data."});
IMG["image-to-ascii-art-converter"]=async()=>{const fileEl=$("image-file");
  if(!fileEl||!fileEl.files.length)return"Choose an image first.";
  const img=await loadImage(fileEl.files[0]);
  const width=Math.min(200,Math.max(20,Math.round(num("width")||80)));
  const height=Math.max(1,Math.round(width*img.height/img.width*0.5));
  const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext("2d");ctx.drawImage(img,0,0,width,height);
  const data=ctx.getImageData(0,0,width,height).data;
  const chars="@%#*+=-:. ";
  const rows=[];
  for(let y=0;y<height;y++){let row="";
    for(let x=0;x<width;x++){const o=(y*width+x)*4;
      const lum=(0.2126*data[o]+0.7152*data[o+1]+0.0722*data[o+2])/255;
      row+=chars[Math.min(chars.length-1,Math.floor((1-lum)*chars.length))]}
    rows.push(row.replace(/\s+$/,""))}
  return outText(rows.join("\n"))+`\nASCII art ${width}×${height} characters. Use a monospace font to view it.`};
IMG["image-sketch-effect-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const src=ctx.getImageData(0,0,c.width,c.height),out=ctx.createImageData(c.width,c.height);
  const sp=src.data,op=out.data,W=c.width,H=c.height;
  const strength=Math.min(10,Math.max(1,num("strength")||5));
  const gray=new Float32Array(W*H);
  for(let i=0;i<W*H;i++)gray[i]=0.2126*sp[i*4]+0.7152*sp[i*4+1]+0.0722*sp[i*4+2];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;
    const gx=gray[y*W+Math.min(W-1,x+1)]-gray[y*W+Math.max(0,x-1)];
    const gy=gray[Math.min(H-1,y+1)*W+x]-gray[Math.max(0,y-1)*W+x];
    const edge=Math.sqrt(gx*gx+gy*gy)*strength/2;
    const v=Math.max(0,Math.min(255,255-edge));
    op[i*4]=op[i*4+1]=op[i*4+2]=v;op[i*4+3]=255}
  ctx.putImageData(out,0,0);return"Pencil-sketch effect applied."});

reg("circle-sector-calculator",()=>{const r=num("radius"),angle=num("angle");
  if(!(r>0&&angle>0&&angle<=360))return"Enter radius and central angle (0-360 degrees).";
  const rad=angle*Math.PI/180,area=0.5*r*r*rad,arc=r*rad,chord=2*r*Math.sin(rad/2);
  return lines([`<span class="big">Sector area: ${fmt(area,4)}</span>`,
   `Arc length: ${fmt(arc,4)} · Chord length: ${fmt(chord,4)} · Sector perimeter: ${fmt(arc+2*r,4)} (same units as radius).`])});
reg("torus-volume-calculator",()=>{const R=num("major"),r=num("minor");
  if(!(R>0&&r>0))return"Enter major radius R and minor radius r.";
  const vol=2*Math.PI*Math.PI*R*r*r,area=4*Math.PI*Math.PI*R*r;
  return lines([`<span class="big">Volume: ${fmt(vol,4)}</span>`,
   `Surface area: ${fmt(area,4)} (cubic/square units matching your radii).${r>=R?" Note: r ≥ R makes a self-intersecting spindle torus; formulas still shown.":""}`])});
reg("sum-of-series-calculator",()=>{const kind=val("kind"),n=Math.round(num("n")),a=num("a"),r=num("r");
  if(!(n>=1))return"Enter number of terms n (1 or more).";
  let sum,label;
  if(kind==="natural"){sum=n*(n+1)/2;label=`1 + 2 + … + ${n}`}
  else if(kind==="squares"){sum=n*(n+1)*(2*n+1)/6;label=`1² + 2² + … + ${n}²`}
  else if(kind==="cubes"){const t=n*(n+1)/2;sum=t*t;label=`1³ + 2³ + … + ${n}³`}
  else{if(isNaN(a)||isNaN(r))return"For a geometric series enter first term a and ratio r.";
    sum=r===1?a*n:a*(1-Math.pow(r,n))/(1-r);label=`geometric series, a=${fmt(a,4)}, r=${fmt(r,4)}, ${n} terms`}
  return lines([`<span class="big">Sum: ${fmt(sum,4)}</span>`,`Series: ${label}.`,
   kind==="geometric"&&Math.abs(r)<1?`Infinite sum (n → ∞) would be ${fmt(a/(1-r),4)}.`:""])});
reg("antilog-calculator",()=>{const v=num("value"),base=num("base")||10;
  if(isNaN(v)||!(base>0)||base===1)return"Enter the log value and a base (not 1).";
  const result=Math.pow(base,v);
  return lines([`<span class="big">Antilog: ${fmt(result,6)}</span>`,
   `${fmt(base,4)} raised to the power ${fmt(v,4)} = ${fmt(result,6)}.`])});
reg("significant-figures-calculator",()=>{const raw=T().trim();
  if(!raw||isNaN(Number(raw)))return"Enter a number, e.g. 0.0045600.";
  let s=raw.replace(/^[+-]/,"").toLowerCase();
  let expPart="";
  if(s.includes("e")){const parts=s.split("e");s=parts[0];expPart="e"+parts[1]}
  const hasDot=s.includes(".");
  let digits=s.replace(".","").replace(/^0+/,"");
  if(!hasDot)digits=digits.replace(/0+$/,"");
  const count=digits===""?1:digits.length;
  const out=[`<span class="big">${count} significant figure${count===1?"":"s"}</span>`];
  const figs=Math.round(num("figures"));
  if(figs>=1){const value=Number(raw);
    out.push(value===0?`Rounded to ${figs} s.f.: 0`:
      `Rounded to ${figs} s.f.: ${value.toPrecision(figs)}`)}
  out.push("Leading zeros never count; trailing zeros count only with a decimal point.");
  return lines(out)});
reg("bitwise-calculator",()=>{const a=num("a"),b=num("b");
  if(isNaN(a)||isNaN(b))return"Enter two integers (decimal).";
  const ai=Math.trunc(a),bi=Math.trunc(b),shift=((bi%32)+32)%32;
  const row=(label,v)=>`${label}: ${v} (binary ${(v>>>0).toString(2)}, hex 0x${(v>>>0).toString(16).toUpperCase()})`;
  return lines([`<span class="big">AND: ${ai&bi} · OR: ${ai|bi} · XOR: ${ai^bi}</span>`,
   row("NOT A",~ai),row(`A << ${shift}`,ai<<shift),row(`A >> ${shift} (arithmetic)`,ai>>shift),
   row(`A >>> ${shift} (logical)`,ai>>>shift),
   `32-bit signed arithmetic, as in JavaScript and many languages.`])});
reg("twos-complement-converter",()=>{const v=Math.round(num("value")),bits=Number(val("bits"));
  if(isNaN(v))return"Enter a signed decimal number.";
  const min=-Math.pow(2,bits-1),max=Math.pow(2,bits-1)-1;
  if(v<min||v>max)return`Out of range for ${bits} bits (${fmt(min,0)} to ${fmt(max,0)}).`;
  const unsigned=v<0?v+Math.pow(2,bits):v;
  const bin=unsigned.toString(2).padStart(bits,"0");
  return lines([`<span class="big">${v} in ${bits}-bit two's complement: ${bin}</span>`,
   `Hex: 0x${unsigned.toString(16).toUpperCase().padStart(bits/4,"0")} · Range for ${bits} bits: ${fmt(min,0)} to ${fmt(max,0)}.`])});
reg("gray-code-converter",()=>{const input=T().trim();
  if(!/^[01]+$/.test(input))return"Enter a binary number using only 0 and 1.";
  if(val("mode")==="to"){let gray=input[0];
    for(let i=1;i<input.length;i++)gray+=String(Number(input[i-1])^Number(input[i]));
    return lines([`<span class="big">Gray code: ${gray}</span>`,`Binary ${input} = decimal ${parseInt(input,2)}.`])}
  let bin=input[0];
  for(let i=1;i<input.length;i++)bin+=String(Number(bin[i-1])^Number(input[i]));
  return lines([`<span class="big">Binary: ${bin}</span>`,`Gray code ${input} = decimal ${parseInt(bin,2)}.`])});
reg("issn-check-digit-calculator",()=>{const digits=T().replace(/[^0-9Xx]/g,"").toUpperCase();
  if(digits.length!==7&&digits.length!==8)return"Enter an ISSN (8 characters) or its first 7 digits.";
  const first7=digits.slice(0,7);
  if(!/^\d{7}$/.test(first7))return"The first seven ISSN characters must be digits.";
  let sum=0;for(let i=0;i<7;i++)sum+=Number(first7[i])*(8-i);
  const check=(11-(sum%11))%11,checkChar=check===10?"X":String(check);
  const full=first7.slice(0,4)+"-"+first7.slice(4)+checkChar;
  if(digits.length===8)return lines([`<span class="big">ISSN ${full} is ${digits[7]===checkChar?"valid ✓":"INVALID ✗"}</span>`,
    digits[7]===checkChar?"The check digit matches.":`Expected check digit ${checkChar}, found ${digits[7]}.`]);
  return lines([`<span class="big">Check digit: ${checkChar} — full ISSN ${full}</span>`])});
reg("imei-check-digit-calculator",()=>{const digits=T().replace(/\D/g,"");
  if(digits.length!==14&&digits.length!==15)return"Enter a 15-digit IMEI, or its first 14 digits.";
  const luhnSum=s=>{let sum=0;
    for(let i=0;i<s.length;i++){let d=Number(s[s.length-1-i]);
      if(i%2===1){d*=2;if(d>9)d-=9}sum+=d}return sum};
  if(digits.length===15){const ok=luhnSum(digits)%10===0;
    return lines([`<span class="big">IMEI ${digits} is ${ok?"valid ✓":"INVALID ✗"}</span>`,
     ok?"The Luhn check digit matches. A valid check digit does not prove the phone is genuine or unblocked.":
        "The Luhn check fails — a digit is mistyped or the IMEI is fake."])}
  const check=(10-(luhnSum(digits+"0")%10))%10;
  return lines([`<span class="big">Check digit: ${check} — full IMEI ${digits+check}</span>`])});
reg("bearing-between-coordinates-calculator",()=>{const lat1=num("lat1"),lon1=num("lon1"),lat2=num("lat2"),lon2=num("lon2");
  if([lat1,lon1,lat2,lon2].some(isNaN))return"Enter start and end latitude/longitude.";
  const rad=d=>d*Math.PI/180,phi1=rad(lat1),phi2=rad(lat2),dLambda=rad(lon2-lon1),dPhi=rad(lat2-lat1);
  const y=Math.sin(dLambda)*Math.cos(phi2);
  const x=Math.cos(phi1)*Math.sin(phi2)-Math.sin(phi1)*Math.cos(phi2)*Math.cos(dLambda);
  const bearing=(Math.atan2(y,x)*180/Math.PI+360)%360;
  const a=Math.sin(dPhi/2)**2+Math.cos(phi1)*Math.cos(phi2)*Math.sin(dLambda/2)**2;
  const dist=6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
  const dirs=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
  return lines([`<span class="big">Initial bearing: ${fmt(bearing,1)}° (${dirs[Math.round(bearing/22.5)%16]})</span>`,
   `Great-circle distance: ${fmt(dist,1)} km (${fmt(dist*0.621371,1)} miles). Bearing changes along a great-circle route.`])});
reg("ev-charging-time-calculator",()=>{const battery=num("battery"),power=num("power"),
   start=num("start"),target=num("target"),eff=num("efficiency")||90;
  if(!(battery>0&&power>0)||isNaN(start)||isNaN(target)||target<=start)
    return"Enter battery kWh, charger kW, and start/target charge % (target higher).";
  const energy=battery*(target-start)/100,hours=energy/(power*eff/100);
  const h=Math.floor(hours),mins=Math.round((hours-h)*60);
  return lines([`<span class="big">Charging time: about ${h} h ${mins} min</span>`,
   `Adding ${fmt(energy,1)} kWh (${fmt(start,0)}% → ${fmt(target,0)}%) at ${fmt(power,1)} kW with ${fmt(eff,0)}% efficiency. Real charging slows near full, so treat as an estimate.`])});
reg("amps-to-watts-calculator",()=>{const amps=num("amps"),volts=num("volts"),phase=val("phase"),pf=num("pf")||1;
  if(!(amps>0&&volts>0))return"Enter current in amps and voltage in volts.";
  const factor=phase==="dc"?1:phase==="three"?Math.sqrt(3)*pf:pf;
  const watts=amps*volts*factor;
  return lines([`<span class="big">${fmt(watts,1)} watts (${fmt(watts/1000,3)} kW)</span>`,
   phase==="dc"?`DC: watts = amps × volts.`:
   `${phase==="three"?"Three-phase: watts = √3 × amps × volts × PF":"Single-phase: watts = amps × volts × PF"} with power factor ${fmt(pf,2)}.`,
   `Estimate only — follow local electrical code and use a licensed electrician for wiring.`])});
reg("resistor-series-parallel-calculator",()=>{const vals=T().split(/[\s,]+/).map(Number).filter(v=>v>0);
  if(!vals.length)return"Enter resistor values in ohms, comma separated.";
  const total=val("mode")==="series"?vals.reduce((a,b)=>a+b,0)
    :1/vals.reduce((a,b)=>a+1/b,0);
  return lines([`<span class="big">Total resistance: ${fmt(total,3)} Ω</span>`,
   `${vals.length} resistor(s) in ${val("mode")}: ${vals.map(v=>fmt(v,2)).join(", ")} Ω.`])});

/* ---------- batch 12 ---------- */
reg("net-profit-margin-calculator",()=>{const net=num("net"),rev=num("revenue");
  if(isNaN(net)||!(rev!==0)||isNaN(rev))return"Enter net income and revenue (revenue cannot be zero).";
  return lines([`<span class="big">Net profit margin: ${fmt(net/rev*100,2)}%</span>`,
   `${money(net)} net income on ${money(rev)} revenue. Estimate only, not financial advice.`])});
reg("cash-flow-margin-calculator",()=>{const ocf=num("ocf"),sales=num("sales");
  if(isNaN(ocf)||!sales)return"Enter operating cash flow and net sales.";
  return lines([`<span class="big">Cash flow margin: ${fmt(ocf/sales*100,2)}%</span>`,
   `About ${fmt(ocf/sales*100,1)} cents of operating cash per 1 unit of sales. Estimate only.`])});
reg("operating-cash-flow-ratio-calculator",()=>{const ocf=num("ocf"),liab=num("liabilities");
  if(isNaN(ocf)||!(liab>0))return"Enter operating cash flow and current liabilities.";
  const r=ocf/liab;
  return lines([`<span class="big">Operating cash flow ratio: ${fmt(r,2)}×</span>`,
   r>=1?"Operating cash flow covers current liabilities at least once.":"Operating cash flow covers less than current liabilities — a liquidity warning sign. Estimate only."])});
reg("debt-to-capital-ratio-calculator",()=>{const debt=num("debt"),eq=num("equity");
  if(!(debt>=0)||isNaN(eq)||debt+eq===0)return"Enter total debt and shareholders' equity.";
  return lines([`<span class="big">Debt-to-capital ratio: ${fmt(debt/(debt+eq),3)} (${fmt(debt/(debt+eq)*100,1)}%)</span>`,
   `Capital = debt ${money(debt)} + equity ${money(eq)} = ${money(debt+eq)}. Estimate only.`])});
reg("equity-multiplier-calculator",()=>{const a=num("assets"),e=num("equity");
  if(!(a>0)||!e)return"Enter total assets and total equity.";
  return lines([`<span class="big">Equity multiplier: ${fmt(a/e,2)}×</span>`,
   `Assets are funded ${fmt(e/a*100,1)}% by equity and ${fmt((1-e/a)*100,1)}% by liabilities. Estimate only.`])});
reg("fixed-charge-coverage-ratio-calculator",()=>{const ebit=num("ebit"),lease=num("lease")||0,interest=num("interest")||0;
  if(isNaN(ebit)||interest+lease<=0)return"Enter EBIT, lease payments and interest expense.";
  const r=(ebit+lease)/(interest+lease);
  return lines([`<span class="big">Fixed charge coverage: ${fmt(r,2)}×</span>`,
   r>=1.25?"Above the common 1.25× lender benchmark.":"Below the common 1.25× lender benchmark. Estimate only."])});
reg("sales-per-employee-calculator",()=>{const rev=num("revenue"),emp=num("employees");
  if(!(rev>=0)||!(emp>0))return"Enter annual revenue and number of employees.";
  return lines([`<span class="big">Revenue per employee: ${money(rev/emp)}</span>`,
   `${money(rev)} revenue across ${fmt(emp,0)} employees. Compare only within the same industry. Estimate only.`])});
reg("arpu-calculator",()=>{const rev=num("revenue"),users=num("users");
  if(isNaN(rev)||!(users>0))return"Enter revenue and number of users for the period.";
  return lines([`<span class="big">ARPU: ${money(rev/users)} per user</span>`,
   `${money(rev)} from ${fmt(users,0)} users in the period. Estimate only.`])});
reg("net-revenue-retention-calculator",()=>{const s=num("start"),e=num("expansion")||0,c=num("contraction")||0,ch=num("churn")||0;
  if(!(s>0))return"Enter starting ARR (expansion/contraction/churn optional).";
  const nrr=(s+e-c-ch)/s*100;
  return lines([`<span class="big">Net revenue retention: ${fmt(nrr,1)}%</span>`,
   nrr>=100?"Existing customers grow revenue even without new sales (NRR ≥ 100%).":"Existing-customer revenue shrinks over the period. Estimate only."])});
reg("gross-revenue-retention-calculator",()=>{const s=num("start"),c=num("contraction")||0,ch=num("churn")||0;
  if(!(s>0))return"Enter starting ARR (contraction/churn optional).";
  return lines([`<span class="big">Gross revenue retention: ${fmt((s-c-ch)/s*100,1)}%</span>`,
   `GRR excludes expansion, so it can never exceed 100%. Estimate only.`])});
reg("ltv-to-cac-ratio-calculator",()=>{const ltv=num("ltv"),cac=num("cac");
  if(!(ltv>=0)||!(cac>0))return"Enter LTV and CAC.";
  const r=ltv/cac;
  return lines([`<span class="big">LTV:CAC = ${fmt(r,2)} : 1</span>`,
   r>=3?"At or above the common 3:1 healthy benchmark.":r>=1?"Above break-even but below the common 3:1 benchmark.":"Below 1:1 — acquisition costs more than customers return. Estimate only."])});
reg("cac-payback-period-calculator",()=>{const cac=num("cac"),arpa=num("arpa"),margin=num("margin");
  if(!(cac>0)||!(arpa>0)||!(margin>0))return"Enter CAC, monthly revenue per account and gross margin %.";
  const months=cac/(arpa*margin/100);
  return lines([`<span class="big">CAC payback: about ${fmt(months,1)} months</span>`,
   `Monthly gross profit per account: ${money(arpa*margin/100)}. Estimate only.`])});
reg("saas-magic-number-calculator",()=>{const arr=num("newarr"),spend=num("spend");
  if(isNaN(arr)||!(spend>0))return"Enter net new ARR and prior sales & marketing spend.";
  const m=arr/spend;
  return lines([`<span class="big">Magic number: ${fmt(m,2)}</span>`,
   m>=1?"≥ 1.0 — efficient growth; many investors would fund more sales spend.":m>=0.5?"0.5–1.0 — acceptable efficiency.":"Below 0.5 — sales spend is returning little new ARR. Estimate only."])});
reg("rule-of-40-calculator",()=>{const g=num("growth"),m=num("margin");
  if(isNaN(g)||isNaN(m))return"Enter revenue growth % and profit margin %.";
  const total=g+m;
  return lines([`<span class="big">Growth + margin = ${fmt(total,1)}% — ${total>=40?"passes":"below"} the Rule of 40</span>`,
   `${fmt(g,1)}% growth + ${fmt(m,1)}% margin. Estimate only.`])});
reg("burn-multiple-calculator",()=>{const burn=num("burn"),arr=num("newarr");
  if(isNaN(burn)||!arr)return"Enter net burn and net new ARR.";
  const b=burn/arr;
  return lines([`<span class="big">Burn multiple: ${fmt(b,2)}×</span>`,
   b<1?"Under 1 — amazing capital efficiency.":b<1.5?"1–1.5 — great.":b<2?"1.5–2 — good.":b<3?"2–3 — suspect; efficiency needs work.":"Over 3 — poor capital efficiency. Estimate only."])});
reg("saas-quick-ratio-calculator",()=>{const n=num("newmrr")||0,e=num("expansion")||0,c=num("contraction")||0,ch=num("churn")||0;
  if(c+ch<=0)return"Enter new/expansion MRR and contraction/churned MRR.";
  const r=(n+e)/(c+ch);
  return lines([`<span class="big">SaaS quick ratio: ${fmt(r,2)}</span>`,
   r>=4?"≥ 4 — very healthy growth.":r>=1?"Above 1 — growing, but churn eats a large share.":"Below 1 — losing more MRR than gaining. Estimate only."])});
reg("conicity-index-calculator",()=>{const waist=num("waist")/100,w=num("weight"),h=num("height")/100;
  if(!(waist>0&&w>0&&h>0))return"Enter waist (cm), weight (kg) and height (cm).";
  const ci=waist/(0.109*Math.sqrt(w/h));
  return lines([`<span class="big">Conicity index: ${fmt(ci,2)}</span>`,
   `Values near 1.0 suggest a cylindrical body shape; higher values (toward 1.73) suggest more abdominal fat. Estimate only, not a diagnosis.`])});
reg("lipid-accumulation-product-calculator",()=>{const sex=val("sex"),waist=num("waist"),tg=num("tg");
  if(!(waist>0&&tg>0))return"Enter waist circumference (cm) and triglycerides (mmol/L).";
  const lap=(waist-(sex==="male"?65:58))*tg;
  return lines([`<span class="big">Lipid accumulation product: ${fmt(lap,1)}</span>`,
   `Higher LAP is associated with visceral fat accumulation and metabolic risk. Estimate only, not a diagnosis — discuss with a clinician.`])});
reg("cardiometabolic-index-calculator",()=>{const waist=num("waist"),h=num("height"),tg=num("tg"),hdl=num("hdl");
  if(!(waist>0&&h>0&&tg>0&&hdl>0))return"Enter waist, height, triglycerides and HDL.";
  const cmi=(waist/h)*(tg/hdl);
  return lines([`<span class="big">Cardiometabolic index: ${fmt(cmi,2)}</span>`,
   `Waist-to-height ${fmt(waist/h,2)} × TG/HDL ${fmt(tg/hdl,2)}. Higher values are linked to metabolic risk. Estimate only, not a diagnosis.`])});
reg("remnant-cholesterol-calculator",()=>{const t=num("total"),ldl=num("ldl"),hdl=num("hdl");
  if(!(t>0&&ldl>=0&&hdl>=0))return"Enter total, LDL and HDL cholesterol (mg/dL).";
  const r=t-ldl-hdl;
  return lines([`<span class="big">Remnant cholesterol: ${fmt(r,0)} mg/dL (${fmt(r/38.67,2)} mmol/L)</span>`,
   r>=30?"30 mg/dL or above is associated with higher cardiovascular risk in studies.":"Below 30 mg/dL. Estimate only, not a diagnosis."])});
reg("non-hdl-cholesterol-calculator",()=>{const t=num("total"),hdl=num("hdl");
  if(!(t>0&&hdl>=0))return"Enter total and HDL cholesterol (mg/dL).";
  const r=t-hdl;
  return lines([`<span class="big">Non-HDL cholesterol: ${fmt(r,0)} mg/dL (${fmt(r/38.67,2)} mmol/L)</span>`,
   `A common target is under 130 mg/dL for many adults; your clinician may set a different goal. Estimate only, not a diagnosis.`])});
reg("triglyceride-hdl-ratio-calculator",()=>{const tg=num("tg"),hdl=num("hdl");
  if(!(tg>0&&hdl>0))return"Enter triglycerides and HDL (mg/dL).";
  const r=tg/hdl;
  return lines([`<span class="big">TG/HDL ratio: ${fmt(r,2)}</span>`,
   r<2?"Under 2 — generally favourable.":r<=4?"2–4 — intermediate range.":"Over 4 — associated with insulin resistance in studies. Estimate only, not a diagnosis."])});
reg("homa-beta-calculator",()=>{const ins=num("insulin"),glu=num("glucose");
  if(!(ins>0&&glu>63))return"Enter fasting insulin (µU/mL) and fasting glucose above 63 mg/dL.";
  const hb=360*ins/(glu-63);
  return lines([`<span class="big">HOMA-beta: ${fmt(hb,1)}%</span>`,
   `Roughly 100% is typical in healthy young adults; lower suggests reduced beta-cell function. Estimate only, not a diagnosis.`])});
reg("quicki-calculator",()=>{const ins=num("insulin"),glu=num("glucose");
  if(!(ins>0&&glu>0))return"Enter fasting insulin (µU/mL) and fasting glucose (mg/dL).";
  const q=1/(Math.log10(ins)+Math.log10(glu));
  return lines([`<span class="big">QUICKI: ${fmt(q,3)}</span>`,
   `Higher means more insulin-sensitive; values below about 0.34 are associated with insulin resistance. Estimate only, not a diagnosis.`])});
reg("transferrin-saturation-calculator",()=>{const iron=num("iron"),tibc=num("tibc");
  if(!(iron>=0&&tibc>0))return"Enter serum iron and TIBC (µg/dL).";
  const s=iron/tibc*100;
  return lines([`<span class="big">Transferrin saturation: ${fmt(s,1)}%</span>`,
   s<20?"Below 20% can suggest iron deficiency.":s<=50?"Within the usual 20–50% range.":"Above 50% can suggest iron overload. Estimate only, not a diagnosis — discuss with a clinician."])});
reg("absolute-neutrophil-count-calculator",()=>{const wbc=num("wbc"),seg=num("seg"),bands=num("bands")||0;
  if(!(wbc>0)||isNaN(seg))return"Enter total WBC and segmented neutrophil %.";
  const anc=wbc*(seg+bands)/100;
  return lines([`<span class="big">ANC: ${fmt(anc,2)} (same unit as your WBC)</span>`,
   `Neutrophils ${fmt(seg+bands,1)}% of WBC ${fmt(wbc,2)}. In ×10⁹/L, under 1.5 is neutropenia and under 0.5 is severe. Estimate only, not a diagnosis.`])});
reg("corrected-reticulocyte-count-calculator",()=>{const retic=num("retic"),hct=num("hct"),normal=num("normal")||45;
  if(!(retic>=0&&hct>0))return"Enter reticulocyte % and patient haematocrit %.";
  const corr=retic*hct/normal;
  return lines([`<span class="big">Corrected reticulocyte count: ${fmt(corr,2)}%</span>`,
   `Uncorrected ${fmt(retic,2)}% adjusted to a normal haematocrit of ${fmt(normal,0)}%. Estimate only, not a diagnosis.`])});
reg("meld-na-score-calculator",()=>{let bili=num("bilirubin"),creat=num("creatinine"),inr=num("inr"),na=num("sodium");
  if(!(bili>0&&creat>0&&inr>0&&na>0))return"Enter bilirubin, creatinine, INR and sodium.";
  bili=Math.max(1,bili);inr=Math.max(1,inr);creat=Math.min(4,Math.max(1,creat));
  let meld=3.78*Math.log(bili)+11.2*Math.log(inr)+9.57*Math.log(creat)+6.43;
  meld=Math.round(meld);
  const naClamped=Math.min(137,Math.max(125,na));
  let meldNa=meld;
  if(meld>11)meldNa=Math.round(meld+1.32*(137-naClamped)-0.033*meld*(137-naClamped));
  meldNa=Math.min(40,Math.max(6,meldNa));
  return lines([`<span class="big">MELD-Na: ${meldNa} (MELD ${Math.min(40,Math.max(6,meld))})</span>`,
   `Sodium clamped to 125–137 for the formula; score capped at 6–40. For education only — not a diagnosis or transplant advice.`])});
reg("corrected-age-calculator",()=>{const dob=new Date(val("dob")),weeks=num("weeks"),at=val("at")?new Date(val("at")):new Date();
  if(isNaN(dob)||isNaN(weeks))return"Enter date of birth and weeks born early.";
  const chronoDays=Math.floor((at-dob)/864e5),corrDays=chronoDays-weeks*7;
  const fmtAge=d=>d<0?`${Math.abs(d)} days before the due date`:`${Math.floor(d/30.44)} months, ${Math.round(d%30.44)} days (${d} days total)`;
  return lines([`<span class="big">Corrected age: ${fmtAge(corrDays)}</span>`,
   `Chronological age: ${fmtAge(chronoDays)}. Corrected age is usually used until about 2 years. Estimate only — follow your paediatrician's guidance.`])});
reg("gestational-age-calculator",()=>{const lmp=new Date(val("lmp")),at=val("at")?new Date(val("at")):new Date();
  if(isNaN(lmp))return"Enter the first day of your last period.";
  const days=Math.floor((at-lmp)/864e5);
  if(days<0)return"The selected date is before the last period date.";
  const due=new Date(lmp.getTime()+280*864e5);
  const trimester=days<98?"First trimester":days<196?"Second trimester":"Third trimester";
  return lines([`<span class="big">Gestational age: ${Math.floor(days/7)} weeks, ${days%7} days</span>`,
   `${trimester}. Estimated due date (280-day rule): ${due.toDateString()}. Estimate only, not medical advice.`])});

reg("stair-stringer-length-calculator",()=>{const rise=num("rise"),run=num("run");
  if(!(rise>0))return"Enter total rise in inches (run optional).";
  const risers=Math.max(1,Math.round(rise/7.5)),riserH=rise/risers,treads=risers-1;
  const treadD=run>0&&treads>0?run/treads:10;
  const totalRun=treads*treadD,stringer=Math.sqrt(rise*rise+totalRun*totalRun);
  return lines([`<span class="big">Stringer length: about ${fmt(stringer,1)} inches (${fmt(stringer/12,2)} ft)</span>`,
   `${risers} risers of ${fmt(riserH,2)} in, ${treads} treads of ${fmt(treadD,1)} in, total run ${fmt(totalRun,1)} in. Estimate only — check local building code.`])});
reg("hip-roof-area-calculator",()=>{const L=num("length"),W=num("width"),pitch=num("pitch"),ov=num("overhang")||0;
  if(!(L>0&&W>0&&pitch>=0))return"Enter building length, width (ft) and pitch (rise per 12).";
  const factor=Math.sqrt(1+(pitch/12)*(pitch/12));
  const area=(L+2*ov)*(W+2*ov)*factor;
  return lines([`<span class="big">Hip roof area: about ${fmt(area,0)} sq ft (${fmt(area/100,2)} squares)</span>`,
   `Footprint with overhang ${fmt((L+2*ov)*(W+2*ov),0)} sq ft × pitch factor ${fmt(factor,3)}. Add waste for cuts. Estimate only.`])});
reg("vinyl-plank-flooring-calculator",()=>{const L=num("length"),W=num("width"),cov=num("coverage"),waste=num("waste")||0;
  if(!(L>0&&W>0&&cov>0))return"Enter room length, width (ft) and box coverage (sq ft).";
  const area=L*W,needed=area*(1+waste/100),boxes=Math.ceil(needed/cov);
  return lines([`<span class="big">Buy ${boxes} box${boxes===1?"":"es"} of vinyl plank</span>`,
   `Room ${fmt(area,0)} sq ft + ${fmt(waste,0)}% waste = ${fmt(needed,0)} sq ft; ${fmt(cov,1)} sq ft per box. Estimate only.`])});
reg("curtain-rod-length-calculator",()=>{const w=num("width"),ext=num("extension")||0,full=num("fullness")||2;
  if(!(w>0))return"Enter window width in inches.";
  const rod=w+2*ext;
  return lines([`<span class="big">Curtain rod length: ${fmt(rod,0)} inches (${fmt(rod/12,2)} ft)</span>`,
   `Total curtain fabric width for ${fmt(full,1)}× fullness: about ${fmt(rod*full,0)} inches (${fmt(rod*full/2,0)} inches per panel for a pair). Estimate only.`])});
reg("bathtub-water-volume-calculator",()=>{const L=num("length"),W=num("width"),D=num("depth");
  if(!(L>0&&W>0&&D>0))return"Enter inner length, width and water depth (cm).";
  const litres=L*W*D/1000*0.85;
  return lines([`<span class="big">About ${fmt(litres,0)} litres (${fmt(litres*0.264172,0)} US gallons)</span>`,
   `Box volume ${fmt(L*W*D/1000,0)} L × 0.85 for sloped tub sides. Estimate only.`])});
reg("pool-salt-calculator",()=>{const vol=num("volume"),cur=num("current"),target=num("target")||3200;
  if(!(vol>0)||isNaN(cur))return"Enter pool volume (litres) and current salt level (ppm).";
  const kg=vol*(target-cur)/1e6;
  return lines([`<span class="big">${kg>0?`Add about ${fmt(kg,1)} kg of pool salt`:"No salt needed — already at or above target"}</span>`,
   `Raising ${fmt(vol,0)} L from ${fmt(cur,0)} to ${fmt(target,0)} ppm. Estimate only — follow your chlorinator manual and test the water.`])});
reg("aquarium-heater-wattage-calculator",()=>{const vol=num("volume"),rise=num("rise");
  if(!(vol>0&&rise>0))return"Enter tank volume (litres) and temperature rise above room (°C).";
  const watts=vol*rise*0.35;
  const sizes=[25,50,75,100,150,200,300,500];
  const pick=sizes.find(s=>s>=watts)||500;
  return lines([`<span class="big">Heater needed: about ${fmt(watts,0)} W — choose a ${pick} W heater</span>`,
   `Rule used: ~0.35 W per litre per °C of rise, rounded up to a standard size. Estimate only — always use a thermometer.`])});
reg("chicken-feed-calculator",()=>{const birds=num("birds"),per=num("perbird")||115,price=num("price");
  if(!(birds>0))return"Enter the number of hens.";
  const dayKg=birds*per/1000,monthKg=dayKg*30;
  return lines([`<span class="big">Feed: ${fmt(dayKg,2)} kg/day, about ${fmt(monthKg,1)} kg/month</span>`,
   `${fmt(birds,0)} hens × ${fmt(per,0)} g/day.${price>0?` Monthly cost at ${money(price)}/kg: about ${money(monthKg*price)}.`:""} Estimate only.`])});
reg("horse-hay-calculator",()=>{const w=num("weight"),pct=num("percent")||2,bale=num("bale")||20;
  if(!(w>0))return"Enter horse weight (kg).";
  const day=w*pct/100,month=day*30;
  return lines([`<span class="big">Hay: ${fmt(day,1)} kg/day, about ${fmt(month,0)} kg/month</span>`,
   `At ${fmt(pct,1)}% of ${fmt(w,0)} kg body weight; about ${fmt(month/bale,1)} bales of ${fmt(bale,0)} kg per month. Estimate only — follow veterinary advice.`])});
reg("cat-food-amount-calculator",()=>{const w=num("weight"),type=val("activity"),density=num("density")||380;
  if(!(w>0))return"Enter cat weight (kg).";
  const rer=70*Math.pow(w,0.75);
  const factor=type==="neutered"?1.2:type==="intact"?1.4:type==="inactive"?1.0:2.0;
  const kcal=rer*factor,grams=kcal/(density/100);
  return lines([`<span class="big">About ${fmt(kcal,0)} kcal/day ≈ ${fmt(grams,0)} g dry food/day</span>`,
   `Resting energy ${fmt(rer,0)} kcal × factor ${factor}. Estimate only — check the food label and your vet's advice.`])});
reg("cat-age-calculator",()=>{const age=num("age");
  if(!(age>0))return"Enter cat age in years (decimals allowed).";
  let human;
  if(age<=1)human=age*15;else if(age<=2)human=15+(age-1)*9;else human=24+(age-2)*4;
  const stage=age<1?"Kitten":age<7?"Young adult":age<11?"Mature adult":age<15?"Senior":"Geriatric";
  return lines([`<span class="big">About ${fmt(human,0)} human years (${stage.toLowerCase()} cat)</span>`,
   `Using the 15-9-4 rule: 15 for year one, +9 for year two, +4 per year after. An approximation only.`])});
reg("compost-cn-ratio-calculator",()=>{const browns=num("browns"),greens=num("greens");
  if(!(browns>=0&&greens>0))return"Enter browns and greens in kg (greens above zero).";
  const ratio=(browns*60+greens*15)/(browns+greens);
  return lines([`<span class="big">Estimated C:N ratio: about ${fmt(ratio,0)}:1</span>`,
   ratio>=25&&ratio<=35?"In the ideal 25–35:1 range for fast composting.":ratio<25?"Nitrogen-heavy — add more browns (dry leaves, straw, cardboard).":"Carbon-heavy — add more greens (grass clippings, food scraps). Estimate only; ratios vary by material."])});
reg("irrigation-runtime-calculator",()=>{const depth=num("depth"),rate=num("rate");
  if(!(depth>0&&rate>0))return"Enter water depth needed (mm) and precipitation rate (mm/hour).";
  const hours=depth/rate,mins=Math.round(hours*60);
  return lines([`<span class="big">Runtime: ${Math.floor(mins/60)} h ${mins%60} min (${mins} minutes)</span>`,
   `Applying ${fmt(depth,1)} mm at ${fmt(rate,1)} mm/hour. Split into cycles if water runs off. Estimate only.`])});
reg("drip-irrigation-flow-calculator",()=>{const n=num("emitters"),flow=num("flow"),hours=num("hours")||1;
  if(!(n>0&&flow>0))return"Enter emitter count and flow per emitter (L/hour).";
  const total=n*flow;
  return lines([`<span class="big">Total flow: ${fmt(total,1)} L/hour (${fmt(total/60,2)} L/min)</span>`,
   `A ${fmt(hours,1)}-hour session uses about ${fmt(total*hours,0)} litres. Estimate only.`])});
reg("sat-act-concordance-converter",()=>{const mode=val("mode"),score=num("score");
  const table=[[36,1590,1600],[35,1530,1580],[34,1490,1520],[33,1450,1480],[32,1420,1440],[31,1390,1410],[30,1360,1380],[29,1330,1350],[28,1300,1320],[27,1260,1290],[26,1230,1250],[25,1200,1220],[24,1160,1190],[23,1130,1150],[22,1100,1120],[21,1060,1090],[20,1020,1050],[19,990,1010],[18,950,980],[17,900,940],[16,860,890],[15,810,850],[14,760,800],[13,710,750],[12,650,700],[11,590,640],[10,530,580],[9,430,520]];
  if(isNaN(score))return"Enter a score.";
  if(mode==="act"){const row=table.find(r=>r[0]===Math.round(score));
    if(!row)return"Enter an ACT composite between 9 and 36.";
    return lines([`<span class="big">ACT ${row[0]} ≈ SAT ${row[1]}–${row[2]}</span>`,`Published concordance range. Approximate — colleges may use their own tables.`])}
  const row=table.find(r=>score>=r[1]&&score<=r[2])||table.reduce((best,r)=>Math.abs((r[1]+r[2])/2-score)<Math.abs((best[1]+best[2])/2-score)?r:best,table[0]);
  return lines([`<span class="big">SAT ${fmt(score,0)} ≈ ACT ${row[0]}</span>`,`Concordance range for ACT ${row[0]} is SAT ${row[1]}–${row[2]}. Approximate only.`])});
reg("toefl-to-ielts-converter",()=>{const s=num("score");
  if(!(s>=0&&s<=120))return"Enter a TOEFL iBT total between 0 and 120.";
  const band=s>=114?9:s>=102?8.5:s>=94?8:s>=87?7.5:s>=79?7:s>=60?6.5:s>=46?6:s>=35?5.5:s>=32?5:4.5;
  return lines([`<span class="big">TOEFL ${fmt(s,0)} ≈ IELTS band ${fmt(band,1)}</span>`,
   `Based on published TOEFL–IELTS comparison ranges. Approximate — always check the institution's requirement.`])});
reg("ielts-to-cefr-converter",()=>{const band=num("band");
  if(!(band>=0&&band<=9))return"Enter an IELTS band between 0 and 9.";
  const level=band>=8.5?"C2 (Proficient)":band>=7?"C1 (Advanced)":band>=5.5?"B2 (Upper intermediate)":band>=4?"B1 (Intermediate)":band>=3?"A2 (Elementary)":"A1 (Beginner)";
  return lines([`<span class="big">IELTS ${fmt(band,1)} ≈ CEFR ${level}</span>`,
   `Approximate alignment — institutions set their own requirements.`])});
function textStats(t){const words=t.trim()?t.trim().split(/\s+/):[];
  const sentences=Math.max(1,(t.match(/[.!?]+/g)||[]).length);
  const letters=(t.match(/[A-Za-z]/g)||[]).length;
  const chars=t.replace(/\s/g,"").length;
  const syllables=words.reduce((sum,w)=>{const m=w.toLowerCase().replace(/[^a-z]/g,"").match(/[aeiouy]+/g);
    let n=m?m.length:1;if(/e$/.test(w.toLowerCase())&&n>1)n--;return sum+Math.max(1,n)},0);
  const complex=words.filter(w=>{const m=w.toLowerCase().replace(/[^a-z]/g,"").match(/[aeiouy]+/g);
    let n=m?m.length:1;if(/e$/.test(w.toLowerCase())&&n>1)n--;return n>=3}).length;
  return{words:words.length,sentences,letters,chars,syllables,complex}}
reg("coleman-liau-index-calculator",()=>{const s=textStats(T());
  if(!s.words)return"Paste some text first.";
  const L=s.letters/s.words*100,S=s.sentences/s.words*100;
  const index=0.0588*L-0.296*S-15.8;
  return lines([`<span class="big">Coleman-Liau index: ${fmt(index,1)} (about US grade ${fmt(Math.max(1,index),0)})</span>`,
   `${fmt(s.words,0)} words, ${fmt(s.sentences,0)} sentences, ${fmt(L,1)} letters per 100 words.`])});
reg("gunning-fog-index-calculator",()=>{const s=textStats(T());
  if(!s.words)return"Paste some text first.";
  const fog=0.4*(s.words/s.sentences+100*s.complex/s.words);
  return lines([`<span class="big">Gunning Fog index: ${fmt(fog,1)} (about US grade ${fmt(Math.max(1,fog),0)})</span>`,
   `${fmt(s.words,0)} words, average sentence ${fmt(s.words/s.sentences,1)} words, ${fmt(s.complex,0)} complex words (3+ syllables).`])});
reg("smog-index-calculator",()=>{const s=textStats(T());
  if(!s.words)return"Paste some text first.";
  const smog=1.043*Math.sqrt(s.complex*30/s.sentences)+3.1291;
  return lines([`<span class="big">SMOG grade: ${fmt(smog,1)} (about US grade ${fmt(Math.max(1,smog),0)})</span>`,
   `${fmt(s.complex,0)} polysyllabic words in ${fmt(s.sentences,0)} sentences.${s.sentences<30?" SMOG is most reliable with 30+ sentences.":""}`])});
reg("automated-readability-index-calculator",()=>{const s=textStats(T());
  if(!s.words)return"Paste some text first.";
  const ari=4.71*(s.chars/s.words)+0.5*(s.words/s.sentences)-21.43;
  return lines([`<span class="big">ARI: ${fmt(ari,1)} (about US grade ${fmt(Math.max(1,ari),0)})</span>`,
   `${fmt(s.chars/s.words,1)} characters per word, ${fmt(s.words/s.sentences,1)} words per sentence.`])});
reg("ebbinghaus-forgetting-curve-calculator",()=>{const days=num("days"),S=num("stability")||1;
  if(!(days>=0&&S>0))return"Enter days since learning and memory stability.";
  const retention=Math.exp(-days/S)*100;
  const review=S*Math.log(1/0.9);
  return lines([`<span class="big">Estimated retention after ${fmt(days,1)} days: ${fmt(retention,0)}%</span>`,
   `Review within about ${fmt(review,2)} days to stay above 90% retention at this stability; each review raises stability. A simplified model, not a guarantee.`])});

function b12ParseObj(){try{const o=JSON.parse(T());return o&&typeof o==="object"&&!Array.isArray(o)?o:null}catch(e){return null}}
function b12Pascal(s){return String(s).replace(/[^a-zA-Z0-9]+(.)/g,(m,c)=>c.toUpperCase()).replace(/^./,c=>c.toUpperCase()).replace(/[^a-zA-Z0-9]/g,"")||"Field"}
function b12Snake(s){return String(s).replace(/([a-z0-9])([A-Z])/g,"$1_$2").replace(/[^a-zA-Z0-9]+/g,"_").toLowerCase().replace(/^_+|_+$/g,"")||"field"}
reg("json-to-python-dataclass-generator",()=>{const o=b12ParseObj();
  if(!o)return"Paste a valid JSON object, e.g. {\"name\": \"Ada\", \"age\": 36}.";
  const name=b12Pascal(val("name")||"Record");
  const pyType=v=>v===null?"object":Array.isArray(v)?"list":typeof v==="boolean"?"bool":typeof v==="number"?(Number.isInteger(v)?"int":"float"):typeof v==="object"?"dict":"str";
  const fields=Object.entries(o).map(([k,v])=>`    ${b12Snake(k)}: ${pyType(v)}`);
  return outText(`from dataclasses import dataclass\n\n\n@dataclass\nclass ${name}:\n${fields.join("\n")||"    pass"}`)});
reg("json-to-go-struct-generator",()=>{const o=b12ParseObj();
  if(!o)return"Paste a valid JSON object.";
  const name=b12Pascal(val("name")||"Record");
  const goType=v=>v===null?"interface{}":Array.isArray(v)?"[]interface{}":typeof v==="boolean"?"bool":typeof v==="number"?(Number.isInteger(v)?"int64":"float64"):typeof v==="object"?"map[string]interface{}":"string";
  const fields=Object.entries(o).map(([k,v])=>`\t${b12Pascal(k)} ${goType(v)} \`json:"${k}"\``);
  return outText(`type ${name} struct {\n${fields.join("\n")}\n}`)});
reg("json-to-rust-struct-generator",()=>{const o=b12ParseObj();
  if(!o)return"Paste a valid JSON object.";
  const name=b12Pascal(val("name")||"Record");
  const rsType=v=>v===null?"serde_json::Value":Array.isArray(v)?"Vec<serde_json::Value>":typeof v==="boolean"?"bool":typeof v==="number"?(Number.isInteger(v)?"i64":"f64"):typeof v==="object"?"serde_json::Value":"String";
  const fields=Object.entries(o).map(([k,v])=>{const f=b12Snake(k);
    return f===k?`    pub ${f}: ${rsType(v)},`:`    #[serde(rename = "${k}")]\n    pub ${f}: ${rsType(v)},`});
  return outText(`use serde::{Deserialize, Serialize};\n\n#[derive(Debug, Serialize, Deserialize)]\npub struct ${name} {\n${fields.join("\n")}\n}`)});
reg("csv-to-yaml-converter",()=>{const rows=parseCsv(T().trim()).filter(r=>r.length&&r.some(c=>c!==""));
  if(rows.length<2)return"Paste CSV with a header row plus at least one data row.";
  const head=rows[0];
  const yamlVal=v=>v===""?"null":/^-?\d+(\.\d+)?$/.test(v)||/^(true|false)$/i.test(v)?v.toLowerCase():`"${String(v).replace(/\\/g,"\\\\").replace(/"/g,'\\"')}"`;
  const out=rows.slice(1).map(r=>head.map((h,i)=>`${i===0?"- ":"  "}${b12Snake(h)}: ${yamlVal(r[i]??"")}`).join("\n")).join("\n");
  return outText(out)});
reg("json-to-toml-converter",()=>{const o=b12ParseObj();
  if(!o)return"Paste a valid JSON object.";
  const tomlVal=v=>typeof v==="string"?`"${v.replace(/\\/g,"\\\\").replace(/"/g,'\\"')}"`:Array.isArray(v)?`[${v.map(tomlVal).join(", ")}]`:String(v);
  const scalars=[],tables=[];
  for(const[k,v]of Object.entries(o)){
    if(v&&typeof v==="object"&&!Array.isArray(v))tables.push(`\n[${k}]\n`+Object.entries(v).map(([k2,v2])=>`${k2} = ${tomlVal(v2)}`).join("\n"));
    else scalars.push(`${k} = ${tomlVal(v)}`)}
  return outText(scalars.join("\n")+tables.join("\n"))});
reg("env-to-json-converter",()=>{const obj={};
  for(const line of T().split("\n")){const m=line.trim().match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if(!m)continue;let v=m[2].trim();
    if(/^".*"$/.test(v)||/^'.*'$/.test(v))v=v.slice(1,-1);
    obj[m[1]]=v}
  if(!Object.keys(obj).length)return"No KEY=value lines found.";
  return outText(JSON.stringify(obj,null,2))});
reg("ini-to-json-converter",()=>{const obj={};let section=null;
  for(const raw of T().split("\n")){const line=raw.trim();
    if(!line||line.startsWith(";")||line.startsWith("#"))continue;
    const sec=line.match(/^\[(.+)\]$/);
    if(sec){section=sec[1].trim();obj[section]=obj[section]||{};continue}
    const kv=line.match(/^([^=:]+)[=:](.*)$/);
    if(kv){const target=section?obj[section]:obj;target[kv[1].trim()]=kv[2].trim()}}
  if(!Object.keys(obj).length)return"No INI sections or key=value lines found.";
  return outText(JSON.stringify(obj,null,2))});
reg("cron-next-run-calculator",()=>{const parts=T().trim().split(/\s+/);
  if(parts.length!==5)return"Enter a 5-field cron expression: minute hour day-of-month month day-of-week.";
  const parseField=(f,min,max)=>{const set=new Set();
    for(const part of f.split(",")){const[range,stepStr]=part.split("/");
      const step=stepStr?parseInt(stepStr,10):1;
      if(!(step>=1))return null;
      let lo=min,hi=max;
      if(range!=="*"){const bits=range.split("-");
        lo=parseInt(bits[0],10);hi=bits.length>1?parseInt(bits[1],10):lo;
        if(isNaN(lo)||isNaN(hi)||lo<min||hi>max)return null}
      for(let v=lo;v<=hi;v+=step)set.add(v)}
    return set};
  const mins=parseField(parts[0],0,59),hours=parseField(parts[1],0,23),
        doms=parseField(parts[2],1,31),months=parseField(parts[3],1,12),dows=parseField(parts[4],0,7);
  if(!mins||!hours||!doms||!months||!dows)return"Could not parse that cron expression. Supported: numbers, *, ranges, steps and comma lists.";
  if(dows.has(7))dows.add(0);
  const count=Math.min(20,Math.max(1,Math.round(num("count")||5)));
  const domRestricted=parts[2]!=="*",dowRestricted=parts[4]!=="*";
  const runs=[];const d=new Date();d.setSeconds(0,0);d.setMinutes(d.getMinutes()+1);
  for(let i=0;i<527040&&runs.length<count;i++){
    const domOk=doms.has(d.getDate()),dowOk=dows.has(d.getDay());
    const dayOk=domRestricted&&dowRestricted?(domOk||dowOk):(domOk&&dowOk);
    if(mins.has(d.getMinutes())&&hours.has(d.getHours())&&months.has(d.getMonth()+1)&&dayOk)runs.push(new Date(d));
    d.setMinutes(d.getMinutes()+1)}
  if(!runs.length)return"No run found in the next year for that expression.";
  return lines([`<span class="big">Next ${runs.length} run${runs.length===1?"":"s"} (your local time)</span>`,
   ...runs.map(r=>r.toLocaleString())])});
reg("css-text-stroke-generator",()=>{const w=num("width")||2,color=val("color")||"#000000",fill=val("fill")||"#ffffff";
  const shadows=[];const steps=Math.max(1,Math.round(w));
  for(let x=-steps;x<=steps;x++)for(let y=-steps;y<=steps;y++)
    if(x||y)shadows.push(`${x}px ${y}px 0 ${color}`);
  return outText(`.outlined-text {\n  color: ${fill};\n  -webkit-text-stroke: ${w}px ${color};\n  /* Fallback for browsers without text-stroke support: */\n  text-shadow: ${shadows.join(", ")};\n}`)});
reg("css-scrollbar-generator",()=>{const w=num("width")||10,thumb=val("thumb")||"#888888",track=val("track")||"#f1f1f1";
  return outText(`/* WebKit (Chrome, Edge, Safari) */\n::-webkit-scrollbar {\n  width: ${w}px;\n  height: ${w}px;\n}\n::-webkit-scrollbar-thumb {\n  background: ${thumb};\n  border-radius: ${Math.round(w/2)}px;\n}\n::-webkit-scrollbar-track {\n  background: ${track};\n}\n\n/* Firefox */\n* {\n  scrollbar-width: ${w<=8?"thin":"auto"};\n  scrollbar-color: ${thumb} ${track};\n}`)});
reg("svg-optimizer",()=>{const src=T().trim();
  if(!src.includes("<svg"))return"Paste SVG markup starting with <svg …>.";
  const out=src.replace(/<!--[\s\S]*?-->/g,"")
    .replace(/<metadata[\s\S]*?<\/metadata>/gi,"")
    .replace(/<\?xml[^>]*\?>/g,"")
    .replace(/\s+xmlns:xlink="[^"]*"/g,"")
    .replace(/>\s+</g,"><")
    .replace(/\s{2,}/g," ")
    .trim();
  const saved=src.length?Math.round((1-out.length/src.length)*100):0;
  return outText(out)+`\nSaved about ${saved}% (${src.length} → ${out.length} characters). Keep a backup of the original.`});
reg("svg-to-jsx-converter",()=>{let s=T().trim();
  if(!s.includes("<svg"))return"Paste SVG markup.";
  s=s.replace(/\sclass=/g," className=")
     .replace(/([a-z]+)-([a-z]+)=/g,(m,a,b)=>a+b[0].toUpperCase()+b.slice(1)+"=")
     .replace(/<!--([\s\S]*?)-->/g,"{/*$1*/}");
  return outText(s)});
reg("html-to-jsx-converter",()=>{let s=T().trim();
  if(!s)return"Paste HTML first.";
  s=s.replace(/\sclass=/g," className=").replace(/\sfor=/g," htmlFor=")
     .replace(/<!--([\s\S]*?)-->/g,"{/*$1*/}")
     .replace(/<(br|hr|img|input|meta|link|source|area|base|col|embed|track|wbr)(\s[^>]*)?>/gi,(m,tag,attrs)=>`<${tag}${attrs||""} />`)
     .replace(/\s(tabindex|maxlength|readonly|colspan|rowspan|cellpadding|cellspacing)=/gi,(m,a)=>" "+a.toLowerCase().replace(/^(.)/,c=>c)+({tabindex:"tabIndex",maxlength:"maxLength",readonly:"readOnly",colspan:"colSpan",rowspan:"rowSpan",cellpadding:"cellPadding",cellspacing:"cellSpacing"})[a.toLowerCase()].slice(1)+"=");
  return outText(s)});
reg("bbcode-to-html-converter",()=>{let s=esc(T());
  if(!s.trim())return"Paste BBCode first.";
  s=s.replace(/\[b\]([\s\S]*?)\[\/b\]/gi,"<strong>$1</strong>")
     .replace(/\[i\]([\s\S]*?)\[\/i\]/gi,"<em>$1</em>")
     .replace(/\[u\]([\s\S]*?)\[\/u\]/gi,"<u>$1</u>")
     .replace(/\[s\]([\s\S]*?)\[\/s\]/gi,"<s>$1</s>")
     .replace(/\[url=(https?:[^\]]+)\]([\s\S]*?)\[\/url\]/gi,'<a href="$1">$2</a>')
     .replace(/\[url\](https?:[\s\S]*?)\[\/url\]/gi,'<a href="$1">$1</a>')
     .replace(/\[img\](https?:[\s\S]*?)\[\/img\]/gi,'<img src="$1" alt="">')
     .replace(/\[quote\]([\s\S]*?)\[\/quote\]/gi,"<blockquote>$1</blockquote>")
     .replace(/\[code\]([\s\S]*?)\[\/code\]/gi,"<pre><code>$1</code></pre>")
     .replace(/\[list\]([\s\S]*?)\[\/list\]/gi,(m,inner)=>"<ul>"+inner.split(/\[\*\]/).filter(x=>x.trim()).map(x=>`<li>${x.trim()}</li>`).join("")+"</ul>")
     .replace(/\n/g,"<br>\n");
  return outText(s)});
reg("howto-schema-generator",()=>{const name=val("name").trim();
  const steps=val("steps").split("\n").map(s=>s.trim()).filter(Boolean);
  if(!name||!steps.length)return"Enter a how-to title and at least one step.";
  const schema={"@context":"https://schema.org","@type":"HowTo",name,
    step:steps.map((text,i)=>({"@type":"HowToStep",position:i+1,name:text.slice(0,60),text}))};
  const mins=num("minutes");
  if(mins>0)schema.totalTime=`PT${Math.round(mins)}M`;
  return outText(`<script type="application/ld+json">\n${JSON.stringify(schema,null,2)}\n<\/script>`)});
reg("jobposting-schema-generator",()=>{const title=val("title").trim(),company=val("company").trim(),
  location=val("location").trim(),description=val("description").trim();
  if(!title||!company||!description)return"Enter job title, company and description.";
  const schema={"@context":"https://schema.org","@type":"JobPosting",title,description,
    datePosted:new Date().toISOString().slice(0,10),
    hiringOrganization:{"@type":"Organization",name:company}};
  if(location){const[city,...rest]=location.split(",").map(s=>s.trim());
    schema.jobLocation={"@type":"Place",address:{"@type":"PostalAddress",addressLocality:city,addressCountry:rest.join(", ")||undefined}}}
  const salary=parseFloat(val("salary"));
  if(salary>0)schema.baseSalary={"@type":"MonetaryAmount",currency:val("currency"),
    value:{"@type":"QuantitativeValue",value:salary,unitText:"YEAR"}};
  return outText(`<script type="application/ld+json">\n${JSON.stringify(schema,null,2)}\n<\/script>`)});
reg("trim-lines-tool",()=>outText(T().split("\n").map(l=>l.trim()).join("\n")));
reg("sort-lines-by-length-tool",()=>{const linesArr=T().split("\n");
  linesArr.sort((a,b)=>val("mode")==="desc"?b.length-a.length:a.length-b.length);
  return outText(linesArr.join("\n"))});
reg("shuffle-words-tool",()=>outText(T().split("\n").map(line=>{
  const words=line.split(/\s+/).filter(Boolean);
  for(let i=words.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[words[i],words[j]]=[words[j],words[i]]}
  return words.join(" ")}).join("\n")));
reg("justify-text-tool",()=>{const width=Math.max(20,Math.round(num("width")||60));
  const words=T().trim().split(/\s+/).filter(Boolean);
  if(!words.length)return"Paste text first.";
  const rows=[];let line=[];
  const lineLen=()=>line.join(" ").length;
  for(const word of words){
    if(line.length&&lineLen()+1+word.length>width){rows.push(line);line=[word]}
    else line.push(word)}
  if(line.length)rows.push(line);
  const out=rows.map((row,i)=>{
    if(i===rows.length-1||row.length===1)return row.join(" ");
    const gaps=row.length-1,extra=width-row.join("").length;
    const base=Math.floor(extra/gaps);let rem=extra%gaps;
    return row.map((w,j)=>j===row.length-1?w:w+" ".repeat(base+(rem-->0?1:0))).join("")});
  return outText(out.join("\n"))});
reg("center-text-tool",()=>{const width=Math.max(10,Math.round(num("width")||60));
  return outText(T().split("\n").map(line=>{
    const t=line.trim();if(t.length>=width)return t;
    return" ".repeat(Math.floor((width-t.length)/2))+t}).join("\n"))});
reg("ascii-box-text-generator",()=>{const rows=T().split("\n");
  if(!T().trim())return"Paste text first.";
  const style=val("style");
  const chars=style==="double"?["╔","╗","╚","╝","═","║"]:style==="ascii"?["+","+","+","+","-","|"]:style==="stars"?["*","*","*","*","*","*"]:["┌","┐","└","┘","─","│"];
  const w=Math.max(...rows.map(r=>r.length));
  const top=chars[0]+chars[4].repeat(w+2)+chars[1];
  const bottom=chars[2]+chars[4].repeat(w+2)+chars[3];
  const body=rows.map(r=>chars[5]+" "+r.padEnd(w)+" "+chars[5]);
  return outText([top,...body,bottom].join("\n"))});
reg("bullet-list-generator",()=>{const bullet=val("bullet")||"•";
  const items=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!items.length)return"Enter one item per line.";
  return outText(items.map(i=>`${bullet} ${i}`).join("\n"))});
reg("numbered-list-generator",()=>{const start=Math.round(num("start")||1);
  const items=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!items.length)return"Enter one item per line.";
  return outText(items.map((item,i)=>`${start+i}. ${item}`).join("\n"))});
reg("markdown-checklist-generator",()=>{const items=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!items.length)return"Enter one task per line.";
  return outText(items.map(i=>`- [ ] ${i}`).join("\n"))});
reg("markdown-toc-generator",()=>{const headings=[];
  for(const line of T().split("\n")){const m=line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if(m)headings.push({level:m[1].length,text:m[2].trim()})}
  if(!headings.length)return"No Markdown headings (# …) found.";
  const minLevel=Math.min(...headings.map(h=>h.level));
  const slug=s=>s.toLowerCase().replace(/[^\w\s-]/g,"").trim().replace(/\s+/g,"-");
  return outText(headings.map(h=>`${"  ".repeat(h.level-minLevel)}- [${h.text}](#${slug(h.text)})`).join("\n"))});

IMG["image-auto-levels-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const data=ctx.getImageData(0,0,c.width,c.height),p=data.data;
  let lo=255,hi=0;
  for(let i=0;i<p.length;i+=4){const lum=0.2126*p[i]+0.7152*p[i+1]+0.0722*p[i+2];
    if(lum<lo)lo=lum;if(lum>hi)hi=lum}
  if(hi>lo){const scale=255/(hi-lo);
    for(let i=0;i<p.length;i+=4)for(let k=0;k<3;k++)
      p[i+k]=Math.max(0,Math.min(255,(p[i+k]-lo)*scale))}
  ctx.putImageData(data,0,0);
  return`Auto levels applied (brightness range ${Math.round(lo)}–${Math.round(hi)} stretched to 0–255).`});
IMG["image-histogram-equalization-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const data=ctx.getImageData(0,0,c.width,c.height),p=data.data;
  const hist=new Array(256).fill(0),total=c.width*c.height;
  const lumAt=i=>Math.round(0.2126*p[i]+0.7152*p[i+1]+0.0722*p[i+2]);
  for(let i=0;i<p.length;i+=4)hist[lumAt(i)]++;
  const cdf=new Array(256).fill(0);let acc=0;
  for(let v=0;v<256;v++){acc+=hist[v];cdf[v]=acc}
  const cdfMin=cdf.find(v=>v>0)||0;
  const map=v=>total>cdfMin?Math.round((cdf[v]-cdfMin)/(total-cdfMin)*255):v;
  for(let i=0;i<p.length;i+=4){const lum=lumAt(i),target=map(lum);
    if(lum>0){const ratio=target/lum;
      for(let k=0;k<3;k++)p[i+k]=Math.max(0,Math.min(255,p[i+k]*ratio))}
    else{p[i]=p[i+1]=p[i+2]=target}}
  ctx.putImageData(data,0,0);
  return"Histogram equalization applied."});
IMG["image-cartoon-effect-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const src=ctx.getImageData(0,0,c.width,c.height),p=src.data,W=c.width,H=c.height;
  const levels=Math.min(8,Math.max(2,Math.round(num("levels")||5)));
  const step=255/(levels-1);
  const gray=new Float32Array(W*H);
  for(let i=0;i<W*H;i++)gray[i]=0.2126*p[i*4]+0.7152*p[i*4+1]+0.0722*p[i*4+2];
  const out=ctx.createImageData(W,H),op=out.data;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,o=i*4;
    const gx=gray[y*W+Math.min(W-1,x+1)]-gray[y*W+Math.max(0,x-1)];
    const gy=gray[Math.min(H-1,y+1)*W+x]-gray[Math.max(0,y-1)*W+x];
    const edge=Math.sqrt(gx*gx+gy*gy)>60;
    for(let k=0;k<3;k++)op[o+k]=edge?30:Math.round(Math.round(p[o+k]/step)*step);
    op[o+3]=255}
  ctx.putImageData(out,0,0);
  return`Cartoon effect applied with ${levels} colour levels.`});
IMG["image-anaglyph-3d-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const src=ctx.getImageData(0,0,c.width,c.height),p=src.data,W=c.width,H=c.height;
  const shift=Math.min(50,Math.max(1,Math.round(num("shift")||8)));
  const out=ctx.createImageData(W,H),op=out.data;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=(y*W+x)*4;
    const left=(y*W+Math.max(0,x-shift))*4,right=(y*W+Math.min(W-1,x+shift))*4;
    op[o]=p[left];op[o+1]=p[right+1];op[o+2]=p[right+2];op[o+3]=255}
  ctx.putImageData(out,0,0);
  return`Red-cyan anaglyph created with ${shift}px channel shift. View with red-cyan 3D glasses.`});
reg("trapezoid-calculator",()=>{const a=num("a"),b=num("b"),h=num("height"),c=num("c"),d=num("d");
  if(!(a>0&&b>0&&h>0))return"Enter both parallel sides and height.";
  const area=(a+b)/2*h;
  return lines([`<span class="big">Area: ${fmt(area,4)}</span>`,
   `Midline: ${fmt((a+b)/2,4)}.${c>0&&d>0?` Perimeter: ${fmt(a+b+c+d,4)}.`:" Add both legs for the perimeter."}`])});
reg("annulus-calculator",()=>{const R=num("outer"),r=num("inner");
  if(!(R>0&&r>=0&&r<R))return"Enter outer radius R and a smaller inner radius r.";
  return lines([`<span class="big">Ring area: ${fmt(Math.PI*(R*R-r*r),4)}</span>`,
   `Outer circumference: ${fmt(2*Math.PI*R,4)} · Inner circumference: ${fmt(2*Math.PI*r,4)} · Ring width: ${fmt(R-r,4)}.`])});
reg("pyramid-calculator",()=>{const base=num("base"),h=num("height");
  if(!(base>0&&h>0))return"Enter base side length and pyramid height.";
  const slant=Math.sqrt(h*h+(base/2)*(base/2));
  const vol=base*base*h/3,surface=base*base+2*base*slant;
  return lines([`<span class="big">Volume: ${fmt(vol,4)}</span>`,
   `Surface area (including base): ${fmt(surface,4)} · Slant height: ${fmt(slant,4)}.`])});
reg("frustum-calculator",()=>{const R=num("bigr"),r=num("smallr"),h=num("height");
  if(!(R>0&&r>=0&&h>0))return"Enter bottom radius R, top radius r and height.";
  const slant=Math.sqrt(h*h+(R-r)*(R-r));
  const vol=Math.PI*h*(R*R+R*r+r*r)/3;
  const surface=Math.PI*(R+r)*slant+Math.PI*R*R+Math.PI*r*r;
  return lines([`<span class="big">Volume: ${fmt(vol,4)}</span>`,
   `Total surface area: ${fmt(surface,4)} · Slant height: ${fmt(slant,4)}.`])});
reg("hemisphere-calculator",()=>{const r=num("radius");
  if(!(r>0))return"Enter the radius.";
  return lines([`<span class="big">Volume: ${fmt(2/3*Math.PI*r*r*r,4)}</span>`,
   `Curved surface area: ${fmt(2*Math.PI*r*r,4)} · Total surface area (with flat base): ${fmt(3*Math.PI*r*r,4)}.`])});
reg("ellipsoid-calculator",()=>{const a=num("a"),b=num("b"),c=num("c");
  if(!(a>0&&b>0&&c>0))return"Enter all three semi-axes.";
  const vol=4/3*Math.PI*a*b*c;
  const p=1.6075;
  const surface=4*Math.PI*Math.pow((Math.pow(a*b,p)+Math.pow(a*c,p)+Math.pow(b*c,p))/3,1/p);
  return lines([`<span class="big">Volume: ${fmt(vol,4)}</span>`,
   `Surface area (Knud Thomsen approximation): about ${fmt(surface,4)}.`])});
reg("triangular-prism-calculator",()=>{const base=num("base"),th=num("theight"),len=num("length"),sb=num("sideb"),sc=num("sidec");
  if(!(base>0&&th>0&&len>0))return"Enter triangle base, triangle height and prism length.";
  const triArea=base*th/2,vol=triArea*len;
  const out=[`<span class="big">Volume: ${fmt(vol,4)}</span>`,`Triangle area: ${fmt(triArea,4)}.`];
  if(sb>0&&sc>0)out.push(`Surface area: ${fmt(2*triArea+(base+sb+sc)*len,4)}.`);
  else out.push("Add both other triangle sides for surface area.");
  return lines(out)});
reg("point-to-line-distance-calculator",()=>{const x=num("x"),y=num("y"),a=num("a"),b=num("b"),c=num("c");
  if([x,y,a,b,c].some(isNaN)||(a===0&&b===0))return"Enter point (x, y) and line coefficients a, b, c (a and b not both zero).";
  const dist=Math.abs(a*x+b*y+c)/Math.sqrt(a*a+b*b);
  return lines([`<span class="big">Distance: ${fmt(dist,4)}</span>`,
   `From point (${fmt(x,2)}, ${fmt(y,2)}) to line ${fmt(a,2)}x + ${fmt(b,2)}y + ${fmt(c,2)} = 0.`])});
function b12Numbers(){return T().split(/[\s,;]+/).map(Number).filter(v=>!isNaN(v))}
reg("root-mean-square-calculator",()=>{const vals=b12Numbers();
  if(!vals.length)return"Enter numbers, comma or space separated.";
  const rms=Math.sqrt(vals.reduce((s,v)=>s+v*v,0)/vals.length);
  const mean=vals.reduce((s,v)=>s+v,0)/vals.length;
  return lines([`<span class="big">RMS: ${fmt(rms,4)}</span>`,
   `${vals.length} values · Arithmetic mean: ${fmt(mean,4)}.`])});
reg("mean-absolute-deviation-calculator",()=>{const vals=b12Numbers();
  if(!vals.length)return"Enter numbers, comma or space separated.";
  const mean=vals.reduce((s,v)=>s+v,0)/vals.length;
  const mad=vals.reduce((s,v)=>s+Math.abs(v-mean),0)/vals.length;
  return lines([`<span class="big">Mean absolute deviation: ${fmt(mad,4)}</span>`,
   `Mean: ${fmt(mean,4)} · ${vals.length} values.`])});
reg("skewness-calculator",()=>{const vals=b12Numbers();
  if(vals.length<3)return"Enter at least 3 numbers.";
  const n=vals.length,mean=vals.reduce((s,v)=>s+v,0)/n;
  const m2=vals.reduce((s,v)=>s+(v-mean)**2,0)/n;
  const m3=vals.reduce((s,v)=>s+(v-mean)**3,0)/n;
  if(m2===0)return"All values are identical — skewness is undefined.";
  const g1=m3/Math.pow(m2,1.5);
  const sample=g1*Math.sqrt(n*(n-1))/(n-2);
  const shape=Math.abs(sample)<0.5?"approximately symmetric":sample>0?"right-skewed (long right tail)":"left-skewed (long left tail)";
  return lines([`<span class="big">Sample skewness: ${fmt(sample,3)} — ${shape}</span>`,
   `Mean: ${fmt(mean,4)} · ${n} values. |skewness| under 0.5 is fairly symmetric; over 1 is highly skewed.`])});
reg("linear-interpolation-calculator",()=>{const x1=num("x1"),y1=num("y1"),x2=num("x2"),y2=num("y2"),x=num("x");
  if([x1,y1,x2,y2,x].some(isNaN)||x1===x2)return"Enter both points (x1 ≠ x2) and the x to interpolate.";
  const y=y1+(x-x1)*(y2-y1)/(x2-x1);
  const between=x>=Math.min(x1,x2)&&x<=Math.max(x1,x2);
  return lines([`<span class="big">y = ${fmt(y,4)} at x = ${fmt(x,4)}</span>`,
   between?"Interpolation between the two points.":"Extrapolation outside the two points — treat with caution."])});
reg("happy-number-checker",()=>{let n=Math.round(num("value"));
  if(!(n>=1))return"Enter a positive whole number.";
  const seen=new Set(),seq=[n];
  while(n!==1&&!seen.has(n)){seen.add(n);
    n=String(n).split("").reduce((s,d)=>s+Number(d)*Number(d),0);seq.push(n)}
  const happy=n===1;
  return lines([`<span class="big">${seq[0]} is ${happy?"a happy number ✓":"not a happy number ✗"}</span>`,
   `Sequence: ${seq.join(" → ")}${happy?"":" → (cycle repeats)"}.`])});
reg("abundant-number-checker",()=>{const n=Math.round(num("value"));
  if(!(n>=1))return"Enter a positive whole number.";
  let sum=0;const divisors=[];
  for(let d=1;d<n;d++)if(n%d===0){sum+=d;divisors.push(d)}
  const kind=sum>n?"abundant":sum===n?"perfect":"deficient";
  return lines([`<span class="big">${n} is ${kind}</span>`,
   `Proper divisors: ${divisors.join(", ")||"none"} — sum ${fmt(sum,0)} vs number ${n}.`])});

/* ---------- batch 13 ---------- */
reg("degree-of-operating-leverage-calculator",()=>{const c=num("contribution"),e=num("ebit");
  if(isNaN(c)||!e)return"Enter contribution margin and EBIT (EBIT cannot be zero).";
  const dol=c/e;
  return lines([`<span class="big">Degree of operating leverage: ${fmt(dol,2)}×</span>`,
   `A 1% change in sales changes operating profit by roughly ${fmt(Math.abs(dol),2)}%. Estimate only, not financial advice.`])});
reg("degree-of-financial-leverage-calculator",()=>{const e=num("ebit"),i=num("interest");
  if(isNaN(e)||isNaN(i)||e-i===0)return"Enter EBIT and interest expense.";
  const dfl=e/(e-i);
  return lines([`<span class="big">Degree of financial leverage: ${fmt(dfl,2)}×</span>`,
   `A 1% change in EBIT changes earnings per share by roughly ${fmt(Math.abs(dfl),2)}%. Estimate only, not financial advice.`])});
reg("receivables-turnover-calculator",()=>{const s=num("sales"),r=num("receivables");
  if(!(s>=0)||!(r>0))return"Enter net credit sales and average accounts receivable.";
  const t=s/r;
  return lines([`<span class="big">Receivables turnover: ${fmt(t,2)}× per year</span>`,
   `Average collection period: about ${fmt(365/t,0)} days. Estimate only, not financial advice.`])});
reg("payables-turnover-calculator",()=>{const p=num("purchases"),a=num("payables");
  if(!(p>=0)||!(a>0))return"Enter purchases (or COGS) and average accounts payable.";
  const t=p/a;
  return lines([`<span class="big">Payables turnover: ${fmt(t,2)}× per year</span>`,
   `Days payable outstanding: about ${fmt(365/t,0)} days. Estimate only, not financial advice.`])});
reg("working-capital-turnover-calculator",()=>{const s=num("sales"),w=num("workingcapital");
  if(isNaN(s)||!w)return"Enter net sales and average working capital (cannot be zero).";
  return lines([`<span class="big">Working capital turnover: ${fmt(s/w,2)}×</span>`,
   w<0?"Negative working capital makes this ratio hard to interpret. Estimate only.":"Sales generated per 1 unit of working capital. Estimate only, not financial advice."])});
reg("cash-ratio-calculator",()=>{const cash=num("cash"),sec=num("securities")||0,l=num("liabilities");
  if(isNaN(cash)||!(l>0))return"Enter cash and current liabilities (securities optional).";
  const r=(cash+sec)/l;
  return lines([`<span class="big">Cash ratio: ${fmt(r,2)}×</span>`,
   r>=1?"Cash and securities alone cover current liabilities.":"Cash and securities cover only part of current liabilities — normal for many healthy firms. Estimate only."])});
reg("defensive-interval-ratio-calculator",()=>{const liquid=num("liquid"),exp=num("expenses");
  if(!(liquid>=0)||!(exp>0))return"Enter liquid assets and annual operating expenses.";
  const days=liquid/(exp/365);
  return lines([`<span class="big">Defensive interval: about ${fmt(days,0)} days</span>`,
   `Liquid assets cover roughly ${fmt(days/30.44,1)} months of operating expenses with no new income. Estimate only. `])});
reg("return-on-capital-employed-calculator",()=>{const e=num("ebit"),a=num("assets"),cl=num("currentliab");
  if(isNaN(e)||!(a>0)||isNaN(cl)||a-cl===0)return"Enter EBIT, total assets and current liabilities.";
  const ce=a-cl;
  return lines([`<span class="big">ROCE: ${fmt(e/ce*100,2)}%</span>`,
   `Capital employed: ${money(ce)} (assets − current liabilities). Estimate only, not financial advice.`])});
reg("dividend-cover-calculator",()=>{const eps=num("eps"),dps=num("dps");
  if(isNaN(eps)||!(dps>0))return"Enter earnings per share and dividend per share.";
  const cover=eps/dps;
  return lines([`<span class="big">Dividend cover: ${fmt(cover,2)}×</span>`,
   cover>=2?"Earnings cover the dividend at least twice.":cover>=1?"Earnings cover the dividend, but with little spare.":"Dividend exceeds earnings — paid from reserves or borrowing. Estimate only."])});
reg("price-to-cash-flow-ratio-calculator",()=>{const p=num("price"),cf=num("cfps");
  if(!(p>=0)||!cf)return"Enter share price and operating cash flow per share.";
  return lines([`<span class="big">Price / cash flow: ${fmt(p/cf,2)}×</span>`,
   `Compare only within the same industry. Estimate only, not financial advice.`])});
reg("ev-to-ebitda-ratio-calculator",()=>{const ev=num("ev"),e=num("ebitda");
  if(isNaN(ev)||!e)return"Enter enterprise value and EBITDA.";
  return lines([`<span class="big">EV/EBITDA: ${fmt(ev/e,2)}×</span>`,
   `Lower usually means cheaper relative to operating earnings; compare within the same industry. Estimate only. `])});
reg("free-cash-flow-yield-calculator",()=>{const f=num("fcf"),m=num("marketcap");
  if(isNaN(f)||!(m>0))return"Enter free cash flow and market capitalisation.";
  return lines([`<span class="big">Free cash flow yield: ${fmt(f/m*100,2)}%</span>`,
   `Free cash flow of ${money(f)} on a market cap of ${money(m)}. Estimate only, not financial advice.`])});
reg("shareholder-yield-calculator",()=>{const d=num("dividends"),b=num("buybacks")||0,m=num("marketcap");
  if(isNaN(d)||!(m>0))return"Enter dividends paid and market capitalisation (buybacks optional).";
  return lines([`<span class="big">Shareholder yield: ${fmt((d+b)/m*100,2)}%</span>`,
   `Dividend yield ${fmt(d/m*100,2)}% + buyback yield ${fmt(b/m*100,2)}%. Estimate only, not financial advice.`])});
reg("tangible-book-value-per-share-calculator",()=>{const e=num("equity"),i=num("intangibles")||0,s=num("shares");
  if(isNaN(e)||!(s>0))return"Enter shareholders' equity and shares outstanding (intangibles optional).";
  return lines([`<span class="big">Tangible book value per share: ${money((e-i)/s)}</span>`,
   `Tangible equity: ${money(e-i)} across ${fmt(s,0)} shares. Estimate only, not financial advice.`])});
reg("altman-z-score-calculator",()=>{const wc=num("workingcapital"),re=num("retained"),ebit=num("ebit"),
  me=num("marketequity"),sales=num("sales"),a=num("assets"),l=num("liabilities");
  if([wc,re,ebit,me,sales].some(isNaN)||!(a>0)||!(l>0))return"Enter all seven figures (assets and liabilities above zero).";
  const z=1.2*(wc/a)+1.4*(re/a)+3.3*(ebit/a)+0.6*(me/l)+1.0*(sales/a);
  const zone=z>2.99?"Safe zone (above 2.99)":z>=1.81?"Grey zone (1.81–2.99) — caution":"Distress zone (below 1.81) — higher bankruptcy risk";
  return lines([`<span class="big">Altman Z-score: ${fmt(z,2)} — ${zone}</span>`,
   `Original model for public manufacturing firms; other sectors need adjusted versions. Estimate only, not financial advice.`])});
reg("piotroski-f-score-calculator",()=>{const keys=["roa","ocf","roaup","accrual","leverage","current","shares","margin","turnover"];
  const score=keys.reduce((s,k)=>s+(val(k)==="1"?1:0),0);
  const label=score>=8?"Strong financials":score>=5?"Mixed financials":"Weak financials";
  return lines([`<span class="big">Piotroski F-score: ${score} / 9 — ${label}</span>`,
   `Scores of 8–9 are considered strong, 0–2 weak, in the original value-investing research. Estimate only, not financial advice.`])});

reg("adjusted-body-weight-calculator",()=>{const actual=num("actual"),ideal=num("ideal");
  if(!(actual>0&&ideal>0))return"Enter actual and ideal body weight (kg).";
  const adj=ideal+0.4*(actual-ideal);
  return lines([`<span class="big">Adjusted body weight: ${fmt(adj,1)} kg</span>`,
   `Ideal ${fmt(ideal,1)} kg + 40% of the ${fmt(actual-ideal,1)} kg excess. Used for some drug dosing — estimate only, not medical advice.`])});
reg("devine-ideal-body-weight-calculator",()=>{const sex=val("sex"),h=num("height");
  if(!(h>0))return"Enter height (cm).";
  const inchesOver=h/2.54-60;
  const ibw=(sex==="male"?50:45.5)+2.3*inchesOver;
  return lines([`<span class="big">Devine ideal body weight: ${fmt(ibw,1)} kg</span>`,
   `Base ${sex==="male"?"50":"45.5"} kg at 5 ft plus 2.3 kg per inch over. A dosing reference, not a health target — estimate only. `])});
reg("ast-alt-ratio-calculator",()=>{const ast=num("ast"),alt=num("alt");
  if(!(ast>=0)||!(alt>0))return"Enter AST and ALT (U/L).";
  const r=ast/alt;
  return lines([`<span class="big">AST/ALT (De Ritis) ratio: ${fmt(r,2)}</span>`,
   r>2?"Above 2 is classically associated with alcohol-related liver injury.":r>1?"Above 1 can be seen in cirrhosis and muscle injury.":"At or below 1 is the usual pattern in many liver conditions. Estimate only, not a diagnosis."])});
reg("bun-to-creatinine-ratio-calculator",()=>{const bun=num("bun"),cr=num("creatinine");
  if(!(bun>=0)||!(cr>0))return"Enter BUN and creatinine (mg/dL).";
  const r=bun/cr;
  return lines([`<span class="big">BUN/creatinine ratio: ${fmt(r,1)}</span>`,
   r>20?"Above 20 suggests a pre-renal cause such as dehydration or bleeding.":r>=10?"Within the usual 10–20 range.":"Below 10 can occur with liver disease or low protein intake. Estimate only, not a diagnosis."])});
reg("albumin-to-globulin-ratio-calculator",()=>{const alb=num("albumin"),tp=num("totalprotein");
  if(!(alb>0)||!(tp>alb))return"Enter albumin and a higher total protein (g/dL).";
  const glob=tp-alb,r=alb/glob;
  return lines([`<span class="big">A/G ratio: ${fmt(r,2)}</span>`,
   `Globulin: ${fmt(glob,1)} g/dL. A ratio under about 1.0 is often flagged for review. Estimate only, not a diagnosis. `])});
reg("neutrophil-to-lymphocyte-ratio-calculator",()=>{const n=num("neutrophils"),l=num("lymphocytes");
  if(!(n>=0)||!(l>0))return"Enter absolute neutrophil and lymphocyte counts.";
  const r=n/l;
  return lines([`<span class="big">NLR: ${fmt(r,2)}</span>`,
   r>3?"Above 3 is associated with stronger systemic inflammation in studies.":"At or below 3 is within the range seen in many healthy adults. Estimate only, not a diagnosis. "])});
reg("platelet-to-lymphocyte-ratio-calculator",()=>{const p=num("platelets"),l=num("lymphocytes");
  if(!(p>=0)||!(l>0))return"Enter platelet and absolute lymphocyte counts.";
  const r=p/l;
  return lines([`<span class="big">PLR: ${fmt(r,0)}</span>`,
   `Higher PLR values are associated with inflammation in studies; there is no single diagnostic cut-off. Estimate only, not a diagnosis.`])});
reg("systemic-immune-inflammation-index-calculator",()=>{const p=num("platelets"),n=num("neutrophils"),l=num("lymphocytes");
  if(!(p>=0&&n>=0)||!(l>0))return"Enter platelet, neutrophil and lymphocyte counts.";
  return lines([`<span class="big">SII: ${fmt(p*n/l,0)}</span>`,
   `SII = platelets × neutrophils ÷ lymphocytes. Higher values reflect stronger inflammation in research cohorts. Estimate only, not a diagnosis.`])});
reg("atherogenic-index-of-plasma-calculator",()=>{const tg=num("tg"),hdl=num("hdl");
  if(!(tg>0&&hdl>0))return"Enter triglycerides and HDL in mmol/L.";
  const aip=Math.log10(tg/hdl);
  const band=aip<0.11?"Low cardiovascular risk band (under 0.11)":aip<=0.21?"Intermediate band (0.11–0.21)":"Higher-risk band (above 0.21)";
  return lines([`<span class="big">AIP: ${fmt(aip,2)} — ${band}</span>`,
   `AIP = log₁₀(TG/HDL) with both in mmol/L. Estimate only, not a diagnosis. `])});
reg("dots-score-calculator",()=>{const sex=val("sex"),bw=num("bodyweight"),total=num("total");
  if(!(bw>0&&total>0))return"Enter body weight and competition total (kg).";
  const c=sex==="male"?[-307.75076,24.0900756,-0.1918759221,0.0007391293,-0.000001093]
                      :[-57.96288,13.6175032,-0.1126655495,0.0005158568,-0.0000010706];
  const denom=c[0]+c[1]*bw+c[2]*bw*bw+c[3]*bw**3+c[4]*bw**4;
  if(!(denom>0))return"Body weight is outside the DOTS formula's valid range.";
  return lines([`<span class="big">DOTS score: ${fmt(total*500/denom,1)} points</span>`,
   `${fmt(total,1)} kg total at ${fmt(bw,1)} kg body weight (${sex}). For comparison across weight classes only.`])});
reg("running-stride-length-calculator",()=>{const speed=num("speed"),cad=num("cadence");
  if(!(speed>0&&cad>0))return"Enter speed (km/h) and cadence (steps per minute).";
  const stride=speed*1000/60/cad;
  return lines([`<span class="big">Stride length: ${fmt(stride,2)} m per step (${fmt(stride*3.28084,2)} ft)</span>`,
   `At ${fmt(speed,1)} km/h and ${fmt(cad,0)} steps/min. Estimate only. `])});
reg("critical-swim-speed-calculator",()=>{const d1=num("d1"),t1=num("t1"),d2=num("d2"),t2=num("t2");
  if(!(d1>d2&&d2>0)||!(t1>t2&&t2>0))return"Enter a longer and a shorter swim with times in seconds.";
  const css=(d1-d2)/(t1-t2),pace100=100/css;
  const mm=Math.floor(pace100/60),ss=Math.round(pace100%60);
  return lines([`<span class="big">CSS pace: ${mm}:${String(ss).padStart(2,"0")} per 100 m</span>`,
   `Critical swim speed ${fmt(css,2)} m/s (${fmt(css*3.6,2)} km/h). Use it as a threshold training pace — estimate only.`])});
reg("glasgow-blatchford-score-calculator",()=>{const sex=val("sex"),urea=num("urea"),hb=num("hb"),sbp=num("sbp");
  if(!(urea>=0)||!(hb>0)||!(sbp>0))return"Enter urea (mmol/L), haemoglobin (g/dL) and systolic BP.";
  let score=0;
  score+=urea>=25?6:urea>=10?4:urea>=8?3:urea>=6.5?2:0;
  if(sex==="male")score+=hb<10?6:hb<12?3:hb<13?1:0;
  else score+=hb<10?6:hb<12?1:0;
  score+=sbp<90?3:sbp<100?2:sbp<110?1:0;
  score+=(val("pulse")==="1"?1:0)+(val("melena")==="1"?1:0)+(val("syncope")==="1"?2:0)
        +(val("hepatic")==="1"?2:0)+(val("cardiac")==="1"?2:0);
  return lines([`<span class="big">Glasgow-Blatchford score: ${score}</span>`,
   score===0?"A score of 0 identifies very low-risk patients in studies.":"Higher scores mean higher risk of needing transfusion or intervention. For education only, not a diagnosis — seek urgent care for GI bleeding."])});
reg("sarc-f-score-calculator",()=>{const keys=["strength","walking","chair","stairs","falls"];
  const score=keys.reduce((s,k)=>s+(parseInt(val(k))||0),0);
  return lines([`<span class="big">SARC-F score: ${score} / 10</span>`,
   score>=4?"4 or more screens positive for sarcopenia risk — discuss strength, protein intake and resistance exercise with a clinician.":"Under 4 screens negative. Screening only, not a diagnosis."])});

reg("laminate-flooring-calculator",()=>{const L=num("length"),W=num("width"),cov=num("coverage"),waste=num("waste")||0;
  if(!(L>0&&W>0&&cov>0))return"Enter room length, width (ft) and box coverage (sq ft).";
  const area=L*W,needed=area*(1+waste/100),boxes=Math.ceil(needed/cov);
  return lines([`<span class="big">Buy ${boxes} box${boxes===1?"":"es"} of laminate flooring</span>`,
   `Room ${fmt(area,0)} sq ft + ${fmt(waste,0)}% waste = ${fmt(needed,0)} sq ft; ${fmt(cov,1)} sq ft per box. Estimate only.`])});
reg("ceiling-tile-calculator",()=>{const L=num("length"),W=num("width"),tile=parseFloat(val("tile"))||4,waste=num("waste")||0;
  if(!(L>0&&W>0))return"Enter room length and width (ft).";
  const area=L*W,tiles=Math.ceil(area*(1+waste/100)/tile);
  return lines([`<span class="big">Buy about ${tiles} ceiling tiles</span>`,
   `Ceiling ${fmt(area,0)} sq ft + ${fmt(waste,0)}% waste, tiles of ${tile} sq ft each. Add grid tees and wall angle separately. Estimate only.`])});
reg("crown-molding-calculator",()=>{const L=num("length"),W=num("width"),piece=num("piece")||8,waste=num("waste")||0;
  if(!(L>0&&W>0&&piece>0))return"Enter room length and width (ft).";
  const perimeter=2*(L+W),needed=perimeter*(1+waste/100),pieces=Math.ceil(needed/piece);
  return lines([`<span class="big">Crown molding: about ${fmt(needed,0)} ft — buy ${pieces} pieces</span>`,
   `Room perimeter ${fmt(perimeter,0)} ft + ${fmt(waste,0)}% waste for mitre cuts; ${fmt(piece,0)} ft stock pieces. Estimate only.`])});
reg("shiplap-wall-calculator",()=>{const W=num("width"),H=num("height"),board=num("board")||5.5,waste=num("waste")||0;
  if(!(W>0&&H>0&&board>0))return"Enter wall width and height (ft) and board face width (inches).";
  const rows=Math.ceil(H*12/board),area=W*H,needed=area*(1+waste/100);
  const boardFeet=rows*W*(1+waste/100);
  return lines([`<span class="big">Shiplap needed: about ${fmt(needed,0)} sq ft (${rows} horizontal rows)</span>`,
   `Wall ${fmt(area,0)} sq ft + ${fmt(waste,0)}% waste; roughly ${fmt(boardFeet,0)} linear ft of board. Estimate only.`])});
reg("sandbox-sand-calculator",()=>{const L=num("length"),W=num("width"),D=num("depth");
  if(!(L>0&&W>0&&D>0))return"Enter sandbox length, width (ft) and sand depth (inches).";
  const cuft=L*W*(D/12),bags=Math.ceil(cuft/0.5);
  return lines([`<span class="big">Sand needed: ${fmt(cuft,1)} cubic feet — about ${bags} × 50 lb bags</span>`,
   `A 50 lb bag of play sand covers roughly 0.5 cubic feet. Estimate only. `])});
reg("water-softener-size-calculator",()=>{const people=num("people"),hard=num("hardness");
  if(!(people>0&&hard>0))return"Enter household size and hardness (grains per gallon).";
  const grainsDay=people*75*hard,weekly=grainsDay*7;
  const sizes=[24000,32000,40000,48000,64000,80000,96000];
  const size=sizes.find(s=>s>=weekly)||96000;
  return lines([`<span class="big">Recommended softener: about ${fmt(size,0)}-grain capacity</span>`,
   `Roughly ${fmt(grainsDay,0)} grains/day (${fmt(people,0)} people × 75 gal × ${fmt(hard,0)} gpg), regenerating about weekly. Estimate only — test your water first.`])});
reg("septic-tank-size-calculator",()=>{const bed=Math.round(num("bedrooms"));
  if(!(bed>=1))return"Enter the number of bedrooms.";
  const gallons=bed<=3?1000:1000+250*(bed-3);
  const litres=gallons*3.78541;
  return lines([`<span class="big">Minimum septic tank: about ${fmt(gallons,0)} gallons (${fmt(litres,0)} litres)</span>`,
   `For a ${bed}-bedroom home by common sizing rules. Estimate only — local code, soil and permit rules decide the real size.`])});
reg("sump-pump-size-calculator",()=>{const lift=num("lift"),flow=num("flow");
  if(!(lift>0&&flow>0))return"Enter vertical lift (ft) and required flow (gallons per hour).";
  const hp=lift<=10?"1/3 HP":lift<=15?"1/2 HP":lift<=20?"3/4 HP":"1 HP or larger";
  return lines([`<span class="big">Suggested sump pump: ${hp}, rated ≥ ${fmt(flow,0)} GPH at ${fmt(lift,0)} ft of head</span>`,
   `That is about ${fmt(flow/60,1)} gallons per minute at the discharge height — always check the manufacturer's pump curve. Estimate only.`])});
reg("window-tint-film-calculator",()=>{const w=num("width"),h=num("height"),count=Math.max(1,Math.round(num("count")||1)),roll=num("roll")||36;
  if(!(w>0&&h>0&&roll>0))return"Enter window width and height (inches).";
  const areaSqFt=w*h*count/144;
  const linearFt=Math.ceil((h+2)*count/12);
  const fits=w+2<=roll;
  return lines([`<span class="big">Film needed: ${fmt(areaSqFt,1)} sq ft — about ${linearFt} linear ft of ${fmt(roll,0)}-inch roll</span>`,
   fits?"Window width fits the roll with trimming margin.":"Window is wider than the roll — you will need seams or a wider roll. Estimate only."])});
reg("kitchen-cabinet-cost-calculator",()=>{const lf=num("linearfeet"),price=num("price"),install=num("install")||0;
  if(!(lf>0&&price>=0))return"Enter cabinet linear feet and your price per linear foot.";
  const cabinets=lf*price,total=cabinets*(1+install/100);
  return lines([`<span class="big">Estimated cabinet cost: ${money(total)}</span>`,
   `Cabinets ${money(cabinets)} + ${fmt(install,0)}% installation. Countertops, hardware and plumbing are extra. Estimate only — get local quotes.`])});
reg("solar-panel-tilt-angle-calculator",()=>{const lat=num("latitude"),season=val("season");
  if(isNaN(lat)||Math.abs(lat)>90)return"Enter latitude between −90 and 90.";
  const a=Math.abs(lat);
  let tilt=season==="summer"?a-15:season==="winter"?a+15:a*0.76+3.1;
  tilt=Math.min(60,Math.max(0,tilt));
  return lines([`<span class="big">Suggested tilt: about ${fmt(tilt,0)}° from horizontal</span>`,
   `For latitude ${fmt(lat,1)}° (${season==="year"?"year-round":season}), facing ${lat>=0?"south":"north"}. Estimate only — roof pitch and shading matter too.`])});
reg("picture-frame-mat-calculator",()=>{const w=num("width"),h=num("height"),border=num("border")||0;
  if(!(w>0&&h>0))return"Enter artwork width and height (inches).";
  const overlap=0.25;
  return lines([`<span class="big">Mat outer size: ${fmt(w+2*border,2)} × ${fmt(h+2*border,2)} inches</span>`,
   `Window opening: ${fmt(w-2*overlap,2)} × ${fmt(h-2*overlap,2)} inches (¼ inch overlap on the artwork each side). Estimate only.`])});
reg("chicken-coop-size-calculator",()=>{const hens=Math.round(num("hens"));
  if(!(hens>=1))return"Enter the number of hens.";
  return lines([`<span class="big">Coop: ${fmt(hens*4,0)} sq ft inside · Run: ${fmt(hens*10,0)} sq ft outside</span>`,
   `Roost space about ${fmt(hens*10,0)} inches total · Nest boxes: ${Math.ceil(hens/4)}. Rules of thumb (4 sq ft coop + 10 sq ft run per hen) — more space is always better. Estimate only.`])});
reg("ups-runtime-calculator",()=>{const ah=num("ah"),v=num("voltage"),load=num("load"),
  eff=(num("efficiency")||85)/100,dod=(num("dod")||50)/100;
  if(!(ah>0&&v>0&&load>0))return"Enter battery Ah, voltage and load watts.";
  const usableWh=ah*v*eff*dod,hours=usableWh/load;
  const hh=Math.floor(hours),mm=Math.round((hours-hh)*60);
  return lines([`<span class="big">Backup runtime: about ${hh} h ${mm} min</span>`,
   `Usable energy ${fmt(usableWh,0)} Wh from a ${fmt(ah,0)} Ah ${fmt(v,0)} V battery at ${fmt(eff*100,0)}% efficiency and ${fmt(dod*100,0)}% discharge. Estimate only.`])});

function b13Interp(x,table){ /* table: [[x,y],...] ascending */
  if(x<=table[0][0])return table[0][1];
  for(let i=1;i<table.length;i++){if(x<=table[i][0]){
    const [x1,y1]=table[i-1],[x2,y2]=table[i];
    return y1+(y2-y1)*(x-x1)/(x2-x1)}}
  return table[table.length-1][1]}
reg("psat-to-sat-score-converter",()=>{const s=num("score");
  if(!(s>=320&&s<=1520))return"Enter a PSAT total score between 320 and 1520.";
  const sat=b13Interp(s,[[320,400],[600,620],[800,840],[1000,1060],[1100,1160],[1200,1260],[1300,1360],[1400,1450],[1450,1500],[1500,1570],[1520,1600]]);
  return lines([`<span class="big">PSAT ${fmt(s,0)} ≈ SAT ${fmt(Math.round(sat/10)*10,0)}</span>`,
   `Approximate concordance only — the two tests share a scale, so scores are close but not identical. Check official College Board tables. `])});
reg("ube-bar-exam-score-calculator",()=>{const mbe=num("mbe"),written=num("written"),passing=num("passing")||266;
  if(isNaN(mbe)||isNaN(written))return"Enter MBE and written scaled scores.";
  const total=mbe+written;
  return lines([`<span class="big">UBE total: ${fmt(total,0)} / 400 — ${total>=passing?"at or above":"below"} a ${fmt(passing,0)} passing score</span>`,
   `MBE ${fmt(mbe,0)} + written ${fmt(written,0)}. Passing scores vary by jurisdiction (commonly 260–270). Estimate only. `])});
reg("lsat-score-percentile-calculator",()=>{const s=num("score");
  if(!(s>=120&&s<=180))return"Enter an LSAT score between 120 and 180.";
  const pct=b13Interp(s,[[120,0.1],[130,2],[135,6],[140,13],[145,26],[150,44],[155,64],[160,79],[165,90],[170,97],[175,99.5],[180,99.9]]);
  return lines([`<span class="big">LSAT ${fmt(s,0)} ≈ ${fmt(pct,1)}th percentile</span>`,
   `Approximately ${fmt(100-pct,1)}% of test takers score higher. Percentiles shift slightly each administration. `])});
reg("ged-score-checker",()=>{const subjects=[["Mathematical Reasoning",num("math")],["Language Arts",num("rla")],
  ["Science",num("science")],["Social Studies",num("social")]];
  if(subjects.some(([,v])=>!(v>=100&&v<=200)))return"Enter all four subject scores (100–200).";
  const total=subjects.reduce((s,[,v])=>s+v,0);
  const passed=subjects.every(([,v])=>v>=145);
  const linesOut=[`<span class="big">${passed?"Passed all four subjects ✓":"Not yet passed — every subject needs 145+"}</span>`,
   `Total: ${fmt(total,0)} / 800.`];
  for(const [name,v] of subjects)
    linesOut.push(`${name}: ${fmt(v,0)} — ${v>=175?"College Ready + Credit level":v>=165?"College Ready level":v>=145?"Passing":"Below passing (145)"}`);
  linesOut.push("Rules can vary by state — confirm with your testing authority.");
  return lines(linesOut)});
function b13Syllables(word){word=word.toLowerCase().replace(/[^a-z]/g,"");
  if(!word)return 0;if(word.length<=3)return 1;
  word=word.replace(/(?:[^laeiouy]e|ed|es)$/,"").replace(/^y/,"");
  const m=word.match(/[aeiouy]{1,2}/g);return m?m.length:1}
reg("flesch-kincaid-grade-calculator",()=>{const t=T();
  const words=t.match(/[A-Za-z']+/g)||[];
  const sentences=(t.match(/[^.!?]+[.!?]+/g)||[]).length||1;
  if(words.length<10)return"Paste at least a few sentences of text.";
  const syll=words.reduce((s,w)=>s+b13Syllables(w),0);
  const asl=words.length/sentences,asw=syll/words.length;
  const grade=0.39*asl+11.8*asw-15.59;
  const ease=206.835-1.015*asl-84.6*asw;
  return lines([`<span class="big">Flesch-Kincaid grade: ${fmt(Math.max(0,grade),1)}</span>`,
   `Reading ease: ${fmt(ease,0)} / 100 · ${words.length} words · ${sentences} sentences · ${fmt(asl,1)} words per sentence. Approximate. `])});
reg("dale-chall-readability-calculator",()=>{const asl=num("asl"),pdw=num("difficult");
  if(!(asl>0)||isNaN(pdw)||pdw<0||pdw>100)return"Enter average sentence length and difficult-word percentage.";
  let raw=0.1579*pdw+0.0496*asl;if(pdw>5)raw+=3.6365;
  const band=raw<5?"Grade 4 or below":raw<6?"Grades 5–6":raw<7?"Grades 7–8":raw<8?"Grades 9–10":raw<9?"Grades 11–12":raw<10?"College (grades 13–15)":"College graduate level";
  return lines([`<span class="big">Dale-Chall score: ${fmt(raw,2)} — ${band}</span>`,
   `Difficult words are those outside the Dale-Chall familiar-word list. Approximate. `])});
reg("t-score-to-percentile-converter",()=>{const t=num("tscore");
  if(isNaN(t))return"Enter a T-score.";
  const z=(t-50)/10;
  const erf=x=>{const s=x<0?-1:1;x=Math.abs(x);
    const y=1/(1+0.3275911*x);
    return s*(1-((((1.061405429*y-1.453152027)*y+1.421413741)*y-0.284496736)*y+0.254829592)*y*Math.exp(-x*x))};
  const pct=50*(1+erf(z/Math.SQRT2));
  return lines([`<span class="big">T-score ${fmt(t,0)} = ${fmt(pct,1)}th percentile</span>`,
   `Equivalent z-score: ${fmt(z,2)} (T-scores have mean 50, SD 10). `])});
reg("ap-exam-score-estimator",()=>{const p=num("percent");
  if(isNaN(p)||p<0||p>100)return"Enter your overall percentage (0–100).";
  const score=p>=70?5:p>=55?4:p>=40?3:p>=25?2:1;
  return lines([`<span class="big">Estimated AP score: ${score} / 5</span>`,
   `Very rough bands — real cut scores vary a lot by subject and year, and AP scoring weights sections differently. `])});

function b13Json(){try{return JSON.parse(T())}catch(e){return undefined}}
function b13TypeName(v,lang){ /* lang: csharp|kotlin|swift */
  if(v===null)return lang==="swift"?"String?":"string";
  if(Array.isArray(v))return lang==="csharp"?"List<object>":lang==="kotlin"?"List<Any>":"[String]";
  switch(typeof v){
    case "string":return lang==="csharp"?"string":"String";
    case "boolean":return lang==="csharp"?"bool":lang==="kotlin"?"Boolean":"Bool";
    case "number":return Number.isInteger(v)?(lang==="csharp"?"int":lang==="kotlin"?"Int":"Int"):(lang==="csharp"?"double":lang==="kotlin"?"Double":"Double");
    default:return lang==="csharp"?"object":lang==="kotlin"?"Any":"String"}}
function b13Pascal(s){return s.replace(/[^a-zA-Z0-9]+(.)/g,(m,c)=>c.toUpperCase()).replace(/^./,c=>c.toUpperCase())}
reg("json-to-php-array-converter",()=>{const data=b13Json();
  if(data===undefined)return"Paste valid JSON.";
  const php=v=>{
    if(v===null)return"null";
    if(Array.isArray(v))return"["+v.map(php).join(", ")+"]";
    if(typeof v==="object")return"["+Object.entries(v).map(([k,val])=>`'${k.replace(/'/g,"\\'")}' => ${php(val)}`).join(", ")+"]";
    if(typeof v==="string")return`'${v.replace(/\\/g,"\\\\").replace(/'/g,"\\'")}'`;
    return String(v)};
  return outText("$data = "+php(data)+";")});
reg("json-to-csharp-class-generator",()=>{const data=b13Json();
  if(!data||typeof data!=="object"||Array.isArray(data))return"Paste a sample JSON object.";
  const name=b13Pascal(val("name")||"Record");
  const props=Object.entries(data).map(([k,v])=>
    `    [JsonPropertyName("${k}")]\n    public ${b13TypeName(v,"csharp")} ${b13Pascal(k)} { get; set; }`).join("\n\n");
  return outText(`using System.Text.Json.Serialization;\n\npublic class ${name}\n{\n${props}\n}`)});
reg("json-to-kotlin-data-class-generator",()=>{const data=b13Json();
  if(!data||typeof data!=="object"||Array.isArray(data))return"Paste a sample JSON object.";
  const name=b13Pascal(val("name")||"Record");
  const camel=s=>s.replace(/[^a-zA-Z0-9]+(.)/g,(m,c)=>c.toUpperCase());
  const props=Object.entries(data).map(([k,v])=>`    val ${camel(k)}: ${b13TypeName(v,"kotlin")}`).join(",\n");
  return outText(`data class ${name}(\n${props}\n)`)});
reg("json-to-swift-struct-generator",()=>{const data=b13Json();
  if(!data||typeof data!=="object"||Array.isArray(data))return"Paste a sample JSON object.";
  const name=b13Pascal(val("name")||"Record");
  const camel=s=>s.replace(/[^a-zA-Z0-9]+(.)/g,(m,c)=>c.toUpperCase());
  const props=Object.entries(data).map(([k,v])=>`    let ${camel(k)}: ${b13TypeName(v,"swift")}`).join("\n");
  return outText(`struct ${name}: Codable {\n${props}\n}`)});
function b13ParseCurl(text){
  const tokens=[];let cur="",quote=null;
  const s=text.replace(/\\\n/g," ");
  for(let i=0;i<s.length;i++){const ch=s[i];
    if(quote){if(ch===quote)quote=null;else cur+=ch}
    else if(ch==="'"||ch==='"')quote=ch;
    else if(/\s/.test(ch)){if(cur){tokens.push(cur);cur=""}}
    else cur+=ch}
  if(cur)tokens.push(cur);
  const out={method:"GET",url:"",headers:{},data:null};
  for(let i=0;i<tokens.length;i++){const t=tokens[i];
    if(t==="curl")continue;
    else if(t==="-X"||t==="--request")out.method=(tokens[++i]||"GET").toUpperCase();
    else if(t==="-H"||t==="--header"){const h=tokens[++i]||"";const idx=h.indexOf(":");
      if(idx>0)out.headers[h.slice(0,idx).trim()]=h.slice(idx+1).trim()}
    else if(t==="-d"||t==="--data"||t==="--data-raw"||t==="--data-binary"){out.data=tokens[++i]||"";
      if(out.method==="GET")out.method="POST"}
    else if(t.startsWith("-")){/* skip flag and possible value for known value-flags */
      if(["-u","--user","-o","--output","-A","--user-agent","-e","--referer","--connect-timeout","-m","--max-time"].includes(t))i++}
    else if(!out.url)out.url=t}
  return out}
reg("curl-to-fetch-converter",()=>{const c=b13ParseCurl(T());
  if(!c.url)return"Paste a cURL command with a URL.";
  const opts=[`  method: "${c.method}"`];
  if(Object.keys(c.headers).length)
    opts.push("  headers: {\n"+Object.entries(c.headers).map(([k,v])=>`    "${k}": ${JSON.stringify(v)}`).join(",\n")+"\n  }");
  if(c.data!==null)opts.push(`  body: ${JSON.stringify(c.data)}`);
  return outText(`const response = await fetch("${c.url}", {\n${opts.join(",\n")}\n});\nconst data = await response.json();`)});
reg("curl-to-python-requests-converter",()=>{const c=b13ParseCurl(T());
  if(!c.url)return"Paste a cURL command with a URL.";
  const args=[`"${c.url}"`];
  if(Object.keys(c.headers).length)
    args.push("headers={\n"+Object.entries(c.headers).map(([k,v])=>`    "${k}": ${JSON.stringify(v)}`).join(",\n")+"\n}");
  if(c.data!==null){
    let isJson=false;try{JSON.parse(c.data);isJson=true}catch(e){}
    args.push(isJson?`json=${c.data}`:`data=${JSON.stringify(c.data)}`)}
  return outText(`import requests\n\nresponse = requests.${c.method.toLowerCase()}(${args.join(", ")})\nprint(response.status_code)\nprint(response.text)`)});
reg("glob-pattern-tester",()=>{const pattern=val("pattern").trim();
  const paths=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!pattern||!paths.length)return"Enter a glob pattern and file paths, one per line.";
  let re="^";
  for(let i=0;i<pattern.length;i++){const ch=pattern[i];
    if(ch==="*"){if(pattern[i+1]==="*"){re+=".*";i++;if(pattern[i+1]==="/")i++}else re+="[^/]*"}
    else if(ch==="?")re+="[^/]";
    else if(ch==="["){let j=i+1;if(pattern[j]==="!")j++;while(j<pattern.length&&pattern[j]!=="]")j++;
      let cls=pattern.slice(i+1,j).replace(/^!/,"^");re+="["+cls+"]";i=j}
    else re+=ch.replace(/[.+^${}()|\\]/g,"\\$&")}
  re+="$";
  let regex;try{regex=new RegExp(re)}catch(e){return"That glob pattern could not be parsed."}
  const matched=paths.filter(p=>regex.test(p));
  return outText(matched.length?matched.join("\n"):"(no matches)")+
    `\n${matched.length} of ${paths.length} path(s) match "${esc(pattern)}".`});
reg("semver-bump-calculator",()=>{const v=val("version").trim().replace(/^v/,"");
  const m=v.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/);
  if(!m)return"Enter a version like 1.4.2.";
  let [major,minor,patch]=[+m[1],+m[2],+m[3]];
  const bump=val("bump");
  if(bump==="major"){major++;minor=0;patch=0}
  else if(bump==="minor"){minor++;patch=0}
  else patch++;
  return lines([`<span class="big">Next version: ${major}.${minor}.${patch}</span>`,
   `${bump} bump from ${esc(v)}. Pre-release/build metadata is dropped on a normal bump. `])});
reg("conventional-commit-generator",()=>{const type=val("type"),scope=val("scope").trim(),
  desc=val("description").trim(),breaking=val("breaking")==="yes";
  if(!desc)return"Enter a short description.";
  const msg=`${type}${scope?`(${scope})`:""}${breaking?"!":""}: ${desc.charAt(0).toLowerCase()+desc.slice(1)}`;
  return outText(msg)+(breaking?"\nBreaking change marked with ! — also add a BREAKING CHANGE footer in the commit body.":"")});
reg("changelog-generator",()=>{const version=val("version").trim()||"1.0.0";
  const today=new Date().toISOString().slice(0,10);
  const section=(title,text)=>{const items=text.split("\n").map(s=>s.trim()).filter(Boolean);
    return items.length?`\n### ${title}\n`+items.map(i=>`- ${i}`).join("\n")+"\n":""};
  const body=section("Added",val("added"))+section("Changed",val("changed"))+section("Fixed",val("fixed"));
  if(!body)return"Add at least one Added, Changed or Fixed item.";
  return outText(`## [${version}] - ${today}\n${body}`)});
reg("readme-generator",()=>{const name=val("name").trim();
  if(!name)return"Enter a project name.";
  const desc=val("description").trim(),install=val("install").trim(),usage=val("usage").trim();
  let md=`# ${name}\n`;
  if(desc)md+=`\n${desc}\n`;
  if(install)md+=`\n## Installation\n\n\`\`\`sh\n${install}\n\`\`\`\n`;
  if(usage)md+=`\n## Usage\n\n${usage}\n`;
  md+=`\n## License\n\nAdd your license here.\n`;
  return outText(md)});
reg("shields-badge-generator",()=>{const label=val("label").trim(),message=val("message").trim(),color=val("color").trim()||"blue";
  if(!label||!message)return"Enter a label and message.";
  const enc=s=>encodeURIComponent(s.replace(/-/g,"--").replace(/_/g,"__").replace(/ /g,"_"));
  const url=`https://img.shields.io/badge/${enc(label)}-${enc(message)}-${encodeURIComponent(color)}`;
  return outText(`![${label}: ${message}](${url})\n\n${url}`)});
reg("video-schema-generator",()=>{const name=val("name").trim();
  if(!name)return"Enter the video title.";
  const obj={"@context":"https://schema.org","@type":"VideoObject",name,
    description:val("description").trim()||name};
  if(val("thumbnail").trim())obj.thumbnailUrl=[val("thumbnail").trim()];
  if(val("upload").trim())obj.uploadDate=val("upload").trim();
  if(val("url").trim())obj.contentUrl=val("url").trim();
  return outText(`<script type="application/ld+json">\n${JSON.stringify(obj,null,2)}\n<\/script>`)});
reg("course-schema-generator",()=>{const name=val("name").trim();
  if(!name)return"Enter the course name.";
  const obj={"@context":"https://schema.org","@type":"Course",name,
    description:val("description").trim()||name};
  if(val("provider").trim())obj.provider={"@type":"Organization",name:val("provider").trim()};
  if(val("url").trim())obj.url=val("url").trim();
  return outText(`<script type="application/ld+json">\n${JSON.stringify(obj,null,2)}\n<\/script>`)});
reg("software-application-schema-generator",()=>{const name=val("name").trim();
  if(!name)return"Enter the app name.";
  const obj={"@context":"https://schema.org","@type":"SoftwareApplication",name,
    applicationCategory:val("category"),operatingSystem:val("os").trim()||"Web",
    offers:{"@type":"Offer",price:val("price").trim()||"0",priceCurrency:val("currency").trim()||"USD"}};
  return outText(`<script type="application/ld+json">\n${JSON.stringify(obj,null,2)}\n<\/script>`)});
reg("css-transform-generator",()=>{const tx=num("tx")||0,ty=num("ty")||0,rot=num("rotate")||0,
  scale=isNaN(num("scale"))?1:num("scale"),sx=num("skewx")||0,sy=num("skewy")||0;
  const parts=[];
  if(tx||ty)parts.push(`translate(${tx}px, ${ty}px)`);
  if(rot)parts.push(`rotate(${rot}deg)`);
  if(scale!==1)parts.push(`scale(${scale})`);
  if(sx||sy)parts.push(`skew(${sx}deg, ${sy}deg)`);
  return outText(`transform: ${parts.length?parts.join(" "):"none"};`)});

reg("identifier-case-converter",()=>{const raw=val("input").trim();
  if(!raw)return"Enter a phrase or identifier.";
  const words=raw.replace(/([a-z0-9])([A-Z])/g,"$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if(!words.length)return"Enter letters or numbers.";
  const cap=w=>w.charAt(0).toUpperCase()+w.slice(1);
  return outText([
    `camelCase:      ${words[0]+words.slice(1).map(cap).join("")}`,
    `PascalCase:     ${words.map(cap).join("")}`,
    `snake_case:     ${words.join("_")}`,
    `kebab-case:     ${words.join("-")}`,
    `CONSTANT_CASE:  ${words.join("_").toUpperCase()}`,
    `dot.case:       ${words.join(".")}`,
    `path/case:      ${words.join("/")}`,
    `Title Case:     ${words.map(cap).join(" ")}`].join("\n"))});
reg("remove-line-numbers-tool",()=>outText(T().split("\n")
  .map(l=>l.replace(/^\s*\d+\s*[.):\|\t-]\s?/,"").replace(/^\s*\d+\s{2,}/,"")).join("\n")));
reg("count-word-occurrences-tool",()=>{const phrase=val("phrase");
  if(!phrase)return"Enter the word or phrase to count.";
  const hay=val("casesens")==="yes"?T():T().toLowerCase();
  const needle=val("casesens")==="yes"?phrase:phrase.toLowerCase();
  let count=0,idx=0;
  while((idx=hay.indexOf(needle,idx))!==-1){count++;idx+=needle.length}
  return lines([`<span class="big">"${esc(phrase)}" appears ${count} time${count===1?"":"s"}</span>`,
   `Case-${val("casesens")==="yes"?"sensitive":"insensitive"} count in ${T().length} characters of text. `])});
reg("extract-sentences-with-keyword-tool",()=>{const kw=val("keyword").trim().toLowerCase();
  if(!kw)return"Enter a keyword.";
  const sentences=T().match(/[^.!?\n]+[.!?]+|[^.!?\n]+$/g)||[];
  const hits=sentences.map(s=>s.trim()).filter(s=>s.toLowerCase().includes(kw));
  return hits.length?outText(hits.join("\n"))+`\n${hits.length} sentence(s) contain "${esc(val("keyword").trim())}".`
    :`No sentences contain "${esc(val("keyword").trim())}".`});
reg("transpose-text-table-tool",()=>{const rows=T().split("\n").filter(l=>l.trim()!=="");
  if(!rows.length)return"Paste a table, one row per line.";
  const delim=rows[0].includes("\t")?"\t":",";
  const grid=rows.map(r=>r.split(delim).map(c=>c.trim()));
  const cols=Math.max(...grid.map(r=>r.length));
  const out=[];
  for(let c=0;c<cols;c++)out.push(grid.map(r=>r[c]||"").join(delim));
  return outText(out.join("\n"))});
function b13CsvRows(text){const rows=[];let row=[],cell="",quote=false;
  for(let i=0;i<text.length;i++){const ch=text[i];
    if(quote){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else quote=false}else cell+=ch}
    else if(ch==='"')quote=true;
    else if(ch===","){row.push(cell);cell=""}
    else if(ch==="\n"){row.push(cell);rows.push(row);row=[];cell=""}
    else if(ch!=="\r")cell+=ch}
  if(cell!==""||row.length){row.push(cell);rows.push(row)}
  return rows}
reg("extract-csv-column-tool",()=>{const rows=b13CsvRows(T());
  const col=Math.max(1,Math.round(num("column")||1))-1;
  if(!rows.length)return"Paste CSV text.";
  const values=rows.map(r=>(r[col]||"").trim());
  return outText(values.join("\n"))+`\nColumn ${col+1} extracted from ${rows.length} row(s).`});
reg("merge-lists-dedupe-tool",()=>{const items=[...T().split("\n"),...val("second").split("\n")]
  .map(s=>s.trim()).filter(Boolean);
  const unique=[...new Set(items)];
  return outText(unique.join("\n"))+
    `\n${unique.length} unique item(s) from ${items.length} total (${items.length-unique.length} duplicates removed).`});
reg("split-text-into-chunks-tool",()=>{const size=Math.max(1,Math.round(num("size")||280));
  const t=T();if(!t)return"Paste some text.";
  const chunks=[];
  for(let i=0;i<t.length;i+=size)chunks.push(t.slice(i,i+size));
  return outText(chunks.map((c,i)=>`--- ${i+1}/${chunks.length} ---\n${c}`).join("\n\n"))+
    `\nSplit into ${chunks.length} chunk(s) of up to ${size} characters.`});
reg("split-text-by-delimiter-tool",()=>{const delim=val("delimiter");
  if(!delim)return"Enter a delimiter.";
  const parts=T().split(delim).map(s=>s.trim()).filter(s=>s!=="");
  return outText(parts.join("\n"))+`\n${parts.length} part(s).`});
reg("haiku-checker",()=>{const linesIn=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(linesIn.length!==3)return"Enter exactly 3 lines.";
  const counts=linesIn.map(l=>(l.match(/[A-Za-z']+/g)||[]).reduce((s,w)=>s+b13Syllables(w),0));
  const ok=counts[0]===5&&counts[1]===7&&counts[2]===5;
  return lines([`<span class="big">${ok?"Yes — 5-7-5 haiku ✓":"Not quite 5-7-5"}</span>`,
   ...linesIn.map((l,i)=>`Line ${i+1}: ${counts[i]} syllable(s) — ${esc(l)}`),
   `Syllable counting is approximate; pronunciation can vary.`])});

IMG["image-dither-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const data=ctx.getImageData(0,0,c.width,c.height),p=data.data,W=c.width,H=c.height;
  const gray=new Float32Array(W*H);
  for(let i=0;i<W*H;i++)gray[i]=0.2126*p[i*4]+0.7152*p[i*4+1]+0.0722*p[i*4+2];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;
    const old=gray[i],nw=old<128?0:255,err=old-nw;
    gray[i]=nw;
    if(x+1<W)gray[i+1]+=err*7/16;
    if(y+1<H){if(x>0)gray[i+W-1]+=err*3/16;gray[i+W]+=err*5/16;if(x+1<W)gray[i+W+1]+=err*1/16}}
  for(let i=0;i<W*H;i++){const v=gray[i];p[i*4]=p[i*4+1]=p[i*4+2]=v;p[i*4+3]=255}
  ctx.putImageData(data,0,0);
  return"Floyd–Steinberg dithered black-and-white image ready."});
IMG["image-tilt-shift-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  const blur=Math.min(30,Math.max(1,num("blur")||8));
  ctx.drawImage(img,0,0);
  const off=document.createElement("canvas");off.width=c.width;off.height=c.height;
  const octx=off.getContext("2d");octx.filter=`blur(${blur}px)`;octx.drawImage(img,0,0);
  const band=c.height*0.35,steps=24;
  for(let i=0;i<steps;i++){const t=i/steps;
    ctx.globalAlpha=t;
    const yTop=band*(1-t),hTop=band/steps+1;
    ctx.drawImage(off,0,yTop,c.width,hTop,0,yTop,c.width,hTop);
    const yBot=c.height-band+band*t;
    ctx.drawImage(off,0,yBot,c.width,hTop,0,yBot,c.width,hTop)}
  ctx.globalAlpha=1;
  return`Tilt-shift miniature effect applied with ${blur}px blur bands.`});
IMG["image-thermal-effect-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const data=ctx.getImageData(0,0,c.width,c.height),p=data.data;
  const stops=[[0,0,0,80],[0.25,80,0,160],[0.45,200,0,80],[0.65,255,80,0],[0.85,255,200,0],[1,255,255,240]];
  const palette=t=>{for(let i=1;i<stops.length;i++){if(t<=stops[i][0]){
      const [t1,r1,g1,b1]=stops[i-1],[t2,r2,g2,b2]=stops[i],f=(t-t1)/(t2-t1);
      return[r1+(r2-r1)*f,g1+(g2-g1)*f,b1+(b2-b1)*f]}}
    return[255,255,240]};
  for(let i=0;i<p.length;i+=4){
    const lum=(0.2126*p[i]+0.7152*p[i+1]+0.0722*p[i+2])/255;
    const [r,g,b]=palette(lum);p[i]=r;p[i+1]=g;p[i+2]=b;p[i+3]=255}
  ctx.putImageData(data,0,0);
  return"Thermal-style false-colour image ready (artistic effect, not a temperature reading)."});
IMG["image-vhs-effect-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const src=ctx.getImageData(0,0,c.width,c.height),p=src.data,W=c.width,H=c.height;
  const shift=Math.min(20,Math.max(0,Math.round(num("shift")||3)));
  const out=ctx.createImageData(W,H),op=out.data;
  for(let y=0;y<H;y++){const jitter=(y%47===0)?Math.round((Math.random()-0.5)*8):0;
    const scan=(y%3===0)?0.82:1;
    for(let x=0;x<W;x++){const o=(y*W+x)*4;
      const lx=Math.min(W-1,Math.max(0,x-shift+jitter)),rx=Math.min(W-1,Math.max(0,x+shift+jitter));
      const noise=(Math.random()-0.5)*18;
      op[o]=Math.max(0,Math.min(255,p[(y*W+lx)*4]*scan+noise));
      op[o+1]=Math.max(0,Math.min(255,p[o+1]*scan+noise));
      op[o+2]=Math.max(0,Math.min(255,p[(y*W+rx)*4+2]*scan+noise));
      op[o+3]=255}}
  ctx.putImageData(out,0,0);
  return`VHS effect applied with ${shift}px RGB shift and scanlines.`});

reg("cube-calculator",()=>{const s=num("side");
  if(!(s>0))return"Enter the side length.";
  return lines([`<span class="big">Volume: ${fmt(s**3,4)}</span>`,
   `Surface area: ${fmt(6*s*s,4)} · Space diagonal: ${fmt(s*Math.sqrt(3),4)} · Face diagonal: ${fmt(s*Math.SQRT2,4)}.`])});
reg("regular-tetrahedron-calculator",()=>{const a=num("edge");
  if(!(a>0))return"Enter the edge length.";
  return lines([`<span class="big">Volume: ${fmt(a**3/(6*Math.SQRT2),4)}</span>`,
   `Surface area: ${fmt(Math.sqrt(3)*a*a,4)} · Height: ${fmt(a*Math.sqrt(2/3),4)}.`])});
reg("circle-segment-calculator",()=>{const r=num("radius"),deg=num("angle");
  if(!(r>0)||isNaN(deg)||deg<=0||deg>=360)return"Enter radius and a central angle between 0 and 360 degrees.";
  const th=deg*Math.PI/180;
  const area=r*r/2*(th-Math.sin(th));
  const chord=2*r*Math.sin(th/2),arc=r*th;
  return lines([`<span class="big">Segment area: ${fmt(area,4)}</span>`,
   `Chord length: ${fmt(chord,4)} · Arc length: ${fmt(arc,4)} · Sector area: ${fmt(r*r*th/2,4)}.`])});
reg("point-to-plane-distance-calculator",()=>{const x=num("x"),y=num("y"),z=num("z"),
  a=num("a"),b=num("b"),c=num("c"),d=num("d");
  if([x,y,z,a,b,c,d].some(isNaN)||(a===0&&b===0&&c===0))
    return"Enter the point and plane coefficients a, b, c, d (a, b, c not all zero).";
  const dist=Math.abs(a*x+b*y+c*z+d)/Math.sqrt(a*a+b*b+c*c);
  return lines([`<span class="big">Distance: ${fmt(dist,4)}</span>`,
   `From point (${fmt(x,2)}, ${fmt(y,2)}, ${fmt(z,2)}) to plane ${fmt(a,2)}x + ${fmt(b,2)}y + ${fmt(c,2)}z + ${fmt(d,2)} = 0.`])});
reg("cross-product-calculator",()=>{const A=[num("a1"),num("a2"),num("a3")],B=[num("b1"),num("b2"),num("b3")];
  if([...A,...B].some(isNaN))return"Enter both 3D vectors.";
  const cross=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]];
  const magA=Math.hypot(...A),magB=Math.hypot(...B),magC=Math.hypot(...cross);
  const dot=A[0]*B[0]+A[1]*B[1]+A[2]*B[2];
  const angle=magA&&magB?Math.acos(Math.min(1,Math.max(-1,dot/(magA*magB))))*180/Math.PI:NaN;
  return lines([`<span class="big">A × B = (${cross.map(v=>fmt(v,4)).join(", ")})</span>`,
   `Magnitude |A × B|: ${fmt(magC,4)} (parallelogram area) · Angle between A and B: ${fmt(angle,2)}°.`])});
reg("matrix-transpose-calculator",()=>{const rows=T().split("\n").filter(l=>l.trim()!=="")
  .map(l=>l.trim().split(/[\s,]+/).filter(Boolean));
  if(!rows.length)return"Paste a matrix, one row per line.";
  const cols=Math.max(...rows.map(r=>r.length));
  if(rows.some(r=>r.length!==cols))return"All rows must have the same number of entries.";
  const out=[];
  for(let c=0;c<cols;c++)out.push(rows.map(r=>r[c]).join(" "));
  return outText(out.join("\n"))+`\nTransposed a ${rows.length}×${cols} matrix to ${cols}×${rows.length}.`});
reg("eigenvalues-2x2-calculator",()=>{const a=num("a"),b=num("b"),c=num("c"),d=num("d");
  if([a,b,c,d].some(isNaN))return"Enter all four matrix entries.";
  const trace=a+d,det=a*d-b*c,disc=trace*trace/4-det;
  if(disc>=0){const s=Math.sqrt(disc);
    return lines([`<span class="big">λ₁ = ${fmt(trace/2+s,4)}, λ₂ = ${fmt(trace/2-s,4)}</span>`,
     `Trace: ${fmt(trace,4)} · Determinant: ${fmt(det,4)}.`])}
  const s=Math.sqrt(-disc);
  return lines([`<span class="big">λ = ${fmt(trace/2,4)} ± ${fmt(s,4)}i (complex pair)</span>`,
   `Trace: ${fmt(trace,4)} · Determinant: ${fmt(det,4)}.`])});
reg("cubic-equation-solver",()=>{let a=num("a"),b=num("b"),c=num("c"),d=num("d");
  if([a,b,c,d].some(isNaN)||a===0)return"Enter coefficients a, b, c, d with a ≠ 0.";
  b/=a;c/=a;d/=a;
  const p=c-b*b/3,q=2*b**3/27-b*c/3+d;
  const disc=(q/2)**2+(p/3)**3;
  const shift=-b/3;
  if(disc>0){const s=Math.sqrt(disc);
    const root=Math.cbrt(-q/2+s)+Math.cbrt(-q/2-s)+shift;
    return lines([`<span class="big">One real root: x = ${fmt(root,6)}</span>`,
     `The other two roots are complex conjugates.`])}
  const m=2*Math.sqrt(-p/3);
  const arg=Math.min(1,Math.max(-1,3*q/(p*m)));
  const theta=Math.acos(arg);
  const roots=[0,1,2].map(k=>m*Math.cos((theta+2*Math.PI*k)/3)+shift).sort((x,y)=>x-y);
  return lines([`<span class="big">Three real roots: ${roots.map(r=>fmt(r,6)).join(", ")}</span>`,
   `For ${fmt(a,4)}x³ + ${fmt(num("b"),4)}x² + ${fmt(num("c"),4)}x + ${fmt(num("d"),4)} = 0.`])});
reg("polynomial-derivative-calculator",()=>{const coeffs=val("input").split(/[\s,]+/).filter(Boolean).map(Number);
  if(coeffs.length<2||coeffs.some(isNaN))return"Enter coefficients, highest degree first (e.g. 3, 0, -2, 5).";
  const deg=coeffs.length-1;
  const deriv=coeffs.slice(0,-1).map((coef,i)=>coef*(deg-i));
  const term=(coef,power)=>{
    if(coef===0)return"";
    const base=power===0?`${fmt(Math.abs(coef),4)}`:power===1?`${Math.abs(coef)===1?"":fmt(Math.abs(coef),4)}x`
      :`${Math.abs(coef)===1?"":fmt(Math.abs(coef),4)}x^${power}`;
    return(coef<0?" - ":" + ")+base};
  let expr=deriv.map((coef,i)=>term(coef,deriv.length-1-i)).join("");
  expr=expr.replace(/^ \+ /,"").replace(/^ - /,"-")||"0";
  const out=[`<span class="big">Derivative: ${esc(expr)}</span>`,
   `Derivative coefficients: ${deriv.map(v=>fmt(v,4)).join(", ")}.`];
  const x=num("x");
  if(!isNaN(x)){let v=0;for(const coef of deriv)v=v*x+coef;
    out.push(`Derivative at x = ${fmt(x,4)}: ${fmt(v,6)}.`)}
  return lines(out)});
reg("gamma-function-calculator",()=>{let x=num("value");
  if(isNaN(x)||x===0||(x<0&&Number.isInteger(x)))
    return"Enter x (gamma is undefined at zero and negative integers).";
  const coef=[0.9999999999998099,676.5203681218851,-1259.1392167224028,771.3234287776531,
    -176.6150291621406,12.507343278686905,-0.13857109526572012,9.984369578019572e-6,1.5056327351493116e-7];
  const gamma=z=>{
    if(z<0.5)return Math.PI/(Math.sin(Math.PI*z)*gamma(1-z));
    z-=1;let acc=coef[0];
    for(let i=1;i<coef.length;i++)acc+=coef[i]/(z+i);
    const t=z+7.5;
    return Math.sqrt(2*Math.PI)*Math.pow(t,z+0.5)*Math.exp(-t)*acc};
  const g=gamma(x);
  return lines([`<span class="big">Γ(${fmt(x,4)}) = ${fmt(g,6)}</span>`,
   Number.isInteger(x)&&x>0?`For whole numbers Γ(n) = (n−1)! = ${fmt(g,0)}.`
     :`Note Γ(x+1) = x·Γ(x), so ${fmt(x,4)}! ≈ Γ(${fmt(x+1,4)}) = ${fmt(gamma(x+1),6)}.`])});
reg("euler-totient-calculator",()=>{let n=Math.round(num("value"));
  if(!(n>=1))return"Enter a positive whole number.";
  let rest=n,result=n;const factors=[];
  for(let p=2;p*p<=rest;p++){if(rest%p===0){factors.push(p);
    while(rest%p===0)rest/=p;result-=result/p}}
  if(rest>1){factors.push(rest);result-=result/rest}
  return lines([`<span class="big">φ(${n}) = ${fmt(result,0)}</span>`,
   `${fmt(result,0)} numbers from 1 to ${n} are coprime with ${n}. Prime factors: ${factors.join(", ")||"none (n = 1)"}.`])});
reg("goldbach-partition-finder",()=>{const n=Math.round(num("value"));
  if(!(n>=4)||n%2!==0)return"Enter an even number of 4 or more.";
  const isPrime=v=>{if(v<2)return false;for(let d=2;d*d<=v;d++)if(v%d===0)return false;return true};
  const pairs=[];
  for(let p=2;p<=n/2;p++)if(isPrime(p)&&isPrime(n-p))pairs.push(`${p} + ${n-p}`);
  return lines([`<span class="big">${n} has ${pairs.length} Goldbach partition(s)</span>`,
   pairs.slice(0,20).join(" · ")+(pairs.length>20?` · … and ${pairs.length-20} more`:"")])});
function b13Numbers2(){return T().split(/[\s,;]+/).map(Number).filter(v=>!isNaN(v))}
reg("kurtosis-calculator",()=>{const vals=b13Numbers2();
  if(vals.length<4)return"Enter at least 4 numbers.";
  const n=vals.length,mean=vals.reduce((s,v)=>s+v,0)/n;
  const m2=vals.reduce((s,v)=>s+(v-mean)**2,0)/n;
  const m4=vals.reduce((s,v)=>s+(v-mean)**4,0)/n;
  if(m2===0)return"All values are identical — kurtosis is undefined.";
  const g2=m4/(m2*m2)-3;
  const sample=((n-1)/((n-2)*(n-3)))*((n+1)*g2+6);
  const shape=sample>1?"leptokurtic — heavier tails than normal":sample<-1?"platykurtic — lighter tails than normal":"close to normal (mesokurtic)";
  return lines([`<span class="big">Excess kurtosis: ${fmt(sample,3)} — ${shape}</span>`,
   `Mean: ${fmt(mean,4)} · ${n} values. A normal distribution has excess kurtosis 0.`])});
function b13BetaInc(x,a,b){ /* regularized incomplete beta, continued fraction */
  if(x<=0)return 0;if(x>=1)return 1;
  const lnBeta=(()=>{const lg=z=>{const c=[0.9999999999998099,676.5203681218851,-1259.1392167224028,
    771.3234287776531,-176.6150291621406,12.507343278686905,-0.13857109526572012,9.984369578019572e-6,1.5056327351493116e-7];
    if(z<0.5)return Math.log(Math.PI/Math.sin(Math.PI*z))-lg(1-z);
    z-=1;let acc=c[0];for(let i=1;i<c.length;i++)acc+=c[i]/(z+i);
    const t=z+7.5;return 0.5*Math.log(2*Math.PI)+(z+0.5)*Math.log(t)-t+Math.log(acc)};
    return lg(a)+lg(b)-lg(a+b)})();
  const bt=Math.exp(a*Math.log(x)+b*Math.log(1-x)-lnBeta);
  const cf=(aa,bb,xx)=>{const MAXIT=200,EPS=3e-12,FPMIN=1e-300;
    const qab=aa+bb,qap=aa+1,qam=aa-1;
    let c=1,d=1-qab*xx/qap;if(Math.abs(d)<FPMIN)d=FPMIN;d=1/d;let h=d;
    for(let m=1;m<=MAXIT;m++){const m2=2*m;
      let aa2=m*(bb-m)*xx/((qam+m2)*(aa+m2));
      d=1+aa2*d;if(Math.abs(d)<FPMIN)d=FPMIN;
      c=1+aa2/c;if(Math.abs(c)<FPMIN)c=FPMIN;
      d=1/d;h*=d*c;
      aa2=-(aa+m)*(qab+m)*xx/((aa+m2)*(qap+m2));
      d=1+aa2*d;if(Math.abs(d)<FPMIN)d=FPMIN;
      c=1+aa2/c;if(Math.abs(c)<FPMIN)c=FPMIN;
      d=1/d;const del=d*c;h*=del;
      if(Math.abs(del-1)<EPS)break}
    return h};
  if(x<(a+1)/(a+b+2))return bt*cf(a,b,x)/a;
  return 1-bt*cf(b,a,1-x)/b}
reg("welch-t-test-calculator",()=>{const m1=num("mean1"),s1=num("sd1"),n1=num("n1"),
  m2=num("mean2"),s2=num("sd2"),n2=num("n2");
  if([m1,m2].some(isNaN)||!(s1>0&&s2>0)||!(n1>=2&&n2>=2))
    return"Enter both means, standard deviations (above zero) and sample sizes (at least 2).";
  const v1=s1*s1/n1,v2=s2*s2/n2;
  const t=(m1-m2)/Math.sqrt(v1+v2);
  const df=(v1+v2)**2/(v1*v1/(n1-1)+v2*v2/(n2-1));
  const p=b13BetaInc(df/(df+t*t),df/2,0.5);
  return lines([`<span class="big">t = ${fmt(t,3)}, df = ${fmt(df,1)}, p = ${p<0.001?"< 0.001":fmt(p,4)} (two-tailed)</span>`,
   p<0.05?"Statistically significant at the 5% level.":"Not statistically significant at the 5% level.",
   `Mean difference: ${fmt(m1-m2,4)}. Welch's test does not assume equal variances.`])});

/* ---------- batch 14 (17 Dec 2026): distinct international tools ---------- */
function b14nums(){return T().split(/[\s,;]+/).map(Number).filter(v=>!isNaN(v))}
function b14matrix(text){const rows=text.split("\n").filter(l=>l.trim()!=="")
  .map(l=>l.trim().split(/[\s,]+/).filter(Boolean).map(Number));
  if(!rows.length||rows.some(r=>r.some(isNaN)))return null;
  const cols=rows[0].length;
  if(rows.some(r=>r.length!==cols))return null;
  return rows}
function b14coeffs(){const c=val("input").split(/[\s,]+/).filter(Boolean).map(Number);
  return(c.length>=1&&!c.some(isNaN))?c:null}
function b14poly(c,x){let v=0;for(const k of c)v=v*x+k;return v}
function b14polyExpr(c,constant){ /* coefficients highest-first -> expression */
  const deg=c.length-1;const terms=[];
  c.forEach((coef,i)=>{const p=deg-i;if(coef===0)return;
    const a=Math.abs(coef);
    const base=p===0?fmt(a,4):p===1?(a===1?"x":fmt(a,4)+"x"):(a===1?"x^"+p:fmt(a,4)+"x^"+p);
    terms.push((coef<0?"- ":"+ ")+base)});
  let expr=terms.join(" ").replace(/^\+ /,"")||"0";
  if(constant)expr+=" + C";
  return expr}
function b14csvRows(text){const rows=[];let row=[],cell="",quote=false;
  for(let i=0;i<text.length;i++){const ch=text[i];
    if(quote){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else quote=false}else cell+=ch}
    else if(ch==='"')quote=true;
    else if(ch===","){row.push(cell);cell=""}
    else if(ch==="\n"){row.push(cell);rows.push(row);row=[];cell=""}
    else if(ch!=="\r")cell+=ch}
  if(cell!==""||row.length){row.push(cell);rows.push(row)}
  return rows.filter(r=>r.some(c=>c.trim()!==""))}
function b14xmlEsc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}

/* finance */
reg("cash-flow-to-debt-ratio-calculator",()=>{const ocf=num("ocf"),debt=num("debt");
  if(isNaN(ocf)||!(debt>0))return"Enter operating cash flow and total debt (above zero).";
  const r=ocf/debt;
  return lines([`<span class="big">Cash flow to debt: ${fmt(r,3)} (${fmt(r*100,1)}%)</span>`,
   ocf>0?`At this cash-flow rate, debt equals about ${fmt(debt/ocf,1)} years of operating cash flow.`:"Operating cash flow is not positive.",
   `Estimate only — not financial advice.`])});
reg("debt-to-assets-ratio-calculator",()=>{const l=num("liabilities"),a=num("assets");
  if(isNaN(l)||!(a>0))return"Enter total liabilities and total assets (above zero).";
  return lines([`<span class="big">Debt to assets: ${fmt(l/a,3)} (${fmt(l/a*100,1)}%)</span>`,
   `Equity share of assets: ${fmt((a-l)/a*100,1)}%. Estimate only — not financial advice.`])});
reg("long-term-debt-to-capitalization-calculator",()=>{const ltd=num("ltd"),eq=num("equity");
  if(isNaN(ltd)||isNaN(eq)||ltd+eq<=0)return"Enter long-term debt and equity.";
  const r=ltd/(ltd+eq);
  return lines([`<span class="big">Long-term debt to capitalization: ${fmt(r,3)} (${fmt(r*100,1)}%)</span>`,
   `Capitalization (LTD + equity): ${money(ltd+eq)}. Estimate only — not financial advice.`])});
reg("dividend-discount-model-calculator",()=>{const d=num("dividend"),r=num("required")/100,g=num("growth")/100;
  if(!(d>0)||isNaN(r)||isNaN(g))return"Enter expected dividend, required return % and growth %.";
  if(r<=g)return"Required return must be higher than dividend growth, or the Gordon model breaks down.";
  return lines([`<span class="big">Estimated share value: ${money(d/(r-g))}</span>`,
   `Assumes dividends grow at ${fmt(g*100,2)}% forever. Estimate only — not investment advice.`])});
reg("economic-value-added-calculator",()=>{const nopat=num("nopat"),cap=num("capital"),wacc=num("wacc")/100;
  if(isNaN(nopat)||isNaN(cap)||isNaN(wacc))return"Enter NOPAT, capital invested and cost of capital %.";
  const charge=cap*wacc,eva=nopat-charge;
  return lines([`<span class="big">EVA: ${money(eva)}</span>`,
   `Capital charge: ${money(charge)}. ${eva>0?"Value created above the cost of capital.":"No value created above the cost of capital."}`,
   `Estimate only — not financial advice.`])});
reg("return-on-net-assets-calculator",()=>{const inc=num("income"),fixed=num("fixed"),wc=num("wc");
  if(isNaN(inc)||isNaN(fixed)||isNaN(wc)||fixed+wc===0)return"Enter net income, fixed assets and working capital.";
  return lines([`<span class="big">RONA: ${fmt(inc/(fixed+wc)*100,2)}%</span>`,
   `Net assets: ${money(fixed+wc)}. Estimate only — not financial advice.`])});
reg("cash-return-on-assets-calculator",()=>{const ocf=num("ocf"),a=num("assets");
  if(isNaN(ocf)||!(a>0))return"Enter operating cash flow and total assets (above zero).";
  return lines([`<span class="big">Cash return on assets: ${fmt(ocf/a*100,2)}%</span>`,
   `Estimate only — not financial advice.`])});
reg("free-cash-flow-to-equity-calculator",()=>{const ocf=num("ocf"),capex=num("capex"),bor=num("borrowing");
  if([ocf,capex,bor].some(isNaN))return"Enter operating cash flow, capital expenditure and net borrowing.";
  return lines([`<span class="big">FCFE: ${money(ocf-capex+bor)}</span>`,
   `Cash available to shareholders after investment and net borrowing. Estimate only — not investment advice.`])});
reg("free-cash-flow-to-firm-calculator",()=>{const ebit=num("ebit"),tax=num("tax")/100,depr=num("depr"),
  capex=num("capex"),wc=num("wc");
  if([ebit,depr,capex,wc].some(isNaN)||isNaN(tax))return"Fill in EBIT, tax %, depreciation, capex and working-capital increase.";
  const fcff=ebit*(1-tax)+depr-capex-wc;
  return lines([`<span class="big">FCFF: ${money(fcff)}</span>`,
   `NOPAT: ${money(ebit*(1-tax))}. Estimate only — not investment advice.`])});
reg("levered-beta-calculator",()=>{const beta=num("beta"),debt=num("debt"),eq=num("equity"),tax=num("tax")/100;
  if(isNaN(beta)||!(eq>0)||isNaN(debt)||isNaN(tax))return"Enter beta, debt, equity (above zero) and tax %.";
  const factor=1+(1-tax)*debt/eq;
  if(val("mode")==="unlevered")
    return lines([`<span class="big">Levered beta: ${fmt(beta*factor,3)}</span>`,
     `Hamada: βL = βU × [1 + (1 − tax) × D/E]. Estimate only — not investment advice.`]);
  return lines([`<span class="big">Unlevered beta: ${fmt(beta/factor,3)}</span>`,
   `Hamada: βU = βL ÷ [1 + (1 − tax) × D/E]. Estimate only — not investment advice.`])});
reg("after-tax-cost-of-debt-calculator",()=>{const rate=num("rate"),tax=num("tax");
  if(isNaN(rate)||isNaN(tax))return"Enter pre-tax interest rate % and tax rate %.";
  return lines([`<span class="big">After-tax cost of debt: ${fmt(rate*(1-tax/100),3)}%</span>`,
   `Tax shield saves ${fmt(rate*tax/100,3)} percentage points. Estimate only — not financial advice.`])});
reg("diluted-eps-calculator",()=>{const inc=num("income"),shares=num("shares"),opt=num("options")||0,
  ex=num("exercise"),mkt=num("market");
  if(isNaN(inc)||!(shares>0))return"Enter net income and weighted average shares.";
  const basic=inc/shares;
  let extra=0;
  if(opt>0&&mkt>0&&ex<mkt)extra=opt-opt*ex/mkt;
  const diluted=inc/(shares+extra);
  return lines([`<span class="big">Diluted EPS: ${money(diluted)}</span>`,
   `Basic EPS: ${money(basic)} · Extra shares from options (treasury method): ${fmt(extra,0)}.`,
   opt>0&&!(ex<mkt)?"Options are out of the money, so they add no diluted shares.":"",
   `Estimate only — not financial advice.`])});
reg("margin-of-safety-calculator",()=>{const actual=num("actual"),be=num("breakeven"),price=num("price");
  if(!(actual>0)||isNaN(be))return"Enter actual/budgeted units and break-even units.";
  const units=actual-be;
  return lines([`<span class="big">Margin of safety: ${fmt(units,0)} units (${fmt(units/actual*100,1)}%)</span>`,
   price>0?`In sales value: ${money(units*price)}.`:"",
   units<0?"Sales are below break-even.":"Sales can fall by this much before losses begin.",
   `Estimate only — not financial advice.`])});
reg("sinking-fund-payment-calculator",()=>{const fv=num("future"),r=num("rate")/100,y=num("years"),
  n=parseFloat(val("freq"))||12;
  if(!(fv>0&&y>0)||isNaN(r))return"Enter future sum, yearly rate % and years.";
  const i=r/n,periods=Math.round(y*n);
  const pmt=i===0?fv/periods:fv*i/(Math.pow(1+i,periods)-1);
  return lines([`<span class="big">Deposit: ${money(pmt)} × ${periods} payments</span>`,
   `You pay in ${money(pmt*periods)}; interest adds ${money(fv-pmt*periods)}. Estimate only — not financial advice.`])});
reg("present-value-of-annuity-calculator",()=>{const pmt=num("payment"),r=num("rate")/100,y=num("years"),
  n=parseFloat(val("freq"))||12;
  if(!(pmt>0&&y>0)||isNaN(r))return"Enter payment, yearly discount rate % and years.";
  const i=r/n,periods=Math.round(y*n);
  const pv=i===0?pmt*periods:pmt*(1-Math.pow(1+i,-periods))/i;
  return lines([`<span class="big">Present value: ${money(pv)}</span>`,
   `${periods} payments of ${money(pmt)} total ${money(pmt*periods)} undiscounted. Estimate only — not financial advice.`])});
reg("sortino-ratio-calculator",()=>{const ret=num("ret"),rf=num("riskfree"),dd=num("downside");
  if(isNaN(ret)||isNaN(rf)||!(dd>0))return"Enter portfolio return %, risk-free rate % and downside deviation % (above zero).";
  const s=(ret-rf)/dd;
  return lines([`<span class="big">Sortino ratio: ${fmt(s,3)}</span>`,
   `Excess return ${fmt(ret-rf,2)}% per unit of downside risk. Higher is better; compare like periods only.`,
   `Estimate only — not investment advice.`])});

/* health */
reg("fat-mass-index-calculator",()=>{const w=num("weight"),h=num("height")/100,bf=num("bodyfat");
  if(!(w>0&&h>0)||isNaN(bf)||bf<0||bf>100)return"Enter weight (kg), height (cm) and body fat %.";
  const fatMass=w*bf/100,fmi=fatMass/(h*h);
  return lines([`<span class="big">Fat mass index: ${fmt(fmi,2)} kg/m²</span>`,
   `Fat mass: ${fmt(fatMass,1)} kg · Fat-free mass index: ${fmt((w-fatMass)/(h*h),2)} kg/m².`,
   `Estimate only — not a diagnosis.`])});
reg("calorie-cycling-planner",()=>{const daily=num("daily"),highDays=Math.round(num("highdays")),
  inc=num("increase")||0;
  if(!(daily>0)||isNaN(highDays)||highDays<0||highDays>7)return"Enter daily calorie goal and higher-calorie days (0–7).";
  const weekly=daily*7,high=daily+inc;
  const lowDays=7-highDays;
  if(lowDays===0)return lines([`<span class="big">Every day: ${fmt(daily,0)} kcal</span>`,
   `With 7 higher days there is no lower day to balance — weekly total ${fmt(weekly,0)} kcal. Estimate only — not diet advice.`]);
  const low=(weekly-high*highDays)/lowDays;
  return lines([`<span class="big">${highDays} day(s) at ${fmt(high,0)} kcal · ${lowDays} day(s) at ${fmt(low,0)} kcal</span>`,
   `Weekly total ${fmt(weekly,0)} kcal, averaging ${fmt(daily,0)} kcal/day.`,
   low<1200?"Warning: lower days are very low — consider a smaller swing.":"",
   `Estimate only — not medical or diet advice.`])});
reg("sweat-rate-calculator",()=>{const before=num("before"),after=num("after"),drink=num("drink")||0,
  urine=num("urine")||0,hours=num("hours");
  if(!(before>0&&after>0&&hours>0))return"Enter body mass before/after (kg) and duration (hours).";
  const loss=before-after+drink-urine,rate=loss/hours;
  return lines([`<span class="big">Sweat rate: ${fmt(rate,2)} litres/hour</span>`,
   `Total sweat loss about ${fmt(loss,2)} litres (${fmt((before-after)/before*100,1)}% body-mass change).`,
   `Estimate only — not medical advice; replace fluids and electrolytes sensibly.`])});
reg("carbohydrate-loading-calculator",()=>{const w=num("weight"),perkg=num("perkg")||10;
  if(!(w>0))return"Enter body mass (kg).";
  const grams=w*perkg;
  return lines([`<span class="big">Carbohydrate: ${fmt(grams,0)} g/day</span>`,
   `At ${fmt(perkg,1)} g/kg — about ${fmt(grams*4,0)} kcal from carbohydrate. Typical loading range is 8–12 g/kg for 1–2 days.`,
   `Estimate only — not medical or diet advice.`])});
reg("fev1-fvc-ratio-calculator",()=>{const fev1=num("fev1"),fvc=num("fvc");
  if(!(fev1>0&&fvc>0))return"Enter FEV1 and FVC in litres.";
  const r=fev1/fvc;
  return lines([`<span class="big">FEV1/FVC: ${fmt(r,3)} (${fmt(r*100,1)}%)</span>`,
   r<0.70?"Below the fixed 0.70 threshold often used to flag airflow obstruction.":"At or above the fixed 0.70 threshold.",
   `Estimate only — not a diagnosis; spirometry must be interpreted by a clinician with reference values.`])});
reg("delta-ratio-calculator",()=>{const ag=num("ag"),hco3=num("hco3");
  if(isNaN(ag)||isNaN(hco3)||hco3===24)return"Enter anion gap and bicarbonate (not exactly 24).";
  const ratio=(ag-12)/(24-hco3);
  const note=ratio<0.4?"Suggests additional hyperchloraemic (normal-gap) acidosis.":
    ratio<0.8?"Mixed high-gap and normal-gap acidosis pattern.":
    ratio<=2?"Consistent with a pure high anion-gap metabolic acidosis.":
    "Suggests additional metabolic alkalosis or chronic respiratory acidosis.";
  return lines([`<span class="big">Delta ratio: ${fmt(ratio,2)}</span>`,note,
   `Uses normal AG 12 and HCO₃⁻ 24. Estimate only — not a diagnosis; for clinician use.`])});
reg("urine-anion-gap-calculator",()=>{const na=num("na"),k=num("k"),cl=num("cl");
  if([na,k,cl].some(isNaN))return"Enter urine sodium, potassium and chloride (mmol/L).";
  const uag=na+k-cl;
  return lines([`<span class="big">Urine anion gap: ${fmt(uag,1)} mmol/L</span>`,
   uag<0?"Negative — suggests appropriate ammonium excretion (e.g. GI bicarbonate loss pattern).":
     "Positive — suggests impaired ammonium excretion (e.g. renal tubular acidosis pattern).",
   `Estimate only — not a diagnosis; for clinician use.`])});
reg("fractional-excretion-of-urea-calculator",()=>{const uu=num("uurea"),su=num("surea"),ucr=num("ucr"),scr=num("scr");
  if(!(uu>0&&su>0&&ucr>0&&scr>0))return"Enter urine/serum urea and urine/serum creatinine (consistent units).";
  const fe=(uu*scr)/(su*ucr)*100;
  return lines([`<span class="big">FEUrea: ${fmt(fe,1)}%</span>`,
   fe<35?"Below 35% — pattern often seen in pre-renal AKI.":"35% or above — pattern less typical of pure pre-renal AKI.",
   `Estimate only — not a diagnosis; for clinician use.`])});
reg("albumin-creatinine-ratio-calculator",()=>{const alb=num("albumin"),cr=num("creatinine");
  if(!(alb>=0&&cr>0))return"Enter urine albumin (mg/L) and urine creatinine (g/L).";
  const acr=alb/cr;
  const cat=acr<30?"A1 — normal to mildly increased":acr<=300?"A2 — moderately increased (microalbuminuria range)":"A3 — severely increased (macroalbuminuria range)";
  return lines([`<span class="big">ACR: ${fmt(acr,1)} mg/g — ${cat}</span>`,
   `About ${fmt(acr/8.84,1)} mg/mmol. Estimate only — not a diagnosis; confirm with your clinician.`])});
reg("shock-index-calculator",()=>{const hr=num("hr"),sbp=num("sbp");
  if(!(hr>0&&sbp>0))return"Enter heart rate and systolic blood pressure.";
  const si=hr/sbp;
  return lines([`<span class="big">Shock index: ${fmt(si,2)}</span>`,
   si<0.7?"Within the usual resting range (about 0.5–0.7).":si<=0.9?"Above the usual resting range — interpret with symptoms and context.":
     "High — in acute illness this can signal significant circulatory stress.",
   `Estimate only — not a diagnosis; seek urgent care for concerning symptoms.`])});
reg("rate-pressure-product-calculator",()=>{const hr=num("hr"),sbp=num("sbp");
  if(!(hr>0&&sbp>0))return"Enter heart rate and systolic blood pressure.";
  const rpp=hr*sbp;
  return lines([`<span class="big">Rate-pressure product: ${fmt(rpp,0)}</span>`,
   `Higher values mean higher myocardial oxygen demand; resting values are often roughly 6,000–12,000.`,
   `Estimate only — not a diagnosis.`])});
reg("ankle-brachial-index-calculator",()=>{const ankle=num("ankle"),arm=num("arm");
  if(!(ankle>0&&arm>0))return"Enter ankle and arm systolic pressures (mmHg).";
  const abi=ankle/arm;
  const cat=abi>1.4?"Above 1.40 — arteries may be non-compressible (calcified)":
    abi>=1.0?"1.00–1.40 — normal range":abi>=0.9?"0.91–0.99 — borderline":
    abi>=0.41?"0.41–0.90 — consistent with peripheral artery disease range":"0.40 or below — severe range";
  return lines([`<span class="big">ABI: ${fmt(abi,2)} — ${cat}</span>`,
   `Estimate only — not a diagnosis; vascular testing needs a clinician.`])});
reg("heart-score-calculator",()=>{const parts=["history","ecg","age","risk","troponin"].map(id=>num(id));
  if(parts.some(v=>isNaN(v)||v<0||v>2))return"Enter each HEART component as 0, 1 or 2 points.";
  const total=parts.reduce((s,v)=>s+v,0);
  const band=total<=3?"Low (0–3)":total<=6?"Moderate (4–6)":"High (7–10)";
  return lines([`<span class="big">HEART score: ${fmt(total,0)} / 10 — ${band}</span>`,
   `Higher scores mean higher short-term risk of a major cardiac event.`,
   `Estimate only — not a diagnosis; chest pain needs urgent medical assessment.`])});
reg("sleep-efficiency-calculator",()=>{const asleep=num("asleep"),inbed=num("inbed");
  if(!(asleep>0&&inbed>0)||asleep>inbed)return"Enter time asleep and time in bed (hours), asleep not more than in bed.";
  const eff=asleep/inbed*100;
  return lines([`<span class="big">Sleep efficiency: ${fmt(eff,1)}%</span>`,
   `Awake in bed: ${fmt((inbed-asleep)*60,0)} minutes. 85% or above is often used as a healthy benchmark.`,
   `Estimate only — not medical advice.`])});

/* home / DIY */
reg("thinset-mortar-bags-calculator",()=>{const area=num("area"),cov=num("coverage")||75,waste=num("waste")||0;
  if(!(area>0&&cov>0))return"Enter tile area (sq ft) and coverage per bag.";
  const bags=area*(1+waste/100)/cov;
  return lines([`<span class="big">Thinset needed: ${Math.ceil(bags)} × 50 lb bag(s)</span>`,
   `Exact estimate ${fmt(bags,2)} bags including ${fmt(waste,0)}% waste. Estimate only — check the bag label for your trowel.`])});
reg("joint-compound-calculator",()=>{const area=num("area"),rate=num("rate")||100;
  if(!(area>0&&rate>0))return"Enter drywall area (sq ft) and coverage per gallon.";
  const gal=area/rate;
  return lines([`<span class="big">Joint compound: about ${fmt(gal,1)} gallon(s)</span>`,
   `That is ${Math.ceil(gal/4.5)} × 4.5-gallon bucket(s). Estimate only — texture and coats change usage.`])});
reg("roofing-felt-rolls-calculator",()=>{const area=num("area"),roll=num("roll")||400,waste=num("waste")||0;
  if(!(area>0&&roll>0))return"Enter roof area (sq ft) and coverage per roll.";
  const rolls=area*(1+waste/100)/roll;
  return lines([`<span class="big">Underlayment: ${Math.ceil(rolls)} roll(s)</span>`,
   `Exact estimate ${fmt(rolls,2)} rolls including ${fmt(waste,0)}% overlap/waste. Estimate only — follow code and maker instructions.`])});
reg("concrete-steps-volume-calculator",()=>{const w=num("width"),tread=num("tread")||11,riser=num("riser")||7,
  steps=Math.round(num("steps"));
  if(!(w>0&&steps>0))return"Enter step width (ft) and number of steps.";
  /* solid staircase: sum of blocks, step i is i risers high */
  let cuft=0;
  for(let i=1;i<=steps;i++)cuft+=w*(tread/12)*(riser*i/12);
  return lines([`<span class="big">Concrete: ${fmt(cuft/27,2)} cubic yards (${fmt(cuft,1)} cu ft)</span>`,
   `Solid-step estimate; add about 10% for waste: ${fmt(cuft/27*1.1,2)} cubic yards.`,
   `Estimate only — structural work needs a professional.`])});
reg("paver-bedding-sand-calculator",()=>{const area=num("area"),depth=num("depth")||1;
  if(!(area>0&&depth>0))return"Enter paver area (sq ft) and bedding depth (inches).";
  const cuft=area*depth/12,tons=cuft*100/2000; /* ~100 lb/cu ft loose sand */
  return lines([`<span class="big">Bedding sand: ${fmt(cuft/27,2)} cubic yards (about ${fmt(tons,2)} tons)</span>`,
   `${fmt(cuft,1)} cubic feet at ${fmt(depth,1)} inch depth. Estimate only — compaction varies.`])});
reg("garden-soil-bags-calculator",()=>{const area=num("area"),depth=num("depth"),bag=num("bag")||1.5;
  if(!(area>0&&depth>0&&bag>0))return"Enter bed area (sq ft), depth (inches) and bag volume (cu ft).";
  const cuft=area*depth/12,bags=cuft/bag;
  return lines([`<span class="big">Soil needed: ${Math.ceil(bags)} bag(s)</span>`,
   `Volume ${fmt(cuft,1)} cu ft (${fmt(cuft/27,2)} cubic yards) at ${fmt(bag,2)} cu ft per bag. Estimate only — soil settles.`])});
reg("lawn-fertilizer-bags-calculator",()=>{const area=num("area"),cov=num("coverage");
  if(!(area>0&&cov>0))return"Enter lawn area and coverage per bag (sq ft).";
  const bags=area/cov;
  return lines([`<span class="big">Fertilizer: ${Math.ceil(bags)} bag(s)</span>`,
   `Exact estimate ${fmt(bags,2)} bags. Estimate only — follow the label rate and local rules.`])});
reg("bathroom-exhaust-fan-cfm-calculator",()=>{const l=num("length"),w=num("width"),h=num("height")||8;
  if(!(l>0&&w>0))return"Enter bathroom length and width (ft).";
  const area=l*w,cfmArea=Math.max(50,area),cfmVol=area*h*8/60; /* 8 air changes/hour */
  return lines([`<span class="big">Fan size: at least ${fmt(Math.ceil(Math.max(cfmArea,cfmVol)),0)} CFM</span>`,
   `Area rule: ${fmt(cfmArea,0)} CFM · 8 air-changes rule: ${fmt(cfmVol,0)} CFM for ${fmt(area,0)} sq ft.`,
   `Estimate only — check local building code and duct length.`])});
reg("range-hood-cfm-calculator",()=>{const width=num("width"),btu=num("btu")||0;
  if(!(width>0))return"Enter cooktop width (inches).";
  const byWidth=width*10; /* ~100 CFM per foot of cooktop */
  const byBtu=btu>0?btu/100:0;
  const cfm=Math.max(byWidth,byBtu);
  return lines([`<span class="big">Range hood: about ${fmt(Math.ceil(cfm/50)*50,0)} CFM</span>`,
   `Width rule: ${fmt(byWidth,0)} CFM${btu>0?` · Burner rule (BTU÷100): ${fmt(byBtu,0)} CFM`:""}.`,
   `Estimate only — ducting and local code matter; gas ranges need care.`])});
reg("dryer-vent-equivalent-length-calculator",()=>{const straight=num("straight"),e90=num("elbows90")||0,e45=num("elbows45")||0;
  if(!(straight>=0))return"Enter straight duct length (ft).";
  const total=straight+e90*5+e45*2.5;
  return lines([`<span class="big">Equivalent length: ${fmt(total,1)} ft</span>`,
   `Adds 5 ft per 90° elbow and 2.5 ft per 45° elbow. Many dryers limit vents to about 35 ft equivalent.`,
   `Estimate only — always follow the dryer maker's maximum.`])});
reg("water-pressure-elevation-loss-calculator",()=>{const feet=num("feet");
  if(isNaN(feet))return"Enter elevation rise in feet (negative for a drop).";
  const psi=feet*0.433;
  return lines([`<span class="big">Pressure change: ${psi>=0?"−":"+"}${fmt(Math.abs(psi),1)} psi</span>`,
   feet>=0?`Rising ${fmt(feet,0)} ft loses about ${fmt(psi,1)} psi of static pressure.`:
     `Dropping ${fmt(-feet,0)} ft gains about ${fmt(-psi,1)} psi of static pressure.`,
   `About 0.433 psi per foot (2.31 ft of head per psi). Estimate only — friction losses are separate.`])});
reg("pump-horsepower-calculator",()=>{const gpm=num("gpm"),head=num("head"),eff=num("efficiency")||70;
  if(!(gpm>0&&head>0&&eff>0&&eff<=100))return"Enter flow (GPM), head (ft) and efficiency %.";
  const waterHp=gpm*head/3960,shaftHp=waterHp/(eff/100);
  return lines([`<span class="big">Shaft power: ${fmt(shaftHp,2)} hp (${fmt(shaftHp*0.7457,2)} kW)</span>`,
   `Hydraulic (water) power: ${fmt(waterHp,2)} hp at ${fmt(eff,0)}% efficiency.`,
   `Estimate only — size pumps with the maker's curve.`])});
reg("pool-pump-flow-rate-calculator",()=>{const gal=num("gallons"),hours=num("hours")||8;
  if(!(gal>0&&hours>0))return"Enter pool volume (gallons) and turnover hours.";
  const gpm=gal/(hours*60);
  return lines([`<span class="big">Flow rate: ${fmt(gpm,1)} GPM</span>`,
   `Turns over ${fmt(gal,0)} gallons in ${fmt(hours,1)} hours (${fmt(gal/hours,0)} gallons/hour).`,
   `Estimate only — follow pool equipment guidance.`])});
reg("recessed-lighting-layout-calculator",()=>{const l=num("length"),w=num("width"),ceil=num("ceiling")||8;
  if(!(l>0&&w>0))return"Enter room length and width (ft).";
  const spacing=ceil/2; /* rule of thumb: spacing = ceiling height / 2 */
  const cols=Math.max(1,Math.round(l/spacing)),rows=Math.max(1,Math.round(w/spacing));
  return lines([`<span class="big">About ${cols*rows} recessed lights (${cols} × ${rows} grid)</span>`,
   `Spacing about ${fmt(l/cols,1)} ft × ${fmt(w/rows,1)} ft (rule of thumb: ceiling height ÷ 2 = ${fmt(spacing,1)} ft).`,
   `Estimate only — follow local electrical code; use a licensed electrician.`])});

/* education */
reg("sat-superscore-calculator",()=>{const e1=num("erw1"),m1=num("math1"),e2=num("erw2"),m2=num("math2");
  if([e1,m1,e2,m2].some(v=>isNaN(v)||v<200||v>800))return"Enter section scores between 200 and 800 for both tests.";
  const erw=Math.max(e1,e2),math=Math.max(m1,m2);
  return lines([`<span class="big">Superscore: ${erw+math} / 1600</span>`,
   `Best Reading & Writing: ${erw} · Best Math: ${math}. Not every college superscores — check each policy.`])});
reg("act-superscore-calculator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean)
    .map(s=>s.split(/[\s,]+/).map(Number));
  if(!rows.length||rows.some(r=>r.length!==4||r.some(v=>isNaN(v)||v<1||v>36)))
    return"Enter one test per line: English Math Reading Science (each 1–36).";
  const best=[0,1,2,3].map(i=>Math.max(...rows.map(r=>r[i])));
  const comp=Math.round(best.reduce((s,v)=>s+v,0)/4);
  return lines([`<span class="big">ACT superscore composite: ${comp} / 36</span>`,
   `Best sections — English ${best[0]}, Math ${best[1]}, Reading ${best[2]}, Science ${best[3]} (average ${fmt(best.reduce((s,v)=>s+v,0)/4,2)}).`,
   `Not every college superscores ACT — check each policy.`])});
reg("cumulative-gpa-calculator",()=>{const cur=num("current"),cr=num("credits"),term=num("term"),tcr=num("termcredits");
  if([cur,term].some(isNaN)||!(cr>=0&&tcr>0))return"Enter current GPA/credits and new term GPA/credits.";
  const gpa=(cur*cr+term*tcr)/(cr+tcr);
  return lines([`<span class="big">New cumulative GPA: ${fmt(gpa,3)}</span>`,
   `Over ${fmt(cr+tcr,1)} total credits.`])});
reg("sap-completion-rate-calculator",()=>{const att=num("attempted"),earn=num("earned");
  if(!(att>0)||isNaN(earn)||earn<0)return"Enter credits attempted and earned.";
  const pace=earn/att*100;
  return lines([`<span class="big">Completion rate (pace): ${fmt(pace,1)}%</span>`,
   pace>=67?"At or above the common 67% SAP pace benchmark.":"Below the common 67% SAP pace benchmark.",
   `Schools set their own SAP rules — check yours.`])});
reg("college-net-price-calculator",()=>{const sticker=num("sticker"),grants=num("grants")||0;
  if(!(sticker>0))return"Enter total yearly cost of attendance.";
  const net=Math.max(0,sticker-grants);
  return lines([`<span class="big">Net price: ${money(net)} per year</span>`,
   `About ${money(net*4)} over four years before cost increases. Loans and work-study do not reduce net price.`,
   `Estimate only — use the college's own net-price calculator too.`])});
reg("ieee-citation-generator",()=>{const author=val("author").trim(),title=val("title").trim(),
  source=val("source").trim(),year=val("year").trim();
  if(!author||!title)return"Enter author(s) and title.";
  const ref=`[1] ${author}, "${title}"${source?`, ${source}`:""}${year?`, ${year}`:""}.`;
  return outText(ref)+"\nBasic IEEE style — add volume, issue, pages and DOI for journal articles."});
reg("ama-citation-generator",()=>{const author=val("author").trim(),title=val("title").trim(),
  journal=val("journal").trim(),year=val("year").trim(),vol=val("volume").trim(),
  issue=val("issue").trim(),pages=val("pages").trim();
  if(!author||!title||!journal)return"Enter authors, article title and journal.";
  let ref=`${author}. ${title}. ${journal}.`;
  if(year)ref+=` ${year}`;
  if(vol)ref+=`;${vol}`;
  if(issue)ref+=`(${issue})`;
  if(pages)ref+=`:${pages}`;
  ref+=".";
  return outText(ref)+"\nBasic AMA style — add DOI when available."});
reg("syllabus-grade-weight-checker",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!rows.length)return"Enter one component per line, like 'Midterm 25'.";
  let total=0;const items=[];
  for(const row of rows){const m=row.match(/^(.*?)[\s:]+([\d.]+)\s*%?$/);
    if(!m)return`Could not read "${esc(row)}". Use: name weight%`;
    const w=parseFloat(m[2]);total+=w;items.push(`${m[1].trim()}: ${fmt(w,1)}%`)}
  return lines([`<span class="big">Total weight: ${fmt(total,1)}% ${Math.abs(total-100)<0.05?"✓ adds to 100%":"— does not add to 100%"}</span>`,
   items.join(" · ")])});

/* developer / SEO */
reg("json-flatten-tool",()=>{let obj;try{obj=JSON.parse(T())}catch(e){return"Paste valid JSON."}
  const out={};
  const walk=(v,path)=>{if(v&&typeof v==="object"&&!Array.isArray(v)){
      const keys=Object.keys(v);
      if(!keys.length)out[path||"$"]={};
      keys.forEach(k=>walk(v[k],path?path+"."+k:k))}
    else if(Array.isArray(v)){if(!v.length)out[path||"$"]=[];
      v.forEach((item,i)=>walk(item,path+"["+i+"]"))}
    else out[path||"$"]=v};
  walk(obj,"");
  return outText(JSON.stringify(out,null,2))+`\nFlattened to ${Object.keys(out).length} key path(s).`});
reg("json-diff-tool",()=>{let a,b;
  try{a=JSON.parse(T())}catch(e){return"First JSON (A) is not valid."}
  try{b=JSON.parse(val("second"))}catch(e){return"Second JSON (B) is not valid."}
  const diffs=[];
  const walk=(x,y,path)=>{
    if(JSON.stringify(x)===JSON.stringify(y))return;
    if(x&&y&&typeof x==="object"&&typeof y==="object"&&Array.isArray(x)===Array.isArray(y)){
      const keys=new Set([...Object.keys(x),...Object.keys(y)]);
      keys.forEach(k=>{const p=Array.isArray(x)?path+"["+k+"]":(path?path+"."+k:k);
        if(!(k in x))diffs.push(`+ ${p}: ${JSON.stringify(y[k])} (added)`);
        else if(!(k in y))diffs.push(`− ${p}: ${JSON.stringify(x[k])} (removed)`);
        else walk(x[k],y[k],p)});
      return}
    diffs.push(`~ ${path||"$"}: ${JSON.stringify(x)} → ${JSON.stringify(y)}`)};
  walk(a,b,"");
  return diffs.length?outText(diffs.join("\n"))+`\n${diffs.length} difference(s) found.`
    :`<span class="big">No differences — the JSON values are identical.</span>`});
reg("csv-to-xml-converter",()=>{const rows=b14csvRows(T());
  if(rows.length<2)return"Paste CSV with a header row and at least one data row.";
  const tag=s=>{const t=s.trim().replace(/[^A-Za-z0-9_.-]+/g,"_").replace(/^([0-9.-])/,"_$1");
    return t||"field"};
  const headers=rows[0].map(tag);
  const records=rows.slice(1).map(r=>"  <record>\n"+
    headers.map((h,i)=>`    <${h}>${b14xmlEsc((r[i]||"").trim())}</${h}>`).join("\n")+"\n  </record>");
  return outText(`<?xml version="1.0" encoding="UTF-8"?>\n<records>\n${records.join("\n")}\n</records>`)+
    `\nConverted ${rows.length-1} record(s).`});
reg("toml-to-json-converter",()=>{const text=T();if(!text.trim())return"Paste TOML.";
  const root={};let current=root;
  const parseVal=s=>{s=s.trim();
    if(/^".*"$/.test(s)||/^'.*'$/.test(s))return s.slice(1,-1);
    if(s==="true")return true;if(s==="false")return false;
    if(/^\[.*\]$/.test(s))return s.slice(1,-1).split(",").map(x=>x.trim()).filter(Boolean).map(parseVal);
    const n=Number(s.replace(/_/g,""));return isNaN(n)?s:n};
  for(const rawLine of text.split("\n")){const line=rawLine.trim();
    if(!line||line.startsWith("#"))continue;
    const sec=line.match(/^\[([^\]]+)\]$/);
    if(sec){current=root;
      sec[1].split(".").forEach(part=>{const k=part.trim();
        if(typeof current[k]!=="object"||current[k]===null)current[k]={};
        current=current[k]});
      continue}
    const kv=line.match(/^([A-Za-z0-9_-]+)\s*=\s*(.+)$/);
    if(!kv)return`Could not parse line: ${esc(line)} (simple TOML only: key = value and [sections]).`;
    current[kv[1]]=parseVal(kv[2].replace(/\s+#.*$/,""))}
  return outText(JSON.stringify(root,null,2))+"\nSimple TOML subset converted."});
reg("graphql-type-generator",()=>{const name=(val("name").trim()||"User").replace(/[^A-Za-z0-9_]/g,"");
  const rows=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!rows.length)return"Enter fields, one per line like 'id: ID!'.";
  const fields=[];
  for(const row of rows){const m=row.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.+)$/);
    if(!m)return`Could not read "${esc(row)}". Use: name: Type`;
    fields.push(`  ${m[1]}: ${m[2].trim()}`)}
  return outText(`type ${name} {\n${fields.join("\n")}\n}`)});
reg("openapi-yaml-generator",()=>{const title=val("title").trim()||"My API",
  version=val("version").trim()||"1.0.0",path=val("path").trim()||"/users",
  method=val("method"),summary=val("summary").trim()||"Endpoint";
  const yaml=["openapi: 3.0.3","info:",`  title: ${title}`,`  version: "${version}"`,
    "paths:",`  ${path}:`,`    ${method}:`,`      summary: ${summary}`,
    "      responses:","        '200':","          description: OK"].join("\n");
  return outText(yaml)+"\nBasic skeleton — add parameters, request bodies and schemas as needed."});
reg("security-txt-generator",()=>{const contact=val("contact").trim(),expires=val("expires").trim(),
  policy=val("policy").trim();
  if(!contact)return"Enter a contact email or URL.";
  const contactVal=contact.includes("@")&&!contact.startsWith("mailto:")?"mailto:"+contact:contact;
  const linesOut=[`Contact: ${contactVal}`];
  if(expires)linesOut.push(`Expires: ${expires}T00:00:00.000Z`);
  if(policy)linesOut.push(`Policy: ${policy}`);
  return outText(linesOut.join("\n"))+
    "\nPlace at /.well-known/security.txt. Expires is required by RFC 9116 — set a date within a year."});
reg("editorconfig-generator",()=>{const style=val("style"),size=Math.max(1,Math.round(num("size")||2)),
  eol=val("eol");
  const cfg=["# EditorConfig — https://editorconfig.org","root = true","","[*]",
    "charset = utf-8",`end_of_line = ${eol}`,`indent_style = ${style}`,
    `indent_size = ${size}`,"insert_final_newline = true","trim_trailing_whitespace = true"].join("\n");
  return outText(cfg)});
reg("package-json-generator",()=>{const name=val("name").trim().toLowerCase().replace(/[^a-z0-9-_.]/g,"-")||"my-project";
  const pkg={name,version:val("version").trim()||"1.0.0",
    description:val("description").trim(),main:val("main").trim()||"index.js",
    scripts:{test:'echo "Error: no test specified" && exit 1'},
    license:val("license").trim()||"MIT"};
  return outText(JSON.stringify(pkg,null,2))});
reg("github-actions-workflow-generator",()=>{const name=val("name").trim()||"CI",stack=val("stack"),
  custom=val("command").trim();
  let setup,run;
  if(stack==="node"){setup=["      - uses: actions/setup-node@v4","        with:","          node-version: 20"];
    run=custom||"npm ci && npm test"}
  else if(stack==="python"){setup=["      - uses: actions/setup-python@v5","        with:","          python-version: '3.12'"];
    run=custom||"pip install -r requirements.txt && pytest"}
  else{setup=[];run=custom||"echo \"Add your test command\""}
  const yaml=[`name: ${name}`,"on: [push, pull_request]","jobs:","  build:",
    "    runs-on: ubuntu-latest","    steps:","      - uses: actions/checkout@v4",
    ...setup,`      - run: ${run}`].join("\n");
  return outText(yaml)+"\nSave as .github/workflows/ci.yml — check action versions before use."});
reg("systemd-service-generator",()=>{const desc=val("description").trim()||"My service",
  cmd=val("command").trim(),user=val("user").trim(),workdir=val("workdir").trim();
  if(!cmd)return"Enter the ExecStart command (absolute path).";
  const unit=["[Unit]",`Description=${desc}`,"After=network.target","","[Service]",
    "Type=simple",...(user?[`User=${user}`]:[]),...(workdir?[`WorkingDirectory=${workdir}`]:[]),
    `ExecStart=${cmd}`,"Restart=on-failure","","[Install]","WantedBy=multi-user.target"].join("\n");
  return outText(unit)+"\nSave as /etc/systemd/system/<name>.service, then: sudo systemctl daemon-reload && sudo systemctl enable --now <name>"});
reg("base85-encoder-decoder",()=>{const mode=val("mode");
  /* standard Ascii85: digits are characters '!' (33) to 'u' (117) */
  if(mode==="encode"){const bytes=new TextEncoder().encode(T());
    let out="";
    for(let i=0;i<bytes.length;i+=4){const chunk=bytes.slice(i,i+4);
      let val32=0;for(let j=0;j<4;j++)val32=val32*256+(chunk[j]||0);
      if(val32===0&&chunk.length===4){out+="z";continue}
      let enc="";for(let j=0;j<5;j++){enc=String.fromCharCode(33+(val32%85))+enc;val32=Math.floor(val32/85)}
      out+=enc.slice(0,chunk.length+1)}
    return outText(out)+`\nAscii85 encoded ${bytes.length} byte(s).`}
  const s=T().replace(/\s+/g,"").replace(/^<~/,"").replace(/~>$/,"");
  const bytes=[];
  for(let i=0;i<s.length;i++){
    if(s[i]==="z"){bytes.push(0,0,0,0);continue}
    const chunk=s.slice(i,i+5);i+=chunk.length-1;
    if(chunk.length===1)return"Invalid Base85 length.";
    let val32=0;
    for(let j=0;j<5;j++){const ch=chunk[j]||"u";const idx=ch.charCodeAt(0)-33;
      if(idx<0||idx>84)return`Invalid Base85 character: ${esc(ch)}`;
      val32=val32*85+idx}
    const block=[(val32>>>24)&255,(val32>>>16)&255,(val32>>>8)&255,val32&255];
    bytes.push(...block.slice(0,chunk.length-1))}
  return outText(new TextDecoder().decode(new Uint8Array(bytes)))});
const B14_B62="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
reg("base62-encoder-decoder",()=>{const mode=val("mode");
  if(mode==="encode"){const bytes=new TextEncoder().encode(T());
    if(!bytes.length)return"Enter text to encode.";
    let zeros=0;while(zeros<bytes.length&&bytes[zeros]===0)zeros++;
    let n=0n;for(const b of bytes)n=n*256n+BigInt(b);
    let out="";while(n>0n){out=B14_B62[Number(n%62n)]+out;n/=62n}
    return outText("0".repeat(zeros)+out)+`\nBase62 encoded ${bytes.length} byte(s).`}
  const s=T().trim();if(!s)return"Enter Base62 text to decode.";
  let zeros=0;while(zeros<s.length&&s[zeros]==="0")zeros++;
  let n=0n;
  for(const ch of s){const idx=B14_B62.indexOf(ch);
    if(idx<0)return`Invalid Base62 character: ${esc(ch)}`;
    n=n*62n+BigInt(idx)}
  const bytes=[];while(n>0n){bytes.unshift(Number(n%256n));n/=256n}
  return outText(new TextDecoder().decode(new Uint8Array([...Array(zeros).fill(0),...bytes])))});
reg("dkim-record-generator",()=>{const selector=val("selector").trim()||"default",
  domain=val("domain").trim()||"example.com",
  key=val("key").replace(/\s+/g,"").replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----/g,"");
  if(!key)return"Paste the DKIM public key (base64). Never paste a private key.";
  const chunks=key.match(/.{1,200}/g).map(c=>`"${c}"`).join(" ");
  return outText(`Host/Name: ${selector}._domainkey.${domain}\nType: TXT\nValue: v=DKIM1; k=rsa; p=${chunks}`)+
    "\nLong TXT values are split into 200-character strings for DNS."});
reg("caa-record-generator",()=>{const domain=val("domain").trim()||"example.com",
  ca=val("ca").trim(),tag=val("tag");
  if(!ca)return"Enter the certificate authority domain (or reporting address for iodef).";
  return outText(`${domain}. IN CAA 0 ${tag} "${ca}"`)+
    "\nAdd at your DNS provider. Flag 0 means non-critical."});
reg("person-schema-generator",()=>{const name=val("name").trim();
  if(!name)return"Enter the person's full name.";
  const obj={"@context":"https://schema.org","@type":"Person",name};
  if(val("job").trim())obj.jobTitle=val("job").trim();
  if(val("url").trim())obj.url=val("url").trim();
  const same=val("sameas").split("\n").map(s=>s.trim()).filter(Boolean);
  if(same.length)obj.sameAs=same;
  return outText(`<script type="application/ld+json">\n${JSON.stringify(obj,null,2)}\n<\/script>`)});

/* text */
reg("affine-cipher-tool",()=>{const a=Math.round(num("a")),b=((Math.round(num("b"))%26)+26)%26;
  if(![1,3,5,7,9,11,15,17,19,21,23,25].includes(a))
    return"Multiplier a must be coprime with 26: 1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23 or 25.";
  let aInv=1;for(let i=1;i<26;i++)if((a*i)%26===1)aInv=i;
  const mode=val("mode");
  const out=T().replace(/[A-Za-z]/g,ch=>{const base=ch<="Z"?65:97,x=ch.charCodeAt(0)-base;
    const y=mode==="encode"?(a*x+b)%26:((aInv*(x-b))%26+26)%26;
    return String.fromCharCode(base+y)});
  return outText(out)+`\nAffine ${mode}d with a=${a}, b=${b}.`});
reg("rail-fence-cipher-tool",()=>{const rails=Math.round(num("rails")||3),text=T();
  if(!(rails>=2))return"Use at least 2 rails.";
  if(!text)return"Paste text.";
  const pattern=[];let rail=0,dir=1;
  for(let i=0;i<text.length;i++){pattern.push(rail);
    if(rail===0)dir=1;else if(rail===rails-1)dir=-1;
    rail+=dir}
  if(val("mode")==="encode"){const rows=Array.from({length:rails},()=>"");
    [...text].forEach((ch,i)=>rows[pattern[i]]+=ch);
    return outText(rows.join(""))+`\nEncoded on ${rails} rails.`}
  const counts=Array(rails).fill(0);pattern.forEach(r=>counts[r]++);
  const rows=[];let pos=0;
  counts.forEach(c=>{rows.push([...text.slice(pos,pos+c)]);pos+=c});
  const idx=Array(rails).fill(0);
  const out=pattern.map(r=>rows[r][idx[r]++]).join("");
  return outText(out)+`\nDecoded from ${rails} rails.`});
reg("a1z26-cipher-tool",()=>{if(val("mode")==="encode"){
    const words=T().toUpperCase().split(/\s+/).filter(Boolean)
      .map(w=>[...w].filter(ch=>ch>="A"&&ch<="Z").map(ch=>ch.charCodeAt(0)-64).join("-"))
      .filter(Boolean);
    return words.length?outText(words.join("  ")):"Enter letters to convert."}
  const groups=T().trim().split(/\s+/).filter(Boolean);
  const words=[];
  for(const g of groups){const nums=g.split(/[-,]+/).filter(Boolean).map(Number);
    if(nums.some(n=>isNaN(n)||n<1||n>26))return`Numbers must be 1–26. Check "${esc(g)}".`;
    words.push(nums.map(n=>String.fromCharCode(64+n)).join(""))}
  return words.length?outText(words.join(" ")):"Enter numbers like 8-5-12-12-15."});
reg("bacon-cipher-tool",()=>{const alphabet="ABCDEFGHIKLMNOPQRSTVWXYZ"; /* I/J, U/V combined */
  if(val("mode")==="encode"){const out=[];
    for(const ch of T().toUpperCase()){let c=ch;if(c==="J")c="I";if(c==="V")c="U";
      const idx=alphabet.indexOf(c);if(idx<0)continue;
      out.push(idx.toString(2).padStart(5,"0").replace(/0/g,"A").replace(/1/g,"B"))}
    return out.length?outText(out.join(" "))+
      "\n24-letter Bacon alphabet: I/J and U/V share codes.":"Enter letters to encode."}
  const groups=T().toUpperCase().replace(/[^AB]/g,"").match(/.{5}/g)||[];
  if(!groups.length)return"Enter A/B groups of five, like AABBA.";
  const out=groups.map(g=>alphabet[parseInt(g.replace(/A/g,"0").replace(/B/g,"1"),2)]||"?").join("");
  return outText(out)+"\nI/J and U/V share codes in the 24-letter alphabet."});
reg("remove-urls-from-text-tool",()=>{const before=T();
  const after=before.replace(/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi,"").replace(/[ \t]{2,}/g," ");
  const removed=(before.match(/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi)||[]).length;
  return outText(after)+`\nRemoved ${removed} URL(s).`});
reg("extract-quoted-text-tool",()=>{const matches=[...T().matchAll(/"([^"\n]+)"|“([^”\n]+)”/g)]
    .map(m=>m[1]||m[2]);
  return matches.length?outText(matches.join("\n"))+`\nFound ${matches.length} quoted passage(s).`
    :"No double-quoted text found."});
reg("lexical-diversity-calculator",()=>{const words=T().toLowerCase().match(/[a-z']+/g)||[];
  if(!words.length)return"Paste some text.";
  const unique=new Set(words).size,ttr=unique/words.length;
  return lines([`<span class="big">Type-token ratio: ${fmt(ttr,3)}</span>`,
   `${fmt(unique,0)} unique words out of ${fmt(words.length,0)} total. Higher means more varied vocabulary; TTR falls as texts get longer.`])});
reg("bigram-frequency-counter",()=>{const words=T().toLowerCase().match(/[a-z']+/g)||[];
  if(words.length<2)return"Paste at least a few words of text.";
  const counts=new Map();
  for(let i=0;i<words.length-1;i++){const bg=words[i]+" "+words[i+1];
    counts.set(bg,(counts.get(bg)||0)+1)}
  const topN=Math.max(1,Math.round(num("top")||20));
  const sorted=[...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,topN);
  return outText(sorted.map(([bg,c])=>`${bg} — ${c}`).join("\n"))+
    `\n${counts.size} distinct bigram(s) in ${words.length} words.`});
reg("csv-deduplicate-rows-tool",()=>{const rows=T().split("\n").filter(l=>l.trim()!=="");
  if(!rows.length)return"Paste CSV rows.";
  const seen=new Set(),unique=[];
  for(const row of rows){if(!seen.has(row)){seen.add(row);unique.push(row)}}
  return outText(unique.join("\n"))+
    `\nKept ${unique.length} of ${rows.length} rows (${rows.length-unique.length} duplicates removed).`});
reg("join-lines-with-delimiter-tool",()=>{const linesIn=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!linesIn.length)return"Paste lines of text.";
  const delim=val("delimiter");
  return outText(linesIn.join(delim))+`\nJoined ${linesIn.length} line(s).`});

/* image */
IMG["image-oil-painting-effect-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  const levels=Math.min(16,Math.max(2,Math.round(num("levels")||6)));
  const off=document.createElement("canvas");
  const scale=Math.min(1,900/Math.max(img.width,img.height));
  off.width=Math.max(1,Math.round(img.width*scale));off.height=Math.max(1,Math.round(img.height*scale));
  const octx=off.getContext("2d");octx.drawImage(img,0,0,off.width,off.height);
  const data=octx.getImageData(0,0,off.width,off.height),p=data.data;
  const step=255/(levels-1);
  for(let i=0;i<p.length;i+=4)for(let k=0;k<3;k++)
    p[i+k]=Math.round(Math.round(p[i+k]/step)*step);
  octx.putImageData(data,0,0);
  ctx.imageSmoothingEnabled=true;ctx.filter="saturate(1.25) contrast(1.05)";
  ctx.drawImage(off,0,0,c.width,c.height);
  return`Oil-painting effect applied with ${levels} colour levels per channel (artistic approximation).`});
IMG["image-night-vision-effect-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);
  const data=ctx.getImageData(0,0,c.width,c.height),p=data.data;
  for(let i=0;i<p.length;i+=4){
    const lum=0.2126*p[i]+0.7152*p[i+1]+0.0722*p[i+2];
    const noise=(Math.random()-0.5)*22;
    p[i]=Math.max(0,Math.min(255,lum*0.25+noise));
    p[i+1]=Math.max(0,Math.min(255,lum*1.15+30+noise));
    p[i+2]=Math.max(0,Math.min(255,lum*0.3+noise));
    p[i+3]=255}
  ctx.putImageData(data,0,0);
  const grad=ctx.createRadialGradient(c.width/2,c.height/2,Math.min(c.width,c.height)*0.35,
    c.width/2,c.height/2,Math.max(c.width,c.height)*0.75);
  grad.addColorStop(0,"rgba(0,0,0,0)");grad.addColorStop(1,"rgba(0,0,0,0.65)");
  ctx.fillStyle=grad;ctx.fillRect(0,0,c.width,c.height);
  return"Night-vision effect applied (artistic effect only)."});
IMG["image-kaleidoscope-effect-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  const hw=Math.ceil(c.width/2),hh=Math.ceil(c.height/2);
  ctx.drawImage(img,0,0,hw,hh,0,0,hw,hh);
  ctx.save();ctx.translate(c.width,0);ctx.scale(-1,1);
  ctx.drawImage(img,0,0,hw,hh,0,0,hw,hh);ctx.restore();
  ctx.save();ctx.translate(0,c.height);ctx.scale(1,-1);
  ctx.drawImage(img,0,0,hw,hh,0,0,hw,hh);ctx.restore();
  ctx.save();ctx.translate(c.width,c.height);ctx.scale(-1,-1);
  ctx.drawImage(img,0,0,hw,hh,0,0,hw,hh);ctx.restore();
  return"Four-way kaleidoscope pattern created from the top-left quadrant."});
IMG["image-reflection-maker-tool"]=()=>imageTool((img,c,ctx)=>{
  const pct=Math.min(100,Math.max(5,num("height")||40));
  const reflH=Math.round(img.height*pct/100);
  c.width=img.width;c.height=img.height+reflH;
  ctx.drawImage(img,0,0);
  ctx.save();ctx.translate(0,img.height+reflH);ctx.scale(1,-1);
  ctx.drawImage(img,0,img.height-reflH,img.width,reflH,0,0,img.width,reflH);
  ctx.restore();
  const grad=ctx.createLinearGradient(0,img.height,0,c.height);
  grad.addColorStop(0,"rgba(255,255,255,0.25)");grad.addColorStop(1,"rgba(255,255,255,0.95)");
  ctx.fillStyle=grad;ctx.fillRect(0,img.height,c.width,reflH);
  return`Reflection added below the image (${pct}% height, fading out).`});

/* number / everyday */
reg("octahedron-calculator",()=>{const a=num("edge");
  if(!(a>0))return"Enter the edge length.";
  return lines([`<span class="big">Volume: ${fmt(Math.SQRT2/3*a**3,4)}</span>`,
   `Surface area: ${fmt(2*Math.sqrt(3)*a*a,4)} · Height (vertex to vertex): ${fmt(a*Math.SQRT2,4)}.`])});
reg("spherical-cap-calculator",()=>{const r=num("radius"),h=num("height");
  if(!(r>0&&h>0)||h>2*r)return"Enter sphere radius and cap height (height up to the diameter).";
  const volume=Math.PI*h*h*(r-h/3);
  const curved=2*Math.PI*r*h;
  const baseR=Math.sqrt(h*(2*r-h));
  return lines([`<span class="big">Cap volume: ${fmt(volume,4)}</span>`,
   `Curved surface area: ${fmt(curved,4)} · Base radius: ${fmt(baseR,4)} · Base area: ${fmt(Math.PI*baseR*baseR,4)}.`])});
reg("triangle-centroid-calculator",()=>{const pts=[[num("x1"),num("y1")],[num("x2"),num("y2")],[num("x3"),num("y3")]];
  if(pts.flat().some(isNaN))return"Enter all three corner coordinates.";
  const cx=(pts[0][0]+pts[1][0]+pts[2][0])/3,cy=(pts[0][1]+pts[1][1]+pts[2][1])/3;
  const side=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  const area=Math.abs((pts[1][0]-pts[0][0])*(pts[2][1]-pts[0][1])-
    (pts[2][0]-pts[0][0])*(pts[1][1]-pts[0][1]))/2;
  return lines([`<span class="big">Centroid: (${fmt(cx,4)}, ${fmt(cy,4)})</span>`,
   `Side lengths: ${fmt(side(pts[0],pts[1]),4)}, ${fmt(side(pts[1],pts[2]),4)}, ${fmt(side(pts[2],pts[0]),4)} · Area: ${fmt(area,4)}.`])});
reg("triangle-circumradius-inradius-calculator",()=>{const a=num("a"),b=num("b"),c=num("c");
  if(!(a>0&&b>0&&c>0)||a+b<=c||a+c<=b||b+c<=a)return"Enter three side lengths that form a triangle.";
  const s=(a+b+c)/2,area=Math.sqrt(s*(s-a)*(s-b)*(s-c));
  const R=a*b*c/(4*area),r=area/s;
  return lines([`<span class="big">Circumradius R: ${fmt(R,4)} · Inradius r: ${fmt(r,4)}</span>`,
   `Area (Heron): ${fmt(area,4)} · Semiperimeter: ${fmt(s,4)}.`])});
reg("matrix-addition-subtraction-calculator",()=>{const A=b14matrix(T()),B=b14matrix(val("second"));
  if(!A||!B)return"Paste both matrices, one row per line, numbers separated by spaces or commas.";
  if(A.length!==B.length||A[0].length!==B[0].length)
    return`Matrices must be the same size (A is ${A.length}×${A[0].length}, B is ${B.length}×${B[0].length}).`;
  const sign=val("mode")==="subtract"?-1:1;
  const out=A.map((row,i)=>row.map((v,j)=>fmt(v+sign*B[i][j],6)).join(" "));
  return outText(out.join("\n"))+`\n${val("mode")==="subtract"?"Subtracted":"Added"} ${A.length}×${A[0].length} matrices.`});
reg("polynomial-integral-calculator",()=>{const coeffs=b14coeffs();
  if(!coeffs||coeffs.length<1)return"Enter coefficients, highest degree first (e.g. 3, 0, -2, 5).";
  const deg=coeffs.length-1;
  const integ=coeffs.map((coef,i)=>coef/(deg-i+1)).concat([0]);
  const out=[`<span class="big">Integral: ${esc(b14polyExpr(integ,true))}</span>`];
  const from=num("from"),to=num("to");
  if(!isNaN(from)&&!isNaN(to))
    out.push(`Definite integral from ${fmt(from,4)} to ${fmt(to,4)}: ${fmt(b14poly(integ,to)-b14poly(integ,from),6)}.`);
  return lines(out)});
reg("simpsons-rule-calculator",()=>{const vals=b14nums(),h=num("h");
  if(vals.length<3||vals.length%2===0)return"Enter an odd number of function values (at least 3).";
  if(!(h>0))return"Enter the step size h (spacing in x).";
  let sum=vals[0]+vals[vals.length-1];
  for(let i=1;i<vals.length-1;i++)sum+=(i%2===1?4:2)*vals[i];
  const integral=sum*h/3;
  return lines([`<span class="big">Integral ≈ ${fmt(integral,6)}</span>`,
   `Simpson's rule over ${vals.length-1} intervals of width ${fmt(h,4)} (total width ${fmt(h*(vals.length-1),4)}).`])});
reg("newtons-method-calculator",()=>{const coeffs=b14coeffs();let x=num("guess");
  if(!coeffs||coeffs.length<2)return"Enter polynomial coefficients, highest first (e.g. 1, 0, -2).";
  if(isNaN(x))return"Enter a starting guess x₀.";
  const deg=coeffs.length-1;
  const deriv=coeffs.slice(0,-1).map((coef,i)=>coef*(deg-i));
  const steps=[`x₀ = ${fmt(x,6)}`];
  for(let i=1;i<=50;i++){const f=b14poly(coeffs,x),d=b14poly(deriv,x);
    if(d===0)return"Derivative is zero at the current guess — try a different starting guess.";
    const next=x-f/d;
    steps.push(`x${i} = ${fmt(next,8)}`);
    if(Math.abs(next-x)<1e-10){x=next;break}
    x=next}
  return lines([`<span class="big">Root ≈ ${fmt(x,8)}</span>`,
   `Check: f(root) ≈ ${fmt(b14poly(coeffs,x),8)}.`,
   steps.slice(0,8).join(" → ")+(steps.length>8?" → …":"")])});
reg("cohens-d-calculator",()=>{const m1=num("mean1"),s1=num("sd1"),n1=num("n1"),
  m2=num("mean2"),s2=num("sd2"),n2=num("n2");
  if([m1,m2].some(isNaN)||!(s1>0&&s2>0)||!(n1>=2&&n2>=2))
    return"Enter both means, standard deviations and sample sizes.";
  const pooled=Math.sqrt(((n1-1)*s1*s1+(n2-1)*s2*s2)/(n1+n2-2));
  const d=(m1-m2)/pooled,ad=Math.abs(d);
  const size=ad<0.2?"negligible":ad<0.5?"small":ad<0.8?"medium":"large";
  return lines([`<span class="big">Cohen's d: ${fmt(d,3)} (${size} effect)</span>`,
   `Pooled SD: ${fmt(pooled,4)} · Mean difference: ${fmt(m1-m2,4)}. Benchmarks 0.2/0.5/0.8 are rough guides.`])});
reg("diagnostic-test-accuracy-calculator",()=>{const tp=num("tp"),fp=num("fp"),fn=num("fn"),tn=num("tn");
  if([tp,fp,fn,tn].some(v=>isNaN(v)||v<0)||tp+fn===0||tn+fp===0)
    return"Enter true/false positives and negatives (non-negative, with both diseased and healthy groups present).";
  const sens=tp/(tp+fn),spec=tn/(tn+fp);
  const ppv=tp+fp>0?tp/(tp+fp):NaN,npv=tn+fn>0?tn/(tn+fn):NaN;
  const lrPos=spec<1?sens/(1-spec):Infinity,lrNeg=spec>0?(1-sens)/spec:Infinity;
  const pct=v=>isNaN(v)?"—":fmt(v*100,1)+"%";
  return lines([`<span class="big">Sensitivity ${pct(sens)} · Specificity ${pct(spec)}</span>`,
   `PPV ${pct(ppv)} · NPV ${pct(npv)} · LR+ ${fmt(lrPos,2)} · LR− ${fmt(lrNeg,3)} · Accuracy ${pct((tp+tn)/(tp+fp+fn+tn))}.`,
   `For education — not medical advice. Predictive values depend on prevalence.`])});
reg("chi-square-2x2-calculator",()=>{const a=num("a"),b=num("b"),c=num("c"),d=num("d");
  if([a,b,c,d].some(v=>isNaN(v)||v<0))return"Enter the four cell counts (non-negative).";
  const n=a+b+c+d,r1=a+b,r2=c+d,c1=a+c,c2=b+d;
  if(n===0||r1===0||r2===0||c1===0||c2===0)return"Row and column totals must all be above zero.";
  const expected=[r1*c1/n,r1*c2/n,r2*c1/n,r2*c2/n];
  const observed=[a,b,c,d];
  const chi=observed.reduce((s,o,i)=>s+(o-expected[i])**2/expected[i],0);
  /* p-value for 1 df: erfc(sqrt(chi/2)) via Abramowitz-Stegun erf approx */
  const erf=x=>{const t=1/(1+0.3275911*Math.abs(x));
    const y=1-((((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x);
    return x<0?-y:y};
  const p=1-erf(Math.sqrt(chi/2));
  return lines([`<span class="big">χ² = ${fmt(chi,3)}, p = ${p<0.001?"< 0.001":fmt(p,4)} (1 df)</span>`,
   p<0.05?"Statistically significant association at the 5% level.":"No significant association at the 5% level.",
   `Expected counts: ${expected.map(v=>fmt(v,1)).join(", ")}.${expected.some(v=>v<5)?" Warning: an expected count is below 5 — consider Fisher's exact test.":""}`])});
reg("spearman-correlation-calculator",()=>{const pairs=T().split("\n").map(s=>s.trim()).filter(Boolean)
    .map(s=>s.split(/[\s,;]+/).map(Number));
  if(pairs.length<3||pairs.some(p=>p.length!==2||p.some(isNaN)))
    return"Enter at least 3 pairs, one per line: x, y.";
  const ranks=vals=>{const sorted=vals.map((v,i)=>[v,i]).sort((p,q)=>p[0]-q[0]);
    const out=Array(vals.length);
    for(let i=0;i<sorted.length;){let j=i;
      while(j+1<sorted.length&&sorted[j+1][0]===sorted[i][0])j++;
      const avg=(i+j)/2+1;
      for(let k=i;k<=j;k++)out[sorted[k][1]]=avg;
      i=j+1}
    return out};
  const rx=ranks(pairs.map(p=>p[0])),ry=ranks(pairs.map(p=>p[1]));
  const n=pairs.length,mx=rx.reduce((s,v)=>s+v,0)/n,my=ry.reduce((s,v)=>s+v,0)/n;
  let numSum=0,dx=0,dy=0;
  for(let i=0;i<n;i++){numSum+=(rx[i]-mx)*(ry[i]-my);dx+=(rx[i]-mx)**2;dy+=(ry[i]-my)**2}
  if(dx===0||dy===0)return"One variable is constant — correlation is undefined.";
  const rho=numSum/Math.sqrt(dx*dy);
  const strength=Math.abs(rho)<0.2?"very weak":Math.abs(rho)<0.4?"weak":Math.abs(rho)<0.6?"moderate":
    Math.abs(rho)<0.8?"strong":"very strong";
  return lines([`<span class="big">Spearman's rho: ${fmt(rho,3)} (${strength} ${rho>=0?"positive":"negative"})</span>`,
   `Based on ${n} pairs with average ranks for ties.`])});
reg("nth-prime-calculator",()=>{const n=Math.round(num("value"));
  if(!(n>=1)||n>100000)return"Enter n between 1 and 100,000.";
  const limit=n<6?15:Math.ceil(n*(Math.log(n)+Math.log(Math.log(n))))+10;
  const sieve=new Uint8Array(limit+1).fill(1);sieve[0]=sieve[1]=0;
  for(let p=2;p*p<=limit;p++)if(sieve[p])for(let m=p*p;m<=limit;m+=p)sieve[m]=0;
  let count=0,prime=2;
  for(let i=2;i<=limit;i++)if(sieve[i]){count++;if(count===n){prime=i;break}}
  return lines([`<span class="big">Prime #${fmt(n,0)} is ${fmt(prime,0)}</span>`,
   n>1?`The previous prime is #${fmt(n-1,0)}.`:"2 is the only even prime."])});
reg("ieee754-floating-point-converter",()=>{const v=num("value");
  if(isNaN(v))return"Enter a decimal number.";
  const buf=new DataView(new ArrayBuffer(8));
  buf.setFloat32(0,v);const f32=buf.getUint32(0);
  buf.setFloat64(0,v);const hi=buf.getUint32(0),lo=buf.getUint32(4);
  const bits32=f32.toString(2).padStart(32,"0");
  const bits64=hi.toString(2).padStart(32,"0")+lo.toString(2).padStart(32,"0");
  const hex32="0x"+f32.toString(16).toUpperCase().padStart(8,"0");
  const hex64="0x"+hi.toString(16).toUpperCase().padStart(8,"0")+lo.toString(16).toUpperCase().padStart(8,"0");
  return lines([`<span class="big">${fmt(v,10)} in IEEE 754</span>`,
   `Single (32-bit): ${hex32}`,
   `sign ${bits32[0]} · exponent ${bits32.slice(1,9)} · mantissa ${bits32.slice(9)}`,
   `Double (64-bit): ${hex64}`,
   `sign ${bits64[0]} · exponent ${bits64.slice(1,12)} · mantissa ${bits64.slice(12)}`])});

/* ---------- batch 15 ---------- */
function b15nums(text){return String(text).split(/[\s,;]+/).map(Number).filter(v=>!isNaN(v))}
function b15normCdf(x){const z=x/Math.SQRT2,t=1/(1+0.3275911*Math.abs(z));
  const y=1-((((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-z*z);
  const erf=z<0?-y:y;return 0.5*(1+erf)}
function b15z(conf){return conf==="90"?1.2816:conf==="99"?2.3263:1.6449}
/* finance */
reg("treynor-ratio-calculator",()=>{const r=num("return"),rf=num("riskfree"),b=num("beta");
  if([r,rf].some(isNaN)||!(b!==0)||isNaN(b))return"Enter portfolio return, risk-free rate and beta (non-zero).";
  return lines([`<span class="big">Treynor ratio: ${fmt((r-rf)/b,3)}% per unit of beta</span>`,
   `Excess return ${fmt(r-rf,2)}% ÷ beta ${fmt(b,2)}. Higher is better; compare only across similar portfolios. Estimate only — not financial advice.`])});
reg("information-ratio-calculator",()=>{const p=num("portreturn"),b=num("benchreturn"),te=num("trackingerror");
  if([p,b].some(isNaN)||!(te>0))return"Enter portfolio/benchmark returns and tracking error above zero.";
  const ir=(p-b)/te;
  return lines([`<span class="big">Information ratio: ${fmt(ir,3)}</span>`,
   `Active return ${fmt(p-b,2)}% ÷ tracking error ${fmt(te,2)}%. Around 0.5 is often called good, 1.0 exceptional. Estimate only — not financial advice.`])});
reg("calmar-ratio-calculator",()=>{const r=num("annualreturn"),dd=num("maxdrawdown");
  if(isNaN(r)||!(dd>0))return"Enter annualised return and maximum drawdown above zero.";
  return lines([`<span class="big">Calmar ratio: ${fmt(r/dd,3)}</span>`,
   `${fmt(r,2)}% annualised return ÷ ${fmt(dd,2)}% maximum drawdown. Higher is better. Estimate only — not financial advice.`])});
reg("omega-ratio-calculator",()=>{const vals=b15nums(T()),th=num("threshold")||0;
  if(vals.length<2)return"Enter at least two period returns (%).";
  const gains=vals.reduce((s,v)=>s+Math.max(v-th,0),0),losses=vals.reduce((s,v)=>s+Math.max(th-v,0),0);
  if(losses===0)return`<span class="big">Omega ratio: infinite</span>\nNo returns below the ${fmt(th,2)}% threshold in this sample — that says more about the sample than the strategy.`;
  return lines([`<span class="big">Omega ratio: ${fmt(gains/losses,3)}</span>`,
   `Gains above ${fmt(th,2)}% threshold: ${fmt(gains,2)} · losses below: ${fmt(losses,2)} over ${vals.length} periods. Above 1 means gains outweigh losses. Estimate only — not financial advice.`])});
reg("kelly-criterion-calculator",()=>{const p=num("winprob")/100,b=num("winloss");
  if(!(p>0&&p<1)||!(b>0))return"Enter win probability (1–99%) and average win ÷ average loss.";
  const f=(b*p-(1-p))/b;
  return lines([`<span class="big">Kelly fraction: ${fmt(f*100,1)}% of bankroll</span>`,
   f<=0?"Negative Kelly — this bet has no edge at these odds; the growth-optimal stake is zero.":
   `Half-Kelly (common, less volatile): ${fmt(f*50,1)}%. Full Kelly assumes your probability estimate is exact — it rarely is. Not financial advice.`])});
reg("value-at-risk-calculator",()=>{const pv=num("portfolio"),vol=num("volatility"),days=num("days")||1;
  if(!(pv>0&&vol>0&&days>0))return"Enter portfolio value, annual volatility (%) and horizon days.";
  const conf=val("confidence"),z=b15z(conf),sigma=vol/100*Math.sqrt(days/252),varAmt=pv*z*sigma;
  return lines([`<span class="big">VaR (${conf}%, ${fmt(days,0)} day${days===1?"":"s"}): ${money(varAmt)}</span>`,
   `That is ${fmt(varAmt/pv*100,2)}% of the portfolio. Parametric normal model — real tail losses can be larger. Estimate only — not financial advice.`])});
reg("expected-shortfall-calculator",()=>{const pv=num("portfolio"),vol=num("volatility"),days=num("days")||1;
  if(!(pv>0&&vol>0&&days>0))return"Enter portfolio value, annual volatility (%) and horizon days.";
  const conf=val("confidence"),z=b15z(conf),sigma=vol/100*Math.sqrt(days/252);
  const phi=Math.exp(-z*z/2)/Math.sqrt(2*Math.PI),es=pv*sigma*phi/(1-Number(conf)/100);
  const varAmt=pv*z*sigma;
  return lines([`<span class="big">Expected shortfall (${conf}%): ${money(es)}</span>`,
   `Average loss in the worst ${fmt(100-Number(conf),0)}% of outcomes (normal model), versus VaR of ${money(varAmt)}. Estimate only — not financial advice.`])});
reg("gini-coefficient-calculator",()=>{const vals=b15nums(T()).sort((a,b)=>a-b);
  if(vals.length<2||vals.some(v=>v<0))return"Enter at least two non-negative incomes/values.";
  const n=vals.length,sum=vals.reduce((s,v)=>s+v,0);
  if(sum===0)return"All values are zero — Gini is 0 (perfect equality of nothing).";
  const weighted=vals.reduce((s,v,i)=>s+(i+1)*v,0);
  const g=2*weighted/(n*sum)-(n+1)/n;
  return lines([`<span class="big">Gini coefficient: ${fmt(g,4)}</span>`,
   `Based on ${n} values, mean ${fmt(sum/n,2)}. 0 = perfect equality, 1 = one person has everything. Country income Ginis often fall between 0.25 and 0.6.`])});
reg("herfindahl-hirschman-index-calculator",()=>{let shares=b15nums(T());
  if(shares.length<2||shares.some(v=>v<0))return"Enter at least two market shares (%).";
  let note="";const total=shares.reduce((s,v)=>s+v,0);
  if(total<=1.5){shares=shares.map(v=>v*100);note="Shares looked like fractions, so they were converted to percentages. "}
  const hhi=shares.reduce((s,v)=>s+v*v,0);
  const band=hhi<1500?"unconcentrated":hhi<=2500?"moderately concentrated":"highly concentrated";
  return lines([`<span class="big">HHI: ${fmt(hhi,0)} — ${band}</span>`,
   `${note}Shares sum to ${fmt(shares.reduce((s,v)=>s+v,0),1)}%. US DOJ bands: under 1,500 unconcentrated, 1,500–2,500 moderate, over 2,500 highly concentrated.`])});
reg("portfolio-variance-calculator",()=>{const w1=num("w1")/100,sd1=num("sd1"),sd2=num("sd2"),corr=num("correlation");
  const r1=num("r1")||0,r2=num("r2")||0;
  if(isNaN(w1)||w1<0||w1>1||!(sd1>=0&&sd2>=0)||isNaN(corr)||corr<-1||corr>1)
    return"Enter weight of asset 1 (0–100%), both volatilities and correlation (−1 to 1).";
  const w2=1-w1,variance=(w1*sd1)**2+(w2*sd2)**2+2*w1*w2*sd1*sd2*corr;
  return lines([`<span class="big">Portfolio volatility: ${fmt(Math.sqrt(variance),2)}%</span>`,
   `Variance: ${fmt(variance,2)} (%²) · Expected return: ${fmt(w1*r1+w2*r2,2)}% · Weights ${fmt(w1*100,1)}% / ${fmt(w2*100,1)}%. Estimate only — not financial advice.`])});
function b15bond(){const face=num("face")||1000,coupon=num("coupon"),yld=num("yield"),years=num("years"),freq=Number(val("freq"))||2;
  if(!(face>0)||isNaN(coupon)||isNaN(yld)||!(years>0))return null;
  const n=Math.round(years*freq),c=face*coupon/100/freq,y=yld/100/freq;
  let price=0,weighted=0,convexSum=0;
  for(let t=1;t<=n;t++){const cf=c+(t===n?face:0),pv=cf/Math.pow(1+y,t);
    price+=pv;weighted+=(t/freq)*pv;convexSum+=cf*t*(t+1)/Math.pow(1+y,t+2)}
  const mac=weighted/price,mod=mac/(1+y),convexity=convexSum/(price*freq*freq);
  return{price,mac,mod,convexity}}
reg("bond-duration-calculator",()=>{const b=b15bond();
  if(!b)return"Enter face value, coupon rate, yield and years to maturity.";
  return lines([`<span class="big">Macaulay duration: ${fmt(b.mac,3)} years</span>`,
   `Modified duration: ${fmt(b.mod,3)} — price moves about ${fmt(b.mod,2)}% for a 1% yield change (opposite direction).`,
   `Bond price at this yield: ${money(b.price)}. Estimate only — not financial advice.`])});
reg("bond-convexity-calculator",()=>{const b=b15bond(),shift=num("shift");
  if(!b||isNaN(shift))return"Enter bond details and a yield change to test.";
  const dy=shift/100,approx=-b.mod*dy+0.5*b.convexity*dy*dy;
  return lines([`<span class="big">Convexity: ${fmt(b.convexity,3)}</span>`,
   `For a ${shift>0?"+":""}${fmt(shift,2)} percentage-point yield move, estimated price change: ${fmt(approx*100,2)}% (duration-only estimate: ${fmt(-b.mod*dy*100,2)}%).`,
   `Current price: ${money(b.price)} → about ${money(b.price*(1+approx))}. Estimate only — not financial advice.`])});
reg("option-greeks-calculator",()=>{const S=num("spot"),K=num("strike"),T2=num("years"),r=num("rate")/100,vol=num("vol")/100;
  if(!(S>0&&K>0&&T2>0&&vol>0)||isNaN(r))return"Enter spot, strike, years to expiry, rate and volatility.";
  const d1=(Math.log(S/K)+(r+vol*vol/2)*T2)/(vol*Math.sqrt(T2)),d2=d1-vol*Math.sqrt(T2);
  const pdf=Math.exp(-d1*d1/2)/Math.sqrt(2*Math.PI),call=val("type")==="call";
  const delta=call?b15normCdf(d1):b15normCdf(d1)-1;
  const gamma=pdf/(S*vol*Math.sqrt(T2)),vega=S*pdf*Math.sqrt(T2)/100;
  const theta=(-(S*pdf*vol)/(2*Math.sqrt(T2))+(call?-1:1)*r*K*Math.exp(-r*T2)*b15normCdf(call?d2:-d2))/365;
  const rho=(call?1:-1)*K*T2*Math.exp(-r*T2)*b15normCdf(call?d2:-d2)/100;
  const price=call?S*b15normCdf(d1)-K*Math.exp(-r*T2)*b15normCdf(d2)
    :K*Math.exp(-r*T2)*b15normCdf(-d2)-S*b15normCdf(-d1);
  return lines([`<span class="big">Delta ${fmt(delta,4)} · Gamma ${fmt(gamma,4)}</span>`,
   `Vega ${fmt(vega,4)} per 1% volatility · Theta ${fmt(theta,4)} per day · Rho ${fmt(rho,4)} per 1% rate.`,
   `Black-Scholes price: ${money(price)}. Model estimate only — not financial advice.`])});
reg("futures-hedge-calculator",()=>{const pv=num("portfolio"),beta=num("beta"),fp=num("futuresprice"),mult=num("multiplier");
  if(!(pv>0)||isNaN(beta)||!(fp>0&&mult>0))return"Enter portfolio value, beta, futures price and contract multiplier.";
  const contracts=beta*pv/(fp*mult);
  return lines([`<span class="big">Contracts to ${contracts>=0?"sell (short hedge)":"buy"}: ${fmt(Math.abs(contracts),2)} → round to ${fmt(Math.round(Math.abs(contracts)),0)}</span>`,
   `Each contract covers ${money(fp*mult)} of exposure. Rounding leaves some residual exposure; basis risk remains. Estimate only — not financial advice.`])});
reg("currency-forward-rate-calculator",()=>{const spot=num("spot"),dom=num("domestic"),forr=num("foreign"),months=num("months");
  if(!(spot>0)||[dom,forr].some(isNaN)||!(months>0))return"Enter spot rate, both interest rates and tenor in months.";
  const t=months/12,fwd=spot*(1+dom/100*t)/(1+forr/100*t);
  return lines([`<span class="big">Forward rate: ${fmt(fwd,6)}</span>`,
   `Forward ${fwd>spot?"premium":"discount"}: ${fmt((fwd/spot-1)*100,3)}% over ${fmt(months,0)} months (simple-interest covered parity). Market forwards also reflect basis and credit. Estimate only — not financial advice.`])});
reg("yield-spread-calculator",()=>{const l=num("longyield"),s=num("shortyield");
  if([l,s].some(isNaN))return"Enter both yields (%).";
  const spread=l-s;
  return lines([`<span class="big">Spread: ${fmt(spread,2)} percentage points (${fmt(spread*100,0)} bps)</span>`,
   spread<0?"Negative — the curve is inverted at these maturities.":spread===0?"Flat curve at these maturities.":"Positive — normal upward-sloping curve at these maturities."])});
/* health */
reg("fib-4-index-calculator",()=>{const age=num("age"),ast=num("ast"),alt=num("alt"),plt=num("platelets");
  if(!(age>0&&ast>0&&alt>0&&plt>0))return"Enter age, AST, ALT and platelet count.";
  const fib=age*ast/(plt*Math.sqrt(alt));
  const band=fib<1.3?"low probability of advanced fibrosis":fib<=2.67?"indeterminate — further testing often used":"high probability of advanced fibrosis";
  return lines([`<span class="big">FIB-4: ${fmt(fib,2)} — ${band}</span>`,
   `Cut-offs are less reliable under 35 and over 65. Estimate only — not a diagnosis; discuss with a clinician.`])});
reg("apri-score-calculator",()=>{const ast=num("ast"),uln=num("astuln")||40,plt=num("platelets");
  if(!(ast>0&&uln>0&&plt>0))return"Enter AST, its upper limit of normal and platelet count.";
  const apri=(ast/uln)/plt*100;
  const band=apri<0.5?"low likelihood of significant fibrosis":apri>1.5?"higher likelihood of significant fibrosis/cirrhosis range":"indeterminate range";
  return lines([`<span class="big">APRI: ${fmt(apri,2)} — ${band}</span>`,
   `Estimate only — not a diagnosis; imaging/elastography and clinical context matter.`])});
reg("free-water-deficit-calculator",()=>{const w=num("weight"),na=num("sodium"),target=num("target")||140,f=Number(val("sex"));
  if(!(w>0&&na>0&&target>0))return"Enter weight, current sodium and target sodium.";
  const deficit=f*w*(na/target-1);
  return lines([`<span class="big">Free water deficit: ${fmt(deficit,2)} L</span>`,
   deficit<=0?"No deficit by this formula (sodium at/below target).":"Total body water used: "+fmt(f*w,1)+" L.",
   `Estimate only — not medical advice. Sodium correction rate limits and fluid choice are clinical decisions.`])});
reg("sodium-deficit-calculator",()=>{const w=num("weight"),na=num("sodium"),target=num("target")||135,f=Number(val("sex"));
  if(!(w>0&&na>0&&target>0))return"Enter weight, current sodium and target sodium.";
  const deficit=f*w*(target-na);
  return lines([`<span class="big">Sodium deficit: ${fmt(deficit,0)} mmol</span>`,
   `Total body water used: ${fmt(f*w,1)} L.`,
   `Estimate only — not medical advice. Correcting sodium too fast is dangerous; rate limits are a clinical decision.`])});
reg("ttkg-calculator",()=>{const uk=num("urinek"),sk=num("serumk"),uo=num("urineosm"),so=num("serumosm");
  if(!(uk>=0&&sk>0&&uo>0&&so>0))return"Enter urine/serum potassium and osmolality.";
  const ttkg=(uk/sk)/(uo/so);
  return lines([`<span class="big">TTKG: ${fmt(ttkg,2)}</span>`,
   uo<=so?"Caution: urine osmolality is not above serum, so TTKG is not interpretable in the usual way.":
   "In hyperkalemia a TTKG above ~7 suggests an appropriate aldosterone response; low values suggest hypoaldosteronism/resistance. Estimate only — not a diagnosis."])});
reg("pf-ratio-calculator",()=>{const pao2=num("pao2"),fio2=num("fio2");
  if(!(pao2>0&&fio2>0&&fio2<=100))return"Enter PaO2 (mmHg) and FiO2 (%).";
  const pf=pao2/(fio2/100);
  const band=pf>300?"above ARDS range":pf>200?"mild ARDS range (Berlin)":pf>100?"moderate ARDS range (Berlin)":"severe ARDS range (Berlin)";
  return lines([`<span class="big">P/F ratio: ${fmt(pf,0)} mmHg — ${band}</span>`,
   `Berlin categories also require PEEP ≥5 and clinical/imaging criteria. Estimate only — not a diagnosis.`])});
reg("minute-ventilation-calculator",()=>{const vt=num("tidal"),rr=num("rate");
  if(!(vt>0&&rr>0))return"Enter tidal volume (mL) and respiratory rate.";
  return lines([`<span class="big">Minute ventilation: ${fmt(vt*rr/1000,2)} L/min</span>`,
   `${fmt(vt,0)} mL × ${fmt(rr,0)} breaths/min. Typical resting adult values are roughly 5–8 L/min. Estimate only — not medical advice.`])});
reg("tidal-volume-calculator",()=>{const h=num("height");
  if(!(h>0))return"Enter height (cm).";
  const inches=h/2.54,ibw=(val("sex")==="male"?50:45.5)+2.3*(inches-60);
  if(!(ibw>0))return"Height is too low for the Devine predicted-body-weight formula.";
  return lines([`<span class="big">Predicted body weight: ${fmt(ibw,1)} kg</span>`,
   `Tidal volume at 6 mL/kg: ${fmt(ibw*6,0)} mL · lung-protective range 4–8 mL/kg: ${fmt(ibw*4,0)}–${fmt(ibw*8,0)} mL.`,
   `Estimate only — ventilator settings are a clinical decision.`])});
reg("driving-pressure-calculator",()=>{const plat=num("plateau"),peep=num("peep"),vt=num("tidal");
  if([plat,peep].some(isNaN)||!(vt>0))return"Enter plateau pressure, PEEP and tidal volume.";
  const dp=plat-peep;
  if(!(dp>0))return"Plateau pressure must be above PEEP for a positive driving pressure.";
  return lines([`<span class="big">Driving pressure: ${fmt(dp,1)} cmH2O</span>`,
   `Static compliance: ${fmt(vt/dp,1)} mL/cmH2O. Driving pressures above ~15 cmH2O are associated with worse outcomes in ARDS studies. Estimate only — not medical advice.`])});
reg("mentzer-index-calculator",()=>{const mcv=num("mcv"),rbc=num("rbc");
  if(!(mcv>0&&rbc>0))return"Enter MCV (fL) and RBC count.";
  const mi=mcv/rbc;
  return lines([`<span class="big">Mentzer index: ${fmt(mi,1)}</span>`,
   mi<13?"Below 13 — more suggestive of thalassemia trait.":"Above 13 — more suggestive of iron deficiency.",
   `A screening clue only, not a diagnosis — iron studies and haemoglobin analysis decide.`])});
reg("prognostic-nutritional-index-calculator",()=>{const alb=num("albumin"),lym=num("lymphocytes");
  if(!(alb>0&&lym>=0))return"Enter serum albumin (g/dL) and lymphocyte count (/mm³).";
  const pni=10*alb+0.005*lym;
  const band=pni>45?"normal range":pni>=40?"mild malnutrition risk range":"higher malnutrition risk range";
  return lines([`<span class="big">PNI: ${fmt(pni,1)} — ${band}</span>`,
   `Onodera index. Estimate only — not a diagnosis; interpret with clinical context.`])});
reg("stop-bang-score-calculator",()=>{const ids=["snoring","tired","observed","pressure","bmi","age","neck","gender"];
  const score=ids.reduce((s,id)=>s+Number(val(id)||0),0);
  const band=score<=2?"low risk":score<=4?"intermediate risk":"high risk";
  return lines([`<span class="big">STOP-BANG score: ${score} / 8 — ${band} of obstructive sleep apnea</span>`,
   `Screening only — not a diagnosis. Intermediate/high scores are usually followed by a sleep study.`])});
reg("audit-c-score-calculator",()=>{const score=Number(val("frequency"))+Number(val("amount"))+Number(val("binge"));
  return lines([`<span class="big">AUDIT-C score: ${score} / 12</span>`,
   `Common positive-screen thresholds: ≥4 for men, ≥3 for women. Screening only — not a diagnosis; consider discussing drinking with a clinician.`])});
reg("hepatic-steatosis-index-calculator",()=>{const alt=num("alt"),ast=num("ast"),bmi=num("bmi");
  if(!(alt>0&&ast>0&&bmi>0))return"Enter ALT, AST and BMI.";
  const hsi=8*(alt/ast)+bmi+(val("sex")==="female"?2:0)+(val("diabetes")==="yes"?2:0);
  const band=hsi<30?"fatty liver unlikely (rule-out range)":hsi>36?"fatty liver likely (rule-in range)":"indeterminate range";
  return lines([`<span class="big">HSI: ${fmt(hsi,1)} — ${band}</span>`,
   `Estimate only — not a diagnosis; ultrasound/elastography and clinical context matter.`])});
/* home / DIY */
reg("radiator-btu-calculator",()=>{const l=num("length"),w=num("width"),h=num("height")||2.4,f=Number(val("insulation"));
  if(!(l>0&&w>0&&h>0))return"Enter room length, width and ceiling height (m).";
  const watts=l*w*h*f;
  return lines([`<span class="big">Radiator size: about ${fmt(watts*3.412,0)} BTU/hr (${fmt(watts,0)} W)</span>`,
   `Room volume ${fmt(l*w*h,1)} m³ at ${f} W/m³. Large windows, outside walls and desired temperature shift this — rough estimate; heating design should be checked by a professional.`])});
reg("soakaway-calculator",()=>{const area=num("area"),rain=num("rainfall")||50,voidr=num("void")||95;
  if(!(area>0&&rain>0&&voidr>0&&voidr<=100))return"Enter drained area, design rainfall and void ratio.";
  const storage=area*rain/1000,crateVol=storage/(voidr/100);
  return lines([`<span class="big">Storage needed: ${fmt(storage,2)} m³ of water</span>`,
   `Crate volume at ${fmt(voidr,0)}% void ratio: ${fmt(crateVol,2)} m³ — about ${fmt(Math.ceil(crateVol/0.2),0)} standard 0.2 m³ crates.`,
   `Rough estimate — follow local building regulations, separation distances and percolation test results.`])});
reg("reverberation-time-calculator",()=>{const v=num("volume"),a=num("absorption");
  if(!(v>0&&a>0))return"Enter room volume (m³) and total absorption (m² Sabine).";
  const rt=0.161*v/a;
  const band=rt<0.5?"quite dead/dry":rt<=1?"typical living-room range":rt<=2?"live/reverberant":"very reverberant, like a hall";
  return lines([`<span class="big">RT60: ${fmt(rt,2)} seconds — ${band}</span>`,
   `Sabine formula. Speech rooms often target 0.4–0.8 s; add soft furnishings/panels to reduce RT60.`])});
reg("coving-calculator",()=>{const per=num("perimeter"),piece=num("piece")||2,waste=num("wastage")||0;
  if(!(per>0&&piece>0))return"Enter room perimeter and coving piece length (m).";
  const needed=per*(1+waste/100),pieces=Math.ceil(needed/piece);
  return lines([`<span class="big">Coving pieces needed: ${pieces}</span>`,
   `${fmt(per,1)} m perimeter + ${fmt(waste,0)}% wastage = ${fmt(needed,1)} m, in ${fmt(piece,1)} m lengths. Mitre cuts at corners use extra — round up if many corners.`])});
reg("stair-carpet-calculator",()=>{const steps=num("steps"),tread=num("tread")||25,riser=num("riser")||19,width=num("width")||90;
  if(!(steps>0&&tread>0&&riser>0&&width>0))return"Enter steps, tread, riser and stair width.";
  const length=steps*(tread+riser)/100,area=length*width/100;
  return lines([`<span class="big">Carpet length: about ${fmt(length*1.1,2)} m (incl. 10% allowance)</span>`,
   `Net run ${fmt(length,2)} m × ${fmt(width,0)} cm wide = ${fmt(area,2)} m². Pattern matching and landings need extra — measure before ordering.`])});
reg("block-paving-calculator",()=>{const area=num("area"),l=num("length")||20,w=num("width")||10,waste=num("wastage")||0;
  if(!(area>0&&l>0&&w>0))return"Enter area to pave and block size (cm).";
  const perM2=10000/(l*w),blocks=Math.ceil(area*perM2*(1+waste/100));
  return lines([`<span class="big">Paving blocks needed: ${fmt(blocks,0)}</span>`,
   `${fmt(perM2,1)} blocks per m² for ${fmt(l,0)}×${fmt(w,0)} cm blocks, ${fmt(area,1)} m² plus ${fmt(waste,0)}% wastage. Edge cuts are the usual reason for the allowance.`])});
reg("patio-slab-calculator",()=>{const area=num("area"),l=num("length")||60,w=num("width")||60,gap=num("gap")||0,waste=num("wastage")||0;
  if(!(area>0&&l>0&&w>0))return"Enter patio area and slab size (cm).";
  const eff=(l+gap/10)*(w+gap/10)/10000,slabs=Math.ceil(area/eff*(1+waste/100));
  return lines([`<span class="big">Patio slabs needed: ${fmt(slabs,0)}</span>`,
   `Each ${fmt(l,0)}×${fmt(w,0)} cm slab covers about ${fmt(eff,3)} m² including a ${fmt(gap,0)} mm joint; ${fmt(waste,0)}% wastage included.`])});
reg("seed-spacing-calculator",()=>{const l=num("length"),w=num("width"),spacing=num("spacing"),row=num("rowspacing");
  if(!(l>0&&w>0&&spacing>0&&row>0))return"Enter bed size (m) and plant/row spacing (cm).";
  const perRow=Math.max(1,Math.floor(l*100/spacing)),rows=Math.max(1,Math.floor(w*100/row));
  return lines([`<span class="big">Plants that fit: ${fmt(perRow*rows,0)} (${rows} rows × ${perRow} per row)</span>`,
   `Grid layout in a ${fmt(l,1)}×${fmt(w,1)} m bed at ${fmt(spacing,0)} cm in-row and ${fmt(row,0)} cm between rows. Edge margins reduce this slightly in practice.`])});
reg("wood-stove-btu-calculator",()=>{const v=num("volume"),per=Number(val("insulation"));
  if(!(v>0))return"Enter room volume (m³).";
  const kw=v/per;
  return lines([`<span class="big">Stove output: about ${fmt(kw,1)} kW (${fmt(kw*3412,0)} BTU/hr)</span>`,
   `Rule of thumb at 1 kW per ${per} m³. Oversized stoves slumber and tar flues — sizing should be checked by an installer.`])});
reg("pool-heater-btu-calculator",()=>{const v=num("volume"),rise=num("rise"),hours=num("hours");
  if(!(v>0&&rise>0&&hours>0))return"Enter pool volume (m³), temperature rise and heating time.";
  const kw=v*1000*4.186*rise/(3600*hours);
  return lines([`<span class="big">Heater power: about ${fmt(kw,1)} kW (${fmt(kw*3412,0)} BTU/hr)</span>`,
   `Energy needed: ${fmt(kw*hours,0)} kWh, ignoring surface/evaporation losses — real heaters need headroom, and a pool cover cuts losses a lot.`])});
reg("compost-bin-volume-calculator",()=>{const l=num("length"),w=num("width"),h=num("height"),fill=num("fill");
  if(!(l>0&&w>0&&h>0))return"Enter bin length, width and height (m).";
  const vol=l*w*h,fillPct=isNaN(fill)?100:Math.min(100,Math.max(0,fill));
  return lines([`<span class="big">Bin volume: ${fmt(vol,2)} m³ (${fmt(vol*1000,0)} litres)</span>`,
   `At ${fmt(fillPct,0)}% full that is about ${fmt(vol*1000*fillPct/100,0)} litres of material. Hot composting usually needs at least about 1 m³.`])});
reg("hot-tub-chemical-calculator",()=>{const v=num("volume"),cur=num("current")||0,target=num("target"),strength=num("strength")||56;
  if(!(v>0&&target>=0&&strength>0&&strength<=100))return"Enter water volume, current/target chlorine and product strength.";
  const need=Math.max(0,target-cur),pureG=need*v/1000,productG=pureG/(strength/100);
  return lines([`<span class="big">Chlorine product dose: about ${fmt(productG,1)} g</span>`,
   `Raises free chlorine by ${fmt(need,1)} ppm in ${fmt(v,0)} litres at ${fmt(strength,0)}% available chlorine. Always follow the product label, dose with jets running, and re-test before bathing.`])});
reg("aquarium-stocking-calculator",()=>{const v=num("volume"),fish=num("fishlength");
  if(!(v>0&&fish>=0))return"Enter tank volume (litres) and total adult fish length (cm).";
  const pct=fish/v*100;
  return lines([`<span class="big">Stocking level: about ${fmt(pct,0)}% of the 1 cm-per-litre rule</span>`,
   pct<=100?"Within that traditional rule of thumb.":"Over that traditional rule of thumb — consider fewer/smaller fish or a bigger tank.",
   `Very approximate: species behaviour, body mass, filtration and water changes matter far more than length alone.`])});
reg("goat-feed-calculator",()=>{const w=num("weight"),pct=Number(val("stage")),count=num("count")||1;
  if(!(w>0&&count>0))return"Enter goat weight (kg) and number of goats.";
  const dm=w*pct/100;
  return lines([`<span class="big">Dry matter per goat: about ${fmt(dm,2)} kg/day</span>`,
   `For ${fmt(count,0)} goat(s): ${fmt(dm*count,1)} kg/day, about ${fmt(dm*count*30,0)} kg/month of dry matter (hay is roughly 85–90% dry matter).`,
   `Rough guide — adjust for forage quality, body condition and production; ask a vet for ration advice.`])});
/* education */
reg("degree-progress-calculator",()=>{const earned=num("earned"),total=num("total"),per=num("perterm");
  if(!(total>0)||isNaN(earned)||earned<0)return"Enter credits earned and total credits required.";
  const remaining=Math.max(0,total-earned);
  return lines([`<span class="big">${fmt(Math.min(100,earned/total*100),1)}% complete — ${fmt(remaining,0)} credits remaining</span>`,
   per>0?`At ${fmt(per,0)} credits per term: about ${fmt(Math.ceil(remaining/per),0)} term(s) to go.`:"Enter credits per term to estimate terms remaining."])});
reg("tuition-cost-calculator",()=>{const per=num("percredit"),credits=num("credits"),fees=num("fees")||0,years=num("years")||4,inc=num("increase")||0;
  if(!(per>0&&credits>0&&years>0))return"Enter cost per credit, total credits and years.";
  let totalCost=0;const perYear=credits/years;
  for(let i=0;i<years;i++)totalCost+=(per*perYear+fees)*Math.pow(1+inc/100,i);
  return lines([`<span class="big">Estimated total tuition + fees: ${money(totalCost)}</span>`,
   `${fmt(credits,0)} credits over ${fmt(years,0)} years at ${money(per)}/credit${inc?`, rising ${fmt(inc,1)}%/year`:""}. Excludes housing, books and living costs.`])});
reg("pomodoro-planner",()=>{const hours=num("hours"),focus=num("focus")||25,brk=num("break")||5,long=num("longbreak")||15;
  if(!(hours>0&&focus>0))return"Enter time available (hours) and focus length.";
  let remaining=hours*60,sessions=0,focusTotal=0;
  while(remaining>=focus){sessions++;focusTotal+=focus;remaining-=focus;
    const rest=sessions%4===0?long:brk;
    if(remaining>=rest)remaining-=rest;else break}
  return lines([`<span class="big">${sessions} Pomodoro session(s) fit in ${fmt(hours,1)} hours</span>`,
   `Focused time: ${fmt(focusTotal,0)} minutes (${fmt(focusTotal/60,1)} hours), with ${fmt(brk,0)}-minute breaks and a ${fmt(long,0)}-minute break every 4 sessions.`])});
reg("exam-study-plan-generator",()=>{const topics=num("topics"),days=num("days"),hours=num("hours");
  if(!(topics>0&&days>0&&hours>0))return"Enter number of topics, days until exam and study hours per day.";
  const totalMin=days*hours*60,perTopic=totalMin/topics,perDay=hours*60/topics;
  return lines([`<span class="big">${fmt(perDay,0)} minutes per topic per day</span>`,
   `Total revision: ${fmt(totalMin/60,1)} hours over ${fmt(days,0)} days — ${fmt(perTopic,0)} minutes per topic overall. Rotate topics and test yourself; spaced practice beats re-reading.`])});
reg("grade-curve-calculator",()=>{const scores=b15nums(T()),target=num("target");
  if(scores.length<2||isNaN(target))return"Enter at least two scores and a target class mean.";
  const mean=scores.reduce((s,v)=>s+v,0)/scores.length,shift=target-mean;
  const curved=scores.map(s=>Math.min(100,Math.max(0,s+shift)));
  const newMean=curved.reduce((s,v)=>s+v,0)/curved.length;
  return outText(curved.map(s=>fmt(s,1)).join("\n"))+
   `\nShifted every score by ${shift>=0?"+":""}${fmt(shift,1)}: mean ${fmt(mean,1)} → ${fmt(newMean,1)} (capped at 100, floored at 0).`});
reg("rubric-score-calculator",()=>{const rows=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!rows.length)return"Enter one criterion per line: name score max weight.";
  let weighted=0,totalWeight=0;const parts=[];
  for(const row of rows){const m=row.match(/^(.*?)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)%?$/);
    if(!m)return`Could not read "${esc(row)}". Use: name score max weight`;
    const score=parseFloat(m[2]),max=parseFloat(m[3]),weight=parseFloat(m[4]);
    if(!(max>0))return`Max score must be above zero in "${esc(row)}".`;
    weighted+=score/max*weight;totalWeight+=weight;
    parts.push(`${m[1].trim()}: ${fmt(score/max*100,1)}% × ${fmt(weight,0)}%`)}
  if(!(totalWeight>0))return"Weights must add up to more than zero.";
  return lines([`<span class="big">Rubric score: ${fmt(weighted/totalWeight*100,1)}%</span>`,
   parts.join(" · ")+(Math.abs(totalWeight-100)>0.05?` (weights sum to ${fmt(totalWeight,0)}%, normalised)`:"")])});
reg("turabian-citation-generator",()=>{const author=val("author").trim(),title=val("title").trim(),
  place=val("place").trim(),publisher=val("publisher").trim(),year=val("year").trim();
  if(!author||!title)return"Enter author (Last, First) and book title.";
  const ref=`${author}. ${title}.${place||publisher||year?` ${place}${place&&publisher?": ":""}${publisher}${year?`, ${year}`:""}.`:""}`;
  return outText(ref)+"\nBasic Turabian bibliography style for a book — italicise the title in your document; editions/translators go after the title."});
reg("bibliography-sorter",()=>{const entries=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(entries.length<2)return"Paste at least two entries, one per line.";
  const key=s=>s.replace(/^(the|a|an)\s+/i,"").toLowerCase();
  const sorted=[...entries].sort((a,b)=>key(a).localeCompare(key(b)));
  return outText(sorted.join("\n"))+`\nSorted ${entries.length} entries alphabetically (ignoring leading The/A/An).`});
/* developer */
function b15json(){try{return JSON.parse(T())}catch(e){return undefined}}
function b15scalar(v){return v===null?"":Array.isArray(v)?v.map(b15scalar).join(", "):String(v)}
reg("json-to-ini-converter",()=>{const data=b15json();
  if(!data||typeof data!=="object"||Array.isArray(data))return"Paste a JSON object.";
  const out=[];
  for(const[k,v]of Object.entries(data))
    if(!v||typeof v!=="object"||Array.isArray(v))out.push(`${k} = ${b15scalar(v)}`);
  for(const[k,v]of Object.entries(data))
    if(v&&typeof v==="object"&&!Array.isArray(v)){out.push("",`[${k}]`);
      for(const[k2,v2]of Object.entries(v))out.push(`${k2} = ${b15scalar(v2)}`)}
  return outText(out.join("\n"))+"\nNested objects became [sections]; arrays are comma-joined."});
reg("json-to-env-converter",()=>{const data=b15json();
  if(!data||typeof data!=="object"||Array.isArray(data))return"Paste a flat JSON object.";
  const linesOut=Object.entries(data).map(([k,v])=>{
    const key=k.replace(/[^A-Za-z0-9]+/g,"_").replace(/([a-z0-9])([A-Z])/g,"$1_$2").toUpperCase();
    const s=b15scalar(v);
    return`${key}=${/[\s#"'\\]/.test(s)?'"'+s.replace(/\\/g,"\\\\").replace(/"/g,'\\"')+'"':s}`});
  return outText(linesOut.join("\n"))+"\nKeys converted to UPPER_SNAKE_CASE. Runs locally — secrets stay in your browser."});
reg("java-properties-to-json-converter",()=>{const text=T();if(!text.trim())return"Paste .properties content.";
  const root={};
  for(const raw of text.split("\n")){const line=raw.trim();
    if(!line||line.startsWith("#")||line.startsWith("!"))continue;
    const m=line.match(/^([^=:]+)[=:](.*)$/);
    if(!m)return`Could not parse line: ${esc(line)}`;
    const parts=m[1].trim().split("."),rawVal=m[2].trim();
    let v=rawVal;
    if(rawVal==="true")v=true;else if(rawVal==="false")v=false;
    else if(/^-?\d+$/.test(rawVal))v=parseInt(rawVal,10);
    else if(/^-?\d*\.\d+$/.test(rawVal))v=parseFloat(rawVal);
    let cur=root;
    parts.forEach((p,i)=>{if(i===parts.length-1)cur[p]=v;
      else{if(typeof cur[p]!=="object"||cur[p]===null)cur[p]={};cur=cur[p]}})}
  return outText(JSON.stringify(root,null,2))+"\nDotted keys became nested objects; numbers/booleans inferred."});
function b15sqlVal(s){s=(s||"").trim();
  if(s==="")return"NULL";
  if(/^-?\d+(\.\d+)?$/.test(s))return s;
  if(/^(true|false)$/i.test(s))return s.toUpperCase();
  return"'"+s.replace(/'/g,"''")+"'"}
reg("csv-to-sql-insert-generator",()=>{const rows=b14csvRows(T());
  if(rows.length<2)return"Paste CSV with a header row and at least one data row.";
  const table=(val("table").trim()||"my_table").replace(/[^A-Za-z0-9_]/g,"_");
  const cols=rows[0].map(h=>h.trim().replace(/[^A-Za-z0-9_]/g,"_"));
  const stmts=rows.slice(1).map(r=>
    `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map((c,i)=>b15sqlVal(r[i])).join(", ")});`);
  return outText(stmts.join("\n"))+`\nGenerated ${stmts.length} INSERT statement(s). Review before running against a real database.`});
reg("csv-to-sql-create-table-generator",()=>{const rows=b14csvRows(T());
  if(rows.length<2)return"Paste CSV with a header row and at least one data row.";
  const table=(val("table").trim()||"my_table").replace(/[^A-Za-z0-9_]/g,"_");
  const cols=rows[0].map((h,i)=>{
    const vals=rows.slice(1).map(r=>(r[i]||"").trim()).filter(Boolean);
    let type="TEXT";
    if(vals.length&&vals.every(v=>/^-?\d+$/.test(v)))type="INTEGER";
    else if(vals.length&&vals.every(v=>/^-?\d+(\.\d+)?$/.test(v)))type="REAL";
    else if(vals.length&&vals.every(v=>/^(true|false)$/i.test(v)))type="BOOLEAN";
    return`  ${h.trim().replace(/[^A-Za-z0-9_]/g,"_")} ${type}`});
  return outText(`CREATE TABLE ${table} (\n${cols.join(",\n")}\n);`)+
   "\nTypes inferred from the sample rows — add primary keys/constraints as needed."});
reg("nginx-config-generator",()=>{const domain=val("domain").trim()||"example.com",
  root=val("root").trim()||"/var/www/html",port=val("port").trim();
  const body=port?`    location / {\n        proxy_pass http://127.0.0.1:${port};\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }`
    :`    root ${root};\n    index index.html;\n\n    location / {\n        try_files $uri $uri/ =404;\n    }`;
  return outText(`server {\n    listen 80;\n    server_name ${domain} www.${domain};\n\n${body}\n}`)+
   "\nBasic block — add HTTPS (e.g. Certbot) and test with nginx -t before reloading."});
reg("ean13-barcode-generator",()=>{let code=val("code").trim().replace(/[\s-]/g,"");
  if(!/^\d{12,13}$/.test(code))return"Enter 12 digits (check digit calculated) or a full 13-digit EAN code.";
  const checkDigit=s=>{let sum=0;for(let i=0;i<12;i++)sum+=Number(s[i])*(i%2===0?1:3);
    return String((10-sum%10)%10)};
  if(code.length===12)code+=checkDigit(code);
  else if(checkDigit(code)!==code[12])return`Check digit mismatch: for ${code.slice(0,12)} the check digit should be ${checkDigit(code)}, not ${code[12]}.`;
  const L=["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
  const G=["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"];
  const R=["1110010","1100110","1101100","1000010","1011100","1001110","1010000","1000100","1001000","1110100"];
  const parity=["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"][Number(code[0])];
  let bits="101";
  for(let i=1;i<=6;i++)bits+=(parity[i-1]==="L"?L:G)[Number(code[i])];
  bits+="01010";
  for(let i=7;i<=12;i++)bits+=R[Number(code[i])];
  bits+="101";
  const module=3,height=90,quiet=10*module,width=bits.length*module+quiet*2;
  let rects="";
  for(let i=0;i<bits.length;i++)if(bits[i]==="1")
    rects+=`<rect x="${quiet+i*module}" y="0" width="${module}" height="${height}"/>`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height+24}" viewBox="0 0 ${width} ${height+24}"><rect width="100%" height="100%" fill="#ffffff"/><g fill="#000000">${rects}</g><text x="${width/2}" y="${height+18}" font-family="monospace" font-size="16" text-anchor="middle">${code}</text></svg>`;
  return outText(svg)+`\nEAN-13 ${code} as SVG (95 modules). Save the output as a .svg file to use it.`});
reg("xml-to-csv-converter",()=>{const text=T().trim();if(!text)return"Paste XML.";
  const inner=text.replace(/<\?xml[^>]*\?>/,"").trim();
  const rootMatch=inner.match(/^<([A-Za-z_][\w.-]*)[^>]*>([\s\S]*)<\/\1>\s*$/);
  if(!rootMatch)return"Could not find a single root element with records inside.";
  const body=rootMatch[2];
  const recordTag=(body.match(/<([A-Za-z_][\w.-]*)[\s>]/)||[])[1];
  if(!recordTag)return"No record elements found inside the root.";
  const records=[...body.matchAll(new RegExp(`<${recordTag}(?:\\s[^>]*)?>([\\s\\S]*?)</${recordTag}>`,"g"))].map(m=>m[1]);
  if(!records.length)return"No records found.";
  const unesc=s=>s.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,"&");
  const parsed=records.map(rec=>{const obj={};
    for(const m of rec.matchAll(/<([A-Za-z_][\w.-]*)[^>]*>([^<]*)<\/\1>/g))obj[m[1]]=unesc(m[2].trim());
    return obj});
  const headers=[...new Set(parsed.flatMap(o=>Object.keys(o)))];
  if(!headers.length)return"Records contain no simple child fields to convert.";
  const csvCell=s=>/[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
  const csv=[headers.join(",")].concat(parsed.map(o=>headers.map(h=>csvCell(o[h]||"")).join(","))).join("\n");
  return outText(csv)+`\nConverted ${parsed.length} <${recordTag}> record(s). Simple flat records only.`});
function b15tomlVal(v){if(typeof v==="string")return JSON.stringify(v);
  if(typeof v==="boolean"||typeof v==="number")return String(v);
  if(Array.isArray(v))return"["+v.map(b15tomlVal).join(", ")+"]";
  return JSON.stringify(String(v))}
function b15toToml(obj,prefix,out){out=out||[];
  for(const[k,v]of Object.entries(obj))
    if(!v||typeof v!=="object"||Array.isArray(v))out.push(`${k} = ${b15tomlVal(v)}`);
  for(const[k,v]of Object.entries(obj))
    if(v&&typeof v==="object"&&!Array.isArray(v)){
      out.push("",`[${prefix?prefix+".":""}${k}]`);b15toToml(v,(prefix?prefix+".":"")+k,out)}
  return out}
reg("yaml-to-toml-converter",()=>{const s=T().trim();if(!s)return"Paste YAML.";
  try{const data=parseYaml(s);
    if(!data||typeof data!=="object"||Array.isArray(data))return"Paste a YAML mapping (key: value pairs).";
    return outText(b15toToml(data,"").join("\n").trim())+"\nSimple YAML converted; arrays of tables are not supported."}
  catch(e){return"Could not parse YAML: "+esc(e.message)}});
function b15parseToml(text){const root={};let current=root;
  const parseVal=s=>{s=s.trim();
    if(/^".*"$/.test(s)||/^'.*'$/.test(s))return s.slice(1,-1);
    if(s==="true")return true;if(s==="false")return false;
    if(/^\[.*\]$/.test(s))return s.slice(1,-1).split(",").map(x=>x.trim()).filter(Boolean).map(parseVal);
    const n=Number(s.replace(/_/g,""));return isNaN(n)?s:n};
  for(const rawLine of text.split("\n")){const line=rawLine.trim();
    if(!line||line.startsWith("#"))continue;
    const sec=line.match(/^\[([^\]]+)\]$/);
    if(sec){current=root;
      sec[1].split(".").forEach(part=>{const k=part.trim();
        if(typeof current[k]!=="object"||current[k]===null)current[k]={};current=current[k]});
      continue}
    const kv=line.match(/^([A-Za-z0-9_-]+)\s*=\s*(.+)$/);
    if(!kv)throw new Error("Could not parse line: "+line);
    current[kv[1]]=parseVal(kv[2].replace(/\s+#.*$/,""))}
  return root}
function b15toYaml(obj,indent){const pad="  ".repeat(indent||0),out=[];
  for(const[k,v]of Object.entries(obj)){
    if(v&&typeof v==="object"&&!Array.isArray(v)){out.push(`${pad}${k}:`);out.push(b15toYaml(v,(indent||0)+1))}
    else if(Array.isArray(v)){out.push(`${pad}${k}:`);
      v.forEach(item=>out.push(`${pad}  - ${typeof item==="object"?JSON.stringify(item):item}`))}
    else out.push(`${pad}${k}: ${v===null?"null":v}`)}
  return out.join("\n")}
reg("toml-to-yaml-converter",()=>{const s=T().trim();if(!s)return"Paste TOML.";
  try{return outText(b15toYaml(b15parseToml(s),0))+"\nSimple TOML subset converted."}
  catch(e){return"Could not parse TOML: "+esc(e.message)+" (simple key = value and [sections] only)"}});
reg("curl-to-php-converter",()=>{const c=b13ParseCurl(T());
  if(!c.url)return"Paste a cURL command with a URL.";
  const linesOut=["<?php","$ch = curl_init();",
    `curl_setopt($ch, CURLOPT_URL, ${JSON.stringify(c.url)});`,
    "curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);",
    `curl_setopt($ch, CURLOPT_CUSTOMREQUEST, ${JSON.stringify(c.method)});`];
  if(Object.keys(c.headers).length)
    linesOut.push("curl_setopt($ch, CURLOPT_HTTPHEADER, [");
  for(const[k,v]of Object.entries(c.headers))linesOut.push(`    ${JSON.stringify(k+": "+v)},`);
  if(Object.keys(c.headers).length)linesOut.push("]);");
  if(c.data!==null)linesOut.push(`curl_setopt($ch, CURLOPT_POSTFIELDS, ${JSON.stringify(c.data)});`);
  linesOut.push("$response = curl_exec($ch);","curl_close($ch);","echo $response;");
  return outText(linesOut.join("\n"))});
reg("curl-to-go-converter",()=>{const c=b13ParseCurl(T());
  if(!c.url)return"Paste a cURL command with a URL.";
  const linesOut=["package main","","import (",'    "fmt"','    "io"','    "net/http"'];
  if(c.data!==null)linesOut.push('    "strings"');
  linesOut.push(")","","func main() {");
  linesOut.push(c.data!==null
    ?`    req, err := http.NewRequest(${JSON.stringify(c.method)}, ${JSON.stringify(c.url)}, strings.NewReader(${JSON.stringify(c.data)}))`
    :`    req, err := http.NewRequest(${JSON.stringify(c.method)}, ${JSON.stringify(c.url)}, nil)`);
  linesOut.push("    if err != nil { panic(err) }");
  for(const[k,v]of Object.entries(c.headers))
    linesOut.push(`    req.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`);
  linesOut.push("    resp, err := http.DefaultClient.Do(req)",
    "    if err != nil { panic(err) }","    defer resp.Body.Close()",
    "    body, _ := io.ReadAll(resp.Body)","    fmt.Println(resp.Status)","    fmt.Println(string(body))","}");
  return outText(linesOut.join("\n"))});
reg("hash-identifier",()=>{const h=val("input").trim();
  if(!h)return"Paste a hash to identify.";
  const guesses=[];
  if(/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(h))guesses.push("bcrypt");
  if(/^\$argon2(id|i|d)\$/.test(h))guesses.push("Argon2");
  if(/^\$1\$/.test(h))guesses.push("MD5-crypt (Unix)");
  if(/^\$5\$/.test(h))guesses.push("SHA-256-crypt (Unix)");
  if(/^\$6\$/.test(h))guesses.push("SHA-512-crypt (Unix)");
  if(/^[a-fA-F0-9]+$/.test(h)){
    const byLen={32:"MD5 (or MD4/NTLM)",40:"SHA-1 (or RIPEMD-160)",56:"SHA-224",64:"SHA-256 (or SHA3-256/BLAKE2s)",
      96:"SHA-384",128:"SHA-512 (or SHA3-512/BLAKE2b)"};
    if(byLen[h.length])guesses.push(byLen[h.length]);
    else guesses.push(`hex string of ${h.length} chars (${h.length*4} bits) — no common hash matches this length`)}
  if(!guesses.length)guesses.push("No common format recognised — it may be salted, encoded, or a custom format");
  return lines([`<span class="big">Likely: ${esc(guesses.join(", "))}</span>`,
   `Length ${h.length} characters. Identification by format is a guess — several algorithms share lengths.`])});
reg("cuid-generator",()=>{const count=Math.min(100,Math.max(1,Math.round(num("count")||5)));
  const block=()=>("0000"+Math.floor(Math.random()*36**4).toString(36)).slice(-4);
  const ids=[];
  for(let i=0;i<count;i++)
    ids.push("c"+Date.now().toString(36)+("0000"+i.toString(36)).slice(-4)+block()+block());
  return outText(ids.join("\n"))+"\nCUID-style IDs generated locally (timestamp + counter + random blocks)."});
reg("kubernetes-yaml-generator",()=>{const name=(val("name").trim()||"my-app").toLowerCase().replace(/[^a-z0-9-]/g,"-"),
  image=val("image").trim()||"nginx:latest",port=Math.round(num("port")||80),replicas=Math.max(1,Math.round(num("replicas")||2));
  const yaml=["apiVersion: apps/v1","kind: Deployment","metadata:",`  name: ${name}`,"spec:",
    `  replicas: ${replicas}`,"  selector:","    matchLabels:",`      app: ${name}`,
    "  template:","    metadata:","      labels:",`        app: ${name}`,"    spec:",
    "      containers:",`        - name: ${name}`,`          image: ${image}`,
    "          ports:",`            - containerPort: ${port}`,"---","apiVersion: v1","kind: Service",
    "metadata:",`  name: ${name}`,"spec:","  selector:",`    app: ${name}`,"  ports:",
    `    - port: ${port}`,`      targetPort: ${port}`].join("\n");
  return outText(yaml)+"\nBasic Deployment + ClusterIP Service — add resources, probes, env and Ingress as needed."});
reg("license-generator",()=>{const type=val("license"),name=val("name").trim()||"[Your Name]",year=val("year").trim()||"2026";
  const texts={
   mit:`MIT License\n\nCopyright (c) ${year} ${name}\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`,
   isc:`ISC License\n\nCopyright (c) ${year} ${name}\n\nPermission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.\n\nTHE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.`,
   bsd:`BSD 3-Clause License\n\nCopyright (c) ${year} ${name}\n\nRedistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:\n\n1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.\n\n2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.\n\n3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.\n\nTHIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`,
   apache:`Copyright ${year} ${name}\n\nLicensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at\n\n    http://www.apache.org/licenses/LICENSE-2.0\n\nUnless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.\n\n[Notice header only — include the full Apache-2.0 license text in your LICENSE file.]`,
   gpl:`Copyright (C) ${year} ${name}\n\nThis program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.\n\nThis program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.\n\nYou should have received a copy of the GNU General Public License along with this program. If not, see <https://www.gnu.org/licenses/>.\n\n[Notice header only — include the full GPL-3.0 license text in your LICENSE file.]`};
  return outText(texts[type]||texts.mit)});
/* text */
reg("playfair-cipher-tool",()=>{const key=(val("key")||"keyword").toUpperCase().replace(/J/g,"I").replace(/[^A-Z]/g,"");
  const square=[];const seen=new Set();
  for(const ch of key+"ABCDEFGHIKLMNOPQRSTUVWXYZ")
    if(!seen.has(ch)){seen.add(ch);square.push(ch)}
  const pos={};square.forEach((ch,i)=>pos[ch]=[Math.floor(i/5),i%5]);
  const mode=val("mode");
  let text=T().toUpperCase().replace(/J/g,"I").replace(/[^A-Z]/g,"");
  if(!text)return"Paste text to "+mode+".";
  if(mode==="encode"){let prepared="";
    for(let i=0;i<text.length;i++){prepared+=text[i];
      if(i+1<text.length&&text[i+1]===text[i])prepared+="X"}
    if(prepared.length%2)prepared+="X";text=prepared}
  else if(text.length%2)return"Ciphertext must have an even number of letters.";
  const shift=mode==="encode"?1:4;let out="";
  for(let i=0;i<text.length;i+=2){const[a,b]=[text[i],text[i+1]];
    const[r1,c1]=pos[a],[r2,c2]=pos[b];
    if(r1===r2)out+=square[r1*5+(c1+shift)%5]+square[r2*5+(c2+shift)%5];
    else if(c1===c2)out+=square[((r1+shift)%5)*5+c1]+square[((r2+shift)%5)*5+c2];
    else out+=square[r1*5+c2]+square[r2*5+c1]}
  return outText(out)+(mode==="decode"?"\nDecoded text may contain filler X letters and I where J was meant.":"")});
reg("remove-diacritics-tool",()=>{const t=T();if(!t)return"Paste text.";
  const out=t.normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/ß/g,"ss").replace(/æ/g,"ae").replace(/Æ/g,"AE").replace(/ø/g,"o").replace(/Ø/g,"O")
    .replace(/đ/g,"d").replace(/Đ/g,"D").replace(/ł/g,"l").replace(/Ł/g,"L");
  return outText(out)});
reg("word-wrap-tool",()=>{const t=T(),width=Math.max(10,Math.round(num("width")||80));
  if(!t.trim())return"Paste text to wrap.";
  const wrapPara=p=>{const words=p.split(/\s+/).filter(Boolean),linesOut=[];let line="";
    for(const w of words){
      if(line&&line.length+1+w.length>width){linesOut.push(line);line=w}
      else line=line?line+" "+w:w;
      while(line.length>width){linesOut.push(line.slice(0,width));line=line.slice(width)}}
    if(line)linesOut.push(line);return linesOut.join("\n")};
  return outText(t.split(/\n\s*\n/).map(wrapPara).join("\n\n"))+
   `\nWrapped to ${width} characters, paragraph breaks kept.`});
reg("quoted-printable-converter",()=>{const t=T();if(!t)return"Paste text.";
  if(val("mode")==="encode"){
    const bytes=new TextEncoder().encode(t);let out="",lineLen=0;
    for(const b of bytes){const ch=String.fromCharCode(b);
      const piece=(b>=33&&b<=60)||(b>=62&&b<=126)?ch:"="+b.toString(16).toUpperCase().padStart(2,"0");
      if(lineLen+piece.length>75){out+="=\n";lineLen=0}
      out+=piece;lineLen+=piece.length}
    return outText(out)+"\nEncoded as UTF-8 quoted-printable with soft line breaks."}
  const cleaned=t.replace(/=\r?\n/g,"");
  const bytes=[];
  for(let i=0;i<cleaned.length;i++){
    if(cleaned[i]==="="&&/^[0-9A-Fa-f]{2}$/.test(cleaned.slice(i+1,i+3))){
      bytes.push(parseInt(cleaned.slice(i+1,i+3),16));i+=2}
    else bytes.push(cleaned.charCodeAt(i)&0xff)}
  return outText(new TextDecoder().decode(new Uint8Array(bytes)))});
reg("isogram-checker",()=>{const t=val("input").toLowerCase().replace(/[^a-z]/g,"");
  if(!t)return"Enter a word or phrase.";
  const counts={};for(const ch of t)counts[ch]=(counts[ch]||0)+1;
  const repeated=Object.entries(counts).filter(([,n])=>n>1).map(([ch])=>ch);
  return lines([`<span class="big">${repeated.length?"Not an isogram":"Yes — an isogram"}</span>`,
   repeated.length?`Repeated letters: ${repeated.join(", ")}.`:`All ${t.length} letters are unique.`])});
reg("anagram-generator",()=>{const word=val("input").trim().toLowerCase().replace(/[^a-z]/g,"");
  if(!word)return"Enter a word.";
  if(word.length>8)return"Please enter up to 8 letters (9+ letters explode past 362,880 permutations).";
  const results=new Set();
  const permute=(prefix,rest)=>{if(!rest){results.add(prefix);return}
    const used=new Set();
    for(let i=0;i<rest.length;i++){if(used.has(rest[i]))continue;used.add(rest[i]);
      permute(prefix+rest[i],rest.slice(0,i)+rest.slice(i+1))}};
  permute("",word);
  const sorted=[...results].sort();
  return outText(sorted.join("\n"))+`\n${fmt(sorted.length,0)} distinct permutation(s) of "${esc(word)}".`});
reg("random-line-picker",()=>{const linesIn=T().split("\n").map(s=>s.trim()).filter(Boolean);
  if(!linesIn.length)return"Paste lines to pick from, one per line.";
  const count=Math.max(1,Math.round(num("count")||1)),unique=val("unique")==="unique";
  if(unique&&count>linesIn.length)return`Only ${linesIn.length} lines available — reduce the pick count or allow repeats.`;
  const pool=[...linesIn],picks=[];
  for(let i=0;i<count;i++){const idx=Math.floor(Math.random()*pool.length);
    picks.push(pool[idx]);if(unique)pool.splice(idx,1)}
  return outText(picks.join("\n"))+`\nPicked ${count} of ${linesIn.length} line(s) at random.`});
reg("sort-paragraphs-tool",()=>{const paras=T().split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);
  if(paras.length<2)return"Paste at least two paragraphs separated by a blank line.";
  const mode=val("mode");
  const sorted=[...paras].sort((a,b)=>mode==="alpha"?a.localeCompare(b)
    :mode==="short"?a.length-b.length:b.length-a.length);
  return outText(sorted.join("\n\n"))+`\nSorted ${paras.length} paragraphs.`});
reg("unwrap-text-tool",()=>{const t=T();if(!t.trim())return"Paste hard-wrapped text.";
  const out=t.split(/\n\s*\n/).map(p=>p.split("\n").map(s=>s.trim()).filter(Boolean).join(" ")).join("\n\n");
  return outText(out)+"\nLine breaks inside paragraphs removed; paragraph breaks kept."});
reg("ap-title-case-converter",()=>{const t=T();if(!t.trim())return"Paste a headline.";
  const small=new Set(["a","an","the","and","but","or","nor","for","so","yet","at","by","in","of","off","on","per","to","up","via","as","en","if"]);
  const cap=w=>w? w.charAt(0).toUpperCase()+w.slice(1).toLowerCase():w;
  const convertLine=line=>{const words=line.split(/(\s+)/);let wordIdx=-1;
    const wordPositions=words.map((w,i)=>/\S/.test(w)?i:-1).filter(i=>i>=0);
    return words.map((w,i)=>{if(!/\S/.test(w))return w;wordIdx++;
      const isFirst=i===wordPositions[0],isLast=i===wordPositions[wordPositions.length-1];
      const bare=w.toLowerCase().replace(/[^a-z']/g,"");
      if(!isFirst&&!isLast&&small.has(bare)&&w.replace(/[^A-Za-z]/g,"").length<4)
        return w.toLowerCase();
      return w.split("-").map(cap).join("-")}).join("")};
  return outText(t.split("\n").map(convertLine).join("\n"))+
   "\nAP style: short articles/prepositions/conjunctions stay lowercase unless first or last."});
/* image */
IMG["image-channel-swap-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);const d=ctx.getImageData(0,0,c.width,c.height),px=d.data;
  const order={bgr:[2,1,0],grb:[1,0,2],rbg:[0,2,1],gbr:[1,2,0],brg:[2,0,1]}[val("mode")]||[2,1,0];
  for(let i=0;i<px.length;i+=4){const rgb=[px[i],px[i+1],px[i+2]];
    px[i]=rgb[order[0]];px[i+1]=rgb[order[1]];px[i+2]=rgb[order[2]]}
  ctx.putImageData(d,0,0);return`Channels swapped to ${val("mode").toUpperCase()} order.`});
function b15remap(img,c,ctx,mapFn){c.width=img.width;c.height=img.height;
  const off=document.createElement("canvas");off.width=c.width;off.height=c.height;
  const octx=off.getContext("2d");octx.drawImage(img,0,0);
  const src=octx.getImageData(0,0,c.width,c.height),sp=src.data;
  const out=ctx.createImageData(c.width,c.height),op=out.data,W=c.width,H=c.height;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const[sx,sy]=mapFn(x,y,W,H);
    const cx=Math.min(W-1,Math.max(0,Math.round(sx))),cy=Math.min(H-1,Math.max(0,Math.round(sy)));
    const si=(cy*W+cx)*4,oi=(y*W+x)*4;
    op[oi]=sp[si];op[oi+1]=sp[si+1];op[oi+2]=sp[si+2];op[oi+3]=sp[si+3]}
  ctx.putImageData(out,0,0)}
IMG["image-swirl-effect-tool"]=()=>imageTool((img,c,ctx)=>{
  const strength=(num("strength")||180)*Math.PI/180;
  b15remap(img,c,ctx,(x,y,W,H)=>{const cx=W/2,cy=H/2,dx=x-cx,dy=y-cy;
    const r=Math.hypot(dx,dy),maxR=Math.hypot(cx,cy);
    const angle=strength*Math.max(0,1-r/maxR);
    const cos=Math.cos(angle),sin=Math.sin(angle);
    return[cx+dx*cos-dy*sin,cy+dx*sin+dy*cos]});
  return"Swirl effect applied."});
IMG["image-grain-tool"]=()=>imageTool((img,c,ctx)=>{c.width=img.width;c.height=img.height;
  ctx.drawImage(img,0,0);const d=ctx.getImageData(0,0,c.width,c.height),px=d.data;
  const amount=Math.min(100,Math.max(0,num("amount")||25))*2.55;
  for(let i=0;i<px.length;i+=4){const noise=(Math.random()-0.5)*amount;
    px[i]+=noise;px[i+1]+=noise;px[i+2]+=noise}
  ctx.putImageData(d,0,0);return"Film grain added."});
IMG["image-wave-effect-tool"]=()=>imageTool((img,c,ctx)=>{
  const amp=num("amplitude")||12,wavelength=Math.max(10,num("wavelength")||120);
  b15remap(img,c,ctx,(x,y)=>[x+amp*Math.sin(2*Math.PI*y/wavelength),y]);
  return"Wave distortion applied."});
/* number */
reg("dodecahedron-calculator",()=>{const a=num("edge");
  if(!(a>0))return"Enter edge length.";
  const vol=(15+7*Math.sqrt(5))/4*a**3,area=3*Math.sqrt(25+10*Math.sqrt(5))*a*a;
  const R=a/4*(1+Math.sqrt(5))*Math.sqrt(3);
  return lines([`<span class="big">Volume: ${fmt(vol,4)}</span>`,
   `Surface area: ${fmt(area,4)} · Circumscribed sphere radius: ${fmt(R,4)} (12 faces, 20 vertices, 30 edges).`])});
reg("icosahedron-calculator",()=>{const a=num("edge");
  if(!(a>0))return"Enter edge length.";
  const vol=5/12*(3+Math.sqrt(5))*a**3,area=5*Math.sqrt(3)*a*a;
  const R=a/4*Math.sqrt(10+2*Math.sqrt(5));
  return lines([`<span class="big">Volume: ${fmt(vol,4)}</span>`,
   `Surface area: ${fmt(area,4)} · Circumscribed sphere radius: ${fmt(R,4)} (20 faces, 12 vertices, 30 edges).`])});
reg("ellipse-perimeter-calculator",()=>{const a=num("a"),b=num("b");
  if(!(a>0&&b>0))return"Enter semi-major axis a and semi-minor axis b.";
  const h=((a-b)/(a+b))**2;
  const per=Math.PI*(a+b)*(1+3*h/(10+Math.sqrt(4-3*h)));
  return lines([`<span class="big">Perimeter: about ${fmt(per,4)}</span>`,
   `Area: ${fmt(Math.PI*a*b,4)}. Perimeter uses Ramanujan's approximation (no exact elementary formula exists).`])});
reg("line-equation-calculator",()=>{const x1=num("x1"),y1=num("y1"),x2=num("x2"),y2=num("y2");
  if([x1,y1,x2,y2].some(isNaN))return"Enter both points.";
  const dist=Math.hypot(x2-x1,y2-y1),mid=`(${fmt((x1+x2)/2,3)}, ${fmt((y1+y2)/2,3)})`;
  if(x1===x2)return lines([`<span class="big">Vertical line: x = ${fmt(x1,4)}</span>`,
    `Distance between points: ${fmt(dist,4)} · Midpoint: ${mid}.`]);
  const m=(y2-y1)/(x2-x1),b=y1-m*x1;
  return lines([`<span class="big">y = ${fmt(m,4)}x ${b>=0?"+":"−"} ${fmt(Math.abs(b),4)}</span>`,
   `Slope: ${fmt(m,4)} · y-intercept: ${fmt(b,4)} · Distance: ${fmt(dist,4)} · Midpoint: ${mid}.`])});
reg("matrix-determinant-inverse-calculator",()=>{const rows=T().split("\n").filter(l=>l.trim())
    .map(l=>l.split(/[\s,;]+/).filter(Boolean).map(Number));
  const n=rows.length;
  if((n!==2&&n!==3)||rows.some(r=>r.length!==n||r.some(isNaN)))
    return"Enter a 2×2 or 3×3 matrix, one row per line.";
  let det,inv;
  if(n===2){const[[a,b],[c,d]]=rows;det=a*d-b*c;
    if(det===0)return"Determinant is 0 — the matrix is singular and has no inverse.";
    inv=[[d/det,-b/det],[-c/det,a/det]]}
  else{const[[a,b,c],[d,e,f],[g,h,i]]=rows;
    det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
    if(det===0)return"Determinant is 0 — the matrix is singular and has no inverse.";
    const cof=[[e*i-f*h,-(d*i-f*g),d*h-e*g],[-(b*i-c*h),a*i-c*g,-(a*h-b*g)],[b*f-c*e,-(a*f-c*d),a*e-b*d]];
    inv=cof[0].map((_,col)=>cof.map(row=>row[col]/det))}
  return outText(inv.map(r=>r.map(v=>fmt(v,6)).join(" ")).join("\n"))+
   `\nDeterminant: ${fmt(det,6)}. Inverse shown in the output box.`});
function b15betaCf(a,b,x){const MAXIT=200,EPS=3e-12,FPMIN=1e-300;
  let qab=a+b,qap=a+1,qam=a-1,c=1,d=1-qab*x/qap;
  if(Math.abs(d)<FPMIN)d=FPMIN;d=1/d;let h=d;
  for(let m=1;m<=MAXIT;m++){const m2=2*m;
    let aa=m*(b-m)*x/((qam+m2)*(a+m2));
    d=1+aa*d;if(Math.abs(d)<FPMIN)d=FPMIN;
    c=1+aa/c;if(Math.abs(c)<FPMIN)c=FPMIN;d=1/d;h*=d*c;
    aa=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));
    d=1+aa*d;if(Math.abs(d)<FPMIN)d=FPMIN;
    c=1+aa/c;if(Math.abs(c)<FPMIN)c=FPMIN;d=1/d;
    const del=d*c;h*=del;
    if(Math.abs(del-1)<EPS)break}
  return h}
function b15lnGamma(z){const c=[76.18009172947146,-86.50532032941677,24.01409824083091,
    -1.231739572450155,0.001208650973866179,-0.000005395239384953];
  let y=z,tmp=z+5.5;tmp-=(z+0.5)*Math.log(tmp);let ser=1.000000000190015;
  for(let j=0;j<6;j++)ser+=c[j]/++y;
  return -tmp+Math.log(2.5066282746310005*ser/z)}
function b15incompleteBeta(a,b,x){if(x<=0)return 0;if(x>=1)return 1;
  const bt=Math.exp(b15lnGamma(a+b)-b15lnGamma(a)-b15lnGamma(b)
    +a*Math.log(x)+b*Math.log(1-x));
  if(x<(a+1)/(a+b+2))return bt*b15betaCf(a,b,x)/a;
  return 1-bt*b15betaCf(b,a,1-x)/b}
reg("anova-calculator",()=>{const groups=T().split("\n").map(s=>s.trim()).filter(Boolean)
    .map(s=>s.split(/[\s,;]+/).map(Number));
  if(groups.length<2||groups.some(g=>g.length<2||g.some(isNaN)))
    return"Enter at least two groups, one per line, each with at least two values.";
  const k=groups.length,all=groups.flat(),N=all.length;
  const grand=all.reduce((s,v)=>s+v,0)/N;
  let ssb=0,ssw=0;
  for(const g of groups){const mean=g.reduce((s,v)=>s+v,0)/g.length;
    ssb+=g.length*(mean-grand)**2;
    ssw+=g.reduce((s,v)=>s+(v-mean)**2,0)}
  const dfb=k-1,dfw=N-k;
  if(ssw===0)return"Within-group variance is zero — F is undefined/infinite.";
  const F=(ssb/dfb)/(ssw/dfw);
  const p=1-b15incompleteBeta(dfb/2,dfw/2,dfb*F/(dfb*F+dfw));
  return lines([`<span class="big">F(${dfb}, ${dfw}) = ${fmt(F,3)}, p = ${p<0.001?"< 0.001":fmt(p,4)}</span>`,
   p<0.05?"Statistically significant difference between group means at the 5% level.":
   "No significant difference between group means at the 5% level.",
   `SS between ${fmt(ssb,2)}, SS within ${fmt(ssw,2)}. ANOVA assumes roughly normal data with similar variances.`])});
reg("benfords-law-checker",()=>{const vals=b15nums(T()).filter(v=>v!==0);
  if(vals.length<10)return"Enter at least 10 non-zero numbers (more is better — Benford needs a decent sample).";
  const counts=Array(10).fill(0);
  for(const v of vals){const s=String(Math.abs(v)).replace(/[^0-9]/g,"").replace(/^0+/,"");
    if(s)counts[Number(s[0])]++}
  const n=counts.reduce((s,v)=>s+v,0);let chi=0;const rowsOut=[];
  for(let d=1;d<=9;d++){const expected=n*Math.log10(1+1/d);
    chi+=(counts[d]-expected)**2/expected;
    rowsOut.push(`${d}: observed ${counts[d]} (${fmt(counts[d]/n*100,1)}%) vs Benford ${fmt(Math.log10(1+1/d)*100,1)}%`)}
  return lines([`<span class="big">Chi-square: ${fmt(chi,2)} (8 df, 5% critical value 15.51)</span>`,
   chi>15.51?"First digits deviate significantly from Benford's law — worth a closer look, not proof of anything.":
   "First digits are consistent with Benford's law at the 5% level.",
   rowsOut.join(" · ")])});
reg("modular-inverse-crt-calculator",()=>{const a=num("a"),m=num("m"),b=num("b"),n=num("n");
  if(!Number.isInteger(a)||!Number.isInteger(m)||m<=1)return"Enter integer a and modulus m above 1.";
  const egcd=(x,y)=>y===0?[x,1,0]:(()=>{const[g,s,t]=egcd(y,x%y);return[g,t,s-Math.floor(x/y)*t]})();
  const[g,inv]=egcd(((a%m)+m)%m,m);
  if(g!==1)return`No inverse exists: gcd(${a}, ${m}) = ${g}, not 1.`;
  const inverse=((inv%m)+m)%m;
  const out=[`<span class="big">${a}⁻¹ mod ${m} = ${inverse}</span>`,
    `Check: ${a} × ${inverse} mod ${m} = ${((a*inverse)%m+m)%m}.`];
  if(Number.isInteger(b)&&Number.isInteger(n)&&n>1){
    const[g2]=egcd(m,n);
    if(g2!==1)out.push(`CRT skipped: moduli ${m} and ${n} are not coprime.`);
    else{const invM=((egcd(m,n)[1]%n)+n)%n;
      const x=(((a+m*((((b-a)*invM)%n+n)%n))%(m*n))+m*n)%(m*n);
      out.push(`CRT solution: x ≡ ${x} (mod ${m*n}) — check x mod ${m} = ${x%m}, x mod ${n} = ${x%n}.`)}}
  return lines(out)});
reg("continued-fraction-calculator",()=>{const raw=val("input").trim();
  let value;
  if(raw.includes("/")){const[p,q]=raw.split("/").map(Number);
    if(!q||isNaN(p))return"Enter a number or a fraction like 355/113.";value=p/q}
  else{value=parseFloat(raw);if(isNaN(value))return"Enter a number or a fraction like 355/113."}
  const terms=[];let x=value;
  for(let i=0;i<20;i++){const a=Math.floor(x);terms.push(a);
    const frac=x-a;if(frac<1e-10)break;x=1/frac}
  let pPrev=1,pCur=terms[0],qPrev=0,qCur=1;const convergents=[`${pCur}/${qCur}`];
  for(let i=1;i<terms.length;i++){const p=terms[i]*pCur+pPrev,q=terms[i]*qCur+qPrev;
    convergents.push(`${p}/${q}`);pPrev=pCur;pCur=p;qPrev=qCur;qCur=q}
  return lines([`<span class="big">[${terms[0]}; ${terms.slice(1).join(", ")}]</span>`,
   `Convergents: ${convergents.join(", ")}. Value: ${fmt(value,10)}.`])});
reg("egyptian-fraction-calculator",()=>{let numr=Math.round(num("numerator")),den=Math.round(num("denominator"));
  if(!(numr>0&&den>0))return"Enter a positive numerator and denominator.";
  const gcd=(x,y)=>y?gcd(y,x%y):x;
  const g=gcd(numr,den);numr/=g;den/=g;
  if(numr>=den)return"Enter a proper fraction (numerator smaller than denominator) for a unit-fraction expansion.";
  const parts=[];let guard=0;
  while(numr>0&&guard++<25){const unit=Math.ceil(den/numr);parts.push(unit);
    numr=numr*unit-den;den=den*unit;
    const gg=gcd(numr,den);numr/=gg;den/=gg;
    if(den>1e15)break}
  return lines([`<span class="big">${parts.map(u=>"1/"+fmt(u,0)).join(" + ")}</span>`,
   numr>0?"Expansion truncated — greedy denominators grow very fast for some fractions.":
   `${parts.length} unit fraction(s), greedy algorithm (as used in ancient Egyptian mathematics).`])});
reg("kaprekar-routine-calculator",()=>{let n=Math.round(num("value"));
  if(!(n>=1000&&n<=9999))return"Enter a 4-digit number.";
  const digits=String(n).split("");
  if(new Set(digits).size===1)return"All digits equal — the routine collapses to 0. Pick a number with at least two different digits.";
  const steps=[String(n).padStart(4,"0")];let guard=0;
  while(n!==6174&&guard++<20){
    const d=String(n).padStart(4,"0").split("").sort();
    const asc=Number(d.join("")),desc=Number([...d].reverse().join(""));
    n=desc-asc;steps.push(String(n).padStart(4,"0"))}
  return lines([`<span class="big">Reached 6174 in ${steps.length-1} step(s)</span>`,
   steps.join(" → ")+". Kaprekar's constant: every 4-digit number with at least two different digits gets there in at most 7 steps."])});
reg("aliquot-sequence-calculator",()=>{let n=Math.round(num("value"));
  if(!(n>=1)||n>1e12)return"Enter a starting number up to 1 trillion.";
  const properSum=v=>{if(v===1)return 0;let sum=1;
    for(let i=2;i*i<=v;i++)if(v%i===0){sum+=i;if(i*i!==v)sum+=v/i}
    return sum};
  const seq=[n],seen=new Map([[n,0]]);let note="";
  for(let i=0;i<100;i++){const next=properSum(n);
    if(next===0){seq.push(0);note="Terminates at 0.";break}
    if(seen.has(next)){seq.push(next);
      note=next===seq[seq.length-2]?"Perfect number — it maps to itself.":
        `Cycle detected (length ${seq.length-1-seen.get(next)}).`;break}
    if(next>1e15){seq.push(next);note="Stopped — values growing beyond 1 quadrillion.";break}
    seq.push(next);seen.set(next,seq.length-1);n=next}
  if(!note)note="Stopped after 100 terms.";
  return lines([`<span class="big">Aliquot sequence from ${fmt(seq[0],0)}</span>`,
   seq.map(v=>fmt(v,0)).join(" → "),note])});
reg("catalan-number-calculator",()=>{const n=Math.round(num("value"));
  if(!(n>=0)||n>100)return"Enter n between 0 and 100.";
  const catalan=k=>{let result=1n;
    for(let i=0;i<k;i++)result=result*BigInt(2*k-i)/BigInt(i+1);
    return result/BigInt(k+1)};
  const seq=[];for(let i=0;i<=Math.min(n,12);i++)seq.push(catalan(i).toString());
  return lines([`<span class="big">C(${n}) = ${catalan(n).toString()}</span>`,
   `Sequence from C(0): ${seq.join(", ")}${n>12?", …":""}. Counts bracketings, Dyck paths, triangulations and more.`])});
reg("harmonic-number-calculator",()=>{const n=Math.round(num("value"));
  if(!(n>=1)||n>10000000)return"Enter n between 1 and 10,000,000.";
  let sum=0;for(let i=n;i>=1;i--)sum+=1/i;
  const approx=Math.log(n)+0.5772156649+1/(2*n);
  return lines([`<span class="big">H(${fmt(n,0)}) = ${fmt(sum,8)}</span>`,
   `ln(n) + γ approximation: ${fmt(approx,8)} (γ ≈ 0.5772156649, Euler–Mascheroni constant).`])});

/* ---------- batch 16 ---------- */
function b16nums(text){return String(text).split(/[\s,;]+/).map(Number).filter(v=>!isNaN(v))}
function b16pairs(){return T().split("\n").map(s=>s.trim()).filter(Boolean)
  .map(s=>s.split(/[\s,;]+/).map(Number))}
/* finance */
reg("dupont-analysis-calculator",()=>{const m=num("netmargin"),t=num("assetturnover"),e=num("equitymultiplier");
  if([m,t,e].some(isNaN))return"Enter net margin (%), asset turnover and equity multiplier.";
  return lines([`<span class="big">ROE (DuPont): ${fmt(m*t*e,2)}%</span>`,
   `${fmt(m,2)}% margin × ${fmt(t,2)}× asset turnover × ${fmt(e,2)}× equity multiplier. Shows whether ROE comes from profit, efficiency or leverage. Estimate only — not financial advice.`])});
reg("net-debt-calculator",()=>{const d=num("totaldebt"),c=num("cash"),eb=num("ebitda");
  if(isNaN(d)||isNaN(c))return"Enter total debt and cash.";
  const nd=d-c;
  return lines([`<span class="big">Net debt: ${money(nd)}</span>`,
   nd<0?"Negative net debt — cash exceeds debt (net cash position).":"",
   eb>0?`Net debt / EBITDA: ${fmt(nd/eb,2)}×.`:"",
   `Estimate only — definitions of debt vary; not financial advice.`])});
reg("operating-cycle-calculator",()=>{const dio=num("dio"),dso=num("dso");
  if(!(dio>=0&&dso>=0))return"Enter DIO and DSO in days.";
  return lines([`<span class="big">Operating cycle: ${fmt(dio+dso,1)} days</span>`,
   `${fmt(dio,1)} days holding inventory + ${fmt(dso,1)} days collecting receivables. Shorter ties up less cash. Estimate only.`])});
reg("free-cash-flow-margin-calculator",()=>{const f=num("fcf"),r=num("revenue");
  if(isNaN(f)||!(r!==0)||isNaN(r))return"Enter free cash flow and revenue.";
  return lines([`<span class="big">FCF margin: ${fmt(f/r*100,2)}%</span>`,
   `${money(f)} of free cash flow on ${money(r)} revenue. Estimate only — not financial advice.`])});
reg("capex-to-sales-ratio-calculator",()=>{const c=num("capex"),s=num("sales");
  if(isNaN(c)||!(s!==0)||isNaN(s))return"Enter CapEx and sales revenue.";
  return lines([`<span class="big">CapEx / sales: ${fmt(c/s*100,2)}%</span>`,
   `Capital intensity: ${money(c)} invested per ${money(s)} of sales. Estimate only — not financial advice.`])});
reg("dividend-yield-on-cost-calculator",()=>{const d=num("dividend"),c=num("cost");
  if(!(d>=0&&c>0))return"Enter annual dividend per share and your purchase price.";
  return lines([`<span class="big">Yield on cost: ${fmt(d/c*100,2)}%</span>`,
   `${money(d)} annual dividend on a ${money(c)} purchase price. Dividends can be cut; estimate only — not financial advice.`])});
reg("stock-total-return-calculator",()=>{const buy=num("buy"),sell=num("sell"),div=num("dividends")||0,y=num("years");
  if(!(buy>0)||isNaN(sell))return"Enter buy and current/sell price per share.";
  const total=(sell-buy+div)/buy*100;
  return lines([`<span class="big">Total return: ${fmt(total,2)}%</span>`,
   `Price return ${fmt((sell-buy)/buy*100,2)}% + dividends ${fmt(div/buy*100,2)}%.`,
   y>0?`Annualised over ${fmt(y,2)} years: ${fmt((Math.pow(1+total/100,1/y)-1)*100,2)}%/year.`:"",
   `Before tax and fees. Estimate only — not financial advice.`])});
reg("zero-coupon-bond-price-calculator",()=>{const face=num("face"),y=num("yield")/100,years=num("years"),f=Number(val("freq"))||2;
  if(!(face>0&&years>0)||isNaN(y))return"Enter face value, yield and years to maturity.";
  const price=face/Math.pow(1+y/f,f*years);
  return lines([`<span class="big">Price: ${money(price)}</span>`,
   `Discount to face value: ${money(face-price)} (${fmt((face-price)/face*100,2)}%). Estimate only — not financial advice.`])});
reg("treasury-bill-calculator",()=>{const face=num("face"),d=num("discountrate")/100,days=num("days");
  if(!(face>0&&days>0)||isNaN(d))return"Enter face value, discount rate and days to maturity.";
  const price=face*(1-d*days/360),discount=face-price;
  const invRate=discount/price*365/days*100;
  return lines([`<span class="big">Purchase price: ${money(price)}</span>`,
   `Discount earned: ${money(discount)} · Investment (coupon-equivalent) rate: about ${fmt(invRate,3)}%.`,
   `T-bill discount uses a 360-day year. Estimate only — not financial advice.`])});
reg("loan-apr-calculator",()=>{const p=num("principal"),r=num("rate"),y=num("years"),fees=num("fees")||0;
  if(!(p>0&&y>0)||isNaN(r)||fees<0||fees>=p)return"Enter loan amount, nominal rate, years and fees below the loan amount.";
  const n=Math.round(y*12),pay=emi(p,r,y),net=p-fees;
  let lo=0,hi=10;
  for(let i=0;i<100;i++){const mid=(lo+hi)/2;
    const pv=mid===0?pay*n:pay*(1-Math.pow(1+mid,-n))/mid;
    if(pv>net)lo=mid;else hi=mid}
  const apr=((lo+hi)/2)*12*100;
  return lines([`<span class="big">Estimated APR: ${fmt(apr,3)}%</span>`,
   `Monthly payment ${money(pay)} on ${money(p)} with ${money(fees)} upfront fees (you effectively receive ${money(net)}).`,
   `Estimate only — the lender's APR disclosure, which may include other charges, governs.`])});
reg("tax-equivalent-yield-calculator",()=>{const ex=num("exempt"),t=num("taxrate");
  if(isNaN(ex)||!(t>=0&&t<100))return"Enter tax-exempt yield and marginal tax rate (under 100%).";
  return lines([`<span class="big">Tax-equivalent yield: ${fmt(ex/(1-t/100),3)}%</span>`,
   `A taxable bond must yield this much to match ${fmt(ex,2)}% tax-exempt at a ${fmt(t,1)}% marginal rate. Estimate only — not tax advice.`])});
reg("jensen-alpha-calculator",()=>{const p=num("portreturn"),rf=num("riskfree"),b=num("beta"),m=num("marketreturn");
  if([p,rf,b,m].some(isNaN))return"Enter portfolio return, risk-free rate, beta and market return.";
  const expected=rf+b*(m-rf),alpha=p-expected;
  return lines([`<span class="big">Jensen's alpha: ${fmt(alpha,2)}%</span>`,
   `CAPM-expected return ${fmt(expected,2)}% vs actual ${fmt(p,2)}%. ${alpha>0?"Positive — beat the risk-adjusted benchmark.":"Negative — lagged the risk-adjusted benchmark."} Estimate only — not financial advice.`])});
reg("beta-calculator",()=>{const cov=num("covariance"),vari=num("variance");
  if(isNaN(cov)||!(vari!==0)||isNaN(vari))return"Enter covariance and market variance (non-zero).";
  const beta=cov/vari;
  return lines([`<span class="big">Beta: ${fmt(beta,3)}</span>`,
   beta>1?"More volatile than the market.":beta>=0?"Less volatile than the market (beta under 1).":"Moves opposite to the market.",
   `Estimate only — beta is backward-looking and unstable; not financial advice.`])});
reg("weighted-portfolio-return-calculator",()=>{const rows=b16pairs().filter(r=>r.length>=2&&!r.some(isNaN));
  if(rows.length<2)return"Enter at least two assets: weight %, expected return % per line.";
  const wsum=rows.reduce((s,r)=>s+r[0],0);
  if(!(wsum>0))return"Weights must sum to more than zero.";
  const ret=rows.reduce((s,r)=>s+r[0]*r[1],0)/wsum;
  return lines([`<span class="big">Expected portfolio return: ${fmt(ret,2)}%</span>`,
   `Weights summed to ${fmt(wsum,1)}%${Math.abs(wsum-100)>0.01?" (normalised to 100%)":""}. Expected returns are guesses — estimate only, not financial advice.`])});
reg("growing-perpetuity-calculator",()=>{const p=num("payment"),r=num("discountrate"),g=num("growth");
  if(!(p>0)||isNaN(r)||isNaN(g)||r<=g)return"Enter first payment, discount rate and growth rate (discount must exceed growth).";
  return lines([`<span class="big">Present value: ${money(p/((r-g)/100))}</span>`,
   `${money(p)} growing at ${fmt(g,2)}% forever, discounted at ${fmt(r,2)}%. Very sensitive to (r − g). Estimate only — not financial advice.`])});
reg("present-value-growing-annuity-calculator",()=>{const p=num("payment"),r=num("rate")/100,g=num("growth")/100,n=Math.round(num("periods"));
  if(!(p>0&&n>0)||isNaN(r)||isNaN(g))return"Enter first payment, discount rate, growth rate and number of payments.";
  let pv;
  if(Math.abs(r-g)<1e-12)pv=n*p/(1+r);
  else pv=p/(r-g)*(1-Math.pow((1+g)/(1+r),n));
  return lines([`<span class="big">Present value: ${money(pv)}</span>`,
   `${n} payments starting at ${money(p)}, growing ${fmt(g*100,2)}% per period, discounted at ${fmt(r*100,2)}%. Estimate only — not financial advice.`])});
/* health */
const b16disc="Estimate only — not a diagnosis; discuss results with your clinician.";
reg("red-cell-indices-calculator",()=>{const hb=num("hb"),hct=num("hct"),rbc=num("rbc");
  if(!(hb>0&&hct>0&&rbc>0))return"Enter haemoglobin, haematocrit and red-cell count.";
  const mcv=hct*10/rbc,mch=hb*10/rbc,mchc=hb/hct*100;
  return lines([`<span class="big">MCV ${fmt(mcv,1)} fL · MCH ${fmt(mch,1)} pg · MCHC ${fmt(mchc,1)} g/dL</span>`,
   `Typical adult ranges: MCV 80–100 fL, MCH 27–33 pg, MCHC 32–36 g/dL (lab ranges vary). ${b16disc}`])});
reg("total-body-water-watson-calculator",()=>{const sex=val("sex"),age=num("age"),h=num("height"),w=num("weight");
  if(!(age>0&&h>0&&w>0))return"Enter age, height (cm) and weight (kg).";
  const tbw=sex==="male"?2.447-0.09156*age+0.1074*h+0.3362*w:-2.097+0.1069*h+0.2466*w;
  return lines([`<span class="big">Total body water: about ${fmt(tbw,1)} litres</span>`,
   `About ${fmt(tbw/w*100,1)}% of body weight (Watson formula). ${b16disc}`])});
reg("allowable-blood-loss-calculator",()=>{const w=num("weight"),hi=num("initialhct"),ht=num("targethct"),bv=Number(val("bloodvol"))||70;
  if(!(w>0&&hi>0&&ht>0)||ht>=hi)return"Enter weight and initial/target haematocrit (target below initial).";
  const ebv=w*bv,mabl=ebv*(hi-ht)/hi;
  return lines([`<span class="big">Maximum allowable blood loss: about ${fmt(mabl,0)} ml</span>`,
   `Estimated blood volume ${fmt(ebv,0)} ml at ${bv} ml/kg. ${b16disc}`])});
reg("mid-arm-muscle-circumference-calculator",()=>{const muac=num("muac"),tsf=num("skinfold")/10;
  if(!(muac>0&&tsf>=0))return"Enter MUAC (cm) and triceps skinfold (mm).";
  const mamc=muac-Math.PI*tsf;
  if(mamc<=0)return"Skinfold too large for this MUAC — check units (MUAC in cm, skinfold in mm).";
  return lines([`<span class="big">Mid-arm muscle circumference: ${fmt(mamc,1)} cm</span>`,
   `Mid-arm muscle area: about ${fmt(mamc*mamc/(4*Math.PI),1)} cm². ${b16disc}`])});
reg("six-minute-walk-distance-predicted-calculator",()=>{const sex=val("sex"),age=num("age"),h=num("height"),w=num("weight"),actual=num("actual");
  if(!(age>0&&h>0&&w>0))return"Enter age, height (cm) and weight (kg).";
  const pred=sex==="male"?7.57*h-5.02*age-1.76*w-309:2.11*h-2.29*w-5.78*age+667;
  const lower=pred-(sex==="male"?153:139);
  return lines([`<span class="big">Predicted 6MWD: about ${fmt(pred,0)} m</span>`,
   `Lower limit of normal ≈ ${fmt(lower,0)} m (Enright & Sherrill equations, healthy adults).`,
   actual>0?`Your ${fmt(actual,0)} m is ${fmt(actual/pred*100,1)}% of predicted.`:"",
   b16disc])});
reg("corrected-wbc-nrbc-calculator",()=>{const wbc=num("wbc"),nrbc=num("nrbc");
  if(!(wbc>0)||!(nrbc>=0))return"Enter observed WBC and NRBCs per 100 WBCs.";
  const corrected=wbc*100/(100+nrbc);
  return lines([`<span class="big">Corrected WBC: ${fmt(corrected,2)} ×10⁹/L</span>`,
   `Observed ${fmt(wbc,2)} with ${fmt(nrbc,0)} NRBCs per 100 WBCs. ${b16disc}`])});
reg("absolute-differential-count-calculator",()=>{const wbc=num("wbc"),pct=num("percent"),cell=val("cell").trim();
  if(!(wbc>0)||!(pct>=0&&pct<=100))return"Enter total WBC and differential percentage (0–100).";
  return lines([`<span class="big">Absolute ${cell?esc(cell):"count"}: ${fmt(wbc*pct/100,2)} ×10⁹/L</span>`,
   `${fmt(pct,1)}% of WBC ${fmt(wbc,2)} ×10⁹/L (about ${fmt(wbc*pct/100*1000,0)} cells/µL). ${b16disc}`])});
reg("reticulocyte-production-index-calculator",()=>{const retic=num("retic"),hct=num("hct");
  if(!(retic>=0&&hct>0))return"Enter reticulocyte % and haematocrit %.";
  const corrected=retic*hct/45;
  const maturation=hct>=40?1:hct>=30?1.5:hct>=20?2:2.5;
  const rpi=corrected/maturation;
  return lines([`<span class="big">RPI: ${fmt(rpi,2)}</span>`,
   `Corrected reticulocyte count ${fmt(corrected,2)}% ÷ maturation factor ${maturation}. In anaemia, RPI above ~2–3 suggests an adequate marrow response; below 2 suggests underproduction. ${b16disc}`])});
reg("iron-deficit-ganzoni-calculator",()=>{const w=num("weight"),actual=num("actualhb"),target=num("targethb"),stores=num("stores")||0;
  if(!(w>0&&actual>0&&target>actual))return"Enter weight and actual/target haemoglobin (target above actual).";
  const deficit=w*(target-actual)*2.4+stores;
  return lines([`<span class="big">Estimated iron deficit: ${fmt(deficit,0)} mg</span>`,
   `Ganzoni: ${fmt(w,1)} kg × (${fmt(target,1)} − ${fmt(actual,1)} g/dL) × 2.4 + ${fmt(stores,0)} mg stores. ${b16disc}`])});
reg("urine-protein-creatinine-ratio-calculator",()=>{const p=num("protein"),c=num("creatinine");
  if(!(p>=0&&c>0))return"Enter urine protein and creatinine (mg/dL).";
  const ratio=p/c;
  return lines([`<span class="big">UPCR: ${fmt(ratio,3)} g/g (${fmt(ratio*1000,0)} mg/g)</span>`,
   `Roughly estimates ${fmt(ratio,2)} g protein/day. Under ~0.15 g/g is typical; 3.5 g/g or more is nephrotic-range. ${b16disc}`])});
reg("maddrey-discriminant-function-calculator",()=>{const pt=num("pt"),control=num("controlpt"),bili=num("bilirubin");
  if(!(pt>0&&control>0)||!(bili>=0))return"Enter patient/control prothrombin time and bilirubin (mg/dL).";
  const df=4.6*(pt-control)+bili;
  return lines([`<span class="big">Maddrey discriminant function: ${fmt(df,1)}</span>`,
   df>=32?"32 or above is classed as severe alcoholic hepatitis in the original studies.":"Below 32 — below the classic severe threshold.",
   b16disc])});
reg("bisap-score-calculator",()=>{const score=["bun","mental","sirs","age","effusion"]
    .reduce((s,id)=>s+Number(val(id)||0),0);
  const band=score<=2?"lower-risk band in validation studies (mortality rose steeply from 3 upward)":
    "higher-risk band in validation studies";
  return lines([`<span class="big">BISAP score: ${score} / 5</span>`,
   `This is the ${band}. ${b16disc} Severe abdominal pain needs urgent assessment.`])});
function b16screen(count,name,bands){const vals=b16nums(T());
  if(vals.length!==count||vals.some(v=>v<0||v>3||!Number.isInteger(v)))
    return`Enter exactly ${count} whole-number item scores, each 0–3.`;
  const total=vals.reduce((s,v)=>s+v,0);
  const band=bands.find(b=>total<=b[0])[1];
  return lines([`<span class="big">${name} total: ${total} — ${band}</span>`,
   `Screening only — not a diagnosis. If you are struggling, please talk to a clinician or a trusted person; if you might act on thoughts of harming yourself, seek urgent help now.`])}
reg("phq9-score-calculator",()=>b16screen(9,"PHQ-9",
  [[4,"minimal"],[9,"mild"],[14,"moderate"],[19,"moderately severe"],[27,"severe"]]));
reg("gad7-score-calculator",()=>b16screen(7,"GAD-7",
  [[4,"minimal"],[9,"mild"],[14,"moderate"],[21,"severe"]]));
/* home / DIY */
reg("downspout-count-calculator",()=>{const area=num("roofarea"),gutter=num("gutterlength"),cap=num("capacity")||800;
  if(!(area>0)||!(gutter>=0)||!(cap>0))return"Enter roof area (sq ft) and gutter length (ft).";
  const byArea=Math.ceil(area/cap),byLength=gutter>0?Math.ceil(gutter/40):0;
  const count=Math.max(byArea,byLength,1);
  return lines([`<span class="big">Plan for ${count} downspout${count===1?"":"s"}</span>`,
   `By roof area: ${byArea} (1 per ${fmt(cap,0)} sq ft) · by gutter run: ${byLength} (about every 40 ft). Heavy-rainfall regions need more capacity — planning estimate.`])});
reg("wainscoting-panel-calculator",()=>{const len=num("walllength"),pw=num("panelwidth"),waste=num("waste")||0;
  if(!(len>0&&pw>0))return"Enter wall length (ft) and panel width (inches).";
  const panels=Math.ceil(len*12/pw*(1+waste/100));
  return lines([`<span class="big">${panels} panels</span>`,
   `Chair rail: ${fmt(len,1)} ft · baseboard: ${fmt(len,1)} ft (plus returns/corners). Includes ${fmt(waste,0)}% waste. Planning estimate.`])});
reg("subfloor-sheet-calculator",()=>{const l=num("length"),w=num("width"),waste=num("waste")||0;
  if(!(l>0&&w>0))return"Enter room length and width (ft).";
  const sheets=Math.ceil(l*w/32*(1+waste/100));
  return lines([`<span class="big">${sheets} sheets (4×8 ft)</span>`,
   `Floor area ${fmt(l*w,1)} sq ft including ${fmt(waste,0)}% waste. Stagger joints and leave expansion gaps per manufacturer guidance.`])});
reg("flooring-underlayment-calculator",()=>{const area=num("area"),roll=num("rollcoverage"),waste=num("waste")||0;
  if(!(area>0&&roll>0))return"Enter floor area and coverage per roll (sq ft).";
  const rolls=Math.ceil(area*(1+waste/100)/roll);
  return lines([`<span class="big">${rolls} roll${rolls===1?"":"s"} of underlayment</span>`,
   `Covers ${fmt(area,1)} sq ft plus ${fmt(waste,0)}% waste at ${fmt(roll,1)} sq ft/roll. Planning estimate.`])});
reg("shower-pan-slope-calculator",()=>{const dist=num("distance"),slope=num("slope");
  if(!(dist>0)||isNaN(slope))return"Enter drain-to-wall distance (inches) and slope.";
  const drop=dist/12*slope;
  return lines([`<span class="big">Floor drops ${fmt(drop,2)} inches from wall to drain</span>`,
   `At ${fmt(slope,2)} in/ft over ${fmt(dist,1)} inches (${fmt(dist/12,2)} ft). The usual code minimum is ¼ in/ft toward the drain — follow local plumbing code.`])});
reg("water-heater-recovery-time-calculator",()=>{const gal=num("gallons"),rise=num("rise"),input=num("input"),eff=num("efficiency")||80;
  if(!(gal>0&&rise>0&&input>0&&eff>0))return"Enter tank gallons, temperature rise, heater BTU/hour and efficiency.";
  const btu=gal*8.34*rise,hours=btu/(input*eff/100);
  return lines([`<span class="big">Recovery time: about ${fmt(hours,2)} hours (${fmt(hours*60,0)} minutes)</span>`,
   `Heating ${fmt(gal,0)} gallons by ${fmt(rise,0)}°F needs about ${fmt(btu,0)} BTU delivered. Estimate only.`])});
reg("tankless-water-heater-size-calculator",()=>{const gpm=num("gpm"),rise=num("rise"),eff=num("efficiency")||85;
  if(!(gpm>0&&rise>0&&eff>0))return"Enter peak flow (gpm), temperature rise and efficiency.";
  const output=gpm*500*rise,input=output/(eff/100);
  return lines([`<span class="big">About ${fmt(input,0)} BTU/hour input</span>`,
   `Delivers ${fmt(output,0)} BTU/hour to heat ${fmt(gpm,1)} gpm by ${fmt(rise,0)}°F at ${fmt(eff,0)}% efficiency. Estimate only — gas-line sizing needs a professional.`])});
reg("mini-split-btu-calculator",()=>{const area=num("area"),ceiling=num("ceiling")||8,factor=Number(val("insulation"))||25;
  if(!(area>0))return"Enter room area (sq ft).";
  const btu=area*factor*Math.max(ceiling,8)/8;
  return lines([`<span class="big">About ${fmt(btu,0)} BTU/hour (${fmt(btu/12000,2)} tons)</span>`,
   `Rough rule-of-thumb for ${fmt(area,0)} sq ft. Oversizing causes short-cycling — a Manual J load calculation is more accurate.`])});
reg("beam-deflection-calculator",()=>{const spanFt=num("span"),load=num("load"),E=num("modulus"),I=num("inertia");
  if(!(spanFt>0&&load>=0&&E>0&&I>0))return"Enter span, uniform load, E and I.";
  const L=spanFt*12,w=load/12;
  const defl=5*w*Math.pow(L,4)/(384*E*I);
  return lines([`<span class="big">Mid-span deflection: about ${fmt(defl,3)} inches</span>`,
   `Span/deflection ratio L/${defl>0?fmt(L/defl,0):"∞"} (common floor limit L/360 = ${fmt(L/360,3)} in). Simply supported, uniform load. Estimate only — structural design needs a licensed engineer.`])});
reg("deck-joist-count-calculator",()=>{const width=num("width"),len=num("joistlength"),spacing=Number(val("spacing"))||16;
  if(!(width>0&&len>0))return"Enter deck width and joist length (ft).";
  const joists=Math.floor(width*12/spacing)+1;
  return lines([`<span class="big">${joists} joists at ${spacing} in on centre</span>`,
   `Total joist lumber: about ${fmt(joists*len,0)} linear ft (before rim boards/blocking). Planning estimate — follow local building code.`])});
reg("concrete-curb-volume-calculator",()=>{const len=num("length"),w=num("width"),h=num("height");
  if(!(len>0&&w>0&&h>0))return"Enter curb length (ft), width and height (inches).";
  const cuFt=len*(w/12)*(h/12),bags=Math.ceil(cuFt/0.6);
  return lines([`<span class="big">${fmt(cuFt/27,3)} cubic yards (${fmt(cuFt,1)} cu ft)</span>`,
   `About ${bags} × 80 lb bags of premix (0.6 cu ft yield each). Add waste for uneven ground. Planning estimate.`])});
reg("pond-liner-size-calculator",()=>{const l=num("length"),w=num("width"),d=num("depth"),ov=num("overlap")||0;
  if(!(l>0&&w>0&&d>=0))return"Enter pond length, width and depth (ft).";
  const linerL=l+2*d+2*ov,linerW=w+2*d+2*ov;
  return lines([`<span class="big">Liner size: ${fmt(linerL,1)} × ${fmt(linerW,1)} ft</span>`,
   `(${fmt(linerL*linerW,0)} sq ft) for a ${fmt(l,1)}×${fmt(w,1)} ft pond, ${fmt(d,1)} ft deep, with ${fmt(ov,1)} ft overlap each side. Shelves/irregular shapes need extra.`])});
reg("solar-charge-controller-amps-calculator",()=>{const watts=num("watts"),volts=Number(val("voltage"))||12;
  if(!(watts>0))return"Enter total panel wattage.";
  const amps=watts/volts*1.25;
  const sizes=[10,20,30,40,50,60,80,100];
  const pick=sizes.find(s=>s>=amps);
  return lines([`<span class="big">Controller rating: at least ${fmt(amps,1)} A at ${volts} V</span>`,
   pick?`Next common size up: ${pick} A.`:"Above 100 A — split the array or use a higher-voltage bank.",
   `Includes the usual 1.25 safety factor. Estimate only — follow manufacturer guidance.`])});
reg("generator-fuel-runtime-calculator",()=>{const tank=num("tank"),use=num("consumption"),reserve=num("reserve")||0;
  if(!(tank>0&&use>0)||reserve>=tank)return"Enter tank size, consumption (gal/hour) and reserve below tank size.";
  const hours=(tank-reserve)/use;
  return lines([`<span class="big">Runtime: about ${fmt(hours,1)} hours</span>`,
   `About ${fmt(hours/24,2)} days of continuous running on ${fmt(tank-reserve,1)} usable gallons. Estimate only — consumption rises with load; never refuel a hot generator.`])});
/* education */
reg("weighted-gpa-calculator",()=>{const rows=b16pairs().filter(r=>r.length>=2&&!r.some(isNaN));
  if(!rows.length)return"Enter courses: credits, grade points, bonus per line.";
  let credits=0,points=0,unweighted=0;
  for(const r of rows){const c=r[0],gp=r[1],bonus=r[2]||0;
    if(c<=0)continue;credits+=c;points+=c*(gp+bonus);unweighted+=c*gp}
  if(!credits)return"Credits must be above zero.";
  return lines([`<span class="big">Weighted GPA: ${fmt(points/credits,3)}</span>`,
   `Unweighted GPA: ${fmt(unweighted/credits,3)} over ${fmt(credits,1)} credits. Check your school's exact weighting policy.`])});
reg("unweighted-gpa-from-grades-calculator",()=>{const map={"A+":4,"A":4,"A-":3.7,"B+":3.3,"B":3,"B-":2.7,"C+":2.3,"C":2,"C-":1.7,"D+":1.3,"D":1,"D-":0.7,"F":0};
  const grades=T().toUpperCase().split(/[\s,;]+/).filter(Boolean);
  if(!grades.length||grades.some(g=>!(g in map)))
    return"Enter letter grades like A, B+, A-, C (A+ counts as 4.0).";
  const gpa=grades.reduce((s,g)=>s+map[g],0)/grades.length;
  return lines([`<span class="big">Unweighted GPA: ${fmt(gpa,3)}</span>`,
   `From ${grades.length} course${grades.length===1?"":"s"}, equal weight each. Schools vary — check yours.`])});
reg("typing-accuracy-wpm-calculator",()=>{const chars=num("chars"),errors=num("errors")||0,minutes=num("minutes");
  if(!(chars>0&&minutes>0)||errors<0||errors>chars)return"Enter characters typed, errors and time (minutes).";
  const gross=chars/5/minutes,net=Math.max(0,(chars-errors)/5/minutes);
  return lines([`<span class="big">Net speed: ${fmt(net,1)} WPM · Accuracy: ${fmt((chars-errors)/chars*100,1)}%</span>`,
   `Gross speed ${fmt(gross,1)} WPM (5 characters = 1 word, spaces included).`])});
reg("survey-response-rate-calculator",()=>{const invited=num("invited"),responses=num("responses"),target=num("target");
  if(!(invited>0)||!(responses>=0))return"Enter people invited and responses received.";
  const rate=responses/invited*100;
  const needed=target>0?Math.max(0,Math.ceil(invited*target/100)-responses):0;
  return lines([`<span class="big">Response rate: ${fmt(rate,1)}%</span>`,
   `${fmt(responses,0)} of ${fmt(invited,0)} invited.`+
   (target>0?(needed>0?` You need ${fmt(needed,0)} more responses to reach ${fmt(target,1)}%.`:` Target of ${fmt(target,1)}% already met.`):"")])});
reg("likert-scale-calculator",()=>{const vals=b16nums(T());
  if(vals.length<2||vals.some(v=>v<1||v>5))return"Enter at least two responses, each 1–5.";
  const sorted=[...vals].sort((a,b)=>a-b),n=vals.length;
  const mean=vals.reduce((s,v)=>s+v,0)/n;
  const median=n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2;
  const agree=vals.filter(v=>v>=4).length/n*100,disagree=vals.filter(v=>v<=2).length/n*100;
  return lines([`<span class="big">Mean ${fmt(mean,2)} · Median ${fmt(median,1)} (n=${n})</span>`,
   `Agree (4–5): ${fmt(agree,1)}% · Neutral (3): ${fmt(100-agree-disagree,1)}% · Disagree (1–2): ${fmt(disagree,1)}%.`])});
reg("acs-citation-generator",()=>{const authors=val("authors").trim(),title=val("title").trim(),
    journal=val("journal").trim(),year=val("year").trim(),volume=val("volume").trim(),
    pages=val("pages").trim(),doi=val("doi").trim();
  if(!authors||!title||!journal||!year)return"Fill in authors, article title, journal and year.";
  let cite=`${authors} ${title}. ${journal} ${year}`;
  if(volume)cite+=`, ${volume}`;
  if(pages)cite+=`, ${pages}`;
  cite+=".";
  if(doi)cite+=` DOI: ${doi.replace(/^https?:\/\/(dx\.)?doi\.org\//,"")}.`;
  return outText(cite)+"\nACS style: journal abbreviations and author format follow the ACS Style Guide — check yours."});
reg("backpack-weight-percentage-calculator",()=>{const child=num("child"),pack=num("backpack");
  if(!(child>0&&pack>=0))return"Enter child's weight and backpack weight (same unit).";
  const pct=pack/child*100;
  const note=pct<=10?"Within the commonly cited 10% guideline.":
    pct<=15?"Between 10–15% — the upper end of common guidelines; lighten if possible.":
    "Above 15% of body weight — most guidelines say this is too heavy.";
  return lines([`<span class="big">Backpack is ${fmt(pct,1)}% of body weight</span>`,note,
   `General information only — talk to a clinician about back pain.`])});
reg("college-cost-gap-calculator",()=>{const annual=num("annualcost"),grants=num("grants")||0,
    savings=num("savings")||0,years=Math.round(num("years"))||4,inc=num("increase")||0;
  if(!(annual>0&&years>0))return"Enter annual cost and years of study.";
  let totalCost=0,totalGrants=0;
  for(let y=0;y<years;y++){totalCost+=annual*Math.pow(1+inc/100,y);totalGrants+=grants}
  const gap=totalCost-totalGrants-savings;
  return lines([`<span class="big">${gap>0?"Funding gap":"Surplus"}: ${money(Math.abs(gap))}</span>`,
   `Total cost over ${years} years: ${money(totalCost)} (rising ${fmt(inc,1)}%/year) · grants ${money(totalGrants)} · savings ${money(savings)}.`,
   gap>0?`That is about ${money(gap/years)} per year still to find (work, loans, more aid).`:"Costs are covered on these assumptions.",
   `Estimate only — actual aid offers vary.`])});
/* developer / SEO */
function b16obj(){try{const o=JSON.parse(T());return o&&typeof o==="object"&&!Array.isArray(o)?o:null}catch(e){return null}}
function b16camel(s){const parts=String(s).replace(/[^a-zA-Z0-9]+/g," ").trim().split(" ").filter(Boolean);
  if(!parts.length)return"field";
  let name=parts[0].charAt(0).toLowerCase()+parts[0].slice(1)+
    parts.slice(1).map(p=>p.charAt(0).toUpperCase()+p.slice(1)).join("");
  if(/^\d/.test(name))name="f"+name;
  return name}
function b16pascal(s){const c=b16camel(s);return c.charAt(0).toUpperCase()+c.slice(1)}
reg("json-to-java-class-generator",()=>{const o=b16obj();
  if(!o)return"Paste a valid JSON object.";
  const cls=b16pascal(val("classname").trim()||"Root");
  const type=v=>v===null?"Object":Array.isArray(v)?"java.util.List<Object>":
    typeof v==="boolean"?"boolean":typeof v==="number"?(Number.isInteger(v)?"long":"double"):
    typeof v==="object"?"java.util.Map<String, Object>":"String";
  const fields=Object.entries(o).map(([k,v])=>[b16camel(k),type(v)]);
  const out=[`public class ${cls} {`];
  fields.forEach(([n,t])=>out.push(`    private ${t} ${n};`));
  out.push("");
  fields.forEach(([n,t])=>{const cap=b16pascal(n);
    out.push(`    public ${t} get${cap}() { return ${n}; }`);
    out.push(`    public void set${cap}(${t} ${n}) { this.${n} = ${n}; }`)});
  out.push("}");
  return outText(out.join("\n"))+"\nNested objects become Map/List — refine types as needed."});
reg("json-to-dart-class-generator",()=>{const o=b16obj();
  if(!o)return"Paste a valid JSON object.";
  const cls=b16pascal(val("classname").trim()||"Root");
  const type=v=>v===null?"dynamic":Array.isArray(v)?"List<dynamic>":
    typeof v==="boolean"?"bool":typeof v==="number"?(Number.isInteger(v)?"int":"double"):
    typeof v==="object"?"Map<String, dynamic>":"String";
  const fields=Object.entries(o).map(([k,v])=>[b16camel(k),k,type(v)]);
  const out=[`class ${cls} {`];
  fields.forEach(([n,,t])=>out.push(`  final ${t}${t==="dynamic"?"":"?"} ${n};`));
  out.push("",`  ${cls}({${fields.map(([n])=>"this."+n).join(", ")}});`,"",
    `  factory ${cls}.fromJson(Map<String, dynamic> json) => ${cls}(`);
  fields.forEach(([n,k,t])=>out.push(`        ${n}: json[${JSON.stringify(k)}]${t==="double"?"?.toDouble()":""},`));
  out.push("      );","","  Map<String, dynamic> toJson() => {");
  fields.forEach(([n,k])=>out.push(`        ${JSON.stringify(k)}: ${n},`));
  out.push("      };","}");
  return outText(out.join("\n"))+"\nNested objects become Map/List — refine types as needed."});
function b16csvCell(s,delim){return /["\n]/.test(s)||s.includes(delim)?
  '"'+s.replace(/"/g,'""')+'"':s}
reg("tsv-to-csv-converter",()=>{const s=T().replace(/\r\n/g,"\n").replace(/\n+$/,"");
  if(!s.trim())return"Paste TSV data.";
  const rows=s.split("\n").map(l=>l.split("\t"));
  return outText(rows.map(r=>r.map(c=>b16csvCell(c,",")).join(",")).join("\n"))+
   `\n${rows.length} row(s) converted.`});
reg("csv-to-tsv-converter",()=>{const rows=parseCsv(T().trim());
  if(!rows.length)return"Paste CSV data.";
  const clean=c=>c.replace(/[\t\n\r]+/g," ");
  return outText(rows.map(r=>r.map(clean).join("\t")).join("\n"))+
   `\n${rows.length} row(s) converted. Tabs/newlines inside cells were replaced with spaces.`});
reg("json-lines-converter",()=>{const s=T().trim();if(!s)return"Paste JSONL or a JSON array.";
  try{
    if(val("mode")==="tolines"){const data=JSON.parse(s);
      if(!Array.isArray(data))return"Input must be a JSON array for this direction.";
      return outText(data.map(v=>JSON.stringify(v)).join("\n"))+
       `\n${data.length} line(s) written.`}
    const linesIn=s.split("\n").map(l=>l.trim()).filter(Boolean);
    const data=linesIn.map((l,i)=>{try{return JSON.parse(l)}
      catch(e){throw new Error("Line "+(i+1)+" is not valid JSON")}});
    return outText(JSON.stringify(data,null,2))+`\n${data.length} record(s) converted.`;
  }catch(e){return"Could not convert: "+esc(e.message)}});
function b16toYaml(v,indent){const pad="  ".repeat(indent||0);
  if(v===null||v===undefined)return"null";
  if(Array.isArray(v)){if(!v.length)return"[]";
    return v.map(item=>{
      if(item&&typeof item==="object"){
        const inner=b16toYaml(item,(indent||0)+1).split("\n");
        return pad+"- "+inner[0].trimStart()+
          (inner.length>1?"\n"+inner.slice(1).join("\n"):"")}
      return pad+"- "+b16yamlScalar(item)}).join("\n")}
  if(typeof v==="object"){const entries=Object.entries(v);
    if(!entries.length)return"{}";
    return entries.map(([k,val2])=>{
      if(val2&&typeof val2==="object")
        return pad+k+":\n"+b16toYaml(val2,(indent||0)+1);
      return pad+k+": "+b16yamlScalar(val2)}).join("\n")}
  return pad+b16yamlScalar(v)}
function b16yamlScalar(v){if(v===null||v===undefined)return"null";
  if(typeof v==="number"||typeof v==="boolean")return String(v);
  const s=String(v);
  return s===""||/[:#\[\]{}&*!|>'"%@`,]/.test(s)||/^(true|false|null|~|-?\d)/i.test(s)?
    JSON.stringify(s):s}
reg("xml-to-yaml-converter",()=>{const s=T().trim();if(!s)return"Paste XML.";
  try{const nodes=parseXml(s);const roots=nodes.filter(x=>x.tag);
    if(!roots.length)return"No XML elements found.";
    const obj={};for(const r of roots)obj[r.tag]=xmlNodeToJson(r);
    return outText(b16toYaml(obj,0))+"\nAttributes appear as @name keys."}
  catch(e){return"Could not parse XML: "+esc(e.message)}});
function b16xmlEsc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
function b16toXml(tag,v,indent){const pad="  ".repeat(indent||0);
  const safe=String(tag).replace(/[^A-Za-z0-9_.-]/g,"_")||"item";
  if(v===null||v===undefined)return`${pad}<${safe}/>`;
  if(Array.isArray(v))return v.map(item=>b16toXml(safe,item,indent)).join("\n");
  if(typeof v==="object"){const entries=Object.entries(v);
    if(!entries.length)return`${pad}<${safe}/>`;
    return`${pad}<${safe}>\n`+
      entries.map(([k,val2])=>b16toXml(k,val2,(indent||0)+1)).join("\n")+
      `\n${pad}</${safe}>`}
  return`${pad}<${safe}>${b16xmlEsc(v)}</${safe}>`}
reg("yaml-to-xml-converter",()=>{const s=T().trim();if(!s)return"Paste YAML.";
  try{const data=parseYaml(s);
    if(data===null||data===undefined)return"Could not parse that YAML (simple maps/lists/scalars only).";
    const root=(val("root").trim()||"root").replace(/[^A-Za-z0-9_.-]/g,"_");
    return outText('<?xml version="1.0" encoding="UTF-8"?>\n'+b16toXml(root,data,0))+
     "\nSimple YAML subset converted."}
  catch(e){return"Could not parse YAML: "+esc(e.message)}});
reg("ads-txt-generator",()=>{const domain=val("domain").trim()||"google.com",
    pub=val("publisher").trim(),rel=val("relationship"),cert=val("certid").trim();
  if(!pub)return"Enter your publisher ID (e.g. pub-1234567890123456).";
  const line=`${domain}, ${pub}, ${rel}`+(cert?`, ${cert}`:"");
  return outText(line)+"\nSave as ads.txt in your site root. Always copy the exact line your ad network gives you."});
reg("humans-txt-generator",()=>{const team=val("team").trim(),site=val("site").trim(),thanks=val("thanks").trim();
  if(!team)return"Add at least one team line: name, role, contact.";
  const out=["/* TEAM */",...team.split("\n").map(l=>l.trim()).filter(Boolean)
    .map(l=>"    "+l),"","/* SITE */"];
  if(site)out.push("    "+site);
  out.push("    Standards: HTML5, CSS3, JavaScript");
  if(thanks)out.push("","/* THANKS */","    "+thanks);
  return outText(out.join("\n"))+"\nSave as humans.txt in your site root."});
reg("website-schema-generator",()=>{const name=val("name").trim(),url=val("url").trim(),
    search=val("searchurl").trim();
  if(!name||!url)return"Enter site name and URL.";
  const obj={"@context":"https://schema.org","@type":"WebSite",name,url};
  if(search)obj.potentialAction={"@type":"SearchAction",
    target:{"@type":"EntryPoint",urlTemplate:search},
    "query-input":"required name=search_term_string"};
  return schemaOut(obj)+"\nPlace on your homepage. The search URL must contain {search_term_string}."});
reg("itemlist-schema-generator",()=>{const name=val("name").trim();
  const items=T().split("\n").map(l=>l.trim()).filter(Boolean).map(l=>{
    const parts=l.split("|").map(p=>p.trim());
    return{name:parts[0],url:parts[1]||""}});
  if(!items.length)return"Enter items, one per line: Name | URL.";
  const obj={"@context":"https://schema.org","@type":"ItemList",
    ...(name?{name}:{}),
    itemListElement:items.map((it,i)=>({"@type":"ListItem",position:i+1,
      name:it.name,...(it.url?{url:it.url}:{})}))};
  return schemaOut(obj)});
reg("qapage-schema-generator",()=>{const q=val("question").trim(),a=val("answer").trim(),
    author=val("author").trim();
  if(!q||!a)return"Enter the question and the accepted answer.";
  const obj={"@context":"https://schema.org","@type":"QAPage",
    mainEntity:{"@type":"Question",name:q,answerCount:1,
      acceptedAnswer:{"@type":"Answer",text:a,
        ...(author?{author:{"@type":"Person",name:author}}:{})}}};
  return schemaOut(obj)+"\nOnly use QAPage where users can submit answers, per Google's guidelines."});
reg("css-glassmorphism-generator",()=>{const blur=num("blur"),op=num("opacity"),
    sat=num("saturation"),radius=num("radius");
  if([blur,op,sat,radius].some(isNaN))return"Enter blur, opacity, saturation and radius.";
  const css=[".glass {",
    `  background: rgba(255, 255, 255, ${fmt(op/100,2)});`,
    `  backdrop-filter: blur(${fmt(blur,0)}px) saturate(${fmt(sat,0)}%);`,
    `  -webkit-backdrop-filter: blur(${fmt(blur,0)}px) saturate(${fmt(sat,0)}%);`,
    `  border-radius: ${fmt(radius,0)}px;`,
    "  border: 1px solid rgba(255, 255, 255, 0.3);",
    "  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);","}"].join("\n");
  return outText(css)+"\nWorks best over a colourful background or photo."});
function b16shade(hex,pct){const m=String(hex).trim().replace(/^#/,"");
  if(!/^[0-9a-fA-F]{6}$/.test(m))return null;
  const rgb=[0,2,4].map(i=>parseInt(m.slice(i,i+2),16));
  const adj=rgb.map(v=>Math.round(Math.min(255,Math.max(0,
    pct>=0?v+(255-v)*pct/100:v*(1+pct/100)))));
  return"#"+adj.map(v=>v.toString(16).padStart(2,"0")).join("")}
reg("css-neumorphism-generator",()=>{const color=val("color").trim()||"#e0e0e0",
    dist=num("distance"),blur=num("blur"),shape=val("shape");
  const dark=b16shade(color,-18),light=b16shade(color,18);
  if(!dark||!light||isNaN(dist)||isNaN(blur))
    return"Enter a 6-digit hex colour, distance and blur.";
  const inset=shape==="pressed"?"inset ":"";
  let bg=color;
  if(shape==="convex")bg=`linear-gradient(145deg, ${light}, ${dark})`;
  if(shape==="concave")bg=`linear-gradient(145deg, ${dark}, ${light})`;
  const css=[".neu {",`  background: ${bg};`,"  border-radius: 24px;",
    `  box-shadow: ${inset}${fmt(dist,0)}px ${fmt(dist,0)}px ${fmt(blur,0)}px ${dark},`,
    `              ${inset}-${fmt(dist,0)}px -${fmt(dist,0)}px ${fmt(blur,0)}px ${light};`,
    "}"].join("\n");
  return outText(css)+`\nUse on a page background of ${color} for the soft-UI effect.`});
reg("svg-path-bounding-box-calculator",()=>{const s=T();
  const numsFound=s.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi);
  if(!numsFound||numsFound.length<4)
    return"Paste SVG path data with at least two coordinate pairs.";
  const vals=numsFound.map(Number),xs=[],ys=[];
  for(let i=0;i+1<vals.length;i+=2){xs.push(vals[i]);ys.push(vals[i+1])}
  const minX=Math.min(...xs),maxX=Math.max(...xs),
    minY=Math.min(...ys),maxY=Math.max(...ys);
  return lines([`<span class="big">Bounding box: x ${fmt(minX,2)} to ${fmt(maxX,2)}, y ${fmt(minY,2)} to ${fmt(maxY,2)}</span>`,
   `Width ${fmt(maxX-minX,2)} · Height ${fmt(maxY-minY,2)} · viewBox="${fmt(minX,2)} ${fmt(minY,2)} ${fmt(maxX-minX,2)} ${fmt(maxY-minY,2)}"`,
   `Approximation from coordinate pairs (relative commands and arc flags are not interpreted, and curve control points are included).`])});
reg("pbkdf2-hash-generator",async()=>{const password=T(),salt=val("salt"),
    iterations=Math.round(num("iterations"))||100000,keylen=Math.round(num("keylen"))||256;
  if(!password)return"Enter the password / input text.";
  if(iterations<1||iterations>2000000)return"Iterations must be 1–2,000,000 (browsers slow down beyond that).";
  if(keylen<64||keylen>1024||keylen%8)return"Key length must be a multiple of 8 between 64 and 1024 bits.";
  const enc=new TextEncoder();
  const key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits(
    {name:"PBKDF2",salt:enc.encode(salt),iterations,hash:"SHA-256"},key,keylen);
  const hex=[...new Uint8Array(bits)].map(b=>b.toString(16).padStart(2,"0")).join("");
  return outText(hex)+`\nPBKDF2-HMAC-SHA256, ${fmt(iterations,0)} iterations, ${keylen}-bit key. Use a unique random salt per password in real systems.`});
/* text */
reg("autokey-cipher-tool",()=>{const key=val("key").toUpperCase().replace(/[^A-Z]/g,"");
  if(!key)return"Enter a keyword (letters only).";
  const mode=val("mode");let keyStream=key,ki=0,out="";
  for(const ch of T()){
    if(!/[A-Za-z]/.test(ch)){out+=ch;continue}
    const isUpper=ch<="Z",base=isUpper?65:97;
    const p=ch.toUpperCase().charCodeAt(0)-65;
    const k=keyStream.charCodeAt(ki++)-65;
    let result;
    if(mode==="encode"){result=(p+k)%26;keyStream+=String.fromCharCode(p+65)}
    else{result=(p-k+26)%26;keyStream+=String.fromCharCode(result+65)}
    out+=String.fromCharCode(result+base)}
  return outText(out)+"\nAutokey: the keyword is extended by the plaintext itself."});
reg("columnar-transposition-cipher-tool",()=>{const key=val("key").toUpperCase().replace(/[^A-Z]/g,"");
  const text=T().toUpperCase().replace(/[^A-Z]/g,"");
  if(key.length<2)return"Enter a keyword of at least two letters.";
  if(!text)return"Enter text (letters only are kept).";
  const cols=key.length,order=[...key].map((c,i)=>[c,i])
    .sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]).map(p=>p[1]);
  if(val("mode")==="encode"){
    const rows=Math.ceil(text.length/cols);
    const padded=text.padEnd(rows*cols,"X");
    let out="";
    for(const col of order)for(let r=0;r<rows;r++)out+=padded[r*cols+col];
    return outText(out)+`\n${cols} columns, padded with X to ${rows} rows.`}
  const rows=Math.ceil(text.length/cols);
  if(text.length!==rows*cols)
    return"Decoding needs the full padded ciphertext (length a multiple of the keyword length).";
  const grid=Array.from({length:rows},()=>Array(cols).fill(""));
  let pos=0;
  for(const col of order)for(let r=0;r<rows;r++)grid[r][col]=text[pos++];
  return outText(grid.map(r=>r.join("")).join(""))+
   "\nTrailing X padding may remain — remove it if it is not part of the message."});
reg("tap-code-translator",()=>{const square="ABCDEFGHILMNOPQRSTUVWXYZ";
  if(val("mode")==="encode"){
    const out=[];
    for(const ch of T().toUpperCase()){
      if(ch===" "){out.push("/");continue}
      const c=ch==="K"?"C":ch,idx=square.indexOf(c);
      if(idx>=0)out.push(`${Math.floor(idx/5)+1}-${idx%5+1}`)}
    if(!out.length)return"Enter text to encode.";
    return outText(out.join(" "))+"\nRow-column knock counts; K merges into C; / marks a space."}
  const pairs=T().match(/[1-5]\s*[-. ]\s*[1-5]|\//g);
  if(!pairs)return"Enter tap-code pairs like 2-1 3-4 (use / for spaces).";
  let out="";
  for(const p of pairs){if(p==="/"){out+=" ";continue}
    const numsFound=p.match(/[1-5]/g).map(Number);
    out+=square[(numsFound[0]-1)*5+(numsFound[1]-1)]}
  return outText(out)+"\nK and C share a cell in tap code."});
reg("octal-text-converter",()=>{if(val("mode")==="encode"){
    const bytes=new TextEncoder().encode(T());
    if(!bytes.length)return"Enter text to encode.";
    return outText([...bytes].map(b=>b.toString(8).padStart(3,"0")).join(" "))+
     "\nUTF-8 bytes in octal."}
  const parts=T().trim().split(/[\s,]+/).filter(Boolean);
  if(!parts.length||parts.some(p=>!/^[0-7]+$/.test(p)))
    return"Enter octal values (digits 0–7), space separated.";
  const bytes=new Uint8Array(parts.map(p=>parseInt(p,8)&255));
  return outText(new TextDecoder().decode(bytes))});
reg("extract-ip-addresses-tool",()=>{const found=T().match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)||[];
  const valid=found.filter(ip=>ip.split(".").every(o=>Number(o)<=255));
  const unique=[...new Set(valid)];
  if(!unique.length)return"No valid IPv4 addresses found in that text.";
  return outText(unique.join("\n"))+
   `\n${unique.length} unique address(es) from ${valid.length} match(es).`});
function b16mapText(map){return outText([...T()].map(ch=>map[ch]||ch).join(""))}
reg("script-text-generator",()=>{const upper={A:"𝒜",B:"ℬ",C:"𝒞",D:"𝒟",E:"ℰ",F:"ℱ",G:"𝒢",H:"ℋ",I:"ℐ",J:"𝒥",K:"𝒦",L:"ℒ",M:"ℳ",N:"𝒩",O:"𝒪",P:"𝒫",Q:"𝒬",R:"ℛ",S:"𝒮",T:"𝒯",U:"𝒰",V:"𝒱",W:"𝒲",X:"𝒳",Y:"𝒴",Z:"𝒵"};
  const lower={a:"𝒶",b:"𝒷",c:"𝒸",d:"𝒹",e:"ℯ",f:"𝒻",g:"ℊ",h:"𝒽",i:"𝒾",j:"𝒿",k:"𝓀",l:"𝓁",m:"𝓂",n:"𝓃",o:"ℴ",p:"𝓅",q:"𝓆",r:"𝓇",s:"𝓈",t:"𝓉",u:"𝓊",v:"𝓋",w:"𝓌",x:"𝓍",y:"𝓎",z:"𝓏"};
  return b16mapText({...upper,...lower})});
reg("regional-indicator-text-generator",()=>outText([...T()].map(ch=>{
  const up=ch.toUpperCase();
  return up>="A"&&up<="Z"?String.fromCodePoint(0x1F1E6+up.charCodeAt(0)-65):ch
}).join(" "))+"\nNote: letter pairs may render as country flags on some platforms.");
reg("keycap-text-generator",()=>b16mapText(
  {"0":"0️⃣","1":"1️⃣","2":"2️⃣","3":"3️⃣","4":"4️⃣","5":"5️⃣","6":"6️⃣","7":"7️⃣","8":"8️⃣","9":"9️⃣","#":"#️⃣","*":"*️⃣"}));
reg("trigram-frequency-counter",()=>{const words=T().toLowerCase().match(/[a-z0-9']+/g)||[];
  if(words.length<3)return"Enter at least three words of text.";
  const counts=new Map();
  for(let i=0;i+2<words.length;i++){
    const tri=words.slice(i,i+3).join(" ");
    counts.set(tri,(counts.get(tri)||0)+1)}
  const top=[...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,20);
  return outText(top.map(([tri,c])=>`${c} × ${tri}`).join("\n"))+
   `\n${counts.size} unique trigrams from ${words.length} words; top ${top.length} shown.`});
reg("headline-analyzer-tool",()=>{const h=T().trim();
  if(!h)return"Paste a headline.";
  const words=h.split(/\s+/).filter(Boolean);
  const power=["amazing","best","boost","easy","essential","free","guaranteed","how","instant","new","powerful","proven","quick","secret","simple","smart","stop","surprising","top","ultimate","unlock","warning","why","you","your"];
  const lower=h.toLowerCase();
  const found=power.filter(w=>new RegExp("\\b"+w+"\\b").test(lower));
  const notes=[];
  notes.push(words.length>=6&&words.length<=12?"Length is in the commonly cited 6–12 word sweet spot.":
    words.length<6?"Quite short — consider adding a specific detail or benefit.":
    "Long headline — check it still reads clearly on mobile.");
  notes.push(/\d/.test(h)?"Contains a number — often helps specificity.":
    "No number — a specific figure can make it more concrete.");
  notes.push(h.includes("?")?"Question format — can invite curiosity.":
    "Statement format.");
  notes.push(found.length?`Power/reader words found: ${found.join(", ")}.`:
    "No common power words found — consider a benefit or curiosity word, honestly used.");
  return lines([`<span class="big">${words.length} words · ${h.length} characters</span>`,
   ...notes,
   `Guidance only — no headline formula guarantees clicks; promise only what the content delivers.`])});
/* image */
IMG["image-median-filter-tool"]=()=>imageTool((img,c,ctx)=>{
  const maxSide=1600,scale=Math.min(1,maxSide/Math.max(img.width,img.height));
  c.width=Math.max(1,Math.round(img.width*scale));
  c.height=Math.max(1,Math.round(img.height*scale));
  ctx.drawImage(img,0,0,c.width,c.height);
  const src=ctx.getImageData(0,0,c.width,c.height),sp=src.data;
  const out=ctx.createImageData(c.width,c.height),op=out.data;
  const W=c.width,H=c.height;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const rs=[],gs=[],bs=[];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const cx=Math.min(W-1,Math.max(0,x+dx)),cy=Math.min(H-1,Math.max(0,y+dy));
      const si=(cy*W+cx)*4;rs.push(sp[si]);gs.push(sp[si+1]);bs.push(sp[si+2])}
    rs.sort((a,b)=>a-b);gs.sort((a,b)=>a-b);bs.sort((a,b)=>a-b);
    const oi=(y*W+x)*4;
    op[oi]=rs[4];op[oi+1]=gs[4];op[oi+2]=bs[4];op[oi+3]=sp[oi+3]}
  ctx.putImageData(out,0,0);
  return`Median filter applied at ${c.width}×${c.height}px${scale<1?" (resized for speed)":""}.`});
IMG["image-grid-overlay-tool"]=()=>imageTool((img,c,ctx)=>{
  c.width=img.width;c.height=img.height;ctx.drawImage(img,0,0);
  const color={white:"rgba(255,255,255,0.8)",black:"rgba(0,0,0,0.8)",
    red:"rgba(255,0,0,0.8)"}[val("color")]||"rgba(255,255,255,0.8)";
  ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,Math.round(Math.min(c.width,c.height)/300));
  ctx.beginPath();
  [1/3,2/3].forEach(f=>{
    ctx.moveTo(c.width*f,0);ctx.lineTo(c.width*f,c.height);
    ctx.moveTo(0,c.height*f);ctx.lineTo(c.width,c.height*f)});
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.width/2,c.height/2,Math.min(c.width,c.height)/40,0,2*Math.PI);
  ctx.stroke();
  return"Rule-of-thirds grid overlaid — place key subjects on the lines/intersections."});
IMG["image-polaroid-frame-tool"]=()=>imageTool((img,c,ctx)=>{
  const side=Math.round(Math.min(img.width,img.height)*0.06)+12;
  const bottom=side*3;
  c.width=img.width+side*2;c.height=img.height+side+bottom;
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(img,side,side);
  const caption=val("caption").trim();
  if(caption){ctx.fillStyle="#333333";ctx.textAlign="center";
    ctx.font=`${Math.max(16,Math.round(bottom*0.38))}px cursive, sans-serif`;
    ctx.fillText(caption,c.width/2,img.height+side+bottom*0.68,c.width-side*2)}
  return`Instant-photo frame added (${c.width}×${c.height}px).`});
IMG["image-aspect-ratio-cropper"]=()=>imageTool((img,c,ctx)=>{
  const parts=val("ratio").split(":").map(Number);
  const target=parts[0]/parts[1],current=img.width/img.height;
  let w,h;
  if(current>target){h=img.height;w=Math.round(h*target)}
  else{w=img.width;h=Math.round(w/target)}
  c.width=w;c.height=h;
  ctx.drawImage(img,Math.round((img.width-w)/2),Math.round((img.height-h)/2),w,h,0,0,w,h);
  return`Centre-cropped to ${val("ratio")} (${w}×${h}px).`});
/* number */
function b16isPrime(n){if(n<2)return false;if(n%2===0)return n===2;
  for(let i=3;i*i<=n;i+=2)if(n%i===0)return false;return true}
reg("hexagon-calculator",()=>{const s=num("side");
  if(!(s>0))return"Enter side length.";
  const area=3*Math.sqrt(3)/2*s*s,apothem=Math.sqrt(3)/2*s;
  return lines([`<span class="big">Area: ${fmt(area,4)}</span>`,
   `Perimeter ${fmt(6*s,4)} · Apothem ${fmt(apothem,4)} · Long diagonal ${fmt(2*s,4)} · Short diagonal ${fmt(Math.sqrt(3)*s,4)}.`])});
reg("cuboctahedron-calculator",()=>{const a=num("edge");
  if(!(a>0))return"Enter edge length.";
  const vol=5/3*Math.sqrt(2)*a**3,area=2*(3+Math.sqrt(3))*a*a;
  return lines([`<span class="big">Volume: ${fmt(vol,4)}</span>`,
   `Surface area: ${fmt(area,4)} · Circumscribed sphere radius: ${fmt(a,4)} (equal to edge length). 8 triangular + 6 square faces.`])});
reg("paraboloid-volume-calculator",()=>{const r=num("radius"),h=num("height");
  if(!(r>0&&h>0))return"Enter base radius and height.";
  const vol=0.5*Math.PI*r*r*h;
  return lines([`<span class="big">Volume: ${fmt(vol,4)}</span>`,
   `Exactly half the enclosing cylinder (${fmt(Math.PI*r*r*h,4)}).`])});
reg("figurate-number-calculator",()=>{const n=Math.round(num("value")),type=val("type");
  if(!(n>=1)||n>1000000)return"Enter n between 1 and 1,000,000.";
  const f={triangular:k=>k*(k+1)/2,square:k=>k*k,
    pentagonal:k=>k*(3*k-1)/2,hexagonal:k=>k*(2*k-1)}[type];
  const seq=[];for(let i=1;i<=Math.min(n,12);i++)seq.push(fmt(f(i),0));
  return lines([`<span class="big">${type} number #${fmt(n,0)} = ${fmt(f(n),0)}</span>`,
   `Sequence from n=1: ${seq.join(", ")}${n>12?", …":""}.`])});
reg("harshad-number-checker",()=>{const n=Math.round(num("value"));
  if(!(n>=1))return"Enter a positive whole number.";
  const digitSum=String(n).split("").reduce((s,d)=>s+Number(d),0);
  const ok=n%digitSum===0;
  return lines([`<span class="big">${fmt(n,0)} ${ok?"is":"is not"} a Harshad number</span>`,
   `Digit sum ${digitSum}; ${fmt(n,0)} ÷ ${digitSum} = ${fmt(n/digitSum,4)}${ok?" exactly.":"."}`])});
reg("emirp-checker",()=>{const n=Math.round(num("value"));
  if(!(n>=2))return"Enter a whole number of 2 or more.";
  const rev=Number(String(n).split("").reverse().join(""));
  const prime=b16isPrime(n),revPrime=b16isPrime(rev);
  const emirp=prime&&revPrime&&rev!==n;
  return lines([`<span class="big">${fmt(n,0)} ${emirp?"is an emirp":"is not an emirp"}</span>`,
   `${fmt(n,0)} is ${prime?"prime":"not prime"}; reversal ${fmt(rev,0)} is ${revPrime?"prime":"not prime"}${rev===n?" (palindromic, so not an emirp)":""}.`])});
reg("multiplicative-persistence-calculator",()=>{let s=T().trim().replace(/,/g,"");
  if(!/^\d+$/.test(s))return"Enter a non-negative whole number (digits only).";
  const steps=[s];let guard=0;
  while(s.length>1&&guard++<100){
    let product=1n;
    for(const d of s)product*=BigInt(d);
    s=product.toString();steps.push(s)}
  return lines([`<span class="big">Multiplicative persistence: ${steps.length-1}</span>`,
   steps.join(" → ")+". The record holder 277777788888899 takes 11 steps."])});
reg("partition-number-calculator",()=>{const n=Math.round(num("value"));
  if(!(n>=0)||n>200)return"Enter n between 0 and 200.";
  const p=Array(n+1).fill(0n);p[0]=1n;
  for(let coin=1;coin<=n;coin++)
    for(let s=coin;s<=n;s++)p[s]+=p[s-coin];
  const seq=[];for(let i=0;i<=Math.min(n,10);i++)seq.push(p[i].toString());
  return lines([`<span class="big">p(${n}) = ${p[n].toString()}</span>`,
   `Partitions from p(0): ${seq.join(", ")}${n>10?", …":""}.`])});
reg("bell-number-calculator",()=>{const n=Math.round(num("value"));
  if(!(n>=0)||n>50)return"Enter n between 0 and 50.";
  let row=[1n];const bells=[1n];
  for(let i=1;i<=n;i++){
    const next=[row[row.length-1]];
    for(let j=0;j<row.length;j++)next.push(next[j]+row[j]);
    row=next;bells.push(row[0])}
  const seq=bells.slice(0,Math.min(n,10)+1).map(v=>v.toString());
  return lines([`<span class="big">B(${n}) = ${bells[n].toString()}</span>`,
   `Bell numbers from B(0): ${seq.join(", ")}${n>10?", …":""} (Bell triangle).`])});
reg("stirling-numbers-calculator",()=>{const n=Math.round(num("n")),k=Math.round(num("k"));
  if(!(n>=0&&k>=0)||n>100)return"Enter n (0–100) and k.";
  if(k>n)return`<span class="big">S(${n}, ${k}) = 0</span>\nYou cannot split ${n} items into more than ${n} non-empty groups.`;
  let prev=Array(k+1).fill(0n);prev[0]=1n;
  for(let i=1;i<=n;i++){const cur=Array(k+1).fill(0n);
    for(let j=1;j<=Math.min(i,k);j++)cur[j]=prev[j-1]+BigInt(j)*prev[j];
    prev=cur}
  return lines([`<span class="big">S(${n}, ${k}) = ${prev[k].toString()}</span>`,
   `Ways to partition ${n} labelled items into ${k} non-empty unlabelled groups.`])});
reg("linear-diophantine-equation-solver",()=>{const a=Math.round(num("a")),
    b=Math.round(num("b")),c=Math.round(num("c"));
  if([a,b,c].some(isNaN)||(a===0&&b===0))return"Enter integers a, b, c (a and b not both zero).";
  const egcd=(x,y)=>y===0?[x,1,0]:(()=>{const[g,s,t]=egcd(y,x%y);
    return[g,t,s-Math.floor(x/y)*t]})(); 
  const[g,s,t]=egcd(Math.abs(a),Math.abs(b));
  if(c%g!==0)
    return lines([`<span class="big">No integer solutions</span>`,
     `gcd(${a}, ${b}) = ${g} does not divide ${c}, so ${a}x + ${b}y = ${c} has no integer solutions.`]);
  const x0=s*Math.sign(a||1)*(c/g),y0=t*Math.sign(b||1)*(c/g);
  return lines([`<span class="big">One solution: x = ${x0}, y = ${y0}</span>`,
   `Check: ${a}×${x0} + ${b}×${y0} = ${a*x0+b*y0}.`,
   `General solution: x = ${x0} + ${b/g}t, y = ${y0} − ${a/g}t for any integer t.`])});
reg("rsa-calculator",()=>{const p=Math.round(num("p")),q=Math.round(num("q"));
  let e=Math.round(num("e")),m=num("message");
  if(!(p>1&&q>1)||p===q)return"Enter two different primes p and q.";
  if(!b16isPrime(p)||!b16isPrime(q))
    return`Both must be prime: ${p} is ${b16isPrime(p)?"prime":"not prime"}, ${q} is ${b16isPrime(q)?"prime":"not prime"}.`;
  const n=p*q,phi=(p-1)*(q-1);
  const gcd=(x,y)=>y?gcd(y,x%y):x;
  if(!(e>1)){e=3;while(e<phi&&gcd(e,phi)!==1)e+=2}
  if(e>=phi||gcd(e,phi)!==1)
    return`e must be coprime to φ(n) = ${phi} and below it. Try e = 3, 5, 17 or 65537 (if below φ).`;
  const egcd=(x,y)=>y===0?[x,1,0]:(()=>{const[g,s,t]=egcd(y,x%y);
    return[g,t,s-Math.floor(x/y)*t]})(); 
  let d=egcd(e,phi)[1]%phi;if(d<0)d+=phi;
  const modPow=(base,exp,mod)=>{let result=1n,b=BigInt(base)%BigInt(mod),x=BigInt(exp);
    while(x>0n){if(x&1n)result=result*b%BigInt(mod);b=b*b%BigInt(mod);x>>=1n}
    return result};
  const out=[`<span class="big">n = ${n}, φ(n) = ${phi}</span>`,
   `Public key (e, n) = (${e}, ${n}) · Private key (d, n) = (${d}, ${n}).`];
  if(!isNaN(m)&&m>=0){
    if(m>=n)out.push(`Message ${m} must be below n = ${n} — pick bigger primes.`);
    else{const cipher=modPow(m,e,n),back=modPow(Number(cipher),d,n);
      out.push(`Encrypt m=${m}: c = ${m}^${e} mod ${n} = ${cipher}. Decrypt: ${cipher}^${d} mod ${n} = ${back}.`)}}
  out.push("Educational only — real RSA uses primes hundreds of digits long with padding; never use this for real security.");
  return lines(out)});
function b16lnFact(n){let s=0;for(let i=2;i<=n;i++)s+=Math.log(i);return s}
reg("fisher-exact-test-calculator",()=>{const a=Math.round(num("a")),b=Math.round(num("b")),
    c=Math.round(num("c")),d=Math.round(num("d"));
  if([a,b,c,d].some(v=>isNaN(v)||v<0))return"Enter the four cell counts (0 or more).";
  const r1=a+b,r2=c+d,c1=a+c,N=a+b+c+d;
  if(N===0)return"Table is empty.";
  const prob=x=>Math.exp(b16lnFact(r1)-b16lnFact(x)-b16lnFact(r1-x)+
    b16lnFact(r2)-b16lnFact(c1-x)-b16lnFact(r2-c1+x)-
    (b16lnFact(N)-b16lnFact(c1)-b16lnFact(N-c1)));
  const lo=Math.max(0,c1-r2),hi=Math.min(r1,c1),pObs=prob(a);
  let twoSided=0,greater=0,less=0;
  for(let x=lo;x<=hi;x++){const px=prob(x);
    if(px<=pObs*1.0000001)twoSided+=px;
    if(x>=a)greater+=px;
    if(x<=a)less+=px}
  const odds=b*c===0?"∞":fmt(a*d/(b*c),3);
  return lines([`<span class="big">Two-sided p = ${fmt(Math.min(1,twoSided),4)}</span>`,
   `One-sided (greater) p = ${fmt(greater,4)} · (less) p = ${fmt(less,4)} · Odds ratio ${odds}.`,
   twoSided<0.05?"Significant association at the 5% level.":"No significant association at the 5% level."])});
reg("cohens-kappa-calculator",()=>{const yy=num("bothyes"),yn=num("r1only"),
    ny=num("r2only"),nn=num("bothno");
  if([yy,yn,ny,nn].some(v=>isNaN(v)||v<0))return"Enter the four agreement counts.";
  const N=yy+yn+ny+nn;
  if(N===0)return"Counts are all zero.";
  const po=(yy+nn)/N;
  const pe=((yy+yn)*(yy+ny)+(ny+nn)*(yn+nn))/(N*N);
  if(pe===1)return"Expected agreement is 100% — kappa is undefined (no variation in ratings).";
  const kappa=(po-pe)/(1-pe);
  const band=kappa<0?"worse than chance":kappa<0.2?"slight":kappa<0.4?"fair":
    kappa<0.6?"moderate":kappa<0.8?"substantial":"almost perfect";
  return lines([`<span class="big">Cohen's kappa: ${fmt(kappa,3)} (${band})</span>`,
   `Observed agreement ${fmt(po*100,1)}% vs chance-expected ${fmt(pe*100,1)}% over ${fmt(N,0)} items. Bands are the rough Landis & Koch guide.`])});
