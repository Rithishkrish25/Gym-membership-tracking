function goRenewals(memberId){go("renewals",memberId);}
function setMemberFilter(filter){memberFilter=filter;go("members");}

// ---------- Members ----------
function filteredMembers(){
  const text=memberSearch.trim().toLowerCase();
  return sortedMembers().filter(m=>{
    if(text&&!(m.name+" "+m.email).toLowerCase().includes(text))return false;
    if(memberFilter==="active")return isActive(m);
    if(memberFilter==="expired")return!isActive(m);
    if(memberFilter==="expiring")return isExpiring(m);
    return true;
  });
}
function memberRowsHtml(list){
  return list.map(m=>"<tr><td>"+memberCell(m)+"</td>"
    +"<td>"+(m.validUntil?fmtNice(m.validUntil):"Not activated")+"</td>"
    +"<td>"+daysChip(m)+"</td><td>"+statusBadge(m)+"</td>"
    +'<td><div class="row-actions">'
    +'<button type="button" class="btn btn-small btn-outline" onclick="go(\'memberDetails\','+m.id+')">View</button>'
    +(isAdmin()?'<button type="button" class="btn btn-small btn-outline" onclick="goRenewals('+m.id+')">Renew</button>':"")
    +'<button type="button" class="btn btn-small" onclick="doCheckIn('+m.id+')">Check In</button>'
    +(isAdmin()?'<button type="button" class="btn btn-small btn-ghost" onclick="go(\'memberForm\','+m.id+')">Edit</button>':"")
    +"</div></td></tr>").join("");
}
function membersTableHtml(list,emptyTitle,emptyText){
  return list.length
    ?'<div class="table-wrap"><table id="membersTable"><thead><tr><th>Member</th><th>Valid Until</th><th>Time Left</th><th>Status</th><th>Actions</th></tr></thead><tbody>'
      +memberRowsHtml(list)+"</tbody></table></div>"
    :emptyState(emptyTitle,emptyText);
}
function membersHtml(){
  const list=filteredMembers();
  const counts={all:state.members.length,active:activeMembers().length,
    expired:state.members.length-activeMembers().length,expiring:expiringSoon().length};
  const tabs=[["all","All"],["active","Active"],["expired","Expired"],["expiring","Expiring Soon"]]
    .map(([key,label])=>'<a href="#" onclick="setMemberFilter(\''+key+'\');return false" class="'
      +(memberFilter===key?"active":"")+'">'+label
      +'<span class="count">'+counts[key]+"</span></a>").join("");
  return stripHtml("gym-members.webp","50% 38%","","Members register","Members",
      "All registered gym members and their membership status."+(isTrainer()?" As trainer you can view members and check them in.":""))
        +'<div class="page-head">'
    +'<div class="row-actions"><button type="button" class="btn btn-outline" onclick="exportMembersCsv()">↓ Export CSV</button>'
    +(isAdmin()?'<button type="button" class="btn" onclick="go(\'memberForm\')">+ Register Member</button>':"")
    +"</div></div>"
    +'<div class="toolbar"><nav class="tabs" aria-label="Filter members by status">'+tabs+"</nav>"
    +'<form class="search-form" onsubmit="return false">'
    +'<input type="search" id="memberSearch" placeholder="Search by name or email" value="'+esc(memberSearch)+'" oninput="liveMemberSearch(this.value)">'
    +'<button type="button" class="btn btn-outline" onclick="render()">Search</button></form></div>'
    +'<div class="panel" style="padding-top:8px" id="membersPanel">'
    +membersTableHtml(list,"No members found","Try a different search or filter"+(isAdmin()?", or register a new member.":"."))
    +"</div>";
}
function liveMemberSearch(value){
  memberSearch=value;
  const panel=document.getElementById("membersPanel");
  if(panel)panel.innerHTML=membersTableHtml(filteredMembers(),"No matching members","No member matches your search text.");
}
function doCheckIn(memberId){
  try{
    checkIn(memberId);errorMessage="";pendingConfetti=35;
    showToast(memberById(memberId).name+" checked in successfully for today.");
  }catch(e){fail(e);}
}
function exportMembersCsv(){
  let csv="Member ID,Name,Email,Valid Until,Status,Days Left\n";
  sortedMembers().forEach(m=>{
    csv+=[m.id,csvCell(m.name),csvCell(m.email),m.validUntil?fmt(m.validUntil):"",
      isActive(m)?"ACTIVE":"EXPIRED",m.validUntil?daysLeft(m):""].join(",")+"\n";
  });
  downloadCsv("members.csv",csv);
  showToast("Members CSV downloaded.");
}

function memberFormHtml(){
  const member=viewParam?memberById(viewParam):null;
  return stripHtml("","24% 42%","tint-teal","Members register",member?"Edit Member":"Register Member",
      "Add a member, then renew a plan to activate check-in.")
    +'<div class="panel form-card"><h2>'+(member?"Edit Member Details":"Register a New Member")+"</h2>"
    +'<p class="subtitle">'+(member
      ?"Update the name or email. Membership dates are changed only by renewing. Changing the email also changes the member login username."
      :"After registering, choose a plan and renew to activate the membership. The member can log in with their email.")+"</p>"
    +'<form onsubmit="return submitMemberForm(event)">'
    +'<div class="form-group"><label for="name">Full Name</label>'
    +'<input type="text" id="name" name="name" placeholder="e.g. Arun Kumar" required autofocus value="'
    +(member?esc(member.name):"")+'"></div>'
    +'<div class="form-group"><label for="email">Email</label>'
    +'<input type="email" id="email" name="email" placeholder="e.g. arun@example.com" required value="'
    +(member?esc(member.email):"")+'">'
    +'<div class="help">Email must be valid and unique. It is also the member login username.</div></div>'
    +(member?""
      :'<div class="form-group"><label for="loginPassword">Member Login Password (optional)</label>'
        +'<input type="text" id="loginPassword" name="loginPassword" placeholder="Default: member123">'
        +'<div class="help">Leave blank to use the default password <b>member123</b>.</div></div>')
    +'<div class="row-actions"><button type="submit" class="btn">'
    +(member?"Update Member":"Register Member")+"</button>"
    +'<button type="button" class="btn btn-outline" onclick="go(\'members\')">Cancel</button></div>'
    +"</form></div>";
}
function submitMemberForm(event){
  event.preventDefault();
  const form=event.target;
  try{
    if(viewParam){
      updateMember(viewParam,form.name.value,form.email.value);
      go("memberDetails",viewParam);
      showToast("Member updated successfully.");
    }else{
      const member=addMember(form.name.value,form.email.value,form.loginPassword.value);
      go("memberDetails",member.id);
      showToast("Member registered: "+member.name+". Login: "+member.email+". Now renew with a plan to activate.");
    }
  }catch(e){fail(e);}
  return false;
}

