// (Member-code helpers live here to keep app-1.js under 60KB.)
// ---------- Member code (GYM-0001) + QR-like pattern ----------
const memberCode=m=>"GYM-"+String(typeof m==="object"?m.id:m).padStart(4,"0");
function memberCodePatternSvg(m,size){
  // Decorative QR-like pattern derived from member id + email hash.
  // It is a visual member-code pattern, not a scannable QR code.
  const seedText=m.id+":"+String(m.email||"").toLowerCase();
  let h=2166136261;
  for(let i=0;i<seedText.length;i++){h^=seedText.charCodeAt(i);h=Math.imul(h,16777619);}
  let x=h>>>0||1;
  const rnd=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;x>>>=0;return x/4294967296;};
  const N=21;let d="";
  const finder=(fx,fy)=>{for(let j=0;j<7;j++)for(let i=0;i<7;i++){
    const edge=i===0||i===6||j===0||j===6,core=i>=2&&i<=4&&j>=2&&j<=4;
    if(edge||core)d+="M"+(fx+i)+" "+(fy+j)+"h1v1h-1z";}};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const inFinder=(i<8&&j<8)||(i>=N-8&&j<8)||(i<8&&j>=N-8);
    if(!inFinder&&rnd()<0.44)d+="M"+i+" "+j+"h1v1h-1z";
  }
  finder(0,0);finder(N-7,0);finder(0,N-7);
  const px=size||84;
  return '<svg class="code-pattern" width="'+px+'" height="'+px+'" viewBox="-1 -1 '+(N+2)+" "+(N+2)
    +'" role="img" aria-label="Member code pattern for '+memberCode(m)+'">'
    +'<rect x="-1" y="-1" width="'+(N+2)+'" height="'+(N+2)+'" fill="#FFFFFF"/>'
    +'<path d="'+d+'" fill="#0B3D36"/></svg>';
}
function memberCodeHtml(m,size){
  return '<span class="member-code">'+memberCodePatternSvg(m,size)
    +'<span class="member-code-text"><small>Member Code</small><b>'+memberCode(m)+"</b></span></span>";
}
function checkInByCode(code){
  const text=String(code||"").trim().toUpperCase();
  const match=text.match(/^(?:GYM-?)?0*(\d+)$/);
  if(!match)throw new Error("Enter a member code like GYM-0001.");
  const member=memberById(Number(match[1]));
  if(!member)throw new Error("No member found for code "+text+".");
  checkIn(member.id);
  return member;
}


function submitWorkoutSearch(event){
  event.preventDefault();workoutSearch=event.target.search.value;render();return false;
}

// ---------- Diet plans (admin + trainer) ----------
function dietHtml(){
  const memberOptions=sortedMembers().map(m=>
    '<option value="'+m.id+'">'+esc(m.name)+" ("+(isActive(m)?"ACTIVE":"EXPIRED")+")</option>").join("");
  const dietOptions=state.dietPlans.map(d=>
    '<option value="'+d.id+'">'+esc(d.name)+" — ≈"+d.calories+" kcal/day</option>").join("");
  const cards=state.dietPlans.map((d,idx)=>{
    const assigned=state.memberDiets.filter(a=>a.dietPlanId===d.id)
      .map(a=>memberById(a.memberId)).filter(Boolean);
    return '<div class="plan-card tilt">'
      +'<div class="panel-head" style="margin-bottom:2px">'
      +'<div class="plan-name">'+esc(d.name)+'</div><span class="kcal-chip">≈ '+d.calories+" kcal / day</span></div>"
      +'<div class="plan-meta">'+esc(d.goal)+"</div>"
      +mealRowsHtml(d)
      +'<p style="font-size:13.5px;color:var(--muted);margin-bottom:14px"><b style="color:var(--ink)">'
      +assigned.length+"</b> member"+(assigned.length===1?"":"s")+" on this plan"
      +(assigned.length?": "+assigned.map(m=>esc(m.name)).join(", "):"")+"</p>"
      +'<button type="button" class="btn btn-outline" onclick="prefillAssignDiet('+d.id+')">Assign to Member</button>'
      +"</div>";
  }).join("");
  const assignmentRows=state.memberDiets.map(a=>{
    const m=memberById(a.memberId),d=dietById(a.dietPlanId);
    if(!m||!d)return"";
    return '<tr><td><a href="#" onclick="go(\'memberDetails\','+m.id+');return false" style="font-weight:700;color:inherit">'
      +esc(m.name)+'</a></td><td><span class="chip">'+esc(d.name)+"</span></td>"
      +"<td>≈ "+d.calories+" kcal</td><td>"+esc(a.assignedBy)+"</td><td>"+fmtNice(a.assignedDate)+"</td></tr>";
  }).join("");
  return stripHtml("gym-diet.webp","50% 60%","tint-lime","Diet plans","Diet Plans",
      "Indian meal plans by goal. Assign a plan and it shows on the member profile and member login.")
    +'<div class="page-head">'
    +'<button type="button" class="btn" onclick="go(\'dietForm\')">+ Add Diet Plan</button></div>'
    +'<div class="disclaimer">General guidance only — not medical advice. Members with health conditions should consult a doctor or dietitian.</div>'
    +'<div class="plan-grid section-gap">'+cards+"</div>"
    +'<div class="panel" id="assignDietPanel"><div class="panel-head"><h2>Assign Diet Plan to Member</h2></div>'
    +'<form class="inline-form" onsubmit="return submitAssignDietForm(event)">'
    +'<div class="form-group"><label for="assignMemberId">Member</label>'
    +'<select id="assignMemberId" name="memberId" required>'+memberOptions+"</select></div>"
    +'<div class="form-group"><label for="assignDietPlanId">Diet Plan</label>'
    +'<select id="assignDietPlanId" name="dietPlanId" required>'+dietOptions+"</select></div>"
    +'<button type="submit" class="btn">Assign Diet</button></form></div>'
    +'<div class="panel"><div class="panel-head"><h2>Current Assignments</h2><span class="hint">'
    +state.memberDiets.length+" members</span></div>"
    +(assignmentRows
      ?'<div class="table-wrap"><table><thead><tr><th>Member</th><th>Diet Plan</th><th>Calories</th><th>Assigned By</th><th>Date</th></tr></thead><tbody>'
        +assignmentRows+"</tbody></table></div>"
      :emptyState("No diet plans assigned yet","Assign a plan using the form above."))
    +"</div>";
}
function prefillAssignDiet(dietId){
  const select=document.getElementById("assignDietPlanId");
  if(select)select.value=String(dietId);
  const panel=document.getElementById("assignDietPanel");
  if(panel)panel.scrollIntoView({behavior:"smooth",block:"center"});
}
function submitAssignDietForm(event){
  event.preventDefault();
  try{
    const assignment=assignDiet(event.target.memberId.value,event.target.dietPlanId.value);
    errorMessage="";
    showToast(dietById(assignment.dietPlanId).name+" diet assigned to "
      +memberById(assignment.memberId).name+".");
  }catch(e){fail(e);}
  return false;
}
function dietFormHtml(){
  const field=(id,label,placeholder,rows)=>
    '<div class="form-group"><label for="'+id+'">'+label+"</label>"
    +'<textarea id="'+id+'" name="'+id+'" rows="'+rows+'" placeholder="'+placeholder+'" required></textarea></div>';
  return stripHtml("","36% 55%","tint-lime","Diet plans","Add Diet Plan",
      "Create a meal plan by goal and daily calories.")
    +'<div class="panel form-card"><h2>Add a Diet Plan</h2>'
    +'<p class="subtitle">General guidance only — not medical advice.</p>'
    +'<form onsubmit="return submitDietForm(event)">'
    +'<div class="form-group"><label for="dietName">Plan Name</label>'
    +'<input type="text" id="dietName" name="dietName" placeholder="e.g. Weight Loss" required autofocus></div>'
    +'<div class="form-group"><label for="calories">Calories per Day (kcal)</label>'
    +'<input type="number" id="calories" name="calories" min="1" placeholder="2000" required></div>'
    +'<div class="form-group"><label for="goal">Goal</label>'
    +'<input type="text" id="goal" name="goal" placeholder="e.g. Lose fat steadily"></div>'
    +field("breakfast","Breakfast","e.g. 2 idli + sambar",2)
    +field("lunch","Lunch","e.g. Rice, dal, vegetable poriyal, curd",2)
    +field("dinner","Dinner","e.g. 2 phulka + paneer curry",2)
    +'<div class="form-group"><label for="snacks">Snacks</label>'
    +'<textarea id="snacks" name="snacks" rows="2" placeholder="e.g. Buttermilk, fruit, roasted chana"></textarea></div>'
    +'<div class="row-actions"><button type="submit" class="btn">Add Diet Plan</button>'
    +'<button type="button" class="btn btn-outline" onclick="go(\'diet\')">Cancel</button></div>'
    +"</form></div>";
}
function submitDietForm(event){
  event.preventDefault();
  const form=event.target;
  try{
    const diet=addDietPlan(form.dietName.value,form.calories.value,form.goal.value,
      form.breakfast.value,form.lunch.value,form.dinner.value,form.snacks.value);
    go("diet");
    showToast("Diet plan added: "+diet.name+" (≈"+diet.calories+" kcal/day).");
  }catch(e){fail(e);}
  return false;
}

