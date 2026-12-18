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
    renderGallery("#photo-gallery", d.galleries?.journal || [], "image");
    renderGallery("#film-gallery", d.galleries?.films || [], "video");
  }catch(e){console.warn("Site content could not be refreshed.");}
}
function renderGallery(selector, items, type){
  const gallery=$(selector); if(!gallery)return;
  const visible=items.filter(item=>item.active!==false); if(!visible.length)return;
  gallery.innerHTML=visible.map(item=>{
    const media=type==="video"?`<video controls preload="metadata" playsinline src="${escapeHtml(item.url)}"></video>`:`<img loading="lazy" src="${escapeHtml(item.url)}" alt="${escapeHtml(item.title||"The Siddha Journal photo")}">`;
    return `<article class="gallery-card">${media}<div class="gallery-caption"><h3>${escapeHtml(item.title||"")}</h3>${item.caption?`<p>${escapeHtml(item.caption)}</p>`:""}</div></article>`;
  }).join("");
}
loadSite();
$(".menu-toggle").addEventListener("click",()=>{const nav=$(".site-header nav");const open=nav.style.display==="flex";nav.style.display=open?"none":"flex";nav.style.flexDirection="column";nav.style.position="absolute";nav.style.top="70px";nav.style.right="7%";nav.style.background="#f4f1e9";nav.style.padding="20px";nav.style.zIndex="5";});
$("#contact-form").addEventListener("submit",async e=>{
  e.preventDefault();const status=$("#form-status");const button=e.currentTarget.querySelector("button");button.disabled=true;status.textContent="Sending…";
  try{const r=await fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not send.");status.textContent=d.message;e.currentTarget.reset();}
  catch(err){status.textContent=err.message||"Please try again.";}finally{button.disabled=false;}
});