// ---------- Plans (admin) ----------
function plansHtml(){
  const text=planSearch.trim().toLowerCase();
  const list=[...state.plans].sort((a,b)=>a.days-b.days)
    .filter(p=>!text||p.name.toLowerCase().includes(text));
  const maxCount=Math.max(...state.plans.map(planRenewalCount),0);
  const cards=list.map((p,idx)=>{
    const popular=planRenewalCount(p)>0&&planRenewalCount(p)===maxCount;
    return '<div class="plan-card tilt'+(popular?" popular":"")+'">'
      +(popular?'<div class="plan-tag">Most Popular</div>':"")
      +'<div class="card-photo"><img src="images/'+(p.days<=30?"plan-monthly":p.days<=90?"plan-quarterly":p.days<=180?"plan-halfyearly":"plan-annual")+'.webp" alt="'+esc(p.name)+' plan training photo" loading="lazy"></div>'
      +'<div class="plan-name">'+esc(p.name)+"</div>"
      +'<div class="plan-price">'+money(p.fee)+"<small> / "+p.days+" days</small></div>"
      +'<div class="plan-meta">About ₹'+Math.round(p.fee/p.days)+" per day</div>"
      +'<ul class="plan-features"><li>'+p.days+" days of gym access</li>"
      +"<li>Daily check-in for active members</li>"
      +"<li>Workout and weight tracking</li>"
      +"<li>"+planRenewalCount(p)+" renewals on this plan</li></ul>"
      +'<button type="button" class="btn" onclick="go(\'renewals\')">Renew a Member</button>'
      +'<a class="edit-link" href="#" onclick="go(\'planForm\','+p.id+');return false">Edit plan</a>'
      +"</div>";
  }).join("");
  return stripHtml("gym-plans.webp","50% 45%","tint-lime","Membership","Plans",
      "Plans offered by the gym, with duration, fee and popularity.")
    +'<div class="page-head">'
    +'<div class="row-actions"><form class="search-form" onsubmit="return submitPlanSearch(event)">'
    +'<input type="search" name="search" placeholder="Search plans" value="'+esc(planSearch)+'">'
    +'<button type="submit" class="btn btn-outline">Search</button></form>'
    +'<button type="button" class="btn" onclick="go(\'planForm\')">+ Add Plan</button></div></div>'
    +(list.length?'<div class="plan-grid">'+cards+"</div>"
      :'<div class="panel">'+emptyState("No plans found","Try a different search, or add a new plan.")+"</div>")
    +equipmentShowcaseHtml();
}
function submitPlanSearch(event){event.preventDefault();planSearch=event.target.search.value;render();return false;}
function planFormHtml(){
  const plan=viewParam?planById(viewParam):null;
  return stripHtml("","76% 40%","tint-lime","Membership",plan?"Edit Plan":"Add Plan",
      "Set the duration and fee for a membership plan.")
    +'<div class="panel form-card"><h2>'+(plan?"Edit Membership Plan":"Add a Membership Plan")+"</h2>"
    +'<p class="subtitle">Days must be more than 0 and the fee cannot be negative.</p>'
    +'<form onsubmit="return submitPlanForm(event)">'
    +'<div class="form-group"><label for="name">Plan Name</label>'
    +'<input type="text" id="name" name="name" placeholder="e.g. Monthly" required autofocus value="'
    +(plan?esc(plan.name):"")+'"></div>'
    +'<div class="form-group"><label for="days">Duration (days)</label>'
    +'<input type="number" id="days" name="days" min="1" placeholder="30" required oninput="planPerDay()" value="'
    +(plan?plan.days:"")+'"></div>'
    +'<div class="form-group"><label for="fee">Fee (₹)</label>'
    +'<input type="number" id="fee" name="fee" step="0.01" min="0" placeholder="999" required oninput="planPerDay()" value="'
    +(plan?plan.fee:"")+'"><div class="help" id="perDay"></div></div>'
    +'<div class="row-actions"><button type="submit" class="btn">'
    +(plan?"Update Plan":"Add Plan")+"</button>"
    +'<button type="button" class="btn btn-outline" onclick="go(\'plans\')">Cancel</button></div>'
    +"</form></div>";
}
function planPerDay(){
  const daysEl=document.getElementById("days"),feeEl=document.getElementById("fee");
  if(!daysEl||!feeEl)return;
  const days=Number(daysEl.value),fee=Number(feeEl.value);
  document.getElementById("perDay").textContent=
    (days>0&&fee>=0&&feeEl.value!=="")?"That is about ₹"+Math.round(fee/days)+" per day.":"";
}
function submitPlanForm(event){
  event.preventDefault();
  const form=event.target;
  try{
    if(viewParam){updatePlan(viewParam,form.name.value,form.days.value,form.fee.value);go("plans");showToast("Plan updated successfully.");}
    else{addPlan(form.name.value,form.days.value,form.fee.value);go("plans");showToast("Plan added successfully.");}
  }catch(e){fail(e);}
  return false;
}