// ---------- Trainers & Ratings (admin + trainer view) ----------
function ratingsHtml(){
  const total=state.ratings.length;
  const avg=averageRating();
  const dist=[5,4,3,2,1].map(stars=>{
    const count=state.ratings.filter(r=>r.stars===stars).length;
    const percent=total?Math.round(100*count/total):0;
    return '<div class="dist-row"><span><b>'+stars+"</b> ★</span>"
      +'<div class="mini-track"><div class="mini-fill" style="width:'+percent+'%"></div></div>'
      +'<span class="value">'+count+"</span></div>";
  }).join("");
  const rows=[...state.ratings].sort((a,b)=>b.date-a.date||b.id-a.id).map(r=>{
    const m=memberById(r.memberId);
    return '<div class="list-row">'+(m?avatarHtml(m.name,m.id):"")
      +'<div class="grow"><b>'+(m?esc(m.name):"Member")+"</b>"
      +"<small>"+fmtNice(r.date)+" · for "+esc(trainerLabel(r.trainerId,r.trainerName))+"</small>"
      +(r.comment?'<div style="font-size:14px;margin-top:2px">“'+esc(r.comment)+'”</div>':"")
      +"</div>"+starsHtml(r.stars)+"</div>";
  }).join("");
  return stripHtml("gym-ratings.webp","50% 42%","tint-warm","Trainers \u00b7 Trainer feedback","Trainers & Ratings",
      isAdmin()?"Admin: add trainer details here with the Add Trainer form below, or edit a trainer card. Members rate from their own login (one rating per day)."
        :"Meet our trainers and see what members say about them. Members rate from their own login (one rating per day).")
    +trainersSectionHtml()
    +'<div class="panel" style="margin-bottom:20px"><div class="coach-card">'
    +'<div class="coach-avatar" aria-hidden="true">HT</div>'
    +'<div style="flex:1;min-width:220px"><div class="coach-role">Head Coach</div>'
    +'<div class="coach-name">All Trainers</div>'
    +'<div class="stars" aria-hidden="true">★★★★★</div>'
    +'<div style="color:var(--muted);font-weight:650">Rated by <b>'+total+'</b> members · average <b>'
    +avg.toFixed(1)+'</b> / 5</div></div>'
    +'<div class="rating-big">'+avg.toFixed(1)+'</div></div></div>'
    +'<div class="grid-main section-gap">'
    +'<div class="panel"><div class="panel-head"><h2>All Ratings</h2><span class="hint">'+total+" ratings</span></div>"
    +(rows?'<div class="list-rows">'+rows+"</div>"
      :emptyState("No ratings yet","Member ratings will appear here."))
    +"</div>"
    +'<div class="panel"><div class="panel-head"><h2>Average Rating</h2></div>'
    +'<div style="text-align:center;padding:8px 0 4px"><div style="font-size:52px;font-weight:800;letter-spacing:-.02em;line-height:1">'
    +avg.toFixed(1)+'</div><div style="margin:6px 0">'+starsHtml(Math.round(avg))+"</div>"
    +'<div style="color:var(--muted);font-weight:650">from '+total+" member rating"+(total===1?"":"s")+"</div></div>"
    +dist+"</div></div>";
}

// ---------- Member area (MEMBER role) ----------
function myProfileHtml(){
  const m=memberById(currentUser.memberId);
  if(!m)return emptyState("Profile not found","Your member record could not be found. Please contact the gym admin.");
  const stats=memberStats(m.id);
  const history=stats.memberWorkouts;
  const weights=history.map(w=>w.weight);
  const renewalRows=stats.memberRenewals.map(r=>"<tr><td><b>"+esc(r.planName)+"</b></td>"
    +"<td>"+money(r.fee)+"</td><td>"+fmtNice(r.startDate)+"</td><td>"+fmtNice(r.endDate)+"</td></tr>").join("");
  const workoutRows=[...history].reverse().map(w=>"<tr><td>"+fmtNice(w.workoutDate)+"</td>"
    +"<td>"+esc(w.activity)+"</td><td>"+w.minutes+"</td><td>"+w.weight+" kg</td>"
    +'<td><span class="chip">≈'+workoutKcal(w)+" kcal</span></td></tr>").join("");
  const myRatings=state.ratings.filter(r=>r.memberId===m.id)
    .sort((a,b)=>b.date-a.date||b.id-a.id);
  const ratedToday=myRatings.some(r=>fmt(r.date)===fmt(T));
  const starButtons=[1,2,3,4,5].map(n=>
    '<button type="button" id="starBtn'+n+'" class="'+(n<=selectedStars?"on":"")
    +'" onclick="setStars('+n+')" aria-label="'+n+' star'+(n>1?"s":"")+'">★</button>').join("");
  const myRatingRows=myRatings.map(r=>
    '<div class="list-row"><div class="grow"><b>'+fmtNice(r.date)+" · "+esc(trainerLabel(r.trainerId,r.trainerName))+"</b>"
    +(r.comment?'<small>“'+esc(r.comment)+'”</small>':"")+"</div>"+starsHtml(r.stars)+"</div>").join("");

  return '<div class="hero hero-cine">'+heroLayersHtml("gym-profile.webp")+dumbbellHtml("db-hero")+'<div class="hero-inner">'
    +'<div class="hero-eyebrow">Your Training Floor</div>'
    +'<h1>Hello, <span class="lime-grad">'+esc(m.name.split(" ")[0])+"</span></h1>"
    +'<div class="hero-date">Your membership is '
    +(isActive(m)?"<b>ACTIVE</b> — "+daysLeftLabel(m).toLowerCase()
      +", valid until "+fmtNice(m.validUntil)
      :"<b>EXPIRED</b> — please ask the gym admin to renew your plan")
    +".</div>"
    +'<div class="hero-stats">'
    +'<div class="hero-stat"><div class="n">'+(m.validUntil?Math.max(daysLeft(m),0):0)+'</div><div class="l">Days Left</div></div>'
    +'<div class="hero-stat"><div class="n"><span class="lime">'+stats.attendanceThisMonth+'</span></div><div class="l">Visits This Month</div></div>'
    +'<div class="hero-stat"><div class="n">'+stats.streak+'</div><div class="l">Day Streak</div></div>'
    +'<div class="hero-stat"><div class="n">'+(stats.latestWeight===null?"—":stats.latestWeight+'<small style="font-size:14px"> kg</small>')+'</div><div class="l">Latest Weight</div></div>'
    +"</div></div></div>"
    +profileHeadHtml(m,stats,"")
    +caloriePanelHtml(m)
    +memberCard3dHtml(m,stats)
    +'<div class="grid-2 section-gap"><div>'+dietPanelHtml(m)+"</div>"
    +'<div class="panel">'+calendarHtml(m.id)+"</div></div>"
    +'<div class="panel"><div class="panel-head"><h2>Log My Workout &amp; Weight</h2></div>'
    +workoutFormHtml(m.id,"myProfile")+"</div>"
    +'<div class="panel"><div class="panel-head"><h2>My Body-Weight Progress</h2>'
    +(history.length?'<span class="hint">Latest <b>'+stats.latestWeight+" kg</b> · Min "
      +Math.min(...weights)+" kg · Max "+Math.max(...weights)+" kg</span>":"")
    +"</div>"
    +(history.length?weightChartSvg(history)
      :emptyState("No weight records yet","Log a workout above to start your weight progress chart."))
    +"</div>"
    +'<div class="grid-2 section-gap">'
    +'<div class="panel"><div class="panel-head"><h2>Rate Your Trainer</h2>'
    +'<span class="hint">★ '+averageRating().toFixed(1)+" average</span></div>"
    +(ratedToday
      ?'<div class="alert alert-success" style="margin-bottom:10px"><span aria-hidden="true">✓</span><span>'
        +"You have already rated a trainer today. You can rate again tomorrow.</span></div>"
      :"")
    +'<form onsubmit="return submitRating(event)">'
    +'<div class="form-group"><label for="ratingTrainer">Choose Trainer</label>'
    +'<select id="ratingTrainer" name="trainerId" required>'+trainerOptionsHtml()+'</select></div>'
    +'<div class="form-group"><label>Your Rating</label>'
    +'<div class="star-input" role="radiogroup" aria-label="Star rating">'+starButtons+"</div>"
    +'<div class="help" id="starHelp">'+(selectedStars?selectedStars+" of 5 stars selected":"Tap a star to rate (1 to 5). One rating per day.")+"</div></div>"
    +'<div class="form-group"><label for="ratingComment">Comment (optional)</label>'
    +'<textarea id="ratingComment" name="comment" rows="2" placeholder="How was your training today?"></textarea></div>'
    +'<button type="submit" class="btn">Submit Rating</button></form>'
    +(myRatingRows?'<div class="panel-head" style="margin-top:22px"><h2>My Past Ratings</h2></div>'
      +'<div class="list-rows">'+myRatingRows+"</div>":"")
    +"</div>"
    +'<div class="panel"><div class="panel-head"><h2>My Renewals</h2></div>'
    +(renewalRows
      ?'<div class="table-wrap"><table><thead><tr><th>Plan</th><th>Fee</th><th>Start</th><th>Valid Until</th></tr></thead><tbody>'
        +renewalRows+"</tbody></table></div>"
      :emptyState("No renewals yet","Your renewal history will appear here."))
    +'<p style="color:var(--muted);font-size:12.5px;margin-top:10px">To renew, please visit the gym desk — the admin will renew your plan.</p>'
    +"</div></div>"
    +'<div class="panel"><div class="panel-head"><h2>My Workout History</h2><span class="hint">'
    +stats.workoutCount+" sessions · "+stats.totalWorkoutMinutes+" minutes total</span></div>"
    +(workoutRows
      ?'<div class="table-wrap"><table><thead><tr><th>Date</th><th>Activity</th><th>Minutes</th><th>Weight</th><th>Calories</th></tr></thead><tbody>'
        +workoutRows+"</tbody></table></div>"
      :emptyState("No workouts yet","Logged workouts will appear here."))
    +"</div>";
}
function setStars(n){
  selectedStars=n;
  for(let i=1;i<=5;i++){
    const btn=document.getElementById("starBtn"+i);
    if(btn)btn.classList.toggle("on",i<=n);
  }
  const help=document.getElementById("starHelp");
  if(help)help.textContent=n+" of 5 stars selected";
}
function submitRating(event){
  event.preventDefault();
  try{
    const rating=addRating(currentUser.memberId,event.target.trainerId.value,
      selectedStars,event.target.comment.value);
    selectedStars=0;errorMessage="";
    showToast("Thanks! You rated "+rating.trainerName+" "+rating.stars+" star"+(rating.stars>1?"s":"")+".");
  }catch(e){fail(e);}
  return false;
}


