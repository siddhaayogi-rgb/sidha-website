const $ = (s) => document.querySelector(s);
$("#year").textContent = new Date().getFullYear();
const escapeHtml = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function loadSite(){
  try{
    const r=await fetch("/api/site"); if(!r.ok)return; const d=await r.json();
    if(d.settings?.announcement) $("#announcement").textContent=d.settings.announcement;
    if(d.settings?.email) $("#contact-email").textContent=d.settings.email;
    if(d.products?.length) $("#products").innerHTML=d.products.map((p,i)=>`<article class="product-card"><div class="product-visual visual-${["a","b","c"][i%3]}"><span>0${i+1}</span><b>${escapeHtml(p.category||"THE SIDDHA").toUpperCase()}</b></div><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.description)}</p></article>`).join("");
    if(d.articles?.length) $("#articles").innerHTML=d.articles.map((a,i)=>`<article><span>0${i+1} / ${escapeHtml(a.category||"JOURNAL").toUpperCase()}</span><h3>${escapeHtml(a.title)}</h3><p>${escapeHtml(a.excerpt)}</p></article>`).join("");
    renderSlideshow($("#photo-gallery"), d.galleries?.journal || []);
    renderGallery("#film-gallery", d.galleries?.films || []);
  }catch(e){console.warn("Site content could not be refreshed.");}
}
function renderSlideshow(container, items){
  if(!container)return;
  const photos=items.filter(item=>item.active!==false);
  if(!photos.length)return;
  container.innerHTML=`<div class="slide-stage" aria-live="polite">${photos.map((photo,i)=>`<figure class="slide${i===0?" is-active":""}" aria-hidden="${i!==0}"><img src="${escapeHtml(photo.url)}" alt="${escapeHtml(photo.title||"A moment from The Siddha")}"><figcaption><strong>${escapeHtml(photo.title||"")}</strong>${photo.caption?`<span>${escapeHtml(photo.caption)}</span>`:""}</figcaption></figure>`).join("")}</div>${photos.length>1?`<div class="slide-controls"><button class="slide-arrow" type="button" aria-label="Previous photo" data-slide-prev>←</button><div class="slide-dots">${photos.map((_,i)=>`<button class="slide-dot${i===0?" is-active":""}" type="button" aria-label="Show photo ${i+1}" aria-current="${i===0}" data-slide-to="${i}"></button>`).join("")}</div><button class="slide-arrow" type="button" aria-label="Next photo" data-slide-next>→</button></div>`:""}`;
  if(photos.length<2)return;
  const slides=[...container.querySelectorAll(".slide")],dots=[...container.querySelectorAll(".slide-dot")];let current=0,timer;
  const show=index=>{current=(index+slides.length)%slides.length;slides.forEach((slide,i)=>{slide.classList.toggle("is-active",i===current);slide.setAttribute("aria-hidden",String(i!==current));});dots.forEach((dot,i)=>{dot.classList.toggle("is-active",i===current);dot.setAttribute("aria-current",String(i===current));});};
  const next=()=>show(current+1),prev=()=>show(current-1);
  container.querySelector("[data-slide-next]").addEventListener("click",next);container.querySelector("[data-slide-prev]").addEventListener("click",prev);
  dots.forEach(dot=>dot.addEventListener("click",()=>show(Number(dot.dataset.slideTo))));
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start=()=>{clearInterval(timer);if(!reduced&&document.visibilityState==="visible")timer=setInterval(next,5000);};
  container.addEventListener("mouseenter",()=>clearInterval(timer));container.addEventListener("mouseleave",start);
  container.addEventListener("focusin",()=>clearInterval(timer));container.addEventListener("focusout",start);
  document.addEventListener("visibilitychange",start);start();
}
function renderGallery(selector,items){
  const gallery=$(selector);if(!gallery)return;
  const visible=items.filter(item=>item.active!==false);if(!visible.length)return;
  gallery.innerHTML=visible.map(item=>`<article class="gallery-card"><video controls preload="metadata" playsinline src="${escapeHtml(item.url)}"></video><div class="gallery-caption"><h3>${escapeHtml(item.title||"")}</h3>${item.caption?`<p>${escapeHtml(item.caption)}</p>`:""}</div></article>`).join("");
}
loadSite();
$(".menu-toggle").addEventListener("click",()=>{const nav=$(".site-header nav");const open=nav.style.display==="flex";nav.style.display=open?"none":"flex";nav.style.flexDirection="column";nav.style.position="absolute";nav.style.top="70px";nav.style.right="7%";nav.style.background="#f4f1e9";nav.style.padding="20px";nav.style.zIndex="5";});
$("#contact-form").addEventListener("submit",async e=>{
  e.preventDefault();const status=$("#form-status");const button=e.currentTarget.querySelector("button");button.disabled=true;status.textContent="Sending…";
  try{const r=await fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not send.");status.textContent=d.message;e.currentTarget.reset();}
  catch(err){status.textContent=err.message||"Please try again.";}finally{button.disabled=false;}
});

// Private Spiritual Life Alignment inquiry: saved to the site's private admin message inbox.
const privateInquiryForm = document.querySelector("#private-inquiry-form");
if (privateInquiryForm) privateInquiryForm.addEventListener("submit", async e => {
  e.preventDefault();
  const status = document.querySelector("#private-inquiry-status");
  const button = privateInquiryForm.querySelector("button");
  const values = Object.fromEntries(new FormData(privateInquiryForm));
  button.disabled = true; status.textContent = "Sending your private inquiry…";
  const message = "PRIVATE SPIRITUAL LIFE ALIGNMENT INQUIRY\\nArea of guidance: " + values.topic + "\\n\\nPersonal inquiry: " + values.message;
  try {
    const r = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: values.name, email: values.email, country: values.country, message }) });
    const d = await r.json(); if (!r.ok) throw new Error(d.error || "Could not send your inquiry.");
    status.textContent = "Thank you. Your inquiry has been received privately by The Siddha. The founder will review it and get back to you."; privateInquiryForm.reset();
  } catch (err) { status.textContent = err.message || "Please try again."; }
  finally { button.disabled = false; }
});
