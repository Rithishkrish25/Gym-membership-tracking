/* Massive gym-website motion (shared app + preview, identical file).
   - Stagger scroll reveal via IntersectionObserver (transform/opacity).
   - Count-up for login stats strip numbers [data-massive-count].
   Preview re-renders views into #app, so a MutationObserver re-applies.
   Reduced motion: everything shown immediately, no animation. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var io = null;
  if (!reduced && "IntersectionObserver" in window) {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("m-in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -4% 0px" });
  }
  function countUp(el) {
    var target = parseFloat(el.getAttribute("data-massive-count"));
    if (isNaN(target)) return;
    if (reduced) { el.textContent = target; return; }
    var t0 = null, dur = 1300;
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }


  // Light/Dark theme toggle (premium light is the default;
  // gymThemeV2 key so everyone sees the new default once).
  // Choice persists in localStorage + cookie; early inline script in
  // <head> applies it before first paint so there is no flash.
  var SUN='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var MOON='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>';
  function currentTheme(){
    return document.documentElement.getAttribute("data-theme")==="light"?"light":"dark";
  }
  function paintToggle(btn){
    var light=currentTheme()==="light";
    btn.innerHTML=(light?MOON:SUN)+"<span>"+(light?"Dark":"Light")+"</span>";
    btn.setAttribute("aria-label","Switch to "+(light?"dark":"light")+" theme");
    btn.title="Switch to "+(light?"dark":"light")+" theme";
  }
  function setTheme(next){
    document.documentElement.setAttribute("data-theme",next);
    try{localStorage.setItem("gymThemeV2",next);}catch(e){}
    try{document.cookie="gymThemeV2="+next+";path=/;max-age=31536000;SameSite=Lax";}catch(e){}
    document.querySelectorAll(".theme-toggle").forEach(paintToggle);
  }
  function themeToggle(){
    var topbar=document.querySelector(".topbar");
    var host=topbar?(topbar.querySelector(".topbar-actions")||topbar):null;
    var existing=document.querySelector(".theme-toggle");
    if(host){
      if(existing&&existing.classList.contains("theme-toggle-float"))existing.remove(),existing=null;
      if(!existing){
        var btn=document.createElement("button");
        btn.type="button";btn.className="theme-toggle";
        btn.addEventListener("click",function(){
          setTheme(currentTheme()==="light"?"dark":"light");});
        var anchor=host.querySelector(".bell-wrap,.topbar-user");
        if(anchor)host.insertBefore(btn,anchor);else host.appendChild(btn);
        paintToggle(btn);
      }else paintToggle(existing);
    }else if(document.querySelector(".login-card,.login-wrap")&&!existing){
      var f=document.createElement("button");
      f.type="button";f.className="theme-toggle theme-toggle-float";
      f.addEventListener("click",function(){
        setTheme(currentTheme()==="light"?"dark":"light");});
      document.body.appendChild(f);paintToggle(f);
    }
  }

  // Photo captions like a real gym site (place/context, not slogans)
  var CAPTIONS={"gym-hero":"Main training floor","gym-dashboard":"Battle ropes, morning batch",
    "gym-members":"Group class in session","gym-plans":"Members' lounge","gym-renewal":"Front desk",
    "gym-entry":"Entry and check-in desk","gym-classes":"Morning yoga batch","gym-equipment":"Cable station row",
    "gym-barbell":"Deadlift platform","gym-diet":"Meal plan bowl","gym-analytics":"Trainer reviewing progress",
    "gym-ratings":"Coach with a member","gym-profile":"Before the session"};
  function captions(root){
    root.querySelectorAll(".page-strip img,.page-hero-img,.hero-bg-img").forEach(function(img){
      var strip=img.closest(".page-strip,.page-hero,.hero"); if(!strip||strip.querySelector(".strip-caption"))return;
      var m=(img.getAttribute("src")||"").match(/(gym-[a-z]+)/); if(!m||!CAPTIONS[m[1]])return;
      var c=document.createElement("span"); c.className="strip-caption";
      c.textContent=CAPTIONS[m[1]]; strip.appendChild(c);
    });
  }
  function apply(root) {
    themeToggle();
    captions(root||document);
    root = root || document;
    // Stagger reveal
    var blocks = root.querySelectorAll(
      ".card,.panel,.plan-card,.class-card,.today-card,.program-card," +
      ".quick-tile,.equip-card,.section-head,.stats-strip");
    blocks.forEach(function (el, i) {
      if (el.dataset.massiveSeen) return;
      el.dataset.massiveSeen = "1";
      if (!io) { el.classList.add("m-in"); return; }
      el.style.setProperty("--d", (i % 4) * 90 + "ms");
      el.classList.add("m-reveal");
      io.observe(el);
    });
    // Login stats count-up (once)
    root.querySelectorAll("[data-massive-count]").forEach(function (el) {
      if (el.dataset.massiveCounted) return;
      el.dataset.massiveCounted = "1"; countUp(el);
    });
  }
  function boot() {
    apply(document);
    var app = document.getElementById("app");
    if (app && "MutationObserver" in window) {
      var queued = false;
      new MutationObserver(function () {
        if (queued) return; queued = true;
        requestAnimationFrame(function () { queued = false; apply(document); });
      }).observe(app, { childList: true, subtree: true });
    }
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

/* Dashboard massive sections (preview only; app uses Thymeleaf). */
function massiveDashboardHtml(active, expiringCount){
  const todayName=CLASS_DAYS[(T.getDay()+6)%7];
  const todayClasses=state.classes.filter(c=>c.day===todayName);
  const seatsLeft=c=>Math.max(0,c.capacity-bookingsFor(c.id,nextClassDate(c.day)).length);
  const stripStat=(n,l,lime)=>'<div class="strip-stat"><div class="n"><span '+(lime?'class="lime" ':'')
    +'data-massive-count="'+n+'">'+n+'</span></div><div class="l">'+l+"</div></div>";
  const statsStrip='<div class="stats-strip" aria-label="Gym numbers">'
    +stripStat(state.members.length,"Total Members")+stripStat(active,"Active Members",1)
    +stripStat(todayCheckIns().length,"Check-ins Today")+stripStat(state.classes.length,"Weekly Classes")
    +"</div>";
  const todaySection='<div class="section-head"><div><div class="eyebrow">Today</div>'
    +'<h2>At the gym today</h2><div class="massive-rule"></div></div>'
    +'<button type="button" class="btn btn-outline" onclick="go(\'classes\')">Full Schedule →</button></div>'
    +'<div class="today-grid">'
    +'<div class="today-card"><div class="t-label">Classes Today</div>'
    +(todayClasses.length
      ?'<div class="t-big">'+esc(todayClasses[0].name)+'</div><div class="t-sub"><b>'+esc(todayClasses[0].time)
        +'</b> with <b>'+esc(todayClasses[0].trainer)+'</b> · <b>'+seatsLeft(todayClasses[0])+'</b> seats left'
        +(todayClasses.length>1?' · +'+(todayClasses.length-1)+' more today':"")+"</div>"
      :'<div class="t-big">Rest Day</div><div class="t-sub">No group class today. The floor is open for training.</div>')
    +"</div>"
    +'<div class="today-card"><div class="t-label">Checked In Today</div>'
    +'<div class="t-big"><span data-massive-count="'+todayCheckIns().length+'">'+todayCheckIns().length+'</span> visits</div>'
    +'<div class="t-sub"><b>'+attendanceThisMonth().length+'</b> visits this month so far.</div></div>'
    +'<div class="today-card"><div class="t-label">Expiring This Week</div>'
    +'<div class="t-big"><span data-massive-count="'+expiringCount+'">'+expiringCount+'</span> members</div>'
    +'<div class="t-sub">Remind them to <b>renew soon</b> to keep training.</div></div></div>'
    +'<div class="quick-tiles" aria-label="Quick actions">'
    +(isAdmin()?'<a class="quick-tile" href="#" onclick="go(\'memberForm\');return false"><span class="q-label">Members</span><span class="q-title">Register Member</span><span class="q-arrow">→</span></a>':"")
    +'<a class="quick-tile" href="#" onclick="go(\'attendance\');return false"><span class="q-label">At the Door</span><span class="q-title">Check In</span><span class="q-arrow">→</span></a>'
    +'<a class="quick-tile" href="#" onclick="go(\'classes\');return false"><span class="q-label">Train Together</span><span class="q-title">Book a Class</span><span class="q-arrow">→</span></a>'
    +'<a class="quick-tile" href="#" onclick="go(\'analytics\');return false"><span class="q-label">Insights</span><span class="q-title">View Analytics</span><span class="q-arrow">→</span></a></div>'
    +'<div class="section-head"><div><div class="eyebrow">Weekly timetable</div>'
    +'<h2>Group classes this week</h2><div class="massive-rule"></div></div>'
    +'<button type="button" class="btn btn-outline" onclick="go(\'plans\')">Membership Plans →</button></div>'
    +'<div class="program-grid">'
    +state.classes.slice(0,3).map(c=>'<div class="program-card"><div class="p-day">'
      +esc(c.day)+" · "+esc(c.time)+'</div><div class="p-name">'+esc(c.name)+'</div>'
      +'<div class="p-meta">with <b>'+esc(c.trainer)+'</b> · next <b>'
      +nextClassDate(c.day).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"})
      +'</b></div><div class="p-seats"><span class="badge '+(seatsLeft(c)?"badge-active":"badge-expired")
      +'">'+(seatsLeft(c)?seatsLeft(c)+" seats left":"FULL")+"</span></div></div>").join("")
    +"</div>";

  const exp=expiringSoon().slice(0,3);
  const maint=(state.equipment||[]).filter(e=>e.status!=="Working"||equipmentDue(e)).slice(0,2);
  const latest=todayCheckIns().slice(-3).reverse();
  const li=(main,when)=>'<li><b>'+main+'</b>'+(when?' <span class="when">'+when+'</span>':"")+'</li>';
  const features='<section class="notice-board" aria-label="Gym notice board">'
    +'<div class="notice-main"><div class="eyebrow">Front desk notes</div>'
    +'<h3>What needs attention today</h3>'
    +'<p>'+(exp.length?exp.length+' membership'+(exp.length>1?'s':'')+' expire'+(exp.length>1?'':'s')
        +' within 7 days — a reminder call today keeps those members training.'
        :'No memberships expire this week. Renewals are up to date.')
    +' The floor is open 5 AM – 10 PM; group classes run on the weekly timetable.</p>'
    +'<button type="button" class="btn btn-outline" onclick="go(\'renewals\')">Open renewals</button></div>'
    +'<div class="notice-list"><h4>Latest updates</h4><ul>'
    +(latest.length?latest.map(a=>{const m=memberById(a.memberId);return li(esc(m?m.name:"Member")+' checked in','today');}).join("")
      :li('No check-ins yet today',''))
    +exp.map(m=>li(esc(m.name)+' — renewal due',fmtNice(m.validUntil))).join("")
    +maint.map(e=>li(esc(e.name)+' needs attention',esc(e.status))).join("")
    +'</ul></div></section>';
  return statsStrip+features+todaySection;
}


/* Image speed: background-prefetch every page header photo (sidebar
   order, 3 at a time, low priority) so sidebar clicks show the image
   instantly instead of waiting ~2s on a slow connection. */
(function(){
  var names=["dashboard","members","plans","renewal","entry","classes",
    "barbell","diet","equipment","ratings","analytics","profile","hero"];
  var script=document.currentScript&&document.currentScript.getAttribute("src")||"";
  var isApp=script.indexOf("/js/")>=0;
  var base=isApp?"/images/gym-":"images/gym-";
  var ext=isApp?".jpg":".webp";
  var i=0,active=0;
  function pump(){
    while(active<3&&i<names.length){
      active++;
      var img=new Image();
      img.decoding="async";
      if("fetchPriority" in img)img.fetchPriority="low";
      img.onload=img.onerror=function(){active--;pump();};
      img.src=base+names[i++]+ext;
    }
  }
  if(document.readyState==="loading")
    document.addEventListener("DOMContentLoaded",function(){setTimeout(pump,600);});
  else setTimeout(pump,600);
})();
