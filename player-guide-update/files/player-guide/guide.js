(function(){
const boot=(doc=document)=>{
for(const g of doc.querySelectorAll('.gx:not([data-ready])')){
 g.dataset.ready='1';
 function theme(){
 let rgb;for(let p=g.parentElement;p;p=p.parentElement){
  let bg=getComputedStyle(p).backgroundColor.match(/[\d.]+/g)?.map(Number);
  if(bg&&bg.length>=3&&(bg.length===3||bg[3]>.7)){rgb=bg;break}
 }
 let co=getComputedStyle(g).color.match(/[\d.]+/g)?.map(Number)||[0,0,0];
 const lum=r=>r[0]*.299+r[1]*.587+r[2]*.114;
 const dark=rgb?lum(rgb)<132:lum(co)>135;g.dataset.gxDark=dark?'y':'n';
 }
 theme();const observer=new MutationObserver(theme);
 for(const p of [document.documentElement,document.body])observer.observe(p,{attributes:true,attributeFilter:['data-theme','class','data-color-mode','data-mode','data-skin','style']});
 const $=q=>g.querySelector(q),all=q=>Array.from(g.querySelectorAll(q));
 const rows=all('.gx-data'),q=$('[data-gx-filter]'),count=$('.gx-count');
 const norm=t=>t.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[‘’]/g,"'").toLowerCase();
 function filter(){
  const terms=norm((q?.value||'').trim()).split(/\s+/);
  let n=0;rows.forEach(row=>{let t=norm(row.textContent+' '+(row.querySelector('input[type=text]')?.value||''));row.hidden=!terms.every(x=>t.includes(x));if(!row.hidden)n++});
  if(count)count.textContent=n+' / '+rows.length+' shown';
  if($('.gx-empty'))$('.gx-empty').hidden=n!==0;
 }
 q?.addEventListener('input',filter);$('[data-gx-clear]')?.addEventListener('click',()=>{q.value='';filter();q.focus()});
 q?.addEventListener('keydown',e=>{if(e.key==='Escape'){q.value='';filter()}});
 const images=all('button.gx-image');
 for (const btn of images) btn.addEventListener('click',()=>{
   const list=images.filter(b=>!b.closest('[hidden]'));
   let which=list.indexOf(btn);
   const v=document.createElement('dialog');v.className='gx-viewer';
   v.setAttribute('aria-label','Image viewer');
   v.innerHTML='<header><button type="button" data-close autofocus>Close ×</button><span aria-live="polite"></span><div><button type="button" aria-label="Previous image">←</button> <button type="button" aria-label="Next image">→</button></div></header><div class="gx-screen"></div><footer><span></span> <a target="_blank" rel="noopener">Image source ↗</a></footer>';
   const [close,prev,next]=v.querySelectorAll('button');
   function show(k){
     which=(k+list.length)%list.length;
     const active=list[which],frame=active.querySelector('.gx-frame').cloneNode(true);
     frame.querySelector('img').loading='eager';
     v.querySelector('.gx-screen').replaceChildren(frame);
     v.querySelector('header span').textContent=(which+1)+' / '+list.length;
     v.querySelector('footer span').textContent=active.dataset.description;
     v.querySelector('footer a').href=active.dataset.credit;
   }
   next.parentElement.hidden=list.length<2;
   close.onclick=()=>v.close();prev.onclick=()=>show(which-1);next.onclick=()=>show(which+1);
   v.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='ArrowRight')show(which+1);if(e.key==='ArrowLeft')show(which-1);if(e.key==='Escape'){e.preventDefault();v.close()}});
   v.onclick=e=>{if(e.target===v)v.close()};
   v.addEventListener('close',()=>{v.remove();btn.focus({preventScroll:true})},{once:true});
   document.body.appendChild(v);show(which);v.showModal();
 });

 if(q)filter();
 }
};
window.mountGameNotes=boot;boot();
})();