// ---------- Premium 3D: motion, palette, bell, analytics, confetti ----------
const REDUCED=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE_POINTER=window.matchMedia&&window.matchMedia("(pointer: fine)").matches;
let pendingConfetti=0,lastEnhanceKey="",bellOpen=false;
function relTime(date){
  const d=Math.round((T-date)/86400000);
  if(d<=0)return"Today";if(d===1)return"Yesterday";
  if(d<7)return d+" days ago";if(d<30)return Math.floor(d/7)+" wk ago";
  return Math.floor(d/30)+" mo ago";
}
function activityFeedHtml(){
  const items=[];
  state.renewals.forEach(r=>{const m=memberById(r.memberId);if(m)items.push({date:r.startDate,icon:"renewals",
    text:"<b>"+esc(m.name)+"</b> renewed — "+esc(r.planName)+" plan",sub:"Valid until "+fmtNice(r.endDate)});});
  state.attendance.forEach(a=>{const m=memberById(a.memberId);if(m)items.push({date:a.visitDate,icon:"attendance",
    text:"<b>"+esc(m.name)+"</b> checked in",sub:"Gym visit recorded"});});
  state.workouts.forEach(w=>{const m=memberById(w.memberId);if(m)items.push({date:w.workoutDate,icon:"workouts",
    text:"<b>"+esc(m.name)+"</b> logged "+esc(w.activity),sub:w.minutes+" minutes · "+w.weight+" kg"});});
  state.ratings.forEach(r=>{const m=memberById(r.memberId);if(m)items.push({date:r.date,icon:"ratings",
    text:"<b>"+esc(m.name)+"</b> rated the trainer "+r.stars+" ★",sub:r.comment?esc(r.comment):"Trainer rating"});});
  items.sort((a,b)=>b.date-a.date);
  const rows=items.slice(0,6).map(i=>'<div class="feed-row"><span class="feed-ico">'+ICONS[i.icon]+'</span>'
    +'<div class="grow">'+i.text+"<small>"+i.sub+'</small></div><span class="feed-when">'+relTime(i.date)+"</span></div>").join("");
  return '<div class="panel"><div class="panel-head"><h2>Live Activity</h2><span class="hint">Latest first</span></div>'
    +(rows||emptyState("No activity yet","Renewals, check-ins and workouts will appear here."))+"</div>";
}
function heroDecorHtml(){
  return '<div class="hero-decor" aria-hidden="true"><div class="hero-grid"></div>'
    +'<div class="hero-ring r1"></div><div class="hero-ring r2"></div><div class="hero-ring r3"></div>'
    +'<div class="hero-sphere s1"></div><div class="hero-sphere s2"></div><div class="hero-sphere s3"></div></div>';
}
function memberCard3dHtml(m,stats){
  const daysInMonth=new Date(T.getFullYear(),T.getMonth()+1,0).getDate();
  const elapsed=Math.min(T.getDate(),daysInMonth);
  const pct=Math.min(100,Math.round(100*stats.attendanceThisMonth/Math.max(elapsed,1)));
  const dash=(2*Math.PI*34*pct/100).toFixed(1);
  return '<div class="grid-2 section-gap"><div class="member3d-wrap"><div class="member3d tilt" id="memberCard3d">'
    +'<div class="m3-bg card-gradient" aria-hidden="true"></div>'
    +'<div class="m3-shade" aria-hidden="true"></div><div class="film-grain" aria-hidden="true"></div>'
    +'<div class="m3-top"><div class="m3-brand">Gym Membership<br>and <b>Fitness Tracker</b></div>'+statusBadge(m)+"</div>"
    +'<div class="m3-chip" aria-hidden="true"></div>'
    +'<div class="m3-name">'+esc(m.name)+'</div><div class="m3-email">'+esc(m.email)+"</div>"
    +'<div class="m3-code-row">'+memberCodeHtml(m,64)
    +'<div class="m3-code-note">Show this member code at the desk for quick check-in.</div></div>'
    +'<div class="m3-meta"><div><div class="l">Member Code</div><div class="v">'+memberCode(m)+"</div></div>"
    +'<div><div class="l">Member Since</div><div class="v">'+fmtNice(stats.memberSince)+"</div></div>"
    +'<div><div class="l">Valid Until</div><div class="v">'+(m.validUntil?fmtNice(m.validUntil):"Not activated")+"</div></div>"
    +'<div><div class="l">Time Left</div><div class="v">'+daysLeftLabel(m)+"</div></div></div>"
    +"</div></div>"
    +'<div class="panel"><div class="panel-head"><h2>Attendance This Month</h2><span class="hint">'
    +T.toLocaleDateString("en-GB",{month:"long",year:"numeric"})+'</span></div><div class="ring-wrap">'
    +'<svg width="104" height="104" viewBox="0 0 84 84" role="img" aria-label="Attendance progress ring">'
    +'<circle cx="42" cy="42" r="34" fill="none" stroke="#EFF7DC" stroke-width="10"/>'
    +'<circle class="ring-anim" data-dash="'+dash+'" cx="42" cy="42" r="34" fill="none" stroke="#0E7C6B" stroke-width="10" stroke-linecap="round" stroke-dasharray="0 213.6" transform="rotate(-90 42 42)"/>'
    +'<text x="42" y="41" text-anchor="middle" font-size="17" font-weight="850" fill="#0B3D36">'+stats.attendanceThisMonth+"</text>"
    +'<text x="42" y="56" text-anchor="middle" font-size="8.5" font-weight="750" fill="#5C6F6A">VISITS</text></svg>'
    +'<div><div class="insight-num">'+pct+'%</div><p class="analytics-note">'+stats.attendanceThisMonth
    +" visit"+(stats.attendanceThisMonth===1?"":"s")+" in the first "+elapsed+" day"+(elapsed===1?"":"s")
    +" of this month · "+stats.streak+" day streak · "+stats.totalVisits+" total visits.</p></div>"
    +"</div></div></div>";
}
// ----- Analytics (admin + trainer) -----
function monthBuckets(valueFn){
  const out=[];
  for(let i=5;i>=0;i--){
    const first=new Date(T.getFullYear(),T.getMonth()-i,1);
    const next=new Date(T.getFullYear(),T.getMonth()-i+1,1);
    out.push({label:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][first.getMonth()],
      value:valueFn(first,next)});
  }
  const max=Math.max(...out.map(b=>b.value),0);
  out.forEach(b=>b.percent=max===0?0:Math.round(100*b.value/max));
  return out;
}
function analyticsData(){
  // Retention = active / total members (same definition as the real app's
  // AnalyticsService.getRetention: active = validUntil >= today).
  const totalMembers=state.members.length;
  const activeMembersCount=state.members.filter(isActive).length;
  const retention=totalMembers?Math.round(100*activeMembersCount/totalMembers):0;
  const firstRenewal={};
  [...state.renewals].sort((a,b)=>a.startDate-b.startDate).forEach(r=>{
    if(!(r.memberId in firstRenewal))firstRenewal[r.memberId]=r.startDate;});
  const valueBars=monthBuckets((f,n)=>state.renewals
    .filter(r=>r.startDate>=f&&r.startDate<n).reduce((s,r)=>s+Number(r.fee),0));
  const newBars=monthBuckets((f,n)=>Object.values(firstRenewal).filter(d=>d>=f&&d<n).length);
  const weekdayNames=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const weekdayCounts=[0,0,0,0,0,0,0];
  state.attendance.forEach(a=>{weekdayCounts[(a.visitDate.getDay()+6)%7]++;});
  const maxWeekday=Math.max(...weekdayCounts,0);
  const weekdayBars=weekdayNames.map((label,i)=>({label,value:weekdayCounts[i],
    percent:maxWeekday?Math.round(100*weekdayCounts[i]/maxWeekday):0}));
  const busiest=weekdayNames[weekdayCounts.indexOf(maxWeekday)]||"—";
  const planMix=state.plans.map(p=>({label:p.name,value:planRenewalCount(p)}))
    .filter(p=>p.value>0).sort((a,b)=>b.value-a.value);
  const dietCounts=state.dietPlans.map(d=>({label:d.name,
    value:state.memberDiets.filter(a=>a.dietPlanId===d.id).length}));
  const maxDiet=Math.max(...dietCounts.map(d=>d.value),0);
  dietCounts.forEach(d=>d.percent=maxDiet?Math.round(100*d.value/maxDiet):0);
  return{retention,activeMembersCount,totalMembers,valueBars,newBars,weekdayBars,busiest,
    busiestCount:maxWeekday,planMix,dietCounts,
    totalRenewalValue:state.renewals.reduce((s,r)=>s+Number(r.fee),0)};
}
function planMixDonut(planMix){
  const colors=["#0E7C6B","#7FB069","#0B3D36","#7FC8B5","#D8CCA9","#14957E"];
  const total=planMix.reduce((s,p)=>s+p.value,0);
  const C=251.2;let offset=0,segments="";
  planMix.forEach((p,i)=>{
    const len=total?C*p.value/total:0;
    segments+='<circle cx="50" cy="50" r="40" fill="none" stroke="'+colors[i%colors.length]
      +'" stroke-width="13" stroke-dasharray="'+Math.max(len-2,0).toFixed(1)+" "+C
      +'" stroke-dashoffset="'+(-offset).toFixed(1)+'" transform="rotate(-90 50 50)"/>';
    offset+=len;
  });
  const legend=planMix.map((p,i)=>'<div><span class="legend-dot" style="background:'
    +colors[i%colors.length]+'"></span>'+esc(p.label)+" — "+p.value+" renewal"+(p.value===1?"":"s")
    +" ("+(total?Math.round(100*p.value/total):0)+"%)</div>").join("");
  return '<div class="donut-wrap"><svg width="132" height="132" viewBox="0 0 100 100" role="img" aria-label="Plan mix donut chart">'
    +'<circle cx="50" cy="50" r="40" fill="none" stroke="#EFF7DC" stroke-width="13"/>'+segments
    +'<text x="50" y="48" text-anchor="middle" font-size="17" font-weight="850" fill="#0B3D36">'+total+"</text>"
    +'<text x="50" y="63" text-anchor="middle" font-size="9" font-weight="750" fill="#5C6F6A">RENEWALS</text></svg>'
    +'<div class="donut-legend">'+(legend||"<div>No renewals yet</div>")+"</div></div>";
}
function analyticsHtml(){
  const d=analyticsData();
  const expiring=expiringSoon();
  const popular=d.planMix.length?d.planMix[0]:null;
  const totalRatings=state.ratings.length;
  const dist=[5,4,3,2,1].map(stars=>{
    const count=state.ratings.filter(r=>r.stars===stars).length;
    const percent=totalRatings?Math.round(100*count/totalRatings):0;
    return '<div class="dist-row"><span><b>'+stars+'</b> ★</span><div class="mini-track"><div class="mini-fill" style="width:'
      +percent+'%"></div></div><span class="value">'+count+"</span></div>";
  }).join("");
  const valueBars=d.valueBars.map(b=>({label:b.label,percent:b.percent,
    value:b.value?"₹"+(b.value>=1000?(Math.round(b.value/100)/10)+"k":b.value):"0"}));
  const insight=(label,num,note)=>'<div class="card tilt"><div class="label">'+label
    +'</div><div class="insight-num">'+num+'</div><div class="context">'+note+"</div></div>";
  return stripHtml("gym-analytics.webp","50% 42%","tint-teal","Reports","Analytics",
      "Live insights computed from the current demo data in this browser — renewals, attendance, diet assignments and ratings.")
    +'<div class="page-head">'
    +'<button type="button" class="btn no-print" onclick="window.print()">Print Summary</button></div>'
    +'<div class="cards">'
    +insight("Member Retention",'<span id="analyticsRetention">'+d.retention+"</span>%",
      "<b>"+d.activeMembersCount+" of "+d.totalMembers+"</b> members active · Retention = active ÷ total members")
    +insight("Expiring in 7 Days",expiring.length,
      expiring.length?esc(expiring.map(m=>m.name.split(" ")[0]).join(", ")):"Nobody expires this week")
    +insight("Busiest Day",d.busiest,"<b>"+d.busiestCount+"</b> check-ins recorded on this weekday")
    +insight("Most Popular Plan",popular?esc(popular.label):"—",
      popular?"<b>"+popular.value+"</b> renewals · total renewal value <b>"+money(d.totalRenewalValue)+"</b>":"No renewals yet")
    +"</div>"
    +'<div class="grid-2 section-gap">'
    +'<div class="panel"><div class="panel-head"><h2>Renewal Value — Last 6 Months</h2><span class="hint">Plan fees by renewal start month</span></div>'
    +barChart(valueBars,"Bar chart of renewal value by month")
    +'<p class="analytics-note">Renewal value = sum of plan fees for renewals starting in that month (demo data, no payment is collected).</p></div>'
    +'<div class="panel"><div class="panel-head"><h2>New Memberships — Last 6 Months</h2><span class="hint">By first renewal</span></div>'
    +barChart(d.newBars,"Bar chart of new memberships by first renewal month")
    +'<p class="analytics-note">Counted honestly by each member\'s first renewal month — the earliest membership record available.</p></div>'
    +"</div>"
    +'<div class="grid-2 section-gap">'
    +'<div class="panel"><div class="panel-head"><h2>Peak Attendance by Weekday</h2><span class="hint">All recorded check-ins</span></div>'
    +barChart(d.weekdayBars,"Bar chart of attendance by weekday")+"</div>"
    +'<div class="panel"><div class="panel-head"><h2>Plan Mix</h2><span class="hint">Share of all renewals</span></div>'
    +planMixDonut(d.planMix)+"</div></div>"
    +'<div class="grid-2">'
    +'<div class="panel"><div class="panel-head"><h2>Diet Plan Assignments</h2><span class="hint">'
    +state.memberDiets.length+' members on a plan</span></div>'+miniBars(d.dietCounts)
    +'<p class="analytics-note">General guidance only — not medical advice.</p></div>'
    +'<div class="panel"><div class="panel-head"><h2>Trainer Rating Distribution</h2><span class="hint">★ '
    +averageRating().toFixed(1)+" average · "+totalRatings+' ratings</span></div>'+dist+"</div></div>"
    +topBurnersHtml()
    +analyticsExtraHtml();
}
// ----- Analytics additions: churn, forecast, heatmap, leaderboard -----
function analyticsExtraHtml(){
  const visits30=m=>state.attendance.filter(a=>a.memberId===m.id&&a.visitDate>addDays(T,-30)&&a.visitDate<=T).length;
  const churn=state.members.filter(m=>isActive(m)&&daysLeft(m)<=14&&visits30(m)<4)
    .sort((a,b)=>daysLeft(a)-daysLeft(b));
  const churnRows=churn.map(m=>'<div class="list-row">'+avatarHtml(m.name,m.id)
    +'<div class="grow"><b>'+esc(m.name)+"</b><small>"+memberCode(m)+" · "+daysLeftLabel(m)
    +" · "+visits30(m)+" visit"+(visits30(m)===1?"":"s")+" in last 30 days</small></div>"
    +'<span class="badge badge-expiring">Churn risk</span></div>').join("");
  const lastFee=m=>{
    const r=[...state.renewals].filter(x=>x.memberId===m.id)
      .sort((a,b)=>b.startDate-a.startDate||b.id-a.id)[0];
    return r?Number(r.fee):0;
  };
  const forecastMembers=state.members.filter(m=>isActive(m)&&daysLeft(m)<=30)
    .sort((a,b)=>daysLeft(a)-daysLeft(b));
  const forecastTotal=forecastMembers.reduce((sum,m)=>sum+lastFee(m),0);
  const forecastRows=forecastMembers.map(m=>'<div class="list-row"><div class="grow"><b>'
    +esc(m.name)+"</b><small>Expires "+fmtNice(m.validUntil)+" · "+daysLeftLabel(m)
    +"</small></div>"+'<span class="chip">'+money(lastFee(m))+"</span></div>").join("");
  // Heatmap: weekday rows x last 4 weeks (Monday-start weeks)
  const monday=addDays(T,-((T.getDay()+6)%7));
  const weekStarts=[-21,-14,-7,0].map(o=>addDays(monday,o));
  const dayNames=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const cellCount=date=>state.attendance.filter(a=>fmt(a.visitDate)===fmt(date)).length;
  let heatMax=0;
  const heatGrid=dayNames.map((label,di)=>weekStarts.map(ws=>{
    const date=addDays(ws,di),count=date>T?null:cellCount(date);
    if(count!==null&&count>heatMax)heatMax=count;
    return{date,count};
  }));
  const heatHead='<div class="heat-cell heat-head"></div>'+weekStarts.map((ws,i)=>
    '<div class="heat-cell heat-head">'+(i===3?"This week":"Week of "+ws.toLocaleDateString("en-GB",{day:"numeric",month:"short"}))+"</div>").join("");
  const heatRows=heatGrid.map((row,di)=>'<div class="heat-cell heat-day">'+dayNames[di]+"</div>"
    +row.map(cell=>{
      if(cell.count===null)return '<div class="heat-cell heat-future" title="'+fmtNice(cell.date)+'">·</div>';
      const alpha=heatMax?0.08+0.82*(cell.count/heatMax):0.08;
      const style=cell.count?' style="background:rgba(20,50,74,'+alpha.toFixed(2)+');color:'
        +(alpha>0.8?"#FFFFFF":"#14324A")+'"':"";
      return '<div class="heat-cell"'+style+' title="'+fmtNice(cell.date)+": "+cell.count+' check-in'+(cell.count===1?"":"s")+'">'+cell.count+"</div>";
    }).join("")).join("");
  const leaders=[...state.members].map(m=>({m,visits:visits30(m),
      minutes:state.workouts.filter(w=>w.memberId===m.id&&w.workoutDate>addDays(T,-30)).reduce((sum,w)=>sum+w.minutes,0)}))
    .sort((a,b)=>b.visits-a.visits||b.minutes-a.minutes||a.m.name.localeCompare(b.m.name)).slice(0,5);
  const leaderRows=leaders.map((row,i)=>'<div class="list-row"><span class="rank-badge">'+(i+1)+"</span>"
    +avatarHtml(row.m.name,row.m.id)
    +'<div class="grow"><b>'+esc(row.m.name)+"</b><small>"+row.minutes+" workout minutes in last 30 days</small></div>"
    +'<span class="chip">'+row.visits+" visits</span></div>").join("");
  const classPop=state.classes.map(c=>({label:c.name,
    value:state.classBookings.filter(b=>b.classId===c.id).length}))
    .sort((a,b)=>b.value-a.value||a.label.localeCompare(b.label));
  const maxPop=Math.max(...classPop.map(c=>c.value),0);
  classPop.forEach(c=>c.percent=maxPop?Math.round(100*c.value/maxPop):0);
  const eqWorking=state.equipment.filter(e=>e.status==="Working").length;
  const eqDue=state.equipment.filter(equipmentDue).length;
  const eqPct=state.equipment.length?Math.round(100*eqWorking/state.equipment.length):0;
  const zones=[...new Set(state.equipment.map(e=>e.zone))].map(zone=>{
    const list=state.equipment.filter(e=>e.zone===zone);
    const ok=list.filter(e=>e.status==="Working").length;
    return{label:zone,value:ok+" / "+list.length,percent:list.length?Math.round(100*ok/list.length):0};
  });
  return '<div class="grid-2 section-gap" style="margin-top:20px">'
    +'<div class="panel"><div class="panel-head"><h2>Churn Risk</h2><span class="hint">Expiring in 14 days · under 4 visits in 30 days</span></div>'
    +(churnRows?'<div class="list-rows">'+churnRows+"</div>"
      :emptyState("No churn risk","Nobody expiring soon has low attendance."))
    +'<p class="analytics-note">Call or remind these members before their plan ends.</p></div>'
    +'<div class="panel"><div class="panel-head"><h2>Renewal Forecast — Next 30 Days</h2><span class="hint">At last plan fee</span></div>'
    +'<div class="insight-num">'+money(forecastTotal)+'</div>'
    +'<p class="analytics-note"><b>'+forecastMembers.length+"</b> member"+(forecastMembers.length===1?"":"s")
    +" expiring in the next 30 days, valued at each member's last renewal fee.</p>"
    +(forecastRows?'<div class="list-rows">'+forecastRows+"</div>":"")
    +"</div></div>"
    +'<div class="panel"><div class="panel-head"><h2>Attendance Heatmap</h2><span class="hint">Check-ins by weekday · last 4 weeks</span></div>'
    +'<div class="heat-grid">'+heatHead+heatRows+"</div>"
    +'<p class="analytics-note">Darker cells mean more check-ins that day. Future days are dotted.</p></div>'
    +'<div class="grid-3">'
    +'<div class="panel"><div class="panel-head"><h2>Consistency Leaderboard</h2><span class="hint">Top 5 · last 30 days</span></div>'
    +(leaderRows?'<div class="list-rows">'+leaderRows+"</div>":emptyState("No visits yet","Check-ins will build the leaderboard."))
    +"</div>"
    +'<div class="panel"><div class="panel-head"><h2>Class Popularity</h2><span class="hint">Total bookings</span></div>'
    +miniBars(classPop)
    +'<p class="analytics-note"><a href="#" onclick="go(\'classes\');return false">Open class schedule</a></p></div>'
    +'<div class="panel"><div class="panel-head"><h2>Equipment Health</h2><span class="hint">Working by zone</span></div>'
    +'<div class="insight-num">'+eqPct+'%</div>'
    +'<p class="analytics-note"><b>'+eqWorking+" of "+state.equipment.length+"</b> equipment types working · <b>"
    +eqDue+"</b> due for service (over 90 days).</p>"
    +miniBars(zones)
    +'<p class="analytics-note"><a href="#" onclick="go(\'equipment\');return false">Open equipment page</a></p></div>'
    +"</div>";
}
// ----- Notifications bell -----
function bellData(){
  if(isMember()){
    const m=memberById(currentUser.memberId);
    const notice=m&&(isExpiring(m)||!isActive(m));
    return{count:notice?1:0,member:m,notice};
  }
  const expiring=expiringSoon();
  const expired=state.members.filter(m=>!isActive(m));
  return{count:expiring.length+expired.length,expiring,expired};
}
function bellHtml(){
  const d=bellData();
  let items="";
  if(isMember()){
    items=d.notice
      ?'<button type="button" class="bell-item" onclick="go(\'myProfile\')">'+avatarHtml(d.member.name,d.member.id)
        +'<span class="grow"><b>Your membership</b><small>'+daysLeftLabel(d.member)
        +(d.member.validUntil?" · valid until "+fmtNice(d.member.validUntil):"")
        +"</small></span>"+statusBadge(d.member)+"</button>"
      :'<div class="bell-foot" style="border:none;margin:0">Your membership is active — no expiry notice.</div>';
  }else{
    items=d.expiring.map(m=>'<button type="button" class="bell-item" onclick="go(\'memberDetails\','+m.id+')">'
      +avatarHtml(m.name,m.id)+'<span class="grow"><b>'+esc(m.name)+"</b><small>"
      +daysLeftLabel(m)+" · valid until "+fmtNice(m.validUntil)+"</small></span>"+daysChip(m)+"</button>").join("");
    if(!d.expiring.length)items='<div class="bell-foot" style="border:none;margin:0">No memberships expire in the next 7 days.</div>';
    items+='<div class="bell-foot">'+d.expired.length+' expired member'+(d.expired.length===1?"":"s")
      +' — <a href="#" onclick="setMemberFilter(\'expired\');return false">view expired members</a><br>'
      +todayCheckIns().length+" check-in"+(todayCheckIns().length===1?"":"s")+" today</div>";
  }
  return '<div class="bell-wrap"><button type="button" class="bell-btn" id="bellBtn" aria-label="Notifications" aria-haspopup="true" onclick="toggleBell(event)">'
    +'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg>'
    +(d.count?'<span class="bell-badge" id="bellBadge">'+d.count+"</span>":"")
    +'</button><div class="bell-drop" id="bellDrop" role="menu"><h3>Notifications</h3>'+items+"</div></div>";
}
function toggleBell(event){
  event.stopPropagation();
  bellOpen=!bellOpen;
  const drop=document.getElementById("bellDrop");
  if(drop)drop.classList.toggle("open",bellOpen);
}
document.addEventListener("click",e=>{
  if(bellOpen&&!e.target.closest(".bell-wrap")){
    bellOpen=false;
    const drop=document.getElementById("bellDrop");
    if(drop)drop.classList.remove("open");
  }
});
// ----- Command palette -----
let paletteItems=[],paletteSel=0;
function paletteHtml(){
  return '<div class="palette-overlay" id="paletteOverlay" onclick="if(event.target===this)closePalette()">'
    +'<div class="palette" role="dialog" aria-label="Command palette">'
    +'<input type="text" id="paletteInput" placeholder="Search pages and members…" autocomplete="off" '
    +'oninput="paletteSearch(this.value)" onkeydown="paletteKey(event)">'
    +'<div class="palette-list" id="paletteList"></div>'
    +'<div class="palette-foot"><span>↑↓ Navigate</span><span>Enter Open</span><span>Esc Close</span></div>'
    +"</div></div>";
}
function paletteAllItems(){
  const pages=NAV_BY_ROLE[role()].map(([key,label])=>({tag:"Page",title:label,
    sub:"Open "+label,action:()=>go(key)}));
  if(isAdmin())pages.push({tag:"Action",title:"Register Member",sub:"Add a new member",action:()=>go("memberForm")});
  const members=isMember()?[]:sortedMembers().map(m=>({tag:"Member",title:m.name,
    sub:m.email+" · "+(isActive(m)?"ACTIVE":"EXPIRED")+" · "+daysLeftLabel(m),
    action:()=>go("memberDetails",m.id)}));
  return pages.concat(members);
}
function paletteSearch(query){
  const q=(query||"").trim().toLowerCase();
  paletteItems=paletteAllItems().filter(i=>!q||(i.title+" "+i.sub).toLowerCase().includes(q)).slice(0,9);
  paletteSel=0;renderPaletteList();
}
function renderPaletteList(){
  const list=document.getElementById("paletteList");
  if(!list)return;
  list.innerHTML=paletteItems.length
    ?paletteItems.map((i,idx)=>'<button type="button" class="palette-item'+(idx===paletteSel?" sel":"")
      +'" data-idx="'+idx+'" onclick="paletteChoose('+idx+')"><span class="palette-tag">'+i.tag
      +'</span><span class="grow"><b>'+esc(i.title)+"</b><small>"+esc(i.sub)+"</small></span></button>").join("")
    :'<div class="palette-empty">No matches found.</div>';
}
function paletteChoose(idx){
  const item=paletteItems[idx];
  closePalette();
  if(item)item.action();
}
function paletteKey(event){
  if(event.key==="ArrowDown"){event.preventDefault();paletteSel=Math.min(paletteSel+1,paletteItems.length-1);renderPaletteList();}
  else if(event.key==="ArrowUp"){event.preventDefault();paletteSel=Math.max(paletteSel-1,0);renderPaletteList();}
  else if(event.key==="Enter"){event.preventDefault();paletteChoose(paletteSel);}
  else if(event.key==="Escape"){closePalette();}
}
function openPalette(){
  if(!currentUser)return;
  const overlay=document.getElementById("paletteOverlay");
  if(!overlay)return;
  overlay.classList.add("open");
  const input=document.getElementById("paletteInput");
  input.value="";paletteSearch("");
  setTimeout(()=>input.focus(),30);
}
function closePalette(){
  const overlay=document.getElementById("paletteOverlay");
  if(overlay)overlay.classList.remove("open");
}
document.addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&(e.key==="k"||e.key==="K")){e.preventDefault();openPalette();}
  else if(e.key==="Escape"){closePalette();
    if(bellOpen){bellOpen=false;const d=document.getElementById("bellDrop");if(d)d.classList.remove("open");}}
});
// ----- Confetti (canvas, teal/lime) -----
function confettiBurst(count){
  if(REDUCED)return;
  const canvas=document.getElementById("confettiCanvas");
  if(!canvas)return;
  const ctx=canvas.getContext("2d");
  canvas.width=window.innerWidth;canvas.height=window.innerHeight;
  const colors=["#0E7C6B","#7FB069","#0B3D36","#B9CFA8","#14957E"];
  const parts=Array.from({length:count},()=>({
    x:canvas.width/2+(Math.random()-.5)*canvas.width*.45,y:canvas.height*.28,
    vx:(Math.random()-.5)*11,vy:-(Math.random()*9+5),s:Math.random()*7+4,
    r:Math.random()*Math.PI,vr:(Math.random()-.5)*.3,
    c:colors[Math.floor(Math.random()*colors.length)]}));
  const start=performance.now();
  (function frame(now){
    const t=(now-start)/1000;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    parts.forEach(p=>{
      p.x+=p.vx;p.y+=p.vy;p.vy+=.32;p.r+=p.vr;
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);
      ctx.globalAlpha=Math.max(0,1-t/2.1);ctx.fillStyle=p.c;
      ctx.fillRect(-p.s/2,-p.s/2,p.s,p.s*.62);ctx.restore();
    });
    if(t<2.2)requestAnimationFrame(frame);
    else ctx.clearRect(0,0,canvas.width,canvas.height);
  })(start);
}
// ----- Enhance after each render: tilt, reveal, count-up, clock, charts -----
function animateCount(el){
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
  let node;
  while((node=walker.nextNode())){
    const match=node.textContent.match(/[\d,]+(?:\.\d+)?/);
    if(!match)continue;
    const raw=match[0],target=parseFloat(raw.replace(/,/g,""));
    if(!isFinite(target)||target===0)return;
    const decimals=raw.includes(".")?1:0,prefix=node.textContent.slice(0,match.index),
      suffix=node.textContent.slice(match.index+raw.length),start=performance.now(),dur=950;
    (function step(now){
      const p=Math.min((now-start)/dur,1),eased=1-Math.pow(1-p,3),val=target*eased;
      node.textContent=prefix+(decimals?val.toFixed(1):Math.round(val).toLocaleString("en-IN"))+suffix;
      if(p<1)requestAnimationFrame(step);
    })(start);
    return;
  }
}