function weightChartSvg(history){
  if(!history.length)return"";
  const weights=history.map(w=>w.weight);
  let min=Math.min(...weights),max=Math.max(...weights);
  if(max===min)max=min+1;
  const points=history.map((w,i)=>({
    x:history.length===1?320:45+550*i/(history.length-1),
    y:165-125*(w.weight-min)/(max-min),weight:w.weight}));
  const polyline=points.map(p=>p.x.toFixed(1)+","+p.y.toFixed(1)).join(" ");
  const dots=points.map(p=>
    '<circle cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="4.5" fill="#FFFFFF" stroke="#0E7C6B" stroke-width="2.5"/>'
    +'<text x="'+p.x.toFixed(1)+'" y="'+(p.y-10).toFixed(1)+'" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0A5F52">'
    +p.weight+"</text>").join("");
  return '<div class="chart-box"><svg viewBox="0 0 640 210" style="width:100%;height:auto;display:block" role="img" aria-label="Body weight progress chart">'
    +'<line x1="45" y1="165" x2="595" y2="165" stroke="#D8CCA9" stroke-width="1.5"/>'
    +'<line x1="45" y1="102" x2="595" y2="102" stroke="#EFE7D2" stroke-width="1"/>'
    +'<line x1="45" y1="40" x2="595" y2="40" stroke="#EFE7D2" stroke-width="1"/>'
    +'<polyline class="weight-line" points="'+polyline+'" fill="none" stroke="#0E7C6B" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'
    +dots+"</svg></div>";
}
function activityDatalist(){
  return '<datalist id="activities"><option value="Cardio"></option><option value="Weight Training"></option>'
    +'<option value="Yoga"></option><option value="CrossFit"></option>'
    +'<option value="Swimming"></option><option value="Cycling"></option></datalist>';
}
function workoutFormHtml(memberId,stayView){
  return '<form class="inline-form" onsubmit="return submitWorkout(event,'+memberId+",'"+stayView+'\')">'
    +'<div class="form-group"><label>Activity</label>'
    +'<input type="text" name="activity" list="activities" placeholder="e.g. Cardio" required>'+activityDatalist()+"</div>"
    +'<div class="form-group"><label>Date</label>'
    +'<input type="date" name="workoutDate" value="'+fmt(T)+'" max="'+fmt(T)+'" required></div>'
    +'<div class="form-group"><label>Minutes</label>'
    +'<input type="number" name="minutes" min="1" placeholder="45" required></div>'
    +'<div class="form-group"><label>Weight (kg)</label>'
    +'<input type="number" name="weight" step="0.1" min="0.1" max="500" placeholder="70.5" required></div>'
    +'<span class="kcal-estimate hint">Enter activity, minutes and weight to see calorie estimate</span>'
    +'<button type="submit" class="btn">Log Workout</button></form>';
}
function profileHeadHtml(m,stats,actionsHtml){
  return '<div class="panel"><div class="profile-head">'
    +avatarHtml(m.name,m.id,true)
    +'<div class="who" style="flex:1;min-width:min(220px,100%)"><h1>'+esc(m.name)+"</h1>"
    +'<div class="sub"><span>'+esc(m.email)+"</span>"+statusBadge(m)+daysChip(m)
    +'<span class="chip code-chip" title="Member code">Member Code <b>'+memberCode(m)+"</b></span></div>"
    +'<div class="sub"><span>Member since <b>'+fmtNice(stats.memberSince)+"</b></span>"
    +"<span>Valid until <b>"+(m.validUntil?fmtNice(m.validUntil):"Not activated")+"</b></span></div></div>"
    +actionsHtml+"</div>"
    +'<div class="stat-strip">'
    +'<div class="stat-box"><div class="value">'+stats.attendanceThisMonth+'</div><div class="name">Visits This Month</div></div>'
    +'<div class="stat-box"><div class="value">'+stats.totalWorkoutMinutes+'<small> min</small></div><div class="name">Total Workout Time</div></div>'
    +'<div class="stat-box"><div class="value">'+(stats.latestWeight===null?"—":stats.latestWeight+"<small> kg</small>")
    +'</div><div class="name">Latest Weight</div></div>'
    +'<div class="stat-box"><div class="value">'+(stats.weightChange===null?"—":(stats.weightChange>0?"+":"")+stats.weightChange+" kg")
    +'</div><div class="name">Weight Change</div></div>'
    +'<div class="stat-box"><div class="value">'+stats.streak+'<small> day streak</small></div>'
    +'<div class="name">Last Visit: '+(stats.lastVisit
      ?stats.lastVisit.toLocaleDateString("en-GB",{day:"numeric",month:"short"}):"never")+"</div></div>"
    +"</div></div>";
}
function memberDetailsHtml(){
  const m=memberById(viewParam);
  if(!m)return emptyState("Member not found","This member does not exist.");
  const stats=memberStats(m.id);
  const history=stats.memberWorkouts;
  const weights=history.map(w=>w.weight);
  const planOptions=[...state.plans].sort((a,b)=>a.days-b.days).map(p=>
    '<option value="'+p.id+'">'+esc(p.name)+" — "+p.days+" days — "+money(p.fee)+"</option>").join("");
  const dietOptions=[...state.dietPlans].map(d=>
    '<option value="'+d.id+'">'+esc(d.name)+" — ≈"+d.calories+" kcal/day</option>").join("");
  const renewalRows=stats.memberRenewals.map(r=>"<tr><td><b>"+esc(r.planName)+"</b></td>"
    +"<td>"+money(r.fee)+"</td><td>"+fmtNice(r.startDate)+"</td><td>"+fmtNice(r.endDate)+"</td>"
    +"<td>"+(isAdmin()?'<button type="button" class="btn btn-small btn-ghost" onclick="go(\'receipt\','+r.id+')">Receipt</button>':"")+"</td></tr>").join("");
  const attendanceRows=stats.visits.map(a=>"<tr><td>"+fmtNice(a.visitDate)+"</td><td>"
    +a.visitDate.toLocaleDateString("en-GB",{weekday:"long"})+"</td></tr>").join("");
  const workoutRows=[...history].reverse().map(w=>"<tr><td>"+fmtNice(w.workoutDate)+"</td>"
    +"<td>"+esc(w.activity)+"</td><td>"+w.minutes+"</td><td>"+w.weight+" kg</td>"
    +'<td><span class="chip">≈'+workoutKcal(w)+" kcal</span></td></tr>").join("");
  const actions='<div class="row-actions">'
    +(isAdmin()?'<button type="button" class="btn btn-outline" onclick="go(\'memberCard\','+m.id+')">Print Member Card</button>'
      +'<button type="button" class="btn btn-outline" onclick="go(\'memberForm\','+m.id+')">Edit Member</button>':"")
    +"</div>";

  return stripHtml("","50% 58%","","Member Profile",esc(m.name),
      "Membership, attendance, workouts, diet and renewal history in one place.")
    +profileHeadHtml(m,stats,actions)
    +caloriePanelHtml(m)
    +memberCard3dHtml(m,stats)
    +'<div class="grid-2 section-gap">'
    +(isAdmin()
      ?'<div class="panel"><div class="panel-head"><h2>Renew Membership</h2></div>'
        +'<p class="subtitle">If still active, the new period starts the day after the current end date — no paid days are lost.</p>'
        +'<form class="inline-form" onsubmit="return submitRenew(event,'+m.id+')">'
        +'<div class="form-group"><label for="planId">Choose Plan</label>'
        +'<select id="planId" name="planId" required>'+planOptions+"</select></div>"
        +'<button type="submit" class="btn">Renew</button></form></div>'
      :'<div class="panel"><div class="panel-head"><h2>Membership</h2></div>'
        +'<p class="subtitle">Valid until <b>'+(m.validUntil?fmtNice(m.validUntil):"Not activated")+"</b> · "
        +daysLeftLabel(m)+". Renewals are handled by the gym admin.</p>"
        +statusBadge(m)+" "+daysChip(m)+"</div>")
    +'<div class="panel"><div class="panel-head"><h2>Check In Today</h2></div>'
    +'<p class="subtitle">Only active members can check in, once per day. Expired memberships are rejected with a clear message.</p>'
    +'<button type="button" class="btn" onclick="doCheckIn('+m.id+')">Check In Now</button> '
    +'<button type="button" class="btn btn-outline" onclick="go(\'attendance\')">Open Attendance</button>'
    +"</div></div>"

    +'<div class="grid-2 section-gap"><div>'+dietPanelHtml(m)+"</div>"
    +'<div class="panel"><div class="panel-head"><h2>Assign Diet Plan</h2></div>'
    +'<p class="subtitle">Choose a diet plan for '+esc(m.name)+". It will show on their profile and member login.</p>"
    +'<form class="inline-form" onsubmit="return submitAssignDiet(event,'+m.id+')">'
    +'<div class="form-group"><label for="dietPlanId">Diet Plan</label>'
    +'<select id="dietPlanId" name="dietPlanId" required>'+dietOptions+"</select></div>"
    +'<button type="submit" class="btn">Assign Diet</button></form>'
    +'<p style="color:var(--muted);font-size:12.5px;margin-top:10px">General guidance only — not medical advice.</p></div></div>'

    +'<div class="panel">'+calendarHtml(m.id)+"</div>"

    +'<div class="panel"><div class="panel-head"><h2>Log Workout &amp; Weight</h2></div>'
    +workoutFormHtml(m.id,"memberDetails")+"</div>"

    +'<div class="panel"><div class="panel-head"><h2>Body-Weight Progress</h2>'
    +(history.length?'<span class="hint">Latest <b>'+stats.latestWeight+" kg</b> · Min "
      +Math.min(...weights)+" kg · Max "+Math.max(...weights)+" kg</span>":"")
    +"</div>"
    +(history.length?weightChartSvg(history)
      :emptyState("No weight records yet","Log a workout above to start the weight progress chart."))
    +"</div>"

    +'<div class="panel"><div class="panel-head"><h2>Renewal History</h2></div>'
    +(renewalRows
      ?'<div class="table-wrap"><table><thead><tr><th>Plan</th><th>Fee</th><th>Start Date</th><th>End Date</th><th></th></tr></thead><tbody>'
        +renewalRows+"</tbody></table></div>"
      :emptyState("No renewals yet",isAdmin()?"Renew with a plan above to activate this membership.":"No renewal records for this member yet."))
    +"</div>"

    +'<div class="grid-2">'
    +'<div class="panel"><div class="panel-head"><h2>Attendance History</h2><span class="hint">'
    +stats.totalVisits+" total visits</span></div>"
    +(attendanceRows
      ?'<div class="table-wrap"><table><thead><tr><th>Visit Date</th><th>Day</th></tr></thead><tbody>'
        +attendanceRows+"</tbody></table></div>"
      :emptyState("No visits yet","Check-ins will appear here."))
    +"</div>"
    +'<div class="panel"><div class="panel-head"><h2>Workout History</h2><span class="hint">'
    +stats.workoutCount+" sessions</span></div>"
    +(workoutRows
      ?'<div class="table-wrap"><table><thead><tr><th>Date</th><th>Activity</th><th>Minutes</th><th>Weight</th><th>Calories</th></tr></thead><tbody>'
        +workoutRows+"</tbody></table></div>"
      :emptyState("No workouts yet","Logged workouts will appear here."))
    +"</div></div>";
}
function afterRenew(renewal){
  const member=memberById(renewal.memberId);
  pendingConfetti=35;
  go("receipt",renewal.id);
  showToast("Membership renewed for "+member.name+". Valid until "+fmtNice(member.validUntil)+".");
}
function submitRenew(event,memberId){
  event.preventDefault();
  try{afterRenew(renewMembership(memberId,event.target.planId.value));}
  catch(e){fail(e);}
  return false;
}
function submitWorkout(event,memberId,stayView){
  event.preventDefault();
  const form=event.target;
  try{
    logWorkout(memberId,form.workoutDate.value,form.activity.value,form.minutes.value,form.weight.value);
    errorMessage="";
    if(stayView==="myProfile"){view="myProfile";viewParam=null;}
    showToast("Workout logged successfully.");
  }catch(e){fail(e);}
  return false;
}
function submitAssignDiet(event,memberId){
  event.preventDefault();
  try{
    const assignment=assignDiet(memberId,event.target.dietPlanId.value);
    errorMessage="";
    showToast(dietById(assignment.dietPlanId).name+" diet assigned to "+memberById(memberId).name+".");
  }catch(e){fail(e);}
  return false;
}

