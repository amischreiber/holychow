// Nav, year, open/closed (Eastern time)
(function(){
  const toggle=document.querySelector('.menu-toggle'), nav=document.getElementById('nav');
  function setOpen(o){nav.classList.toggle('open',o);toggle.setAttribute('aria-expanded',o);toggle.querySelector('.mt-label').textContent=o?'Close':'Menu';}
  toggle.addEventListener('click',()=>setOpen(!nav.classList.contains('open')));
  nav.addEventListener('click',e=>{if(e.target.closest('a'))setOpen(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){setOpen(false);toggle.focus();}});
  addEventListener('resize',()=>{if(innerWidth>1040)setOpen(false);});
  const y=document.getElementById('year'); if(y)y.textContent=new Date().getFullYear();

  // Fallback schedule (Sun-Thu 11:30-19:30, Fri 11:30-14:30, Sat closed); servepoint-live.js takes over the status light when the live hours load
  function update(){
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'numeric',hour12:false}).formatToParts(new Date());
    const get=t=>parts.find(p=>p.type===t).value;
    const day=get('weekday'), mins=(+get('hour')%24)*60+ +get('minute');
    let close=null;
    if(['Sun','Mon','Tue','Wed','Thu'].includes(day))close=19*60+30; else if(day==='Fri')close=14*60+30;
    const isOpen=close&&mins>=11*60+30&&mins<close;
    let note='Closed right now. Order ahead online.';
    if(isOpen)note='';
    if(document.documentElement.dataset.spLive!=='status')document.querySelectorAll('[data-status]').forEach(el=>{
      el.dataset.state=isOpen?'open':'closed';
      el.querySelector('.st-word').textContent=isOpen?'Open':'Closed';
      el.querySelector('.st-note').textContent=note;
    });
    document.querySelectorAll('[data-days]').forEach(li=>li.classList.toggle('today',li.dataset.days.split(' ').includes(day)));
  }
  update(); setInterval(update,60000);
})();
