// Customer testimonials, shown as pull quotes on the home page.
// The list lives here because the live Azure server will not serve .json files.
// Keep quotes accurate and positive-only; use "..." if you shorten one.
const TESTIMONIALS=[
  {
    "quote": "We've been road tripping and sampled some ghastly kosher food. This place was fabulous. Would absolutely return. My kids want to come back.",
    "author": "Lonna G.",
    "source": "Google review",
    "rating": 5,
    "date": "2025",
    "url": "https://www.google.com/maps/place/Holy+Chow!/@39.0410909,-77.0315453,17z"
  },
  {
    "quote": "Absolute best orange beef I’ve ever had, generous, tasty portions, highly recommended!",
    "author": "Marcelo E.",
    "source": "Google review",
    "rating": 5,
    "date": "2026",
    "url": "https://www.google.com/maps/place/Holy+Chow!/@39.0410909,-77.0315453,17z"
  },
  {
    "quote": "A gem in the Washington suburbs. Curry beef triangles are a personal favorite.",
    "author": "A Kosher Near Me user",
    "source": "Yeah That's Kosher",
    "rating": null,
    "date": "2022",
    "url": "https://directory.yeahthatskosher.com/reviews/67175/holy-chow/a-gem-in-the-wahington-suburbs-usual-kosher-chinese-selection-plus-extras-like-falafel-and-shwarma-curry-beef-triangles-are-a-personal-favorite-outdoor-seating-seasonal-plus-in-same-shopping-center-as-kosher-grocery-dry-cleaning-cvs-shul-bank-and-more"
  }
];
(function(){
  const sec=document.getElementById('testimonials'); if(!sec)return;
  const list=TESTIMONIALS;
  if(!list.length)return;
  const box=sec.querySelector('.quote-list');
  list.forEach(t=>{
    const f=document.createElement('figure'); f.className='pull';
    const qm=document.createElement('span'); qm.className='qm'; qm.setAttribute('aria-hidden','true'); qm.textContent='“';
    const bq=document.createElement('blockquote'); bq.textContent=t.quote;
    const cap=document.createElement('figcaption');
    if(t.rating){const st=document.createElement('span');st.className='stars';st.setAttribute('role','img');st.setAttribute('aria-label',t.rating+' out of 5 stars');st.textContent='★'.repeat(t.rating);cap.appendChild(st);}
    const who=document.createElement('strong'); who.textContent=t.author; cap.appendChild(who);
    cap.appendChild(document.createTextNode(' · '));
    const src=t.url?document.createElement('a'):document.createElement('span');
    src.textContent=t.source+(t.date?', '+t.date:'');
    if(t.url){src.href=t.url;src.rel='noopener';src.target='_blank';}
    cap.appendChild(src);
    f.append(qm,bq,cap); box.appendChild(f);
  });
  sec.hidden=false;
})();