function memberCardHtml(){
  const m=memberById(viewParam);
  if(!m)return emptyState("Member not found","This member does not exist.");
  const stats=memberStats(m.id);
  const row=(k,v)=>'<div class="receipt-row"><span class="k">'+k+'</span><span class="v">'+v+"</span></div>";
  return '<div class="member-card-print">'
    +'<div class="card-band card-gradient" aria-hidden="true"></div>'
    +'<div class="card-head"><h1>Gym Membership and Fitness Tracker</h1>'
    +'<div class="sub">Member Card · Code2Career Project 06</div></div>'
    +'<div style="display:flex;align-items:center;gap:16px;margin-bottom:8px;flex-wrap:wrap">'
    +avatarHtml(m.name,m.id,true)
    +'<div><div style="font-size:21px;font-weight:800">'+esc(m.name)+"</div>"
    +'<div style="color:var(--muted)">'+esc(m.email)+"</div>"+statusBadge(m)+"</div></div>"
    +'<div class="receipt-rows">'
    +row("Member Code",memberCode(m))
    +row("Member Since",fmtNice(stats.memberSince))
    +row("Valid Until",m.validUntil?fmtNice(m.validUntil):"Not activated")
    +row("Time Left",daysLeftLabel(m))
    +row("Visits This Month",stats.attendanceThisMonth)
    +"</div>"
    +'<div class="card-code-row">'+memberCodeHtml(m,92)
    +'<p style="color:var(--muted);font-size:13px;margin:0">Show your member code '
    +"<b>"+memberCode(m)+"</b> at the gym desk for quick check-in.</p></div>"
    +'<p style="text-align:center;color:var(--muted);font-size:13px;margin-top:18px">'
    +"Printed on "+fmtNice(T)
    +" · Ramco Institute of Technology</p></div>"
    +'<div class="print-actions"><button type="button" class="btn" onclick="window.print()">Print Card</button>'
    +'<button type="button" class="btn btn-outline" onclick="go(\'memberDetails\','+m.id+')">Back to Member</button></div>';
}

function renewalsHtml(){
  const text=renewalSearch.trim().toLowerCase();
  const list=[...state.renewals].sort((a,b)=>b.startDate-a.startDate||b.id-a.id)
    .filter(r=>!text||(memberById(r.memberId).name+" "+r.planName).toLowerCase().includes(text));
  const memberOptions=sortedMembers().map(m=>
    '<option value="'+m.id+'"'+(viewParam===m.id?" selected":"")+">"
    +esc(m.name)+" ("+(isActive(m)?"ACTIVE":"EXPIRED")+")</option>").join("");
  const planOptions=[...state.plans].sort((a,b)=>a.days-b.days).map(p=>
    '<option value="'+p.id+'">'+esc(p.name)+" — "+p.days+" days — "+money(p.fee)+"</option>").join("");
  const rows=list.map(r=>{
    const m=memberById(r.memberId);
    return '<tr><td><a href="#" onclick="go(\'memberDetails\','+m.id+');return false" style="font-weight:700;color:inherit">'
      +esc(m.name)+'</a></td><td><span class="chip">'+esc(r.planName)+"</span></td>"
      +"<td>"+money(r.fee)+"</td><td>"+fmtNice(r.startDate)+"</td><td>"+fmtNice(r.endDate)+"</td>"
      +'<td><button type="button" class="btn btn-small btn-ghost" onclick="go(\'receipt\','+r.id+')">Receipt</button></td></tr>';
  }).join("");
  return stripHtml("gym-renewal.webp","50% 42%","tint-teal","Renewals desk","Renewals",
      "Renew a membership with live date preview, and see every renewal record.")
    +'<div class="panel"><div class="panel-head"><h2>Renew a Membership</h2><span class="hint">Dates update as you choose</span></div>'
    +'<form onsubmit="return submitRenewalForm(event)"><div class="inline-form">'
    +'<div class="form-group"><label for="memberId">Member</label>'
    +'<select id="memberId" name="memberId" required onchange="updateRenewPreview()">'+memberOptions+"</select></div>"
    +'<div class="form-group"><label for="planId">Plan</label>'
    +'<select id="planId" name="planId" required onchange="updateRenewPreview()">'+planOptions+"</select></div>"
    +'<button type="submit" class="btn">Renew Membership</button></div>'
    +'<div class="preview-box" id="renewPreview" aria-live="polite"></div></form></div>'
    +'<div class="toolbar"><h2>Renewal History</h2>'
    +'<form class="search-form" onsubmit="return submitRenewalSearch(event)">'
    +'<input type="search" name="search" placeholder="Search by member or plan" value="'+esc(renewalSearch)+'">'
    +'<button type="submit" class="btn btn-outline">Search</button></form></div>'
    +'<div class="panel" style="padding-top:8px">'
    +(rows
      ?'<div class="table-wrap"><table><thead><tr><th>Member</th><th>Plan</th><th>Fee</th><th>Start Date</th><th>End Date</th><th></th></tr></thead><tbody>'
        +rows+"</tbody></table></div>"
      :emptyState("No renewals found","Try a different search, or renew a membership above."))
    +"</div>";
}
function updateRenewPreview(){
  const memberEl=document.getElementById("memberId"),planEl=document.getElementById("planId");
  const box=document.getElementById("renewPreview");
  if(!memberEl||!planEl||!box)return;
  const member=memberById(memberEl.value),plan=planById(planEl.value);
  if(!member||!plan)return;
  const{start,end}=renewalDates(member,plan);
  box.innerHTML="New period: <b>"+fmtNice(start)+"</b> to <b>"+fmtNice(end)+"</b>"
    +" · "+esc(plan.name)+" plan ("+plan.days+" days)"
    +" · Fee <b>"+money(plan.fee)+"</b>"
    +" · "+esc(member.name)+" will be <b>ACTIVE</b> until <b>"+fmtNice(end)+"</b>";
}
function submitRenewalForm(event){
  event.preventDefault();
  try{afterRenew(renewMembership(event.target.memberId.value,event.target.planId.value));}
  catch(e){fail(e);}
  return false;
}
function submitRenewalSearch(event){
  event.preventDefault();renewalSearch=event.target.search.value;render();return false;
}
function receiptHtml(){
  const r=state.renewals.find(x=>x.id===Number(viewParam));
  if(!r)return emptyState("Receipt not found","This renewal does not exist.");
  const m=memberById(r.memberId);
  const row=(k,v)=>'<div class="receipt-row"><span class="k">'+k+'</span><span class="v">'+v+"</span></div>";
  return '<div class="check-anim" aria-hidden="true"><svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="34"/><path d="M24 39l10 10 18-20"/></svg></div>'
    +'<div class="alert alert-success"><span aria-hidden="true">✓</span><span>'
    +"Membership renewed for <b>"+esc(m.name)+"</b>. Valid until <b>"+fmtNice(m.validUntil)
    +"</b> — status <b>ACTIVE</b>.</span></div>"
    +'<div class="receipt">'
    +'<div class="receipt-head"><h1>Gym Membership and Fitness Tracker</h1>'
    +'<div class="sub">Membership Renewal Receipt · Code2Career Project 06</div></div>'
    +'<div class="receipt-rows">'
    +row("Receipt No.","R-"+r.id)
    +row("Member",esc(m.name))
    +row("Email",esc(m.email))
    +row("Plan",esc(r.planName))
    +row("Period Start",fmtNice(r.startDate))
    +row("Valid Until",fmtNice(r.endDate))
    +row("Membership Valid Until",fmtNice(m.validUntil))
    +row("Status",statusBadge(m))
    +row("Time Left",daysLeftLabel(m))
    +"</div>"
    +'<div class="receipt-total"><span>Plan Fee</span><span>'+money(r.fee)+"</span></div>"
    +'<p style="text-align:center;color:var(--muted);font-size:13px;margin-top:18px">'
    +"Thank you for renewing. Please show this receipt at the gym desk if asked.<br>Issued on "
    +fmtNice(T)+" · Ramco Institute of Technology</p></div>"
    +'<div class="print-actions"><button type="button" class="btn" onclick="window.print()">Print Receipt</button>'
    +'<button type="button" class="btn btn-outline" onclick="go(\'memberDetails\','+m.id+')">Back to Member</button>'
    +'<button type="button" class="btn btn-outline" onclick="go(\'members\')">Members List</button>'
    +'<button type="button" class="btn btn-outline" onclick="go(\'renewals\')">All Renewals</button></div>';
}