let parallaxTicking=false;
function updateScrollParallax(){
  parallaxTicking=false;
  if(REDUCED)return;
  const vh=window.innerHeight;
  document.querySelectorAll("[data-parallax]").forEach(el=>{
    const host=el.closest(".page-strip,.hero")||el.parentElement;
    if(!host)return;
    const r=host.getBoundingClientRect();
    if(r.bottom<-80||r.top>vh+80)return;
    const factor=parseFloat(el.getAttribute("data-parallax"))||0.1;
    const offset=(r.top+r.height/2-vh/2)*-factor;
    const clamped=Math.max(-30,Math.min(30,offset));
    el.style.setProperty("--sy",clamped.toFixed(1)+"px");
  });
}
function setupScrollParallax(){
  if(!window.__cineParallax){
    window.__cineParallax=true;
    window.addEventListener("scroll",()=>{
      if(!parallaxTicking){parallaxTicking=true;requestAnimationFrame(updateScrollParallax);}
    },{passive:true});
    window.addEventListener("resize",updateScrollParallax);
  }
  requestAnimationFrame(updateScrollParallax);
}
let clockTimer=null;
function enhance(){
  bellOpen=false;
  if(typeof initMassFx==="function")initMassFx(); if(window.Dumbbell3D)Dumbbell3D.initAll();
  const key=view+":"+(viewParam||"")+":"+(currentUser?currentUser.username:"login");
  const fresh=key!==lastEnhanceKey;lastEnhanceKey=key;
  // Tilt cards
  if(FINE_POINTER&&!REDUCED){
    document.querySelectorAll(".tilt").forEach(el=>{
      el.addEventListener("mousemove",e=>{
        const r=el.getBoundingClientRect();
        const px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;
        el.classList.add("tilting");
        el.style.transform="perspective(900px) rotateX("+((.5-py)*16).toFixed(2)
          +"deg) rotateY("+((px-.5)*16).toFixed(2)+"deg) translateY(-3px)";
        el.style.setProperty("--gx",(px*100)+"%");
        el.style.setProperty("--gy",(py*100)+"%");
      });
      el.addEventListener("mouseleave",()=>{
        el.classList.remove("tilting");el.style.transform="";
      });
    });
    // Magnetic primary CTA (subtle)
    document.querySelectorAll(".btn-lime").forEach(el=>{
      el.addEventListener("mousemove",e=>{
        const r=el.getBoundingClientRect();
        el.style.transform="translate("+(((e.clientX-r.left)/r.width-.5)*7).toFixed(1)
          +"px,"+(((e.clientY-r.top)/r.height-.5)*5-1).toFixed(1)+"px)";
      });
      el.addEventListener("mouseleave",()=>{el.style.transform="";});
    });
    // Login parallax: background drifts opposite the cursor, card tilts
    const wrap=document.querySelector(".login-wrap");
    if(wrap){
      const bg=wrap.querySelector(".login-bg"),card=wrap.querySelector(".login-card");
      wrap.addEventListener("mousemove",e=>{
        const dx=(e.clientX/window.innerWidth)-.5,dy=(e.clientY/window.innerHeight)-.5;
        if(bg)bg.style.transform="translate3d("+(-dx*20).toFixed(1)+"px,"+(-dy*14).toFixed(1)+"px,0)";
        if(card)card.style.transform="perspective(1100px) rotateY("+(dx*6).toFixed(2)
          +"deg) rotateX("+(-dy*6).toFixed(2)+"deg)";
      });
      wrap.addEventListener("mouseleave",()=>{
        if(bg)bg.style.transform="";if(card)card.style.transform="";
      });
    }
    // Hero mouse parallax (image layer shifts opposite the cursor)
    document.querySelectorAll(".hero-cine").forEach(hero=>{
      hero.addEventListener("mousemove",e=>{
        const r=hero.getBoundingClientRect();
        hero.style.setProperty("--mx",(((e.clientX-r.left)/r.width)-.5).toFixed(3));
        hero.style.setProperty("--my",(((e.clientY-r.top)/r.height)-.5).toFixed(3));
      });
      hero.addEventListener("mouseleave",()=>{
        hero.style.setProperty("--mx","0");hero.style.setProperty("--my","0");
      });
    });
  }
  // Scroll-reveal (IntersectionObserver, staggered) + count-up on entry
  if(fresh&&!REDUCED){
    const blocks=document.querySelectorAll(".page-strip,.hero,.card,.panel,.plan-card,.member3d-wrap");
    const revealEl=(el,i)=>{
      el.style.transitionDelay=(Math.min(i%5,4)*70)+"ms";
      el.classList.add("in");
      el.querySelectorAll(".hero-stat .n,.number,.insight-num").forEach(animateCount);
      setTimeout(()=>{el.style.transitionDelay="";},1100);
    };
    if("IntersectionObserver" in window){
      const io=new IntersectionObserver(entries=>{
        entries.forEach(entry=>{
          if(entry.isIntersecting){
            revealEl(entry.target,Number(entry.target.dataset.revealIdx||0));
            io.unobserve(entry.target);
          }
        });
      },{threshold:.10,rootMargin:"0px 0px -6% 0px"});
      blocks.forEach((el,i)=>{el.classList.add("reveal");el.dataset.revealIdx=i;io.observe(el);});
      setTimeout(()=>blocks.forEach((el,i)=>{if(!el.classList.contains("in"))revealEl(el,i);}),2600);
    }else{
      blocks.forEach((el,i)=>{el.classList.add("reveal");revealEl(el,i);});
    }
  }
  setupScrollParallax();
  // Donut + ring + weight-line draw-in
  document.querySelectorAll(".donut-anim").forEach(c=>{
    const target=c.getAttribute("data-dash");
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      c.style.strokeDasharray=target+" 251.2";
    }));
  });
  document.querySelectorAll(".ring-anim").forEach(c=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      c.style.strokeDasharray=c.getAttribute("data-dash")+" 213.6";
    }));
  });
  document.querySelectorAll(".weight-line").forEach(line=>{
    try{
      const len=line.getTotalLength();
      line.style.strokeDasharray=len;line.style.strokeDashoffset=len;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{line.style.strokeDashoffset="0";}));
    }catch(e){}
  });
  // Live clock
  const clock=document.getElementById("liveClock");
  if(clockTimer)clearInterval(clockTimer);
  if(clock){
    const tick=()=>{const n=new Date();
      clock.textContent=n.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",second:"2-digit"});};
    tick();clockTimer=setInterval(tick,1000);
  }
  // Star hover fill
  const starBtns=document.querySelectorAll(".star-input button");
  starBtns.forEach((btn,idx)=>{
    btn.addEventListener("mouseenter",()=>starBtns.forEach((b,i)=>b.classList.toggle("hover-on",i<=idx)));
    btn.addEventListener("mouseleave",()=>starBtns.forEach(b=>b.classList.remove("hover-on")));
  });
  // Confetti queued by renewal / check-in
  if(pendingConfetti){
    const n=pendingConfetti;pendingConfetti=0;
    setTimeout(()=>confettiBurst(n),180);
    const toast=document.getElementById("toast");
    if(toast)toast.classList.add("pulse");
  }
}


