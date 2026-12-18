// PHOTOS is defined in photos.js. Contact-sheet grid + dark lightbox.
(function(){
  const grid=document.getElementById('gallery'), empty=document.getElementById('gallery-empty');
  const box=document.getElementById('lightbox');
  const img=box.querySelector('.lb-fig img'), cap=box.querySelector('.lb-cap'), num=box.querySelector('.lb-n');
  if(!PHOTOS.length){empty.hidden=false;return;}
  const pad=n=>String(n+1).padStart(2,'0');
  let cur=0,last=null,sheet=null,lastBtn=null;
  PHOTOS.forEach((p,i)=>{
    if(p.cat&&p.cat!==last){
      last=p.cat;
      const h=document.createElement('div');h.className='sheet-h';
      const count=PHOTOS.filter(x=>x.cat===p.cat).length;
      h.innerHTML='<h2></h2><span></span>';h.firstChild.textContent=p.cat;h.lastChild.textContent=count+' photos';
      grid.appendChild(h);sheet=document.createElement('div');sheet.className='sheet';grid.appendChild(sheet);
    }
    const b=document.createElement('button');b.type='button';
    const k=sheet.children.length;
    b.className='tile'+(k%7===0?' wide':'');
    b.setAttribute('aria-label','View photo: '+p.alt);
    const im=document.createElement('img');im.src=p.src;im.alt='';im.loading='lazy';im.width=900;im.height=506;
    const c=document.createElement('span');c.className='cap';c.innerHTML='<i></i><span></span>';c.firstChild.textContent=pad(i);c.lastChild.textContent=p.alt;
    b.append(im,c);
    b.addEventListener('click',()=>show(i,b));
    sheet.appendChild(b);
  });
  function render(){const p=PHOTOS[cur];img.src=p.src;img.alt=p.alt;cap.textContent=p.alt;num.textContent=pad(cur)+' / '+String(PHOTOS.length).padStart(2,'0');}
  function show(i,btn){cur=i;if(btn)lastBtn=btn;render();box.hidden=false;document.body.style.overflow='hidden';box.querySelector('.lb-close').focus();}
  function close(){box.hidden=true;document.body.style.overflow='';if(lastBtn)lastBtn.focus();}
  function step(d){cur=(cur+d+PHOTOS.length)%PHOTOS.length;render();}
  box.querySelector('.lb-close').addEventListener('click',close);
  box.querySelector('.lb-prev').addEventListener('click',()=>step(-1));
  box.querySelector('.lb-next').addEventListener('click',()=>step(1));
  box.addEventListener('click',e=>{if(e.target===box)close();});
  document.addEventListener('keydown',e=>{
    if(box.hidden)return;
    if(e.key==='Escape')close();
    else if(e.key==='ArrowLeft')step(-1);
    else if(e.key==='ArrowRight')step(1);
    else if(e.key==='Tab'){const f=[...box.querySelectorAll('button')];const i=f.indexOf(document.activeElement);
      if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus();}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus();}}
  });
})();