function attendanceHtml(){
  const text=attendanceSearch.trim().toLowerCase();
  const list=[...state.attendance].sort((a,b)=>b.visitDate-a.visitDate||b.id-a.id)
    .filter(a=>!text||memberById(a.memberId).name.toLowerCase().includes(text));
  const memberOptions=sortedMembers().map(m=>
    '<option value="'+m.id+'">'+esc(m.name)+" ("+(isActive(m)?"ACTIVE":"EXPIRED")
    +" — "+daysLeftLabel(m)+")</option>").join("");
  const todayRows=todayCheckIns().map(a=>{
    const m=memberById(a.memberId);
    return '<div class="list-row">'+avatarHtml(m.name,m.id)
      +'<div class="grow"><b><a href="#" onclick="go(\'memberDetails\','+m.id+');return false" style="color:inherit">'
      +esc(m.name)+"</a></b><small>"
      +a.visitDate.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"short",year:"numeric"})
      +'</small></div><span class="badge badge-active">IN TODAY</span></div>';
  }).join("");
  const bulkRows=sortedMembers().map(m=>{
    const already=checkedInToday(m.id);
    const eligible=isActive(m)&&!already;
    const reason=!isActive(m)?"Expired — renew to check in":(already?"Already checked in today":"Ready to check in");
    return '<label class="bulk-row'+(eligible?"":" disabled")+'">'
      +'<input type="checkbox" name="bulkMember" value="'+m.id+'"'+(eligible?"":" disabled")+">"
      +avatarHtml(m.name,m.id)
      +'<span class="grow" style="flex:1;min-width:0"><b style="display:block">'+esc(m.name)+"</b>"
      +'<small style="color:var(--muted)">'+reason+" · "+daysLeftLabel(m)+"</small></span>"
      +statusBadge(m)+"</label>";
  }).join("");
  const monthName=T.toLocaleDateString("en-GB",{month:"long",year:"numeric"});
  const monthReport=sortedMembers().map(m=>{
    const stats=memberStats(m.id);
    return{member:m,visits:stats.attendanceThisMonth,total:stats.totalVisits,lastVisit:stats.lastVisit};
  }).sort((a,b)=>b.visits-a.visits||a.member.name.localeCompare(b.member.name));
  const monthRows=monthReport.map(row=>
    '<tr><td><a href="#" onclick="go(\'memberDetails\','+row.member.id+');return false" style="font-weight:650;color:inherit">'
    +esc(row.member.name)+"</a></td><td>"+statusBadge(row.member)+"</td>"
    +'<td style="text-align:right"><span class="chip">'+row.visits+"</span></td>"
    +'<td style="text-align:right">'+row.total+"</td>"
    +"<td>"+(row.lastVisit?fmtNice(row.lastVisit):"Never")+"</td></tr>").join("");
  const historyRows=list.map(a=>{
    const m=memberById(a.memberId);
    return '<tr><td><a href="#" onclick="go(\'memberDetails\','+m.id+');return false" style="font-weight:700;color:inherit">'
      +esc(m.name)+"</a></td><td>"+fmtNice(a.visitDate)+"</td><td>"
      +a.visitDate.toLocaleDateString("en-GB",{weekday:"long"})+"</td></tr>";
  }).join("");
  return stripHtml("gym-entry.webp","50% 40%","tint-teal","Daily check-in","Attendance",
      "Daily check-in for active members only — one check-in per member per day.")
    +'<div class="page-head">'
    +'<div class="row-actions"><button type="button" class="btn btn-outline" onclick="exportMonthlyReportCsv()">↓ Monthly Report CSV</button>'
    +'<button type="button" class="btn btn-outline" onclick="exportAttendanceCsv()">↓ Export CSV</button></div></div>'
    +'<div class="cards" style="grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr))">'
    +'<div class="card accent tilt"><div class="label">Check-ins Today</div><div class="number">'+todayCheckIns().length+"</div>"
    +'<div class="context">'+T.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})+"</div></div>"
    +'<div class="card tilt"><div class="label">Attendance This Month</div><div class="number">'+attendanceThisMonth().length+"</div>"
    +'<div class="context">Total visits in <b>'+T.toLocaleDateString("en-GB",{month:"long"})+"</b></div></div></div>"
    +'<div class="panel code-checkin"><div class="panel-head"><h2>Quick Check-In by Member Code</h2>'
    +'<span class="hint">Type the code from the member card, e.g. GYM-0001</span></div>'
    +'<form class="inline-form" onsubmit="return submitCodeCheckIn(event)">'
    +'<div class="form-group"><label for="memberCodeInput">Member Code</label>'
    +'<input type="text" id="memberCodeInput" name="memberCode" placeholder="GYM-0001" autocomplete="off" required></div>'
    +'<button type="submit" class="btn">Check In by Code</button></form>'
    +'<p style="color:var(--muted);font-size:12.5px;margin-top:10px">Same rules as normal check-in: active members only, once per day.</p></div>'
    +'<div class="grid-main section-gap">'
    +'<div class="panel"><div class="panel-head"><h2>Bulk Attendance</h2><span class="hint">Tick members, then submit</span></div>'
    +'<p class="subtitle">Expired members and members already checked in today are disabled with the reason shown.</p>'
    +'<form onsubmit="return submitBulkAttendance(event)">'+bulkRows
    +'<div class="row-actions" style="margin-top:16px">'
    +'<button type="submit" class="btn">Mark Selected Present</button>'
    +'<button type="button" class="btn btn-outline" onclick="selectAllBulk()">Select All Eligible</button>'
    +"</div></form>"
    +'<div class="panel-head" style="margin-top:28px"><h2>Quick Check-In</h2></div>'
    +'<p class="subtitle">Or choose one member. Expired members and second check-ins today are rejected.</p>'
    +'<form class="inline-form" onsubmit="return submitCheckIn(event)">'
    +'<div class="form-group"><label for="memberId">Member</label>'
    +'<select id="memberId" name="memberId" required>'+memberOptions+"</select></div>"
    +'<button type="submit" class="btn">Check In</button></form>'
    +'<div class="panel-head" style="margin-top:26px"><h2>Checked In Today</h2><span class="hint">'
    +todayCheckIns().length+" visits</span></div>"
    +(todayRows?'<div class="list-rows">'+todayRows+"</div>"
      :emptyState("No check-ins yet today","Use bulk attendance or quick check-in above."))
    +"</div>"
    +'<div class="panel"><div class="panel-head"><h2>Monthly Report</h2><span class="hint">'+monthName+"</span></div>"
    +'<div class="table-wrap"><table><thead><tr><th>Member</th><th>Status</th><th style="text-align:right">Visits</th><th style="text-align:right">Total</th><th>Last Visit</th></tr></thead><tbody>'
    +monthRows+"</tbody></table></div></div></div>"
    +'<div class="toolbar"><h2>Attendance History</h2>'
    +'<form class="search-form" onsubmit="return submitAttendanceSearch(event)">'
    +'<input type="search" name="search" placeholder="Search by member name" value="'+esc(attendanceSearch)+'">'
    +'<button type="submit" class="btn btn-outline">Search</button></form></div>'
    +'<div class="panel" style="padding-top:8px">'
    +(historyRows
      ?'<div class="table-wrap"><table><thead><tr><th>Member</th><th>Visit Date</th><th>Day</th></tr></thead><tbody>'
        +historyRows+"</tbody></table></div>"
      :emptyState("No attendance records found","Try a different search name."))
    +"</div>";
}
function selectAllBulk(){
  document.querySelectorAll('input[name="bulkMember"]:not(:disabled)')
    .forEach(box=>{box.checked=true;});
}
function submitBulkAttendance(event){
  event.preventDefault();
  const selected=[...event.target.querySelectorAll('input[name="bulkMember"]:checked')]
    .map(box=>Number(box.value));
  if(!selected.length){fail(new Error("Select at least one member for bulk attendance."));return false;}
  const{marked,skipped}=bulkCheckIn(selected);
  errorMessage="";if(marked)pendingConfetti=35;
  showToast("Bulk attendance done: "+marked+" marked present"+(skipped?", "+skipped+" skipped":"")+".");
  return false;
}
function submitCheckIn(event){
  event.preventDefault();doCheckIn(event.target.memberId.value);return false;
}
function submitAttendanceSearch(event){
  event.preventDefault();attendanceSearch=event.target.search.value;render();return false;
}
function exportAttendanceCsv(){
  let csv="Attendance ID,Member ID,Member Name,Visit Date\n";
  [...state.attendance].sort((a,b)=>b.visitDate-a.visitDate||b.id-a.id).forEach(a=>{
    csv+=[a.id,a.memberId,csvCell(memberById(a.memberId).name),fmt(a.visitDate)].join(",")+"\n";
  });
  downloadCsv("attendance.csv",csv);
  showToast("Attendance CSV downloaded.");
}
function exportMonthlyReportCsv(){
  let csv="Member ID,Member Name,Status,Visits This Month,Total Visits,Last Visit\n";
  sortedMembers().forEach(m=>{
    const stats=memberStats(m.id);
    csv+=[m.id,csvCell(m.name),isActive(m)?"ACTIVE":"EXPIRED",stats.attendanceThisMonth,
      stats.totalVisits,stats.lastVisit?fmt(stats.lastVisit):""].join(",")+"\n";
  });
  downloadCsv("attendance-monthly-report.csv",csv);
  showToast("Monthly attendance report CSV downloaded.");
}