// ---------- Render ----------
function render(){
  const app=document.getElementById("app");
  if(!currentUser){app.innerHTML=loginHtml();enhance();return;}
  if(!canView(view)){
    app.innerHTML=shellHtml(view,TITLES.denied,deniedHtml());
    return;
  }
  let active=view,content="",title=TITLES[view]||"Dashboard";
  if(view==="dashboard")content=dashboardHtml();
  else if(view==="analytics")content=analyticsHtml();
  else if(view==="members")content=membersHtml();
  else if(view==="memberForm"){active="members";title=viewParam?"Edit Member":"Register Member";content=memberFormHtml();}
  else if(view==="memberDetails"){active="members";content=memberDetailsHtml();}
  else if(view==="memberCard"){active="members";content=memberCardHtml();}
  else if(view==="plans")content=plansHtml();
  else if(view==="planForm"){active="plans";title=viewParam?"Edit Plan":"Add Plan";content=planFormHtml();}
  else if(view==="renewals")content=renewalsHtml();
  else if(view==="receipt"){active="renewals";content=receiptHtml();}
  else if(view==="attendance")content=attendanceHtml();
  else if(view==="workouts")content=workoutsHtml();
  else if(view==="diet")content=dietHtml();
  else if(view==="dietForm"){active="diet";content=dietFormHtml();}
  else if(view==="ratings")content=ratingsHtml();
  else if(view==="classes")content=classesHtml();
  else if(view==="equipment")content=equipmentHtml();
  else if(view==="myProfile")content=myProfileHtml();
  app.innerHTML=shellHtml(active,title,content);
  if(view==="renewals")updateRenewPreview();
  if(view==="planForm")planPerDay();
  enhance();
}
render();

