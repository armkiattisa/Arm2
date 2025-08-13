const $ = id => document.getElementById(id);
const chat = $("chat");
const stateKey = "AIBUDDY_CFG";
const CFG = { get:()=>JSON.parse(localStorage.getItem(stateKey)||"{}"), set:v=>localStorage.setItem(stateKey,JSON.stringify(v)) };
function addBubble(role, text){ const b=document.createElement("div"); b.className="bubble " + (role==="me"?"me":"ai"); b.textContent=text; chat.appendChild(b); chat.scrollTop=chat.scrollHeight; return b; }

$("btnSettings").onclick = ()=>{ loadSettings(); $("modal").classList.add("active"); };
$("btnCancel").onclick = ()=> $("modal").classList.remove("active");
$("btnSave").onclick = ()=>{
  const old = CFG.get();
  const next = {
    mode: $("mode").value,
    default_video_provider: $("default_video_provider").value,
    openai_model: $("openai_model").value || old.openai_model || "gpt-4o-mini",
    openai_image_model: $("openai_image_model").value || old.openai_image_model || "gpt-image-1",
    proxy_url: $("proxy_url").value || old.proxy_url,
  };
  const k1 = $("openai_key").value.trim(); if(k1) next.openai_key = k1;
  const k2 = $("runway_key").value.trim(); if(k2) next.runway_key = k2;
  const k3 = $("pika_key").value.trim(); if(k3) next.pika_key = k3;
  CFG.set(Object.assign({}, old, next));
  $("modal").classList.remove("active");
  alert("บันทึกการตั้งค่าแล้ว");
};
function loadSettings(){ const c=CFG.get(); $("mode").value=c.mode||"mock"; $("default_video_provider").value=c.default_video_provider||"runway"; $("openai_model").value=c.openai_model||"gpt-4o-mini"; $("openai_image_model").value=c.openai_image_model||"gpt-image-1"; $("proxy_url").value=c.proxy_url||""; }

// Chat streaming (via backend proxy if provided; else direct; else mock)
$("chatInput").addEventListener("keydown",(e)=>{ if(e.key==="Enter" && !e.shiftKey){ e.preventDefault(); $("btnSend").click(); }});
$("btnSend").onclick = async ()=>{
  const text = $("chatInput").value.trim(); if(!text) return;
  $("chatInput").value=""; addBubble("me", text);
  const c = CFG.get();
  if((c.mode||"mock")!=="real") return mockReply();
  const proxy = c.proxy_url?.trim();
  if(proxy){
    try{
      const res = await fetch(proxy + "/openai/chat", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ model:c.openai_model||"gpt-4o-mini", messages:[{role:"user",content:text}], stream:true }) });
      const reader = res.body.getReader(); const dec = new TextDecoder(); const b = addBubble("ai","");
      for(;;){ const {done,value}=await reader.read(); if(done) break; const chunk = dec.decode(value); b.textContent += chunk; chat.scrollTop = chat.scrollHeight; }
      return;
    }catch(e){ addBubble("ai","Proxy แชทผิดพลาด → สลับไปเรียกตรง/Mock"); }
  }
  if(c.openai_key){
    try{
      const res = await fetch("https://api.openai.com/v1/chat/completions",{ method:"POST", headers:{ "Content-Type":"application/json", "Authorization":"Bearer "+c.openai_key }, body: JSON.stringify({ model:c.openai_model||"gpt-4o-mini", stream:true, messages:[{role:"user",content:text}] }) });
      const reader = res.body.getReader(); const dec = new TextDecoder(); const b = addBubble("ai","");
      for(;;){ const {done,value}=await reader.read(); if(done) break; const chunk = dec.decode(value); const lines = chunk.split("\n").map(s=>s.replace(/^data:\s*/,"").trim()).filter(Boolean); for(const line of lines){ if(line==="[DONE]") continue; try{ const j=JSON.parse(line); const delta=j.choices?.[0]?.delta?.content||""; if(delta){ b.textContent += delta; chat.scrollTop=chat.scrollHeight; } }catch{} } }
      return;
    }catch(e){ addBubble("ai","OpenAI เรียกตรงล้มเหลว (CORS?) → Mock"); }
  }
  mockReply();
};
function mockReply(){ const seq=["นี่คือ","โหมด","Mock","ฟรี","พร้อมใช้งาน","🎉"]; const b=addBubble("ai",""); let i=0; const t=setInterval(()=>{ if(i<seq.length){ b.textContent += (i?' ':'')+seq[i++]; chat.scrollTop=chat.scrollHeight; } else clearInterval(t); },200); }