function workoutsHtml(){
  const text=workoutSearch.trim().toLowerCase();
  const list=[...state.workouts].sort((a,b)=>b.workoutDate-a.workoutDate||b.id-a.id)
    .filter(w=>!text||(memberById(w.memberId).name+" "+w.activity).toLowerCase().includes(text));
  const weekMinutes=state.workouts
    .filter(w=>w.workoutDate>addDays(T,-7)&&w.workoutDate<=T)
    .reduce((s,w)=>s+w.minutes,0);
  const memberOptions=sortedMembers().map(m=>
    '<option value="'+m.id+'">'+esc(m.name)+"</option>").join("");
  const rows=list.map(w=>{
    const m=memberById(w.memberId);
    return '<tr><td><a href="#" onclick="go(\'memberDetails\','+m.id+');return false" style="font-weight:700;color:inherit">'
      +esc(m.name)+"</a></td><td>"+fmtNice(w.workoutDate)+'</td><td><span class="chip">'
      +esc(w.activity)+"</span></td><td>"+w.minutes+"</td><td>"+w.weight+" kg</td>"
      +'<td><span class="chip">≈'+workoutKcal(w)+" kcal</span></td></tr>";
  }).join("");
  const breakdown=activityBreakdown();
  return stripHtml("gym-barbell.webp","62% 58%","","Workout log","Workouts",
      "Log workouts and body weight, and see weekly activity at a glance.")
    +'<div class="grid-main section-gap">'
    +'<div class="panel"><div class="panel-head"><h2>Workout Minutes — Last 7 Days</h2>'
    +'<span class="hint"><b>'+weekMinutes+"</b> minutes · <b>"
    +state.workouts.filter(w=>w.workoutDate>addDays(T,-7)&&w.workoutDate<=T).reduce((s,w)=>s+workoutKcal(w),0)
    +" kcal burned this week (estimate)</span></div>"
    +barChart(weeklyWorkoutMinutes(),"Bar chart of workout minutes for the last seven days")+"</div>"
    +'<div class="panel"><div class="panel-head"><h2>Activity Breakdown</h2><span class="hint">Sessions logged</span></div>'
    +(breakdown.length?miniBars(breakdown):emptyState("No workouts yet","Log the first workout below."))
    +"</div></div>"
    +'<div class="panel"><div class="panel-head"><h2>Log a Workout</h2></div>'
    +'<form class="inline-form" onsubmit="return submitWorkoutForm(event)">'
    +'<div class="form-group"><label for="memberId">Member</label>'
    +'<select id="memberId" name="memberId" required>'+memberOptions+"</select></div>"
    +'<div class="form-group"><label>Activity</label>'
    +'<input type="text" name="activity" list="activities" placeholder="e.g. Cardio" required>'+activityDatalist()+"</div>"
    +'<div class="form-group"><label>Date</label>'
    +'<input type="date" name="workoutDate" value="'+fmt(T)+'" max="'+fmt(T)+'" required></div>'
    +'<div class="form-group"><label>Minutes</label>'
    +'<input type="number" name="minutes" min="1" placeholder="45" required></div>'
    +'<div class="form-group"><label>Weight (kg)</label>'
    +'<input type="number" name="weight" step="0.1" min="0.1" max="500" placeholder="70.5" required></div>'
    +'<span class="kcal-estimate hint">Enter activity, minutes and weight to see calorie estimate</span>'
    +'<button type="submit" class="btn">Log Workout</button></form>'
    +'<p style="color:var(--muted);font-size:12.5px;margin-top:10px">Calories are estimated (MET × weight × hours). Date cannot be in the future. Minutes must be more than 0. Weight must be more than 0 and at most 500 kg.</p></div>'
    +'<div class="toolbar"><h2>Workout History</h2>'
    +'<form class="search-form" onsubmit="return submitWorkoutSearch(event)">'
    +'<input type="search" name="search" placeholder="Search by member or activity" value="'+esc(workoutSearch)+'">'
    +'<button type="submit" class="btn btn-outline">Search</button></form></div>'
    +'<div class="panel" style="padding-top:8px">'
    +(rows
      ?'<div class="table-wrap"><table><thead><tr><th>Member</th><th>Date</th><th>Activity</th><th>Minutes</th><th>Weight</th><th>Calories Burned</th></tr></thead><tbody>'
        +rows+"</tbody></table></div>"
      :emptyState("No workouts found","Try a different search, or log a workout above."))
    +"</div>";
}
function submitWorkoutForm(event){
  event.preventDefault();
  const form=event.target;
  try{
    logWorkout(form.memberId.value,form.workoutDate.value,form.activity.value,form.minutes.value,form.weight.value);
    errorMessage="";showToast("Workout logged — approx "+estimateKcal(form.activity.value,form.minutes.value,form.weight.value)+" kcal burned (estimate).");
  }catch(e){fail(e);}
  return false;
}


const trainerById=id=>(state.trainers||[]).find(t=>t.id===Number(id));
const activeTrainers=()=>(state.trainers||[]).filter(t=>t.active);
const trainerLabel=(id,fallback)=>{const t=trainerById(id);return t?t.name:(fallback||"Head Trainer");};
function trainerAverage(id){
  const list=state.ratings.filter(r=>r.trainerId===Number(id));
  return{avg:list.length?Math.round(10*list.reduce((s,r)=>s+r.stars,0)/list.length)/10:0,
    count:list.length};
}
const trainerClassCount=id=>state.classes.filter(c=>c.trainerId===Number(id)).length;
function requireTrainerAdmin(){
  if(!isAdmin())throw new Error("Only the admin can add or change trainer details.");
}
function validateTrainer(data,excludeId){
  const name=String(data.name||"").trim(),specialization=String(data.specialization||"").trim();
  const email=String(data.email||"").trim().toLowerCase(),phone=String(data.phone||"").trim();
  const experienceYears=Number(data.experienceYears);
  if(!name)throw new Error("Trainer name is required.");
  if(!specialization)throw new Error("Trainer specialization is required.");
  if(!EMAIL_PATTERN.test(email))throw new Error("Please enter a valid trainer email address.");
  if(state.trainers.some(t=>t.id!==excludeId&&t.email.toLowerCase()===email))
    throw new Error("This email is already used by another trainer.");
  if(phone.replace(/\D/g,"").length<7)throw new Error("Please enter a valid trainer phone number.");
  if(!Number.isInteger(experienceYears)||experienceYears<0)
    throw new Error("Experience must be a whole number of years (0 or more).");
  return{name,specialization,email,phone,experienceYears};
}
function addTrainer(data){
  requireTrainerAdmin();
  const trainer={id:state.counters.nextTrainerId++,...validateTrainer(data,null),active:true};
  state.trainers.push(trainer);saveState();return trainer;
}
function updateTrainer(id,data){
  requireTrainerAdmin();
  const trainer=trainerById(id);
  if(!trainer)throw new Error("Trainer not found.");
  Object.assign(trainer,validateTrainer(data,trainer.id));
  saveState();return trainer;
}
function toggleTrainerActive(id){
  requireTrainerAdmin();
  const trainer=trainerById(id);
  if(!trainer)throw new Error("Trainer not found.");
  trainer.active=!trainer.active;saveState();return trainer;
}
let editingTrainerId=null;
function startEditTrainer(id){editingTrainerId=Number(id);render();}
function cancelEditTrainer(){editingTrainerId=null;render();}
function trainerFormHtml(t){
  const v=(key,ph)=>' value="'+esc(t?t[key]:"")+'" placeholder="'+ph+'"';
  return '<div class="inline-form">'
    +'<div class="form-group"><label>Trainer Name</label><input type="text" name="tName"'+v("name","e.g. Ravi Kumar")+' required></div>'
    +'<div class="form-group"><label>Specialization</label><input type="text" name="tSpec"'+v("specialization","e.g. Strength & Conditioning")+' required></div>'
    +'<div class="form-group"><label>Email</label><input type="email" name="tEmail"'+v("email","trainer@example.com")+' required></div>'
    +'<div class="form-group"><label>Phone</label><input type="text" name="tPhone"'+v("phone","+91 90000 00000")+' required></div>'
    +'<div class="form-group"><label>Experience (years)</label><input type="number" name="tExp" min="0" step="1"'+v("experienceYears","3")+' required></div>'
    +'</div>';
}
const trainerFormData=f=>({name:f.tName.value,specialization:f.tSpec.value,
  email:f.tEmail.value,phone:f.tPhone.value,experienceYears:f.tExp.value});
