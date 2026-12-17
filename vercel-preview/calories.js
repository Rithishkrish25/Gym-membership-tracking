// Calories: kcal = MET x weight(kg) x hours. Estimate only, not medical advice.
const MET_TABLE=[["hiit",8],["crossfit",8],["run",9.8],["jog",9.8],["swim",8.3],["zumba",7.3],["dance",7.3],["cycl",7.5],["spin",7.5],["bike",7.5],["cardio",7],["weight",6],["strength",6],["lift",6],["walk",3.5],["yoga",2.5],["stretch",2.5]];
function metFor(activity){const a=String(activity||"").toLowerCase();for(const[k,v]of MET_TABLE)if(a.includes(k))return v;return 5;}
function estimateKcal(activity,minutes,weightKg){minutes=Number(minutes);weightKg=Number(weightKg);
  if(!(minutes>0)||!(weightKg>0))return 0;return Math.round(metFor(activity)*weightKg*(minutes/60));}
function workoutKcal(w){return estimateKcal(w.activity,w.minutes,w.weight);}
function projectedKgPerMonth(weeklyKcal){return Math.round(weeklyKcal*4.33/7700*100)/100;}
function calorieSummary(memberId){
  const list=(typeof state!=="undefined"?state.workouts:[]).filter(w=>w.memberId===Number(memberId));
  const today=(typeof T!=="undefined"?T:new Date());
  let todayKcal=0,weekKcal=0,totalKcal=0;
  list.forEach(w=>{const k=workoutKcal(w);totalKcal+=k;
    const d=w.workoutDate instanceof Date?w.workoutDate:new Date(w.workoutDate);
    if(typeof fmt==="function"&&fmt(d)===fmt(today))todayKcal+=k;
    if(d>new Date(today.getTime()-7*864e5)&&d<=today)weekKcal+=k;});
  return{todayKcal,weekKcal,totalKcal,goal:2000,
    goalPercent:Math.min(100,Math.round(100*weekKcal/2000)),
    projectedKg:projectedKgPerMonth(weekKcal)};}
function mealKcal(diet){ // per-meal kcal; fallback split 25/35/30/10 of daily
  const c=Number(diet.calories)||0;
  return{breakfast:diet.breakfastKcal||Math.round(c*.25),lunch:diet.lunchKcal||Math.round(c*.35),
    dinner:diet.dinnerKcal||Math.round(c*.30),snacks:diet.snacksKcal||Math.max(0,c-Math.round(c*.25)-Math.round(c*.35)-Math.round(c*.30))};}
function caloriePanelHtml(member){
  const s=calorieSummary(member.id);
  const diet=(typeof currentDiet==="function")?currentDiet(member.id):null;
  const intake=diet?diet.plan.calories:null;
  const balance=intake===null?null:intake-s.todayKcal;
  const box=(v,l)=>'<div class="stat-box"><div class="value">'+v+'</div><div class="name">'+l+"</div></div>";
  return '<div class="panel"><div class="panel-head"><h2>Calories Burned</h2>'
    +'<span class="hint">Estimate · MET formula</span></div>'
    +'<div class="stat-strip">'
    +box(s.todayKcal+"<small> kcal</small>","Burned Today")
    +box(s.weekKcal+"<small> kcal</small>","Burned This Week")
    +box(s.totalKcal+"<small> kcal</small>","Total Burned")
    +box(s.goalPercent+"<small>%</small>","Weekly Goal "+s.goal+" kcal")
    +"</div>"
    +'<div class="mini-track" style="margin:12px 0"><div class="mini-fill" style="width:'+s.goalPercent+'%"></div></div>'
    +'<p class="subtitle">At this week\'s burn, approx <b>'+s.projectedKg+' kg/month</b> weight-loss estimate '
    +'(7700 kcal ≈ 1 kg). Estimate only — not a guarantee.</p>'
    +(intake!==null?'<p class="subtitle">Food intake (diet plan): <b>≈'+intake+' kcal/day</b> · '
      +'Burned today: <b>'+s.todayKcal+' kcal</b> · Balance today: <b>'
      +(balance>0?"+":"")+balance+' kcal</b> (intake − burn)</p>':"")
    +'<p style="color:var(--muted);font-size:12.5px">Estimate only (MET × weight × hours) — actual calories vary by person. Not medical advice.</p></div>';}
function topBurnersHtml(){
  if(typeof state==="undefined")return "";
  const rows=state.members.map(m=>({m,s:calorieSummary(m.id)}))
    .sort((a,b)=>b.s.weekKcal-a.s.weekKcal).slice(0,5);
  const avg=state.members.length?Math.round(rows.reduce((x,r)=>x+r.s.weekKcal,0)/Math.max(1,state.members.length)):0;
  const max=Math.max(...rows.map(r=>r.s.weekKcal),1);
  return '<div class="panel"><div class="panel-head"><h2>Top Calorie Burners — This Week</h2>'
    +'<span class="hint">Avg '+avg+' kcal/member</span></div>'
    +rows.map(r=>'<div class="list-row"><div class="grow"><b>'+esc(r.m.name)+'</b>'
      +'<small>'+r.s.weekKcal+' kcal this week · '+r.s.totalKcal+' kcal total · ≈'
      +r.s.projectedKg+' kg/month estimate</small></div>'
      +'<span class="chip">'+r.s.weekKcal+' kcal</span></div>').join("")
    +'<p class="analytics-note">Estimate only (MET formula) — not medical advice.</p></div>';}
// Live estimate in any workout form (activity + minutes + weight inputs).
document.addEventListener("input",e=>{
  const form=e.target.closest?e.target.closest("form"):null;if(!form)return;
  const out=form.querySelector(".kcal-estimate");if(!out)return;
  const a=form.querySelector('[name="activity"]'),m=form.querySelector('[name="minutes"]'),
        w=form.querySelector('[name="weight"]');
  if(!a||!m||!w)return;
  const k=estimateKcal(a.value,m.value,w.value);
  out.textContent=k?("≈ "+k+" kcal will be burned (estimate)"):"Enter activity, minutes and weight to see calorie estimate";
});
