
"use strict";
/* Gym Membership and Fitness Tracker — Demo Preview.
   Roles: ADMIN / TRAINER / MEMBER. Data persists in localStorage and
   syncs via /api/state (Vercel Blob), last-write-wins by updatedAt.
   Sync engine: end of app-3.js. Sample data seeds only on first run. */

// ---------- Date helpers ----------
function today(){const n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate());}
const T=today();
function addDays(date,days){const d=new Date(date);d.setDate(d.getDate()+days);return d;}
function fmt(date){if(!date)return"—";const p=n=>String(n).padStart(2,"0");return date.getFullYear()+"-"+p(date.getMonth()+1)+"-"+p(date.getDate());}
function fmtNice(date){if(!date)return"—";return date.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});}
function parseDate(value){if(!value)return null;const p=String(value).slice(0,10).split("-").map(Number);return new Date(p[0],p[1]-1,p[2]);}
function esc(text){return String(text==null?"":text).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
function money(fee){return"₹"+Number(fee).toLocaleString("en-IN");}

const STATE_KEY="gymTrackerStateV2";
let pendingMigrationPush=false; // set when seed-merge adds new arrays; sync pushes it
const SESSION_KEY="gymTrackerSessionV2";
let state=null;

const CLASS_DAYS=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
function nextClassDate(dayName){
  const idx=CLASS_DAYS.indexOf(dayName),cur=(T.getDay()+6)%7;
  return addDays(T,(idx-cur+7)%7);
}
function seedTrainers(){
  return [[1,"Head Trainer","Head Coach","head.trainer",8],
    [2,"Strength Coach","Strength & Conditioning","strength.coach",5],
    [3,"Yoga Instructor","Yoga & Mobility","yoga.instructor",4]]
    .map(([id,name,specialization,mail,experienceYears])=>({id,name,specialization,
      email:mail+"@example.com",phone:"+91 90000 0000"+id,experienceYears,active:true}));
}
function seedClasses(){
  return [
    {id:1,name:"Yoga",day:"Monday",time:"6:00 AM",trainerId:3,trainer:"Yoga Instructor",capacity:20},
    {id:2,name:"HIIT",day:"Tuesday",time:"7:00 AM",trainerId:1,trainer:"Head Trainer",capacity:16},
    {id:3,name:"Strength Training",day:"Wednesday",time:"6:00 PM",trainerId:2,trainer:"Strength Coach",capacity:12},
    {id:4,name:"Zumba",day:"Thursday",time:"6:00 PM",trainerId:1,trainer:"Head Trainer",capacity:25},
    {id:5,name:"Spin Cycling",day:"Friday",time:"7:00 AM",trainerId:1,trainer:"Head Trainer",capacity:14},
    {id:6,name:"CrossFit",day:"Saturday",time:"8:00 AM",trainerId:2,trainer:"Strength Coach",capacity:15}
  ];
}
function seedClassBookings(){
  const byId=id=>seedClasses().find(c=>c.id===id);
  return [[1,1],[2,1],[3,3],[6,4],[8,5],[1,3]].map(([memberId,classId],i)=>
    ({id:i+1,memberId,classId,bookingDate:nextClassDate(byId(classId).day)}));
}
function seedEquipment(){
  const rel=offset=>addDays(T,offset);
  return [
    {id:1,name:"Treadmill",zone:"Cardio Zone",quantity:4,status:"Working",lastServiceDate:rel(-20)},
    {id:2,name:"Elliptical Trainer",zone:"Cardio Zone",quantity:2,status:"Working",lastServiceDate:rel(-45)},
    {id:3,name:"Cable Station",zone:"Strength Zone",quantity:2,status:"Working",lastServiceDate:rel(-30)},
    {id:4,name:"Smith Machine",zone:"Strength Zone",quantity:1,status:"Maintenance",lastServiceDate:rel(-100)},
    {id:5,name:"Dumbbell Set",zone:"Free Weights",quantity:6,status:"Working",lastServiceDate:rel(-15)},
    {id:6,name:"Bench Press Station",zone:"Free Weights",quantity:3,status:"Working",lastServiceDate:rel(-120)},
    {id:7,name:"Spin Bike",zone:"Cardio Zone",quantity:8,status:"Working",lastServiceDate:rel(-60)},
    {id:8,name:"Leg Press Machine",zone:"Strength Zone",quantity:1,status:"Maintenance",lastServiceDate:rel(-95)}
  ];
}
function migrateState(s){
  let changed=false;
  if(!Array.isArray(s.classes)){s.classes=seedClasses();changed=true;}
  if(!Array.isArray(s.classBookings)){s.classBookings=seedClassBookings();changed=true;}
  if(!Array.isArray(s.equipment)){s.equipment=seedEquipment();changed=true;}
  if(!Array.isArray(s.trainers)){s.trainers=seedTrainers();changed=true;}
  (s.ratings||[]).forEach(r=>{if(!r.trainerId){r.trainerId=1;changed=true;}});
  s.classes.forEach(c=>{if(!c.trainerId){
    const t=s.trainers.find(x=>x.name===c.trainer);c.trainerId=t?t.id:1;changed=true;}});
  s.counters=s.counters||{};
  const next=(list,key)=>{if(!s.counters[key])s.counters[key]=
    Math.max(100,...list.map(x=>Number(x.id)||0))+ (list.some(x=>Number(x.id)>=100)?1:0);};
  next(s.classes,"nextClassId");next(s.classBookings,"nextBookingId");
  next(s.equipment,"nextEquipmentId");next(s.trainers,"nextTrainerId");
  (s.dietPlans||[]).forEach(d=>{if(!d.breakfastKcal){const k=mealKcal(d);
    d.breakfastKcal=k.breakfast;d.lunchKcal=k.lunch;d.dinnerKcal=k.dinner;d.snacksKcal=k.snacks;changed=true;}});
  if(s.version!==5){s.version=5;changed=true;}
  if(changed)pendingMigrationPush=true;
  return changed;
}
function seedState(){
  const rel=offset=>addDays(T,offset);
  return {
    version:5,
    updatedAt:0, // seed is "oldest" so cloud data always wins on a fresh device
    users:[
      {username:"admin",password:"admin123",role:"ADMIN",displayName:"Gym Admin",memberId:null},
      {username:"trainer",password:"trainer123",role:"TRAINER",displayName:"Head Trainer",memberId:null},
      {username:"arun.kumar@example.com",password:"member123",role:"MEMBER",displayName:"Arun Kumar",memberId:1}
    ],
    plans:[
      {id:1,name:"Monthly",days:30,fee:999},
      {id:2,name:"Quarterly",days:90,fee:2499},
      {id:3,name:"Half-Yearly",days:180,fee:4499},
      {id:4,name:"Annual",days:365,fee:7999}
    ],
    members:[
      {id:1,name:"Arun Kumar",email:"arun.kumar@example.com",validUntil:rel(45)},
      {id:2,name:"Priya Sharma",email:"priya.sharma@example.com",validUntil:rel(4)},
      {id:3,name:"Karthik Raja",email:"karthik.raja@example.com",validUntil:rel(89)},
      {id:4,name:"Divya Nair",email:"divya.nair@example.com",validUntil:rel(-6)},
      {id:5,name:"Mohamed Rizwan",email:"rizwan.m@example.com",validUntil:rel(2)},
      {id:6,name:"Sneha Reddy",email:"sneha.reddy@example.com",validUntil:rel(160)},
      {id:7,name:"Vijay Anand",email:"vijay.anand@example.com",validUntil:rel(-20)},
      {id:8,name:"Anitha Bose",email:"anitha.bose@example.com",validUntil:rel(12)}
    ],
    renewals:[
      [1,"Quarterly",2499,-44,45],[2,"Monthly",999,-25,4],[3,"Quarterly",2499,0,89],
      [4,"Monthly",999,-35,-6],[5,"Monthly",999,-27,2],[6,"Half-Yearly",4499,-19,160],
      [7,"Monthly",999,-49,-20],[8,"Monthly",999,-17,12],
      [1,"Monthly",999,-74,-45],[2,"Monthly",999,-55,-26],[3,"Monthly",999,-30,-1],
      [4,"Monthly",999,-65,-36],[6,"Monthly",999,-49,-20],[7,"Quarterly",2499,-139,-50],
      [8,"Monthly",999,-47,-18]
    ].map(([memberId,planName,fee,start,end],i)=>({id:i+1,memberId,planName,fee,startDate:rel(start),endDate:rel(end)})),
    attendance:[
      [1,-6],[1,-4],[1,-2],[1,-1],[2,-5],[2,-3],[2,-1],[3,-4],[3,-2],[3,0],
      [5,-3],[5,-1],[6,-6],[6,-3],[6,-1],[8,-2],[8,0],
      [1,-160],[6,-160],[2,-152],[8,-152],[1,-145],[3,-145],
      [1,-132],[2,-132],[6,-132],[3,-124],[8,-124],[1,-118],[5,-118],
      [1,-102],[2,-102],[3,-102],[6,-102],[5,-94],[8,-94],[1,-88],[2,-88],
      [1,-72],[2,-72],[3,-72],[5,-72],[6,-72],[8,-72],[1,-64],[3,-64],[2,-58],[6,-58],
      [1,-42],[2,-42],[3,-42],[5,-42],[6,-42],[8,-42],[1,-35],[2,-35],[6,-35],[3,-28],[5,-28],[8,-28]
    ].map(([memberId,offset],i)=>({id:i+1,memberId,visitDate:rel(offset)})),
    workouts:[
      [1,-28,"Weight Training",60,78.5],[1,-21,"Weight Training",65,77.8],[1,-14,"Cardio",45,77.0],
      [1,-7,"Weight Training",60,76.4],[1,-1,"Yoga",40,75.9],
      [2,-21,"Cardio",40,62.0],[2,-14,"Yoga",45,61.4],[2,-7,"Cardio",50,60.9],[2,-1,"Weight Training",55,60.3],
      [3,-14,"Weight Training",70,84.2],[3,-7,"Weight Training",70,84.8],[3,0,"Cardio",35,85.1],
      [6,-14,"Yoga",50,55.6],[6,-7,"Cardio",45,55.2],[6,-1,"Yoga",50,54.9],
      [8,-7,"Cardio",40,68.4],[8,0,"Weight Training",50,68.0],
      [1,-56,"Weight Training",55,80.2],[1,-49,"Cardio",40,79.6],[1,-42,"Weight Training",60,79.0],
      [1,-35,"Weight Training",60,78.9],
      [2,-42,"Cardio",35,63.4],[2,-35,"Yoga",40,62.8],[2,-28,"Cardio",40,62.5],
      [3,-28,"Weight Training",65,83.4],[3,-21,"Weight Training",65,83.9],
      [4,-20,"Yoga",30,58.2],
      [5,-14,"Cardio",40,72.4],[5,-7,"Weight Training",50,72.0],[5,-2,"Cardio",35,71.6],
      [6,-35,"Yoga",45,56.8],[6,-28,"Cardio",40,56.3],[6,-21,"Yoga",45,55.9],
      [8,-28,"Cardio",35,69.5],[8,-21,"Weight Training",45,69.0],[8,-14,"Cardio",40,68.8],
      [8,-6,"Weight Training",45,68.2],[2,-5,"Cardio",40,60.6],[1,-4,"Yoga",35,76.2],
      [3,-3,"Weight Training",60,85.0],[6,-3,"Cardio",40,55.0]
    ].map(([memberId,offset,activity,minutes,weight],i)=>({id:i+1,memberId,workoutDate:rel(offset),activity,minutes,weight})),
    dietPlans:[
      {id:1,name:"Weight Loss",calories:1600,breakfastKcal:400,lunchKcal:560,dinnerKcal:480,snacksKcal:160,goal:"Lose fat steadily",
       breakfast:"2 idli + sambar, or vegetable upma (1 cup) + black coffee / green tea",
       lunch:"1 cup brown rice or 2 phulka, dal, mixed vegetable poriyal, curd, salad",
       dinner:"Grilled paneer / chicken (100 g) + sautéed vegetables, or vegetable soup + 1 phulka",
       snacks:"Buttermilk, 1 fruit (apple / guava), handful of roasted chana"},
      {id:2,name:"Muscle Gain",calories:2800,breakfastKcal:700,lunchKcal:980,dinnerKcal:840,snacksKcal:280,goal:"Build muscle mass",
       breakfast:"4 idli + sambar + 2 boiled eggs, or masala oats with milk + banana",
       lunch:"2 cups rice, chicken / paneer curry (150 g), dal, vegetable poriyal, curd",
       dinner:"3 phulka, egg / soya curry, dal, sautéed vegetables, glass of milk",
       snacks:"Peanut butter sandwich, banana shake with milk, handful of peanuts"},
      {id:3,name:"Balanced",calories:2200,breakfastKcal:550,lunchKcal:770,dinnerKcal:660,snacksKcal:220,goal:"Maintain weight and energy",
       breakfast:"2 dosa + sambar + coconut chutney, or pongal (1 cup) + filter coffee",
       lunch:"1.5 cups rice or 3 phulka, dal / sambar, vegetable poriyal, curd, salad",
       dinner:"2 phulka, paneer / egg bhurji, mixed vegetables",
       snacks:"Seasonal fruit, buttermilk or tender coconut, small handful of nuts"},
      {id:4,name:"High Protein",calories:2400,breakfastKcal:600,lunchKcal:840,dinnerKcal:720,snacksKcal:240,goal:"High protein for strength training",
       breakfast:"3 egg-white omelette + 2 whole eggs, or sprouted moong sundal + milk",
       lunch:"1.5 cups rice, grilled chicken / paneer (150 g), dal, vegetables, curd",
       dinner:"Soya chunk curry or fish curry, 2 phulka, sautéed greens",
       snacks:"Whey / milk shake, Greek curd bowl, roasted makhana"}
    ],
    memberDiets:[
      {id:1,memberId:1,dietPlanId:4,assignedBy:"Head Trainer",assignedDate:rel(-3)},
      {id:2,memberId:2,dietPlanId:1,assignedBy:"Head Trainer",assignedDate:rel(-5)}
    ],
    ratings:[
      {id:1,memberId:2,trainerId:1,trainerName:"Head Trainer",stars:5,comment:"Explains every exercise clearly and corrects my form. Best trainer!",date:rel(-1)},
      {id:2,memberId:3,trainerId:2,trainerName:"Strength Coach",stars:4,comment:"Great strength programme. Sessions start on time.",date:rel(-2)},
      {id:3,memberId:6,trainerId:3,trainerName:"Yoga Instructor",stars:5,comment:"Very patient with beginners and keeps us motivated.",date:rel(-3)},
      {id:4,memberId:8,trainerId:1,trainerName:"Head Trainer",stars:4,comment:"Good diet guidance along with workouts.",date:rel(-4)},
      {id:5,memberId:5,trainerId:1,trainerName:"Head Trainer",stars:3,comment:"Good training, but peak hours get crowded.",date:rel(-6)}
    ],
    trainers:seedTrainers(),
    classes:seedClasses(),
    classBookings:seedClassBookings(),
    equipment:seedEquipment(),
    counters:{nextPlanId:100,nextMemberId:100,nextId:1000,nextDietId:100,nextRatingId:100,
      nextClassId:100,nextBookingId:100,nextEquipmentId:100,nextTrainerId:100}
  };
}
function serializeState(s){
  const copy=JSON.parse(JSON.stringify(s));
  const put=(list,field,src)=>list.forEach((item,i)=>{item[field]=src[i][field]?fmt(src[i][field]):null;});
  put(copy.members,"validUntil",s.members);
  put(copy.renewals,"startDate",s.renewals);
  put(copy.renewals,"endDate",s.renewals);
  put(copy.attendance,"visitDate",s.attendance);
  put(copy.workouts,"workoutDate",s.workouts);
  put(copy.memberDiets,"assignedDate",s.memberDiets);
  put(copy.ratings,"date",s.ratings);
  if(copy.classBookings)put(copy.classBookings,"bookingDate",s.classBookings);
  if(copy.equipment)put(copy.equipment,"lastServiceDate",s.equipment);
  return JSON.stringify(copy);
}
function reviveState(raw){
  const s=typeof raw==="string"?JSON.parse(raw):raw;
  s.updatedAt=Number(s.updatedAt)||0;
  s.members.forEach(m=>{m.validUntil=m.validUntil?parseDate(m.validUntil):null;});
  s.renewals.forEach(r=>{r.startDate=parseDate(r.startDate);r.endDate=parseDate(r.endDate);});
  s.attendance.forEach(a=>{a.visitDate=parseDate(a.visitDate);});
  s.workouts.forEach(w=>{w.workoutDate=parseDate(w.workoutDate);});
  (s.memberDiets||[]).forEach(d=>{d.assignedDate=parseDate(d.assignedDate);});
  (s.ratings||[]).forEach(r=>{r.date=parseDate(r.date);});
  (s.classBookings||[]).forEach(b=>{b.bookingDate=parseDate(b.bookingDate);});
  (s.equipment||[]).forEach(e=>{e.lastServiceDate=parseDate(e.lastServiceDate);});
  migrateState(s);
  return s;
}
let syncStatus="syncing"; // "syncing" | "synced" | "offline" — chip in sidebar/login
function syncChipHtml(){
  const label=syncStatus==="synced"?"Synced \u2713"
    :syncStatus==="offline"?"Offline \u2014 saved on this device":"Syncing\u2026";
  return '<span class="sync-chip sync-'+syncStatus+'" id="syncChip" role="status" '
    +'title="Demo data syncs through a cloud demo store, so all systems see the same data.">'
    +'<span class="sync-dot" aria-hidden="true"></span>'+label+"</span>";
}
function persistLocal(){
  try{localStorage.setItem(STATE_KEY,serializeState(state));}catch(e){/* storage full/blocked: keep running in memory */}
}
function saveState(){
  state.updatedAt=Date.now();
  persistLocal();
  if(typeof scheduleSyncPush==="function")scheduleSyncPush();
}
function loadState(){
  try{
    const raw=localStorage.getItem(STATE_KEY);
    if(raw){const s=reviveState(raw);
      if(s&&Array.isArray(s.members)){state=s;persistLocal();return s;}}
  }catch(e){/* corrupted storage: reseed below */}
  const seeded=seedState();
  state=seeded;persistLocal();
  return seeded;
}
state=loadState();
const plans=()=>state.plans, members=()=>state.members, renewals=()=>state.renewals,
      attendance=()=>state.attendance, workouts=()=>state.workouts;

// ---------- Session / roles ----------
let currentUser=null;
function saveSession(){try{localStorage.setItem(SESSION_KEY,currentUser?currentUser.username:"");}catch(e){}}
function loadSession(){
  try{
    const username=localStorage.getItem(SESSION_KEY);
    if(username)currentUser=state.users.find(u=>u.username===username)||null;
  }catch(e){currentUser=null;}
}
loadSession();
const role=()=>currentUser?currentUser.role:null;
const isAdmin=()=>role()==="ADMIN", isTrainer=()=>role()==="TRAINER", isMember=()=>role()==="MEMBER";
const ROLE_VIEWS={
  ADMIN:["dashboard","analytics","members","memberForm","memberDetails","memberCard","plans","planForm","renewals","receipt","attendance","classes","workouts","diet","dietForm","equipment","ratings"],
  TRAINER:["dashboard","analytics","members","memberDetails","attendance","classes","workouts","diet","dietForm","equipment","ratings"],
  MEMBER:["myProfile","classes","equipment"]
};
const canView=v=>!!currentUser&&ROLE_VIEWS[role()].includes(v);
const homeView=()=>isMember()?"myProfile":"dashboard";

// ---------- Business rules ----------
const EMAIL_PATTERN=/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const memberById=id=>state.members.find(m=>m.id===Number(id));
const planById=id=>state.plans.find(p=>p.id===Number(id));
const dietById=id=>state.dietPlans.find(d=>d.id===Number(id));
const isActive=m=>!!m.validUntil&&m.validUntil>=T;
const isExpiring=m=>isActive(m)&&m.validUntil<=addDays(T,7);
const daysLeft=m=>m.validUntil?Math.round((m.validUntil-T)/86400000):0;
function daysLeftLabel(m){
  if(!m.validUntil)return"Not activated";
  const d=daysLeft(m);
  if(d>1)return d+" days left";
  if(d===1)return"1 day left";
  if(d===0)return"Expires today";
  if(d===-1)return"Expired yesterday";
  return"Expired "+(-d)+" days ago";
}
function initials(name){const p=name.trim().split(/\s+/);return(p[0][0]+(p.length>1?p[p.length-1][0]:"")).toUpperCase();}
const AVATAR_HUES=[["#DFF2EC","#0A5F52"],["#EFF7DC","#4A6414"],["#FBF0D3","#8A5A00"],["#D9EFE7","#0B3D36"],["#F3EAD2","#7A5A12"],["#E4F3D8","#3E6212"]];
function avatarHtml(name,seed,large){
  const hue=AVATAR_HUES[Math.abs(Number(seed)||name.length)%AVATAR_HUES.length];
  return '<span class="avatar'+(large?" avatar-lg":"")+'" style="background:'+hue[0]+';color:'+hue[1]+'">'+initials(name)+"</span>";
}
const statusBadge=m=>!isActive(m)
  ?'<span class="badge badge-expired">EXPIRED</span>'
  :(isExpiring(m)?'<span class="badge badge-expiring">EXPIRING</span>':'<span class="badge badge-active">ACTIVE</span>');
function daysChip(m){
  const cls=!isActive(m)?"chip chip-danger":(daysLeft(m)<=7?"chip chip-warning":"chip");
  return '<span class="'+cls+'">'+daysLeftLabel(m)+"</span>";
}
function validateMember(name,email,excludeId){
  if(!name.trim())throw new Error("Member name is required.");
  if(!EMAIL_PATTERN.test(email.trim()))throw new Error("Please enter a valid email address.");
  if(state.members.some(m=>m.id!==excludeId&&m.email.toLowerCase()===email.trim().toLowerCase()))
    throw new Error("This email is already registered for another member.");
}
function addMember(name,email,password){
  validateMember(name,email,null);
  const cleanEmail=email.trim().toLowerCase();
  if(state.users.some(u=>u.username.toLowerCase()===cleanEmail))
    throw new Error("A login already exists for "+cleanEmail+". Please use a different email.");
  const member={id:state.counters.nextMemberId++,name:name.trim(),email:cleanEmail,validUntil:null};
  state.members.push(member);
  state.users.push({username:cleanEmail,password:(password&&password.trim())?password.trim():"member123",
    role:"MEMBER",displayName:member.name,memberId:member.id});
  saveState();
  return member;
}
function updateMember(id,name,email){
  validateMember(name,email,Number(id));
  const member=memberById(id);
  const cleanEmail=email.trim().toLowerCase();
  const linkedUser=state.users.find(u=>u.memberId===member.id);
  if(linkedUser&&linkedUser.username.toLowerCase()!==cleanEmail
      &&state.users.some(u=>u!==linkedUser&&u.username.toLowerCase()===cleanEmail))
    throw new Error("A login already exists for "+cleanEmail+". Please use a different email.");
  member.name=name.trim();member.email=cleanEmail;
  if(linkedUser){
    const wasCurrent=currentUser&&currentUser.username===linkedUser.username;
    linkedUser.username=cleanEmail;linkedUser.displayName=member.name;
    if(wasCurrent)saveSession();
  }
  saveState();
  return member;
}
function validatePlan(name,days,fee){
  if(!name.trim())throw new Error("Plan name is required.");
  if(!(Number(days)>0))throw new Error("Plan days must be more than 0.");
  if(!(Number(fee)>=0)||fee==="")throw new Error("Plan fee cannot be negative.");
}
function addPlan(name,days,fee){
  validatePlan(name,days,fee);
  const plan={id:state.counters.nextPlanId++,name:name.trim(),days:Number(days),fee:Number(fee)};
  state.plans.push(plan);saveState();return plan;
}
function updatePlan(id,name,days,fee){
  validatePlan(name,days,fee);
  const plan=planById(id);
  plan.name=name.trim();plan.days=Number(days);plan.fee=Number(fee);
  saveState();return plan;
}
function renewalDates(member,plan){
  const start=isActive(member)?addDays(member.validUntil,1):T;
  return{start,end:addDays(start,plan.days-1)};
}
function renewMembership(memberId,planId){
  const member=memberById(memberId),plan=planById(planId);
  if(!member)throw new Error("Member not found.");
  if(!plan)throw new Error("Plan not found.");
  const{start,end}=renewalDates(member,plan);
  const renewal={id:state.counters.nextId++,memberId:member.id,planName:plan.name,fee:plan.fee,startDate:start,endDate:end};
  state.renewals.push(renewal);
  member.validUntil=end;
  saveState();
  return renewal;
}
const checkedInToday=memberId=>state.attendance.some(a=>a.memberId===Number(memberId)&&fmt(a.visitDate)===fmt(T));
function checkIn(memberId){
  const member=memberById(memberId);
  if(!member)throw new Error("Member not found.");
  if(!isActive(member))
    throw new Error("Membership expired for "+member.name+". Please renew the plan to check in.");
  if(checkedInToday(member.id))
    throw new Error(member.name+" has already checked in today.");
  state.attendance.push({id:state.counters.nextId++,memberId:member.id,visitDate:T});
  saveState();
}
function bulkCheckIn(memberIds){
  let marked=0,skipped=0;
  memberIds.forEach(id=>{
    const member=memberById(id);
    if(member&&isActive(member)&&!checkedInToday(member.id)){
      state.attendance.push({id:state.counters.nextId++,memberId:member.id,visitDate:T});
      marked++;
    }else skipped++;
  });
  saveState();
  return{marked,skipped};
}
function logWorkout(memberId,dateValue,activity,minutes,weight){
  const member=memberById(memberId);
  if(!member)throw new Error("Member not found.");
  if(!activity.trim())throw new Error("Activity is required.");
  const date=parseDate(dateValue);
  if(!date)throw new Error("Workout date is required.");
  if(date>T)throw new Error("Workout date cannot be in the future.");
  if(!(Number(minutes)>0))throw new Error("Workout minutes must be more than 0.");
  if(!(Number(weight)>0&&Number(weight)<=500))
    throw new Error("Weight must be more than 0 and at most 500 kg.");
  const workout={id:state.counters.nextId++,memberId:member.id,workoutDate:date,
    activity:activity.trim(),minutes:Number(minutes),weight:Number(weight)};
  state.workouts.push(workout);saveState();return workout;
}
function addDietPlan(name,calories,goal,breakfast,lunch,dinner,snacks){
  if(!name.trim())throw new Error("Diet plan name is required.");
  if(!(Number(calories)>0))throw new Error("Calories per day must be more than 0.");
  if(!breakfast.trim()||!lunch.trim()||!dinner.trim())
    throw new Error("Breakfast, lunch and dinner meals are required.");
  const diet={id:state.counters.nextDietId++,name:name.trim(),calories:Number(calories),
    goal:goal.trim()||"General fitness",breakfast:breakfast.trim(),lunch:lunch.trim(),
    dinner:dinner.trim(),snacks:snacks.trim()||"—",...(()=>{const k=mealKcal({calories:Number(calories)});return{breakfastKcal:k.breakfast,lunchKcal:k.lunch,dinnerKcal:k.dinner,snacksKcal:k.snacks};})()};
  state.dietPlans.push(diet);saveState();return diet;
}
function assignDiet(memberId,dietPlanId){
  const member=memberById(memberId),diet=dietById(dietPlanId);
  if(!member)throw new Error("Member not found.");
  if(!diet)throw new Error("Diet plan not found.");
  state.memberDiets=state.memberDiets.filter(d=>d.memberId!==member.id);
  const assignment={id:state.counters.nextId++,memberId:member.id,dietPlanId:diet.id,
    assignedBy:currentUser?currentUser.displayName:"Gym Admin",assignedDate:T};
  state.memberDiets.push(assignment);saveState();return assignment;
}
const currentDiet=memberId=>{
  const a=state.memberDiets.find(d=>d.memberId===Number(memberId));
  return a?{assignment:a,plan:dietById(a.dietPlanId)}:null;
};
function addRating(memberId,trainerId,stars,comment){
  const member=memberById(memberId),trainer=trainerById(trainerId);
  if(!member)throw new Error("Member not found.");
  if(!trainer||!trainer.active)throw new Error("Please choose an active trainer to rate.");
  const value=Number(stars);
  if(!(value>=1&&value<=5))throw new Error("Please select a star rating (1 to 5).");
  if(state.ratings.some(r=>r.memberId===member.id&&fmt(r.date)===fmt(T)))
    throw new Error("You have already rated a trainer today. You can rate again tomorrow.");
  const rating={id:state.counters.nextRatingId++,memberId:member.id,trainerId:trainer.id,
    trainerName:trainer.name,stars:value,comment:(comment||"").trim(),date:T};
  state.ratings.push(rating);saveState();return rating;
}
const averageRating=()=>state.ratings.length
  ?Math.round(10*state.ratings.reduce((s,r)=>s+r.stars,0)/state.ratings.length)/10:0;
// ---------- Group classes ----------
const classById=id=>state.classes.find(c=>c.id===Number(id));
const bookingsFor=(classId,date)=>state.classBookings.filter(b=>
  b.classId===Number(classId)&&fmt(b.bookingDate)===fmt(date));
const seatsLeft=cls=>Math.max(0,cls.capacity-bookingsFor(cls.id,nextClassDate(cls.day)).length);
function bookClass(memberId,classId){
  const member=memberById(memberId),cls=classById(classId);
  if(!member)throw new Error("Member not found.");
  if(!cls)throw new Error("Class not found.");
  if(!isActive(member))
    throw new Error("Membership expired for "+member.name+". Please renew the plan to book a class.");
  const date=nextClassDate(cls.day);
  if(bookingsFor(cls.id,date).some(b=>b.memberId===member.id))
    throw new Error(member.name+" has already booked "+cls.name+" on "+fmtNice(date)+".");
  if(bookingsFor(cls.id,date).length>=cls.capacity)
    throw new Error(cls.name+" is full on "+fmtNice(date)+" ("+cls.capacity+" seats).");
  const booking={id:state.counters.nextBookingId++,memberId:member.id,classId:cls.id,bookingDate:date};
  state.classBookings.push(booking);saveState();return booking;
}
function cancelBooking(bookingId){
  const booking=state.classBookings.find(b=>b.id===Number(bookingId));
  if(!booking)throw new Error("Booking not found.");
  state.classBookings=state.classBookings.filter(b=>b.id!==booking.id);
  saveState();return booking;
}
function addClass(name,day,time,trainerId,capacity){
  const trainer=trainerById(trainerId);
  if(!name.trim())throw new Error("Class name is required.");
  if(!CLASS_DAYS.includes(day))throw new Error("Please choose a valid day.");
  if(!time.trim())throw new Error("Class time is required.");
  if(!trainer||!trainer.active)throw new Error("Please choose an active trainer for the class.");
  if(!(Number(capacity)>0))throw new Error("Capacity must be more than 0.");
  const cls={id:state.counters.nextClassId++,name:name.trim(),day,time:time.trim(),
    trainerId:trainer.id,trainer:trainer.name,capacity:Number(capacity)};
  state.classes.push(cls);saveState();return cls;
}

// ---------- Equipment ----------
const equipmentDue=eq=>!!eq.lastServiceDate&&Math.round((T-eq.lastServiceDate)/86400000)>90;
function toggleEquipment(id){
  const eq=state.equipment.find(e=>e.id===Number(id));
  if(!eq)throw new Error("Equipment not found.");
  eq.status=eq.status==="Working"?"Maintenance":"Working";
  if(eq.status==="Working")eq.lastServiceDate=T;
  saveState();return eq;
}
function starsHtml(stars){
  let out='<span class="stars" aria-label="'+stars+' out of 5 stars">';
  for(let i=1;i<=5;i++)out+='<span class="'+(i<=stars?"":"off")+'">★</span>';
  return out+"</span>";
}

// ---------- Aggregates ----------
const sortedMembers=()=>[...state.members].sort((a,b)=>a.name.localeCompare(b.name));
const activeMembers=()=>state.members.filter(isActive);
const expiringSoon=()=>state.members.filter(isExpiring).sort((a,b)=>a.validUntil-b.validUntil);
const attendanceThisMonth=()=>state.attendance.filter(a=>
  a.visitDate.getFullYear()===T.getFullYear()&&a.visitDate.getMonth()===T.getMonth());
const todayCheckIns=()=>state.attendance.filter(a=>fmt(a.visitDate)===fmt(T));
const planRenewalCount=plan=>state.renewals.filter(r=>r.planName===plan.name).length;
function attendanceLastSixMonths(){
  const bars=[];
  for(let i=5;i>=0;i--){
    const first=new Date(T.getFullYear(),T.getMonth()-i,1);
    const next=new Date(T.getFullYear(),T.getMonth()-i+1,1);
    bars.push({label:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][first.getMonth()],
      value:state.attendance.filter(a=>a.visitDate>=first&&a.visitDate<next).length});
  }
  const max=Math.max(...bars.map(b=>b.value),0);
  bars.forEach(b=>b.percent=max===0?0:Math.round(100*b.value/max));
  return bars;
}
function weeklyWorkoutMinutes(){
  const bars=[];
  for(let i=6;i>=0;i--){
    const day=addDays(T,-i);
    bars.push({label:day.toLocaleDateString("en-GB",{weekday:"short"}),
      value:state.workouts.filter(w=>fmt(w.workoutDate)===fmt(day)).reduce((s,w)=>s+w.minutes,0)});
  }
  const max=Math.max(...bars.map(b=>b.value),0);
  bars.forEach(b=>b.percent=max===0?0:Math.round(100*b.value/max));
  return bars;
}
function activityBreakdown(){
  const by={};
  state.workouts.forEach(w=>{by[w.activity]=(by[w.activity]||0)+1;});
  const rows=Object.entries(by).map(([label,value])=>({label,value}))
    .sort((a,b)=>b.value-a.value||a.label.localeCompare(b.label));
  const max=Math.max(...rows.map(r=>r.value),0);
  rows.forEach(r=>r.percent=max===0?0:Math.round(100*r.value/max));
  return rows;
}
function memberStats(memberId){
  const visits=state.attendance.filter(a=>a.memberId===Number(memberId)).sort((a,b)=>b.visitDate-a.visitDate);
  const memberWorkouts=state.workouts.filter(w=>w.memberId===Number(memberId))
    .sort((a,b)=>a.workoutDate-b.workoutDate||a.id-b.id);
  const memberRenewals=state.renewals.filter(r=>r.memberId===Number(memberId))
    .sort((a,b)=>b.startDate-a.startDate||b.id-a.id);
  const visitDays=new Set(visits.map(a=>fmt(a.visitDate)));
  let streak=0,day=T;
  if(!visitDays.has(fmt(day)))day=addDays(day,-1);
  while(visitDays.has(fmt(day))){streak++;day=addDays(day,-1);}
  return{visits,memberWorkouts,memberRenewals,
    attendanceThisMonth:visits.filter(a=>a.visitDate.getFullYear()===T.getFullYear()&&a.visitDate.getMonth()===T.getMonth()).length,
    totalVisits:visits.length,
    totalWorkoutMinutes:memberWorkouts.reduce((s,w)=>s+w.minutes,0),
    workoutCount:memberWorkouts.length,
    lastVisit:visits.length?visits[0].visitDate:null,
    memberSince:memberRenewals.length?memberRenewals[memberRenewals.length-1].startDate:null,
    latestWeight:memberWorkouts.length?memberWorkouts[memberWorkouts.length-1].weight:null,
    weightChange:memberWorkouts.length?Math.round((memberWorkouts[memberWorkouts.length-1].weight-memberWorkouts[0].weight)*10)/10:null,
    streak};
}
function downloadCsv(filename,text){
  const blob=new Blob([text],{type:"text/csv"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(blob);link.download=filename;link.click();
  URL.revokeObjectURL(link.href);
}
function csvCell(value){
  const text=String(value==null?"":value);
  return/[",\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;
}

let view=currentUser?homeView():"dashboard";
let viewParam=null;
let memberFilter="all",memberSearch="",planSearch="",renewalSearch="",
    attendanceSearch="",workoutSearch="";
let toastMessage="",errorMessage="",loginError="",loggedOutNote=false;
let selectedStars=0;

const ICONS={
  dashboard:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7.5" height="9" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="1.5"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="1.5"/><rect x="3" y="15" width="7.5" height="6" rx="1.5"/></svg>',
  members:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c.6-3.2 2.9-5 6-5s5.4 1.8 6 5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 5.9M17.8 15.3c1.8.7 2.9 2.3 3.2 4.7"/></svg>',
  plans:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/></svg>',
  renewals:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M21 3.5v5h-5"/></svg>',
  attendance:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4M9 15.5l2.2 2.2L15.5 13.5"/></svg>',
  workouts:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12h4.5l2.5-6.5 4.5 12 2.5-5.5h5"/></svg>',
  diet:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c-4.5-1.6-7-5-7-9.5C5 7 8 4.5 12 4.5S19 7 19 11.5c0 4.5-2.5 7.9-7 9.5z"/><path d="M12 21V11M12 11c0-3 1.8-5 4.5-5.5C16.2 8.5 14.5 10.5 12 11z"/></svg>',
  ratings:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
  myProfile:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-3.8 3.8-5.7 7.5-5.7s6.7 1.9 7.5 5.7"/></svg>',
  analytics:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg>',
  classes:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="15.5" r="3"/><path d="M12 13.8v1.7l1.2 1"/></svg>',
  equipment:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4.2 4.2 0 0 0-5.6 5.2L3 17.6V21h3.4l6.1-6.1a4.2 4.2 0 0 0 5.2-5.6l-2.9 2.9-2.3-.7-.7-2.3z"/></svg>',
  dumbbell:'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11"/></svg>'
};
const NAV_BY_ROLE={
  ADMIN:[["dashboard","Dashboard"],["analytics","Analytics"],["members","Members"],["plans","Plans"],["renewals","Renewals"],["attendance","Attendance"],["classes","Classes"],["workouts","Workouts"],["diet","Diet Plans"],["equipment","Equipment"],["ratings","Trainers"]],
  TRAINER:[["dashboard","Dashboard"],["analytics","Analytics"],["members","Members"],["attendance","Attendance"],["classes","Classes"],["workouts","Workouts"],["diet","Diet Plans"],["equipment","Equipment"],["ratings","Trainers"]],
  MEMBER:[["myProfile","My Profile"],["classes","Classes"],["equipment","Equipment"]]
};
const TITLES={dashboard:"Dashboard",members:"Members",memberForm:"Register Member",
  memberDetails:"Member Details",memberCard:"Member Card",plans:"Membership Plans",
  planForm:"Add Plan",renewals:"Renewals",receipt:"Renewal Receipt",
  attendance:"Attendance",workouts:"Workouts",diet:"Diet Plans",dietForm:"Add Diet Plan",
  ratings:"Trainers & Ratings",analytics:"Analytics",myProfile:"My Profile",
  classes:"Group Classes",equipment:"Equipment",denied:"Access Denied"};

function go(nextView,param){
  view=nextView;viewParam=param===undefined?null:param;errorMessage="";
  render();window.scrollTo(0,0);
}
let toastSeq=0;
function showToast(message){
  toastMessage=message;render();
  const seq=++toastSeq;
  setTimeout(()=>{
    if(seq!==toastSeq)return; // a newer toast replaced this one
    toastMessage="";const t=document.getElementById("toast");if(t)t.remove();
  },4600);
}
function fail(error){errorMessage=error.message;render();window.scrollTo(0,0);}

function shellHtml(active,title,content){
  const nav=NAV_BY_ROLE[role()].map(([key,label])=>
    '<a href="#" onclick="go(\''+key+'\');return false" class="'+(active===key?"active":"")+'">'
    +ICONS[key]+label+"</a>").join("");
  const dateNote=T.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  const search=isMember()?""
    :'<form class="global-search" onsubmit="return globalSearch(event)" role="search">'
      +'<input type="search" name="search" placeholder="Search members…" aria-label="Search members">'
      +'<button type="submit" class="btn btn-outline btn-small">Search</button></form>';
  return '<div class="shell">'
    +'<aside class="sidebar">'
    +'<div class="brand"><div class="brand-mark" aria-hidden="true">'+ICONS.dumbbell+"</div>"
    +'<div><div class="brand-name">Gym Membership<br>and <span>Fitness Tracker</span></div>'
    +'<div class="brand-sub">Code2Career · Project 06 · QuadCoders</div></div></div>'
    +'<span class="demo-badge">Demo Preview</span>'
    +syncChipHtml()
    +'<nav class="side-nav">'+nav+"</nav>"
    +'<div class="sidebar-foot"><div class="user-chip">'
    +avatarHtml(currentUser.displayName,currentUser.memberId||currentUser.username.length)
    +'<div class="who"><b>'+esc(currentUser.displayName)+'</b><span class="role-chip">'+role()+"</span></div></div>"
    +'<button type="button" class="logout-btn" onclick="doLogout()">Logout</button>'
    +'<button type="button" class="reset-btn" onclick="resetDemoData()">Reset demo data</button></div>'
    +"</aside>"
    +'<div class="main">'
    +'<header class="topbar"><div><h1>'+esc(title)+'</h1><div class="date-note">'+dateNote+"</div></div>"
    +search
    +'<button type="button" class="kbd-hint" onclick="openPalette()" aria-label="Open command palette">Search <kbd>Ctrl K</kbd></button>'
    +bellHtml()
    +'<div class="topbar-user">'+esc(currentUser.displayName)
    +'<span class="role-chip" style="background:var(--lime-soft);color:#4A6414;border-color:#DCEBB8">'+role()+"</span></div>"
    +"</header>"
    +'<div class="container">'
    +(errorMessage?'<div class="alert alert-error" role="alert"><span aria-hidden="true">⚠</span><span>'+esc(errorMessage)+"</span></div>":"")
    +content+"</div>"
    +'<footer class="app-footer"><span><b>QuadCoders</b> · Code2Career Project 06 · Mentor: Abisivatharini</span>'
    +'<span>Demo preview — data syncs via cloud demo store · Press Ctrl K to search</span></footer>'
    +"</div></div>"
    +paletteHtml()+'<canvas id="confettiCanvas" aria-hidden="true"></canvas>'
    +(toastMessage?'<div class="toast" id="toast" role="status"><span class="tick" aria-hidden="true">✓</span><span>'+esc(toastMessage)+"</span></div>":"");
}
function doLogout(){
  currentUser=null;saveSession();loggedOutNote=true;loginError="";toastMessage="";
  render();
}
function resetDemoData(){
  if(!window.confirm("Reset demo data? All saved changes will be cleared on every system and the sample data will be restored."))return;
  try{localStorage.removeItem(STATE_KEY);}catch(e){}
  state=seedState();saveState();
  if(currentUser)currentUser=state.users.find(u=>u.username===currentUser.username)||state.users[0];
  saveSession();
  memberFilter="all";memberSearch="";planSearch="";renewalSearch="";attendanceSearch="";workoutSearch="";
  view=homeView();viewParam=null;errorMessage="";
  showToast("Demo data reset. Sample data restored on all systems.");
}
function globalSearch(event){
  event.preventDefault();
  memberSearch=event.target.search.value;memberFilter="all";go("members");
  return false;
}
function memberCell(m,link){
  const name=link===false?'<b style="color:var(--ink)">'+esc(m.name)+"</b>"
    :'<a href="#" onclick="go(\'memberDetails\','+m.id+');return false">'+esc(m.name)+"</a>";
  return '<div class="member-cell">'+avatarHtml(m.name,m.id)
    +'<div class="who">'+name+"<small>"+esc(m.email)+"</small></div></div>";
}
function barChart(bars,ariaLabel){
  return '<div class="bar-chart" role="img" aria-label="'+ariaLabel+'">'
    +bars.map(b=>'<div class="bar-col"><div class="bar-value">'+b.value+"</div>"
      +'<div class="bar-track"><div class="bar-fill" style="height:'+b.percent+'%"></div></div>'
      +'<div class="bar-label">'+b.label+"</div></div>").join("")+"</div>";
}
function miniBars(rows){
  return '<div class="mini-bars">'+rows.map(r=>
    '<div class="mini-bar-row"><span class="name">'+esc(r.label)+"</span>"
    +'<div class="mini-track"><div class="mini-fill" style="width:'+r.percent+'%"></div></div>'
    +'<span class="value">'+r.value+"</span></div>").join("")+"</div>";
}
function emptyState(title,text){
  return '<div class="empty"><div class="empty-title">'+title+"</div>"+text+"</div>";
}
function deniedHtml(){
  return '<div class="panel">'+emptyState("Access denied",
    "This area is not available for your role ("+role()+"). "
    +'<br><br><button type="button" class="btn" onclick="go(\''+homeView()+'\')">Go to '
    +(isMember()?"My Profile":"Dashboard")+"</button>")+"</div>";
}
function mealRowsHtml(diet){
  const k=mealKcal(diet);
  const row=(label,value,kcal)=>'<div class="meal-row"><span class="meal-name">'+label+"</span><span>"+esc(value)
    +'</span><span class="meal-kcal">≈'+kcal+" kcal</span></div>";
  return '<div class="meal-rows">'+row("Breakfast",diet.breakfast,k.breakfast)+row("Lunch",diet.lunch,k.lunch)
    +row("Dinner",diet.dinner,k.dinner)+row("Snacks",diet.snacks,k.snacks)
    +'<div class="meal-row meal-total"><span class="meal-name">Total / day</span><span></span><span class="meal-kcal">≈'
    +diet.calories+" kcal</span></div></div>";
}
function dietPanelHtml(member){
  const current=currentDiet(member.id);
  if(!current)return '<div class="panel"><div class="panel-head"><h2>Diet Plan</h2></div>'
    +emptyState("No diet plan assigned yet",
      (isMember()?"Your trainer has not assigned a diet plan yet.":"Assign a diet plan from the Diet Plans page."))
    +"</div>";
  return '<div class="panel"><div class="panel-head"><h2>Diet Plan — '+esc(current.plan.name)+"</h2>"
    +'<span class="kcal-chip">≈ '+current.plan.calories+" kcal / day</span></div>"
    +'<p class="subtitle" style="margin-bottom:6px">'+esc(current.plan.goal)
    +" · Assigned by "+esc(current.assignment.assignedBy)+" on "+fmtNice(current.assignment.assignedDate)+"</p>"
    +mealRowsHtml(current.plan)
    +'<p class="subtitle">Balance today: <b>'+(current.plan.calories-calorieSummary(member.id).todayKcal)
    +' kcal</b> (intake − burned today '+calorieSummary(member.id).todayKcal+' kcal, estimate)</p>'
    +'<p style="color:var(--muted);font-size:12.5px">General guidance only — not medical advice.</p></div>';
}
function calendarHtml(memberId){
  const year=T.getFullYear(),month=T.getMonth();
  const first=new Date(year,month,1);
  const daysInMonth=new Date(year,month+1,0).getDate();
  const leadBlanks=(first.getDay()+6)%7; // Monday-first
  const present=new Set(state.attendance
    .filter(a=>a.memberId===Number(memberId)&&a.visitDate.getFullYear()===year&&a.visitDate.getMonth()===month)
    .map(a=>a.visitDate.getDate()));
  let cells=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=>'<div class="cal-head">'+d+"</div>").join("");
  for(let i=0;i<leadBlanks;i++)cells+='<div class="cal-day blank"></div>';
  for(let d=1;d<=daysInMonth;d++){
    const cls="cal-day"+(present.has(d)?" present":"")+(d===T.getDate()?" today":"");
    cells+='<div class="'+cls+'" title="'+(present.has(d)?"Present":"")+'">'+d+"</div>";
  }
  return '<div class="panel-head"><h2>Attendance — '
    +T.toLocaleDateString("en-GB",{month:"long",year:"numeric"})+"</h2>"
    +'<span class="hint">'+present.size+" visits this month</span></div>"
    +'<div class="cal-grid">'+cells+"</div>"
    +'<div class="cal-legend"><span><span class="sw" style="background:var(--accent)"></span>Present</span>'
    +'<span><span class="sw" style="background:var(--surface-soft);border:1px solid var(--border)"></span>Absent / no visit</span>'
    +'<span><span class="sw" style="background:#fff;outline:2px solid var(--lime);outline-offset:-2px"></span>Today</span></div>';
}

function stripHtml(img,pos,tint,eyebrow,title,sub){
  const x=parseInt(pos,10);
  const crop=isNaN(x)?"centre":(x<=30?"left":(x>=70?"right":"centre"));
  return '<div class="page-strip'+(tint?" "+tint:"")+(img?"":" strip-plain")+'" data-crop="'+crop+'">'
    +(img?'<img src="images/'+img+'" alt="" aria-hidden="true" decoding="async" fetchpriority="high" data-parallax="0.06" style="object-position:'+pos+'">':"")
    +'<div class="strip-shade"></div><div class="film-grain" aria-hidden="true"></div>'
    +'<div class="strip-inner"><div class="eyebrow">'+eyebrow+'</div>'
    +'<div class="strip-title">'+title+'</div>'
    +'<p class="strip-sub">'+sub+'</p></div></div>';
}
function heroLayersHtml(img){
  return '<div class="hero-img-wrap"><img src="images/'+img+'" alt="" aria-hidden="true" decoding="async" fetchpriority="high" data-parallax="0.07"></div>'
    +'<div class="hero-shade"></div><div class="film-grain" aria-hidden="true"></div>';
}


function dumbbellHtml(cls){return '<div class="db-stage '+cls+'"><canvas class="db3d-canvas" data-dumbbell3d'+(cls===""?' data-db3d-intro="true"':"")+' aria-label="Interactive 3D dumbbell - drag to rotate"></canvas><div class="db-fallback" aria-hidden="true"><div class="db-bar"></div><i class="db-plate big face" style="left:calc(50% - 150px)"></i><i class="db-plate mid face" style="left:calc(50% - 118px)"></i><i class="db-plate big face" style="left:calc(50% + 126px)"></i><i class="db-plate mid face" style="left:calc(50% + 98px)"></i></div><div class="db-caption">Drag to rotate · 20 kg</div></div>';}

// ---------- Login ----------
function loginHtml(){
  const chip=(roleLabel,username,password)=>
    '<button type="button" class="cred-chip" onclick="fillLogin(\''+username+"','"+password+'\')">'
    +"<span><b>"+username+"</b> / "+password+'</span><span class="cred-role">'+roleLabel+"</span></button>";
  return '<div class="login-wrap">'
    +'<div class="login-bg" aria-hidden="true"><img src="images/gym-hero.webp" alt="" decoding="async" fetchpriority="high"></div>'
    +'<div class="login-shade" aria-hidden="true"></div>'
    +'<div class="film-grain" aria-hidden="true"></div>'
    +'<div class="login-beam" aria-hidden="true"></div>'
    +'<div class="login-content">'
    +'<section class="login-copy">'
    +'<p class="eyebrow">Code2Career · Project 06</p>'
    +'<div class="train-lines" aria-hidden="true"><span>Members.</span><span>Renewals.</span><span>Check-ins.</span></div>'
    +'<h1 class="login-exact">Gym Membership and Fitness Tracker</h1>'
    +dumbbellHtml("")
    +'<p class="login-desc">Register members, renew plans, allow check-in only for active members, assign diet plans, and track every workout and body-weight change.</p>'
    +'<ul class="login-points"><li>Admin, trainer and member logins</li>'
    +'<li>Expired members cannot check in</li>'
    +'<li>Diet plans and trainer ratings</li>'
    +'<li>Class booking and equipment status</li></ul>'
    +'<div class="login-stats" aria-label="Gym numbers">'
    +'<div class="login-stat"><div class="n"><span data-massive-count="'+state.members.length+'">'+state.members.length+'</span></div><div class="l">Members</div></div>'
    +'<div class="login-stat"><div class="n"><span class="lime" data-massive-count="'+activeMembers().length+'">'+activeMembers().length+'</span></div><div class="l">Active Now</div></div>'
    +'<div class="login-stat"><div class="n"><span data-massive-count="'+state.classes.length+'">'+state.classes.length+'</span></div><div class="l">Weekly Classes</div></div>'
    +'<div class="login-stat"><div class="n"><span data-massive-count="'+state.equipment.length+'">'+state.equipment.length+'</span></div><div class="l">Equipment</div></div>'
    +'</div>'
    +'<div class="login-cue"><span class="cue-line"></span>Open 5 AM – 10 PM · Project 06 · Code2Career</div>'
    +'<span class="demo-badge">Demo Preview</span>'
    +'</section>'
    +'<main class="login-main"><div class="login-card" id="loginCard">'
    +'<div class="login-badge"><span class="demo-badge">Demo Preview</span> '+syncChipHtml()+'</div>'
    +'<h2>Sign In</h2>'
    +'<p class="subtitle">Sign in as admin, trainer or member.</p>'
    +(loginError?'<div class="alert alert-error" role="alert"><span aria-hidden="true">⚠</span><span>'+esc(loginError)+"</span></div>":"")
    +(loggedOutNote?'<div class="alert alert-success"><span aria-hidden="true">✓</span><span>You have been logged out successfully.</span></div>':"")
    +'<form onsubmit="return doLogin(event)">'
    +'<div class="form-group"><label for="username">Username</label>'
    +'<input type="text" id="username" name="username" placeholder="Enter username" required autofocus autocomplete="username"></div>'
    +'<div class="form-group"><label for="password">Password</label>'
    +'<input type="password" id="password" name="password" placeholder="Enter password" required autocomplete="current-password"></div>'
    +'<button type="submit" class="btn">Sign In</button></form>'
    +'<div class="demo-note"><div class="demo-title">Demo logins — tap to fill</div><div class="cred-chips">'
    +chip("Admin","admin","admin123")
    +chip("Trainer","trainer","trainer123")
    +chip("Member","arun.kumar@example.com","member123")
    +"</div></div>"
    +'<p class="login-foot">Code2Career Project 06 · Ramco Institute of Technology<br>'
    +'Demo data syncs via a cloud demo store — all systems see the same data. '
    +'The real Spring Boot app runs on localhost:8085.</p>'
    +"</div></main></div></div>";
}
function fillLogin(username,password){
  document.getElementById("username").value=username;
  document.getElementById("password").value=password;
}
function doLogin(event){
  event.preventDefault();
  const form=event.target;
  const user=state.users.find(u=>u.username.toLowerCase()===form.username.value.trim().toLowerCase()
    &&u.password===form.password.value);
  if(user){
    currentUser=user;saveSession();
    loginError="";loggedOutNote=false;errorMessage="";
    view=homeView();viewParam=null;
    showToast("Welcome, "+user.displayName+" ("+user.role+").");
  }else{
    loginError="Invalid username or password. Please try again.";
    loggedOutNote=false;render();
  }
  return false;
}

function dashboardHtml(){
  const active=activeMembers().length;
  const expired=state.members.length-active;
  const activePercent=state.members.length?Math.round(100*active/state.members.length):0;
  const donutDash=(251.2*activePercent/100).toFixed(1)+" 251.2";
  const expiring=expiringSoon();
  const weekMinutes=state.workouts
    .filter(w=>w.workoutDate>addDays(T,-7)&&w.workoutDate<=T)
    .reduce((s,w)=>s+w.minutes,0);
  const recent=[...state.workouts].sort((a,b)=>b.workoutDate-a.workoutDate||b.id-a.id).slice(0,5);
  const popularity=state.plans.map(p=>({label:p.name,value:planRenewalCount(p)}));
  const maxPop=Math.max(...popularity.map(p=>p.value),0);
  popularity.forEach(p=>p.percent=maxPop===0?0:Math.round(100*p.value/maxPop));
  const hour=new Date().getHours();
  const greeting=hour<12?"Good morning":(hour<17?"Good afternoon":"Good evening");
  const firstName=currentUser.displayName;

  const hero='<div class="hero hero-cine">'+heroLayersHtml("gym-dashboard.webp")+dumbbellHtml("db-hero")+'<div class="hero-inner">'
    +'<div class="hero-eyebrow">Code2Career · Project 06 · Live Gym Floor</div>'
    +'<h1>'+greeting+', <span class="lime-grad">'+esc(firstName)+"</span></h1>"
    +'<div class="hero-date">'+T.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"})
    +" · Here is your gym at a glance.</div>"
    +'<div><span class="hero-clock"><span class="dot"></span><span id="liveClock">--:--:--</span> · Live</span></div>'
    +'<div class="hero-stats">'
    +'<div class="hero-stat"><div class="n">'+state.members.length+'</div><div class="l">Total Members</div></div>'
    +'<div class="hero-stat"><div class="n"><span class="lime">'+active+'</span></div><div class="l">Active Now</div></div>'
    +'<div class="hero-stat"><div class="n">'+todayCheckIns().length+'</div><div class="l">Check-ins Today</div></div>'
    +'<div class="hero-stat"><div class="n">'+expiring.length+'</div><div class="l">Expiring This Week</div></div>'
    +'<div class="hero-stat"><div class="n">★ '+averageRating().toFixed(1)+'</div><div class="l">Trainer Rating</div><div>'+starsHtml(Math.round(averageRating()))+'</div></div>'
    +"</div>"
    +'<div class="row-actions">'
    +(isAdmin()?'<button type="button" class="btn btn-lime" onclick="go(\'memberForm\')">+ Register Member</button>':"")
    +'<button type="button" class="btn btn-hero-outline" onclick="go(\'attendance\')">Check In Member</button>'
    +'<button type="button" class="btn btn-hero-outline" onclick="go(\'diet\')">Diet Plans</button>'
    +"</div></div></div>";

  const cards=[
    '<div class="card accent tilt"><div class="label">Total Members</div><div class="number">'+state.members.length
      +'</div><div class="context"><b>'+active+"</b> active right now</div></div>",
    '<div class="card tilt"><div class="label">Active Members</div><div class="number">'+active
      +'</div><div class="context"><b>'+activePercent+"%</b> of all members</div></div>",
    '<div class="card tilt"><div class="label">Expiring This Week</div><div class="number">'+expiring.length
      +'</div><div class="context">Remind them to <b>renew soon</b></div></div>',
    '<div class="card tilt"><div class="label">Check-ins Today</div><div class="number">'+todayCheckIns().length
      +'</div><div class="context"><b>'+attendanceThisMonth().length+"</b> visits this month</div></div>",
    '<div class="card tilt"><div class="label">Expired Members</div><div class="number">'+expired
      +'</div><div class="context">Cannot check in until renewed</div></div>',
    '<div class="card tilt"><div class="label">Workout Minutes</div><div class="number">'+weekMinutes
      +'<small> min</small></div><div class="context">Logged in the <b>last 7 days</b></div></div>',
    '<div class="card tilt"><div class="label">Trainer Rating</div><div class="number">★ '+averageRating().toFixed(1)
      +'</div><div class="context"><b>'+state.ratings.length+'</b> member ratings · <a href="#" onclick="go(\'ratings\');return false">View</a></div></div>',
    '<div class="card tilt"><div class="label">Diet Plans</div><div class="number">'+state.dietPlans.length
      +'</div><div class="context"><b>'+state.memberDiets.length+'</b> members on a plan · <a href="#" onclick="go(\'diet\');return false">View</a></div></div>'
  ].join("");

  const expiringRows=expiring.map(m=>"<tr><td>"+memberCell(m)+"</td>"
    +"<td>"+fmtNice(m.validUntil)+"</td><td>"+daysChip(m)+"</td><td>"+statusBadge(m)+"</td>"
    +"<td>"+(isAdmin()
      ?'<button type="button" class="btn btn-small" onclick="goRenewals('+m.id+')">Renew</button>'
      :'<button type="button" class="btn btn-small btn-outline" onclick="go(\'memberDetails\','+m.id+')">View</button>')
    +"</td></tr>").join("");
  const todayRows=todayCheckIns().map(a=>{
    const m=memberById(a.memberId);
    return '<div class="list-row">'+avatarHtml(m.name,m.id)
      +'<div class="grow"><b><a href="#" onclick="go(\'memberDetails\','+m.id+');return false" style="color:inherit">'+esc(m.name)+"</a></b>"
      +"<small>Checked in today</small></div>"
      +'<span class="badge badge-active">IN</span></div>';
  }).join("");
  const recentRows=recent.map(w=>
    '<div class="list-row"><div class="grow"><b>'+esc(w.activity)+"</b>"
    +"<small>"+esc(memberById(w.memberId).name)+" · "
    +w.workoutDate.toLocaleDateString("en-GB",{day:"numeric",month:"short"})+"</small></div>"
    +'<span class="chip">'+w.minutes+" min</span></div>").join("");

  return hero+massiveDashboardHtml(active,expiring.length)+'<div class="cards">'+cards+"</div>"
    +'<div class="grid-main section-gap">'
    +'<div class="panel"><div class="panel-head"><h2>Attendance — Last 6 Months</h2><span class="hint">Check-ins per month</span></div>'
    +barChart(attendanceLastSixMonths(),"Bar chart of monthly attendance")+"</div>"
    +'<div class="panel"><div class="panel-head"><h2>Membership Status</h2></div>'
    +'<div class="donut-wrap"><svg width="132" height="132" viewBox="0 0 100 100" role="img" aria-label="Active versus expired members donut chart">'
    +'<circle cx="50" cy="50" r="40" fill="none" stroke="#F0C4BE" stroke-width="13"/>'
    +'<circle class="donut-anim" data-dash="'+donutDash.split(" ")[0]+'" cx="50" cy="50" r="40" fill="none" stroke="#0E7C6B" stroke-width="13" stroke-linecap="round" stroke-dasharray="0 251.2" transform="rotate(-90 50 50)"/>'
    +'<text x="50" y="48" text-anchor="middle" font-size="19" font-weight="800" fill="#17302C">'+activePercent+"%</text>"
    +'<text x="50" y="63" text-anchor="middle" font-size="9.5" font-weight="700" fill="#5C6F6A">ACTIVE</text></svg>'
    +'<div class="donut-legend">'
    +'<div><span class="legend-dot" style="background:#0E7C6B"></span>Active — '+active+" members</div>"
    +'<div><span class="legend-dot" style="background:#F0C4BE"></span>Expired — '+expired+" members</div>"
    +'<div><span class="legend-dot" style="background:#EBD9A8"></span>Expiring soon — '+expiring.length+" members</div>"
    +"</div></div></div></div>"
    +'<div class="panel"><div class="panel-head"><h2>Members Expiring This Week</h2>'
    +'<button type="button" class="btn btn-outline btn-small" onclick="setMemberFilter(\'expiring\')">View all expiring</button></div>'
    +'<p class="subtitle">Remind these members to renew before their membership ends.</p>'
    +(expiring.length
      ?'<div class="table-wrap"><table><thead><tr><th>Member</th><th>Valid Until</th><th>Time Left</th><th>Status</th><th>Action</th></tr></thead><tbody>'
        +expiringRows+"</tbody></table></div>"
      :emptyState("All clear","No memberships expire in the next 7 days."))
    +"</div>"
    +'<div class="grid-2">'
    +activityFeedHtml()
    +'<div class="panel"><div class="panel-head"><h2>Checked In Today</h2><span class="hint">'+todayCheckIns().length+" visits</span></div>"
    +(todayRows?'<div class="list-rows">'+todayRows+"</div>"
      :emptyState("No check-ins yet","Members who check in today will appear here."))+"</div>"
    +'<div class="panel"><div class="panel-head"><h2>Recent Workouts</h2>'
    +'<a class="hint" href="#" onclick="go(\'workouts\');return false">View all</a></div>'
    +(recentRows?'<div class="list-rows">'+recentRows+"</div>"
      :emptyState("No workouts yet","Logged workouts will appear here."))+"</div>"
    +'<div class="panel"><div class="panel-head"><h2>Plan Popularity</h2><span class="hint">By renewals</span></div>'
    +miniBars(popularity)+"</div></div>";
}