function submitAddTrainer(event){
  event.preventDefault();
  try{
    const t=addTrainer(trainerFormData(event.target));
    errorMessage="";showToast("Trainer added: "+t.name+" ("+t.specialization+").");
  }catch(e){fail(e);}
  return false;
}
function submitEditTrainer(event,id){
  event.preventDefault();
  try{
    const t=updateTrainer(id,trainerFormData(event.target));
    editingTrainerId=null;errorMessage="";showToast("Trainer updated: "+t.name+".");
  }catch(e){fail(e);}
  return false;
}
function doToggleTrainer(id){
  try{
    const t=toggleTrainerActive(id);errorMessage="";
    showToast(t.name+(t.active?" is now ACTIVE.":" is now INACTIVE and hidden from class/rating choices."));
  }catch(e){fail(e);}
}
function trainerCardHtml(t){
  const r=trainerAverage(t.id),classes=trainerClassCount(t.id);
  const meta='color:var(--muted);font-size:13px;font-weight:600;margin-top:3px;overflow-wrap:anywhere';
  let html='<div class="card tilt" style="display:flex;flex-direction:column;gap:4px">'
    +'<div style="display:flex;align-items:center;gap:14px">'+avatarHtml(t.name,t.id,true)
    +'<div style="flex:1;min-width:0"><div class="coach-role">'+esc(t.specialization)+'</div>'
    +'<div style="font-size:20px;font-weight:850;line-height:1.15">'+esc(t.name)+'</div></div>'
    +'<span class="badge '+(t.active?"badge-active":"badge-expired")+'">'+(t.active?"ACTIVE":"INACTIVE")+'</span></div>'
    +'<div style="'+meta+'">'+t.experienceYears+' year'+(t.experienceYears===1?"":"s")+' experience · '
    +classes+' class'+(classes===1?"":"es")+' taught</div>'
    +'<div style="'+meta+'">'+esc(t.email)+'</div>'
    +'<div style="'+meta+'">'+esc(t.phone)+'</div>'
    +'<div style="margin-top:6px">'+starsHtml(Math.round(r.avg))
    +' <b>'+(r.count?r.avg.toFixed(1):"—")+'</b> <span style="color:var(--muted);font-weight:650">('
    +r.count+' rating'+(r.count===1?"":"s")+')</span></div>';
  if(isAdmin()){
    html+='<div class="row-actions" style="margin-top:12px">'
      +'<button type="button" class="btn btn-small btn-outline" onclick="startEditTrainer('+t.id+')">Edit</button>'
      +'<button type="button" class="btn btn-small '+(t.active?"btn-ghost":"")+'" onclick="doToggleTrainer('+t.id+')">'
      +(t.active?"Deactivate":"Activate")+'</button></div>';
    if(editingTrainerId===t.id)
      html+='<form style="margin-top:14px" onsubmit="return submitEditTrainer(event,'+t.id+')">'
        +trainerFormHtml(t)
        +'<div class="row-actions"><button type="submit" class="btn btn-small">Save Trainer</button>'
        +'<button type="button" class="btn btn-small btn-outline" onclick="cancelEditTrainer()">Cancel</button></div></form>';
  }
  return html+'</div>';
}
function trainersSectionHtml(){
  const list=[...(state.trainers||[])].sort((a,b)=>(b.active-a.active)||a.id-b.id);
  return '<div class="panel"><div class="panel-head"><h2>Our Trainers</h2>'
    +'<span class="hint">'+activeTrainers().length+' active of '+list.length+' trainers</span></div>'
    +(isAdmin()
      ?'<div class="panel-head" style="margin-top:14px"><h2>Add Trainer</h2>'
        +'<span class="hint">Admin only \u00b7 add trainer details here</span></div>'
        +'<form id="addTrainerForm" style="margin-bottom:26px" onsubmit="return submitAddTrainer(event)">'+trainerFormHtml(null)
        +'<button type="submit" class="btn">+ Add Trainer</button></form>'
      :'')
    +(list.length?'<div class="plan-grid">'+list.map(trainerCardHtml).join("")+'</div>'
      :emptyState("No trainers yet","The admin can add the first trainer above."))
    +'</div>';
}
const trainerOptionsHtml=()=>activeTrainers().map(t=>
  '<option value="'+t.id+'">'+esc(t.name)+' — '+esc(t.specialization)+'</option>').join("");