/* === Dumbbell parallax (gentle, no particles) === */
function initMassFx() {
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (reduced || !fine) return;
    document.querySelectorAll('.db-stage').forEach(function (stage) {
        if (stage.dataset.massBound) return;
        stage.dataset.massBound = '1';
        var parallax = stage.querySelector('.db-parallax');
        if (!parallax) return;
        var zone = stage.closest('.login-wrap, .hero') || stage;
        zone.addEventListener('mousemove', function (e) {
            var r = zone.getBoundingClientRect();
            var nx = (e.clientX - r.left) / r.width - 0.5;
            var ny = (e.clientY - r.top) / r.height - 0.5;
            parallax.style.setProperty('--dbx', (nx * 10).toFixed(2) + 'deg');
            parallax.style.setProperty('--dby', (-ny * 6).toFixed(2) + 'deg');
        });
        zone.addEventListener('mouseleave', function () {
            parallax.style.setProperty('--dbx', '0deg');
            parallax.style.setProperty('--dby', '0deg');
        });
    });
}

/* === CLOUD-SYNC-START: cross-system demo data sync ===
   The preview state syncs through /api/state (Vercel Blob demo store):
   a member registered on one system/browser appears on the others.
   - On load: pull cloud; adopt it when it is newer (or equal), push the
     local/seed state when the cloud is empty or older.
   - On every mutation (saveState in app-1.js): localStorage immediately,
     then a debounced push to the cloud.
   - Poll every 15s and on window focus: adopt newer cloud data and
     re-render, unless the user is typing in a form field (deferred to
     the next poll so input is never wiped mid-typing).
   - Conflict policy: last-write-wins by state.updatedAt (ms epoch).
     Adopting cloud data never triggers a push (no feedback loop).
   - Offline / local file: fetch fails, chip shows offline, and the
     preview behaves exactly as before (localStorage only). */
