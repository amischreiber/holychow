// The hanging sign is a damped pendulum. Scrolling, dragging and moving the phone push it.
(function(){
  const sign=document.querySelector('.hero-plate'); if(!sign)return;
  const phone=matchMedia('(max-width:980px),(max-height:560px)');
  // the header shows the name once the big sign has scrolled away
  const mark=()=>document.body.classList.toggle('scrolled',sign.offsetTop+sign.offsetHeight-scrollY<120);
  addEventListener('scroll',mark,{passive:true}); addEventListener('resize',mark); mark();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const MAX=10, STIFF=9, DAMP=.9;              // degrees, spring strength, how fast it settles
  let a=2, v=0, last=performance.now(), lastY=scrollY, drag=null, level=0;   // level = which way is down, from the phone's tilt
  const push=k=>{v=Math.max(-60,Math.min(60,v+k));};
  function frame(t){
    const dt=Math.min(.033,(t-last)/1000); last=t;
    if(!drag){
      v+=(-STIFF*(a-level)-DAMP*v+Math.sin(t/1100)*10)*dt;   // the last term is a light breeze
      a+=v*dt;
      if(Math.abs(a)>MAX){a=Math.sign(a)*MAX;v*=-.4;}
    }
    sign.style.transform=phone.matches?'rotate('+a.toFixed(2)+'deg)':'';
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  let side=1;
  addEventListener('scroll',()=>{const d=scrollY-lastY; lastY=scrollY; if(Math.abs(d)>1){push(side*Math.min(14,Math.abs(d)*.22));side=v>=0?1:-1;}},{passive:true});
  // grab or swipe the sign
  sign.addEventListener('pointerdown',e=>{drag={x:e.clientX,a:a,px:e.clientX,t:e.timeStamp,v:0};askMotion();});
  addEventListener('pointermove',e=>{if(!drag)return; const dt=Math.max(8,e.timeStamp-drag.t)/1000; drag.v=-(e.clientX-drag.px)*.12/dt; drag.px=e.clientX; drag.t=e.timeStamp;
    a=Math.max(-MAX,Math.min(MAX,drag.a-(e.clientX-drag.x)*.12));},{passive:true});
  const release=()=>{if(!drag)return; v=0; push(drag.v); drag=null;};
  addEventListener('pointerup',release); addEventListener('pointercancel',release);
  // moving or shaking the phone (iPhone asks permission, only after the sign is touched)
  let listening=false;
  const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);   // iPhone reports gravity with the opposite sign
  const screenAngle=()=>(screen.orientation&&screen.orientation.angle)||window.orientation||0;
  function listen(){if(listening)return; listening=true; addEventListener('devicemotion',e=>{
    const g=e.accelerationIncludingGravity;
    if(g&&g.x!=null){const gx=ios?-g.x:g.x, gy=ios?-g.y:g.y;
      if(Math.hypot(gx,gy)>4){let d=Math.atan2(gx,gy)*180/Math.PI-screenAngle(); d=((d+540)%360)-180; level=Math.max(-10,Math.min(10,d));}
      else level=0;}                                   // phone lying flat: just hang straight
const x=e.acceleration&&e.acceleration.x; if(x&&Math.abs(x)>.35)push(x*1.6);});}
  let asked=false;
  function askMotion(){const D=window.DeviceMotionEvent; if(asked||!D||!D.requestPermission)return; asked=true;
    addEventListener('pointerup',()=>D.requestPermission().then(r=>{if(r==='granted')listen();}).catch(()=>{}),{once:true});}
  if(window.DeviceMotionEvent)listen();   // harmless until permission is given
  // turning the screen between upright and sideways gives it a good shove
  matchMedia('(orientation: landscape)').addEventListener('change',e=>{a=e.matches?-10:10; v=0;});
})();