function classCardHtml(cls){
  const date=nextClassDate(cls.day);
  const booked=bookingsFor(cls.id,date);
  const left=Math.max(0,cls.capacity-booked.length);
  const mine=isMember()&&booked.some(b=>b.memberId===currentUser.memberId);
  const names=booked.map(b=>{
    const m=memberById(b.memberId);if(!m)return"";
    const canCancel=!isMember()||b.memberId===currentUser.memberId;
    return '<span class="booked-chip">'+esc(m.name)
      +(canCancel?'<button type="button" class="booked-x" title="Cancel booking" aria-label="Cancel booking for '
        +esc(m.name)+'" onclick="doCancelBooking('+b.id+')">×</button>':"")+"</span>";
  }).join("");
  return '<div class="class-card"><div class="class-name">'+esc(cls.name)+"</div>"
    +'<div class="class-meta">'+esc(cls.time)+" · "+esc(trainerLabel(cls.trainerId,cls.trainer))+"</div>"
    +'<div class="class-meta">'+fmtNice(date)+" · Capacity "+cls.capacity+"</div>"
    +'<div class="class-seats"><span class="badge '+(left?"badge-active":"badge-expired")+'">'
    +(left?left+" seat"+(left===1?"":"s")+" left":"Full")+"</span>"
    +'<span class="hint">'+booked.length+" booked</span></div>"
    +(names?'<div class="booked-list">'+names+"</div>":"")
    +(mine?'<div class="class-booked-note">✓ You are booked for this class</div>'
      :'<button type="button" class="btn btn-small" '+(left?"":"disabled ")
        +'onclick="doBookClass('+cls.id+')">Book Seat</button>')
    +"</div>";
}
function classesHtml(){
  const week=CLASS_DAYS.map(day=>{
    const dayClasses=state.classes.filter(c=>c.day===day);
    return '<div class="class-day"><div class="class-day-head"><b>'+day+"</b>"
      +"<span>"+fmtNice(nextClassDate(day))+"</span></div>"
      +(dayClasses.length?dayClasses.map(classCardHtml).join("")
        :'<div class="class-rest">Rest day — no classes</div>')
      +"</div>";
  }).join("");
  let top="";
  if(isMember()){
    const mine=state.classBookings.filter(b=>b.memberId===currentUser.memberId&&b.bookingDate>=T)
      .sort((a,b)=>a.bookingDate-b.bookingDate);
    const rows=mine.map(b=>{
      const cls=classById(b.classId);if(!cls)return"";
      return '<div class="list-row"><div class="grow"><b>'+esc(cls.name)+"</b>"
        +"<small>"+cls.day+" · "+fmtNice(b.bookingDate)+" · "+esc(cls.time)+" · "+esc(trainerLabel(cls.trainerId,cls.trainer))+"</small></div>"
        +'<button type="button" class="btn btn-small btn-outline" onclick="doCancelBooking('+b.id+')">Cancel</button></div>';
    }).join("");
    top='<div class="panel"><div class="panel-head"><h2>My Bookings</h2><span class="hint">'
      +mine.length+' upcoming</span></div>'
      +(rows?'<div class="list-rows">'+rows+"</div>"
        :emptyState("No bookings yet","Book a seat in any class below. Active membership required."))
      +"</div>";
  }else{
    const memberOptions=sortedMembers().map(m=>
      '<option value="'+m.id+'">'+esc(m.name)+" ("+(isActive(m)?"ACTIVE":"EXPIRED")+")</option>").join("");
    const dayOptions=CLASS_DAYS.map(d=>'<option value="'+d+'">'+d+"</option>").join("");
    top='<div class="grid-2 section-gap">'
      +'<div class="panel"><div class="panel-head"><h2>Book for a Member</h2></div>'
      +'<p class="subtitle">Choose the member, then tap Book Seat on a class. Expired members and duplicate bookings are rejected.</p>'
      +'<div class="form-group"><label for="classMemberId">Member</label>'
      +'<select id="classMemberId">'+memberOptions+"</select></div></div>"
      +'<div class="panel"><div class="panel-head"><h2>Add a Class</h2><span class="hint">Trainer / admin</span></div>'
      +'<form onsubmit="return submitAddClass(event)"><div class="inline-form">'
      +'<div class="form-group"><label>Class Name</label><input type="text" name="className" placeholder="e.g. Power Yoga" required></div>'
      +'<div class="form-group"><label>Day</label><select name="classDay">'+dayOptions+"</select></div>"
      +'<div class="form-group"><label>Time</label><input type="text" name="classTime" placeholder="6:00 AM" required></div>'
      +'<div class="form-group"><label>Trainer</label><select name="classTrainer" required>'+trainerOptionsHtml()+'</select></div>'
      +'<div class="form-group"><label>Capacity</label><input type="number" name="classCapacity" min="1" placeholder="20" required></div>'
      +'<button type="submit" class="btn">Add Class</button></div></form></div></div>';
  }
  return stripHtml("gym-classes.webp","50% 46%","tint-lime","Weekly timetable","Group Classes",
      "Weekly class schedule. Book a seat — active members only, seats are limited per class.")
    +top
    +'<div class="panel"><div class="panel-head"><h2>Weekly Schedule</h2>'
    +'<span class="hint">Next occurrence of each class day</span></div>'
    +'<div class="class-week">'+week+"</div></div>";
}
function doBookClass(classId){
  try{
    let memberId;
    if(isMember())memberId=currentUser.memberId;
    else{
      const sel=document.getElementById("classMemberId");
      memberId=sel?sel.value:null;
    }
    const booking=bookClass(memberId,classId);
    const cls=classById(classId);
    errorMessage="";pendingConfetti=25;
    showToast(memberById(booking.memberId).name+" booked "+cls.name+" on "+fmtNice(booking.bookingDate)+".");
  }catch(e){fail(e);}
}
function doCancelBooking(bookingId){
  try{
    const booking=cancelBooking(bookingId);
    const cls=classById(booking.classId),m=memberById(booking.memberId);
    errorMessage="";
    showToast("Booking cancelled: "+(m?m.name:"Member")+" · "+(cls?cls.name:"Class")+" · "+fmtNice(booking.bookingDate)+".");
  }catch(e){fail(e);}
}
function submitAddClass(event){
  event.preventDefault();
  const f=event.target;
  try{
    const cls=addClass(f.className.value,f.classDay.value,f.classTime.value,f.classTrainer.value,f.classCapacity.value);
    errorMessage="";
    showToast("Class added: "+cls.name+" on "+cls.day+" at "+cls.time+".");
  }catch(e){fail(e);}
  return false;
}
function submitCodeCheckIn(event){
  event.preventDefault();
  try{
    const member=checkInByCode(event.target.memberCode.value);
    errorMessage="";pendingConfetti=35;
    showToast(member.name+" ("+memberCode(member)+") checked in successfully for today.");
  }catch(e){fail(e);}
  return false;
}

function equipmentShowcaseHtml(){
  const zones=[["Cable Station","Strength Zone · guided cable training","zone-cable.webp"],["Free Weights","Barbells and dumbbells for strength","zone-freeweights.webp"],["Cardio Zone","Treadmills, ellipticals and spin bikes","zone-cardio.webp"]];
  return '<div class="panel section-gap" style="margin-top:20px"><div class="panel-head">'
    +'<h2>Inside the Gym</h2><span class="hint">Equipment zones included with every plan</span></div>'
    +'<div class="showcase-grid">'
    +zones.map(([label,sub,img])=>'<div class="showcase-card photo-showcase tilt">'
      +'<img src="images/'+img+'" alt="'+label+' at the gym" loading="lazy">'
      +'<div class="showcase-label"><b>'+label+"</b><span>"+sub+"</span></div></div>").join("")
    +"</div></div>";
}
function equipmentHtml(){
  const totalUnits=state.equipment.reduce((s,e)=>s+Number(e.quantity||0),0);
  const working=state.equipment.filter(e=>e.status==="Working").length;
  const maintenance=state.equipment.length-working;
  const due=state.equipment.filter(equipmentDue).length;
  const crops=["38% 45%","62% 40%","50% 58%","74% 48%","26% 52%","56% 36%","44% 62%","68% 55%"];
  const cards=state.equipment.map((eq,idx)=>{
    const days=eq.lastServiceDate?Math.round((T-eq.lastServiceDate)/86400000):null;
    return '<div class="equip-card tilt">'
      +'<div class="panel-head" style="margin-bottom:2px"><div class="plan-name">'+esc(eq.name)+"</div>"
      +'<span class="badge '+(eq.status==="Working"?"badge-active":"badge-expired")+'">'+esc(eq.status)+"</span></div>"
      +'<div class="plan-meta">'+esc(eq.zone)+" · Quantity "+eq.quantity+"</div>"
      +'<p class="equip-service">Last serviced: <b>'+(eq.lastServiceDate?fmtNice(eq.lastServiceDate):"—")+"</b>"
      +(days!==null?" ("+days+" days ago)":"")+"</p>"
      +(equipmentDue(eq)?'<p><span class="badge badge-expiring">Maintenance due — over 90 days since service</span></p>':"")
      +(!isMember()
        ?'<button type="button" class="btn btn-outline" style="margin-top:auto" onclick="doToggleEquipment('+eq.id+')">'
          +(eq.status==="Working"?"Mark Under Maintenance":"Mark Working")+"</button>"
        :'<p class="equip-service" style="margin-top:auto">Status managed by the gym team.</p>')
      +"</div>";
  }).join("");
  const stat=(label,value,note)=>'<div class="card tilt"><div class="label">'+label
    +'</div><div class="number">'+value+'</div><div class="context">'+note+"</div></div>";
  return stripHtml("gym-equipment.webp","38% 50%","","Equipment register","Equipment",
      "Machines and zones on the gym floor, with working status and service tracking.")
    +'<div class="cards">'
    +stat("Equipment Types",state.equipment.length,"<b>"+totalUnits+"</b> total units")
    +stat("Working",working,"Ready to train on")
    +stat("Under Maintenance",maintenance,maintenance?"Being serviced":"Everything is running")
    +stat("Service Due",due,"Not serviced in over 90 days")
    +"</div>"
    +'<div class="equip-grid">'+cards+"</div>";
}
function doToggleEquipment(id){
  try{
    const eq=toggleEquipment(id);errorMessage="";
    showToast(eq.name+" marked as "+eq.status+".");
  }catch(e){fail(e);}
}