const SYNC_URL="/api/state";
let syncPushTimer=null,syncPushing=false,syncPushAgain=false,syncPulling=false;

function setSyncStatus(next){
  syncStatus=next;
  const chip=document.getElementById("syncChip");
  if(chip)chip.outerHTML=syncChipHtml();
}
function syncFetch(options){
  const controller=("AbortController" in window)?new AbortController():null;
  const timer=controller?setTimeout(()=>controller.abort(),4000):null;
  const opts=Object.assign({cache:"no-store"},options||{});
  if(controller)opts.signal=controller.signal;
  return fetch(SYNC_URL,opts).finally(()=>{if(timer)clearTimeout(timer);});
}
function scheduleSyncPush(){
  if(!/^https?:$/.test(location.protocol)){setSyncStatus("offline");return;}
  setSyncStatus("syncing");
  if(syncPushTimer)clearTimeout(syncPushTimer);
  syncPushTimer=setTimeout(()=>{syncPushTimer=null;pushToCloud();},600);
}
async function pushToCloud(){
  if(syncPushing){syncPushAgain=true;return;}
  syncPushing=true;setSyncStatus("syncing");
  try{
    if(!state.updatedAt){state.updatedAt=Date.now();persistLocal();}
    const res=await syncFetch({method:"PUT",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({state:JSON.parse(serializeState(state)),updatedAt:state.updatedAt})});
    if(!res.ok)throw new Error("push failed: "+res.status);
    setSyncStatus("synced");
  }catch(e){
    setSyncStatus("offline"); // saved on this device; next poll/mutation retries
  }finally{
    syncPushing=false;
    if(syncPushAgain){syncPushAgain=false;scheduleSyncPush();}
  }
}
function adoptCloudState(payload){
  const username=currentUser?currentUser.username:null;
  state=reviveState(payload.state); // seed-merges classes/bookings/equipment if missing
  state.updatedAt=Number(payload.updatedAt)||state.updatedAt||0;
  if(pendingMigrationPush){
    // Migrated old cloud state: stamp + push merged state back so every
    // system gets the new arrays without losing existing members.
    pendingMigrationPush=false;
    state.updatedAt=Date.now();
    persistLocal();
    if(username)currentUser=state.users.find(u=>u.username===username)||null;
    if(!currentUser)saveSession();
    render();
    scheduleSyncPush();
    return;
  }
  persistLocal(); // mirror only — adopting must not trigger a push
  if(username)currentUser=state.users.find(u=>u.username===username)||null;
  if(!currentUser)saveSession();
  setSyncStatus("synced");
  render();
}
function userIsTyping(){
  const el=document.activeElement;
  return !!el&&(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)||el.isContentEditable);
}
async function pullFromCloud(initial){
  if(syncPulling)return;
  syncPulling=true;
  try{
    const res=await syncFetch({method:"GET"});
    if(res.status===404){ // cloud empty: seed it with local state
      if(initial||state.updatedAt)await pushToCloud();
      return;
    }
    if(!res.ok)throw new Error("pull failed: "+res.status);
    const payload=await res.json();
    const cloudAt=Number(payload.updatedAt)||0;
    if(cloudAt>=(state.updatedAt||0)){
      if(cloudAt===(state.updatedAt||0)){
        const cloudOld=!payload.state||!Array.isArray(payload.state.classes)
          ||!Array.isArray(payload.state.classBookings)||!Array.isArray(payload.state.equipment)
          ||!Array.isArray(payload.state.trainers);
        if(!cloudOld&&!pendingMigrationPush){setSyncStatus("synced");return;}
        if(syncPushTimer||syncPushing||(!initial&&userIsTyping()))return;
        adoptCloudState(payload); // migrates + pushes merged state
        return;
      }
      // Newer cloud data: adopt, unless a local push is pending or the
      // user is mid-typing (defer to the next poll in both cases).
      if(syncPushTimer||syncPushing||(!initial&&userIsTyping()))return;
      adoptCloudState(payload);
    }else{
      await pushToCloud(); // local is newer (e.g. earlier push failed)
    }
  }catch(e){
    setSyncStatus("offline");
  }finally{
    syncPulling=false;
  }
}
function initCloudSync(){
  if(!/^https?:$/.test(location.protocol)){setSyncStatus("offline");return;}
  pullFromCloud(true);
  setInterval(()=>{if(!document.hidden)pullFromCloud(false);},15000);
  window.addEventListener("focus",()=>pullFromCloud(false));
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible")pullFromCloud(false);
  });
}
initCloudSync();
/* === CLOUD-SYNC-END === */
