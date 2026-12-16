"use strict";
(() => {
  const form = document.getElementById("lf");
  const pw = form.querySelector("input[type=password]"), show = form.querySelector("#show");
  const user = form.querySelector("[autocomplete=username]"), submit = form.querySelector("[type=submit]");
  const text = document.createElement("div");
  text.className = "login-budget";
  text.setAttribute("role","status");
  (form.querySelector("#er,#le")).before(text);
  const toggle = visible => {
    pw.type = visible ? "text" : "password";
    show.innerHTML = '<i aria-hidden="true" class="fa-solid fa-eye'+(visible?'-slash':'')+'"></i> '+(visible?'Hide':'Show');
    show.setAttribute("aria-label",visible?"Hide password":"Show password");
    show.setAttribute("aria-pressed",String(visible));
  };
  toggle(false);
  show.addEventListener("click",()=>toggle(pw.type==="password"));
  const history = new Map();
  const key = () => (document.querySelector("#tabs .on")?.dataset.r || document.body.dataset.page) + "|" + user.value.trim().toLowerCase();
  let busy=false, clock;
  function paint(){
    clearTimeout(clock);
    let state=history.get(key());
    if(state?.until && Date.now()>=state.until){
      history.delete(key());state=null;
      form.querySelector("#er,#le").textContent="";
      form.querySelector(".cap6 button")?.click();
    }
    let remaining=state?.until ? Math.ceil((state.until-Date.now())/1000):0;
    submit.disabled=busy || remaining>0;
    text.classList.toggle("locked",remaining>0);
    text.textContent=state ? state.used+" of 5 attempts used · "+(5-state.used)+" remaining" : "5 attempts allowed · 15 min lock after 5 failures";
    if(remaining){
      text.textContent+=" · "+Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0");
      clock=setTimeout(paint,1000);
    }
  }
  user.addEventListener("input",()=>{form.querySelector("#er,#le").textContent="";paint();});
  document.querySelectorAll("#tabs button").forEach(b=>b.addEventListener("click",()=>{toggle(false);pw.value="";queueMicrotask(paint);}));
  form.addEventListener("submit",e=>{
    if(busy || submit.disabled){ e.preventDefault(); e.stopImmediatePropagation(); }
  },true);
  window.bvpLoginRequest=async payload=>{
    const account=key();
    busy=true; paint();
    const r=await window.bvpApi("POST","/login",payload);
    const f=r.data.fields;
    if(r.ok)history.delete(account);
    else if(f?.attemptsUsed) history.set(account,{used:Number(f.attemptsUsed),until:+f.retrySeconds ? Date.now()+1000*Number(f.retrySeconds):0});
    busy=false;toggle(false);paint();
    return r;
  };
  paint();
})();