// Image gen
$("btnGenImg").onclick = async ()=>{
  const c=CFG.get(); const prompt = $("imgPrompt").value || "a cozy café at sunset, cinematic";
  if((c.mode||"mock")!=="real") return $("imgOut").src = makeMock();
  const proxy = c.proxy_url?.trim();
  if(proxy){
    try{ const r=await fetch(proxy+"/openai/image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:c.openai_image_model||"gpt-image-1",prompt,size:"1024x1024"})}).then(r=>r.json()); const u=r.url||r?.data?.[0]?.url; if(u){ $("imgOut").src = u; return; } }catch(e){}
  }
  if(c.openai_key){
    try{ const r=await fetch("https://api.openai.com/v1/images/generations",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+c.openai_key},body:JSON.stringify({model:c.openai_image_model||"gpt-image-1",prompt,size:"1024x1024"})}).then(r=>r.json()); const u=r?.data?.[0]?.url; $("imgOut").src = u || makeMock(); return; }catch(e){ $("imgOut").src = makeMock(); }
  } else { $("imgOut").src = makeMock(); }
};
$("btnClearImg").onclick = ()=> $("imgOut").src = "";
function makeMock(){ const svg=`<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%' stop-color='#4facfe'/><stop offset='100%' stop-color='#00f2fe'/></linearGradient></defs><rect width='100%' height='100%' fill='url(#g)'/><text x='50%' y='52%' font-size='38' text-anchor='middle' fill='#15324a' font-family='Arial'>MOCK IMAGE</text></svg>`; return 'data:image/svg+xml;base64,'+btoa(svg); }

// Image -> Video
$("btnSaveBackend").onclick = ()=>{ const c=CFG.get(); c.proxy_url = $("backendUrl").value.trim() || ""; CFG.set(c); $("task").textContent = c.proxy_url? ("บันทึก Backend URL: "+c.proxy_url) : "ล้าง Backend URL แล้ว"; };
$("btnMakeVid").onclick = async ()=>{
  const c=CFG.get(); const proxy = $("backendUrl").value.trim() || c.proxy_url || ""; const provider = $("provider").value; const img = $("vidImageUrl").value.trim() || null; const prompt = $("vidPrompt").value || "slow pan, dreamy vibe";
  if((c.mode||"mock")!=="real" || provider==="mock" || !proxy){ $("task").textContent="กำลังประมวลผล… (mock)"; setTimeout(()=>{ $("task").textContent="สถานะงาน: succeeded (mock)"; $("vidOut").src="./assets/sample.mp4"; },1500); return; }
  try{
    const r = await fetch(proxy+"/api/image-to-video",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image_url:img,prompt,provider})}).then(r=>r.json());
    const id = r.task_id; $("task").textContent = "กำลังประมวลผล… task="+id;
    const timer = setInterval(async ()=>{
      const st = await fetch(proxy+"/api/task/"+id).then(r=>r.json());
      $("task").textContent = "สถานะงาน: " + st.status;
      if(st.status==="succeeded"){ if(st.output && st.output[0] && st.output[0].url){ $("vidOut").src = st.output[0].url; } clearInterval(timer); }
      if(st.status==="failed" || st.status==="not_found"){ clearInterval(timer); }
    },1200);
  }catch(e){ $("task").textContent="Proxy วิดีโอผิดพลาด → ใช้ Mock"; setTimeout(()=>{ $("task").textContent="สถานะงาน: succeeded (mock)"; $("vidOut").src="./assets/sample.mp4"; },1500); }
};