/* Pixelia v2.0 — fresh client */
const SUPABASE_URL="https://ihglgspfokucvwfysbhs.supabase.co";
const SUPABASE_KEY="sb_publishable_GLt1fD4Jl37FhQ23iFznOg_zK5kgbRi";
const BUCKET_PACKAGES="game-packages";
const BUCKET_COVERS="game-covers";
const clientReady=()=>window.supabase&&SUPABASE_KEY.startsWith("sb_publishable_")?window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY):null;
let db=clientReady(),currentUser=null,games=[],activeView="home";
const $=s=>document.querySelector(s);
const toast=msg=>{const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3200)};
const modal=html=>{$("#modal-content").innerHTML=html;$("#modal-backdrop").classList.add("show")};
const closeModal=()=>$("#modal-backdrop").classList.remove("show");
const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function go(view){activeView=view;document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view));$("#explore-section").style.display=view==="explore"||view==="favorites"?"block":"none";$("#featured-section").style.display=view==="favorites"?"none":"block";if(view==="favorites")renderGames(games.filter(g=>favoriteIds().includes(g.id)),$("#all-games"));if(view==="explore")renderGames(games,$("#all-games"));window.scrollTo({top:view==="home"?0:$("#explore-section").offsetTop-70,behavior:"smooth"})}
document.addEventListener("click",e=>{const nav=e.target.closest("[data-view]");if(nav){e.preventDefault();go(nav.dataset.view)}});
$("#modal-close").onclick=closeModal;$("#modal-backdrop").addEventListener("click",e=>{if(e.target.id==="modal-backdrop")closeModal()});
let currentProfile=null;
async function refreshProfile(){
 if(!db||!currentUser){currentProfile=null;updateAccount();return}
 const {data,error}=await db.from("profiles").select("id,display_name,role").eq("id",currentUser.id).maybeSingle();
 currentProfile=error?null:data;updateAccount();
}
function authForm(mode="login"){
 const signup=mode==="signup";
 const typeOptions=signup?'<div class="field"><label>Tipo de cuenta</label><div class="account-type-options"><label class="account-type-card"><input type="radio" name="account_type" value="user" checked><span><b>🎮 Usuario</b><small>Entra automáticamente y descubre juegos.</small></span></label><label class="account-type-card"><input type="radio" name="account_type" value="developer"><span><b>🛠️ Desarrollador</b><small>Solicita acceso para publicar. Requiere aprobación.</small></span></label></div></div>':"";
 const extra=signup?'<div class="field"><label>Nombre público</label><input name="display_name" maxlength="40" placeholder="Cómo te llamamos"></div>':"";
 modal('<div class="eyebrow">BIENVENIDO A PIXELIA</div><h2>'+(signup?"Crea tu cuenta":"Qué bueno verte")+'</h2><p>'+(signup?"Elige cómo quieres formar parte de Pixelia.":"Inicia sesión para guardar favoritos y acceder a tu cuenta.")+'</p><form id="auth-form">'+typeOptions+'<div class="field"><label>Correo electrónico</label><input name="email" type="email" autocomplete="email" required placeholder="tu@correo.com"></div><div class="field"><label>Contraseña</label><input name="password" type="password" minlength="6" autocomplete="'+(signup?"new-password":"current-password")+'" required placeholder="Mínimo 6 caracteres"></div>'+extra+'<button class="btn btn-primary" type="submit">'+(signup?"Crear cuenta":"Entrar a Pixelia")+'</button></form><span class="modal-switch" id="auth-switch">'+(signup?"¿Ya tienes cuenta? Entrar":"¿Nuevo en Pixelia? Crear cuenta")+'</span>');
 $("#auth-switch").onclick=()=>authForm(signup?"login":"signup");
 if(!signup){
  const resend=document.createElement("button");
  resend.type="button";resend.className="text-btn";resend.textContent="Reenviar correo de confirmación";
  resend.style.marginTop="14px";resend.style.width="100%";
  $("#auth-form").after(resend);
  resend.onclick=async()=>{
   const email=$("#auth-form").elements.email.value.trim();
   if(!email)return toast("Escribe primero tu correo electrónico.");
   resend.disabled=true;resend.textContent="Enviando…";
   try{const {error}=await db.auth.resend({type:"signup",email,options:{emailRedirectTo:window.location.origin+window.location.pathname}});
    if(error)throw error;toast("Si la cuenta necesita confirmación, enviaremos un nuevo correo.");
   }catch(err){toast(err.message||"No se pudo reenviar el correo.");}
   finally{resend.disabled=false;resend.textContent="Reenviar correo de confirmación";}
  };
 }
 $("#auth-form").onsubmit=async e=>{
  e.preventDefault();if(!db)return toast("Falta configurar Supabase.");
  const f=new FormData(e.target),email=f.get("email"),password=f.get("password"),accountType=signup?f.get("account_type"):"user";
  const btn=e.target.querySelector("button[type=submit]");btn.disabled=true;btn.textContent="Un momento…";
  try{
   const result=signup?await db.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin+window.location.pathname,data:{display_name:f.get("display_name")||"",account_type:accountType}}}):await db.auth.signInWithPassword({email,password});
   if(result.error)throw result.error;
   if(signup&&!result.data.session){
    toast(accountType==="developer"?"Solicitud enviada. Confirma tu correo; tu cuenta de desarrollador queda pendiente de aprobación.":"Cuenta creada. Confirma tu correo para entrar.");
    closeModal();
   }else{
    currentUser=result.data.user;await refreshProfile();closeModal();
    toast(signup?(accountType==="developer"?"Solicitud enviada; espera la aprobación.":"¡Cuenta de usuario lista!"):"¡Bienvenido de vuelta!");
    loadGames();
   }
  }catch(err){toast(err.message||"No se pudo completar el acceso")}
  finally{btn.disabled=false;btn.textContent=signup?"Crear cuenta":"Entrar a Pixelia"}
 };
}
function updateAccount(){
 $("#account-open").textContent=currentUser?(currentUser.email?.[0]||"U").toUpperCase():"?";
 $("#auth-open").textContent=currentUser?"Salir":"Entrar";
}
async function accountAction(){
 if(!currentUser){authForm();return}
 await refreshProfile();
 let statusText=currentProfile?.role==="developer"?"Desarrollador aprobado ✓":"Cuenta de usuario";
 if(currentProfile?.role==="admin")statusText="Administrador";
 else if(currentProfile?.role==="moderator")statusText="Moderador";
 else if(currentProfile?.role!=="developer"){
  const {data}=await db.from("developer_applications").select("status,rejection_reason").eq("user_id",currentUser.id).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(data?.status==="pending")statusText="Solicitud de desarrollador pendiente";
  if(data?.status==="rejected")statusText="Solicitud rechazada";
 }
 modal('<div class="eyebrow">TU ESPACIO PIXELIA</div><h2>Tu cuenta</h2><p>'+escapeHtml(currentUser.email)+'</p><div class="account-status">'+escapeHtml(statusText)+'</div>'+(currentProfile?.role==="admin"?'<button class="btn btn-primary" id="admin-applications">Revisar solicitudes de desarrollador</button>':"")+'<button class="btn btn-outline" id="signout">Cerrar sesión</button>');
 $("#signout").onclick=async()=>{await db.auth.signOut();currentUser=null;currentProfile=null;updateAccount();closeModal();toast("Sesión cerrada")};
 if(currentProfile?.role==="admin")$("#admin-applications").onclick=showDeveloperApplications;
}
async function showDeveloperApplications(){
 const {data,error}=await db.from("developer_applications").select("id,user_id,message,portfolio_url,status,created_at").eq("status","pending").order("created_at",{ascending:true});
 if(error)return toast(error.message);
 const rows=data||[];
 const cards=rows.map(a=>'<article class="application-card"><b>Solicitud '+escapeHtml(a.user_id.slice(0,8))+'…</b><small>'+new Date(a.created_at).toLocaleDateString("es-CO")+'</small><p>'+escapeHtml(a.message)+'</p>'+(a.portfolio_url?'<a href="'+escapeHtml(a.portfolio_url)+'" target="_blank" rel="noopener">Ver portafolio</a>':"")+'<div class="application-actions"><button class="btn btn-primary" data-approve="'+a.id+'" data-user="'+a.user_id+'">Aprobar</button><button class="btn btn-outline" data-reject="'+a.id+'">Rechazar</button></div></article>').join("");
 modal('<div class="eyebrow">PANEL DE ADMINISTRACIÓN</div><h2>Solicitudes de desarrollador</h2><p>Solo las cuentas aprobadas podrán publicar juegos.</p>'+(rows.length?cards:'<div class="empty-state">No hay solicitudes pendientes.</div>'));
 $("#modal-content").querySelectorAll("[data-approve]").forEach(b=>b.onclick=()=>reviewDeveloperApplication(b.dataset.approve,b.dataset.user,"approved"));
 $("#modal-content").querySelectorAll("[data-reject]").forEach(b=>b.onclick=()=>reviewDeveloperApplication(b.dataset.reject,null,"rejected"));
}
async function reviewDeveloperApplication(applicationId,userId,status){
 if(!currentProfile||currentProfile.role!=="admin")return toast("No tienes permiso para aprobar solicitudes.");
 const {error}=await db.from("developer_applications").update({status,reviewed_by:currentUser.id,reviewed_at:new Date().toISOString()}).eq("id",applicationId).eq("status","pending");
 if(error)return toast(error.message);
 if(status==="approved"){
  const profileUpdate=await db.from("profiles").update({role:"developer"}).eq("id",userId);
  if(profileUpdate.error){toast("Solicitud actualizada, pero no se pudo asignar el rol: "+profileUpdate.error.message);return}
 }
 toast(status==="approved"?"¡Desarrollador aprobado!":"Solicitud rechazada.");
 showDeveloperApplications();
}
$("#auth-open").onclick=()=>currentUser?accountAction():authForm();
$("#account-open").onclick=accountAction;$("#mobile-account").onclick=accountAction;
function favoriteIds(){try{return JSON.parse(localStorage.getItem("pixelia-favs")||"[]")}catch{return[]}}
function toggleFavorite(id){const set=new Set(favoriteIds());set.has(id)?set.delete(id):set.add(id);localStorage.setItem("pixelia-favs",JSON.stringify([...set]));if(activeView==="favorites")renderGames(games.filter(g=>set.has(g.id)),$("#all-games"));else renderGames(games,$("#featured-games"));if(activeView==="explore")applyGameFilters()}
function renderGames(list,target){if(!target)return;if(!list.length){target.innerHTML='<div class="empty-state">Todavía no hay juegos aquí. ¡Vuelve pronto!</div>';return}target.innerHTML=list.map(g=>{const fav=favoriteIds().includes(g.id);const cover=g.cover_url?'<img src="'+escapeHtml(g.cover_url)+'" alt="">':"✦";return `<article class="game-card"><button class="game-open" data-game="${g.id}" aria-label="Ver ${escapeHtml(g.title)}"><div class="game-cover">${cover}<span class="game-platform">${(g.platforms||["android"]).map(p=>p.toUpperCase()).join(" · ")}</span><span class="cover-overlay">VER JUEGO <b>↗</b></span></div></button><div class="game-info"><div class="game-title-row"><h3>${escapeHtml(g.title)}</h3><button class="favorite-btn ${fav?"is-fav":""}" data-fav="${g.id}" aria-label="Favorito">${fav?"♥":"♡"}</button></div><p>${escapeHtml(g.description||"Una nueva aventura independiente te espera.")}</p><div class="game-meta"><span class="tag">${escapeHtml(g.category_name||"INDIE")}</span><span class="game-indie">PIXELIA INDIE</span></div></div></article>`}).join("");target.querySelectorAll("[data-fav]").forEach(b=>b.onclick=()=>toggleFavorite(b.dataset.fav));target.querySelectorAll("[data-game]").forEach(b=>b.onclick=()=>showGame(games.find(x=>x.id===b.dataset.game)))}
function showGame(g){if(!g)return;const cover=g.cover_url?`<img class="detail-cover" src="${escapeHtml(g.cover_url)}" alt="">`:"<div class=\"detail-cover detail-placeholder\">✦</div>";modal(`<div class="game-detail">${cover}<div class="eyebrow">PIXELIA INDIE SELECTION</div><h2>${escapeHtml(g.title)}</h2><p>${escapeHtml(g.description||"Una nueva aventura independiente te espera.")}</p><div class="detail-tags"><span class="tag">${escapeHtml(g.category_name||"INDIE")}</span><span class="tag">${(g.platforms||[]).map(p=>p.toUpperCase()).join(" · ")||"MULTIPLATAFORMA"}</span></div><p class="detail-note">Este juego fue publicado por su creador y aprobado por Colombian Studios.</p><button class="btn btn-primary" id="detail-download">⬇ Descargar juego</button><button class="btn btn-outline" id="detail-fav">${favoriteIds().includes(g.id)?"♥ En favoritos":"♡ Añadir a favoritos"}</button></div>`);$("#detail-fav").onclick=()=>{toggleFavorite(g.id);$("#detail-fav").textContent=favoriteIds().includes(g.id)?"♥ En favoritos":"♡ Añadir a favoritos"};$("#detail-download").disabled=!g.package_path;$("#detail-download").onclick=()=>downloadGame(g)}
async function downloadGame(g){
 if(!g||!g.package_path)return toast("Este juego todavía no tiene un archivo descargable");
 const button=$("#detail-download");if(button){button.disabled=true;button.textContent="Preparando descarga…"}
 try{
  const result=await db.storage.from(BUCKET_PACKAGES).createSignedUrl(g.package_path,180,{download:(g.slug||"pixelia-game")+".zip"});
  if(result.error)throw result.error;if(!result.data||!result.data.signedUrl)throw new Error("No se pudo generar el enlace seguro");
  await db.from("game_events").insert({game_id:g.id,user_id:currentUser?currentUser.id:null,event_type:"download"});
  window.open(result.data.signedUrl,"_blank","noopener,noreferrer");toast("¡Descarga preparada!")
 }catch(err){toast(err.message||"No se pudo descargar el juego")}
 finally{if(button){button.disabled=false;button.textContent="⬇ Descargar juego"}}
}
async function loadGames(){if(!db){$("#featured-games").innerHTML='<div class="empty-state">Configura la clave pública de Supabase para activar la biblioteca.</div>';return}try{const {data,error}=await db.from("games").select("id,title,slug,description,cover_path,package_path,platforms,created_at").eq("status","approved").order("created_at",{ascending:false}).limit(60);if(error)throw error;games=await Promise.all((data||[]).map(async g=>{let cover_url=null;if(g.cover_path){const {data}=db.storage.from(BUCKET_COVERS).getPublicUrl(g.cover_path);cover_url=data.publicUrl}return{...g,cover_url}}));renderGames(games.slice(0,6),$("#featured-games"));if(activeView==="explore")applyGameFilters()}catch(err){$("#featured-games").innerHTML='<div class="empty-state">No pudimos cargar los juegos. '+escapeHtml(err.message)+'</div>'}}
async function publishForm(){if(!currentUser){authForm();toast("Inicia sesión para publicar tu juego");return}await refreshProfile();if(currentProfile?.role!=="developer"&&currentProfile?.role!=="admin"){const {data}=await db.from("developer_applications").select("status").eq("user_id",currentUser.id).order("created_at",{ascending:false}).limit(1).maybeSingle();toast(data?.status==="pending"?"Tu solicitud de desarrollador aún está pendiente de aprobación.":"Necesitas una cuenta de desarrollador aprobada para publicar.");accountAction();return}modal(`<div class="eyebrow">CREADORES PIXELIA</div><h2>Publica tu juego</h2><p>Envía tu proyecto en ZIP. Nuestro equipo lo revisará antes de publicarlo.</p><form id="publish-form"><div class="field"><label>Nombre del juego</label><input name="title" required minlength="2" maxlength="80"></div><div class="field"><label>Descripción</label><textarea name="description" required maxlength="1200"></textarea></div><div class="field"><label>Plataformas</label><select name="platforms"><option value="android">Solo móvil / Android</option><option value="pc">Solo PC</option><option value="both">Móvil y PC</option></select></div><div class="field"><label>Archivo del juego (.zip, máximo 100 MB)</label><input name="package" type="file" accept=".zip,application/zip" required></div><div class="field"><label>Portada (opcional)</label><input name="cover" type="file" accept="image/png,image/jpeg,image/webp"></div><button class="btn btn-primary" type="submit">Enviar a revisión ↗</button></form>`);$("#publish-form").onsubmit=submitGame}
async function submitGame(e){e.preventDefault();if(!db||!currentUser)return toast("Inicia sesión y configura Supabase");const f=new FormData(e.target),title=f.get("title").trim(),file=f.get("package"),cover=f.get("cover"),slug=title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+crypto.randomUUID().slice(0,8);if(!file||file.size>100*1024*1024)return toast("El ZIP debe pesar máximo 100 MB");if(!file.name.toLowerCase().endsWith(".zip"))return toast("Sube un archivo .zip válido");const btn=e.target.querySelector("button");btn.disabled=true;btn.textContent="Subiendo archivos…";try{const packagePath=currentUser.id+"/"+slug+".zip";let {error}=await db.storage.from(BUCKET_PACKAGES).upload(packagePath,file,{contentType:"application/zip",upsert:false});if(error)throw error;let coverPath=null;if(cover&&cover.size){if(cover.size>5*1024*1024)throw new Error("La portada supera 5 MB");coverPath=currentUser.id+"/"+slug+"-"+cover.name.replace(/[^a-zA-Z0-9._-]/g,"_");const up=await db.storage.from(BUCKET_COVERS).upload(coverPath,cover,{upsert:false});if(up.error)throw up.error}const platforms=f.get("platforms")==="both"?["android","pc"]:[f.get("platforms")];const row=await db.from("games").insert({developer_id:currentUser.id,slug,title,description:f.get("description"),package_path:packagePath,package_size_bytes:file.size,cover_path:coverPath,platforms,status:"pending"});if(row.error)throw row.error;closeModal();toast("¡Juego enviado! Quedó pendiente de revisión.");}catch(err){toast(err.message||"Error al publicar")}finally{btn.disabled=false;btn.textContent="Enviar a revisión ↗"}}
$("#publish-open").onclick=publishForm;$("#creator-publish").onclick=publishForm;$("#developer-cta").onclick=()=>currentUser?publishForm():authForm();
function applyGameFilters(){const q=$("#game-search").value.trim().toLowerCase(),platform=$("#platform-filter").value;const filtered=games.filter(g=>(!q||(g.title+" "+(g.description||"")+" "+(g.category_name||"")).toLowerCase().includes(q))&&(!platform||(g.platforms||[]).includes(platform)));renderGames(filtered,$("#all-games"))}
$("#game-search").addEventListener("input",applyGameFilters);
$("#platform-filter").onchange=applyGameFilters;
$("#search-toggle").onclick=()=>{$("#explore-section").style.display="block";go("explore");$("#game-search").focus()};
if(db){db.auth.getSession().then(async({data})=>{currentUser=data.session?.user||null;await refreshProfile();loadGames()});db.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;currentProfile=null;updateAccount();if(currentUser)setTimeout(()=>refreshProfile(),0)})}else{updateAccount();$("#featured-games").innerHTML='<div class="empty-state">La nueva interfaz está lista. Falta añadir la clave pública de Supabase para activar cuentas y biblioteca.</div>'}
go("home");
