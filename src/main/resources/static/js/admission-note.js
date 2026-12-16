"use strict";
(() => {
  const notice = document.querySelector("#admission-note");
  if (!notice) return;
  let closeTimer;
  const close = () => {
    clearTimeout(closeTimer);
    if (notice.open && typeof notice.close === "function") notice.close();
    notice.removeAttribute("open");
  };
  notice.querySelector(".ad-close").addEventListener("click",close);
  notice.addEventListener("close",()=>clearTimeout(closeTimer));
  notice.addEventListener("click",e=>{if(e.target===notice)close();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")close();});
  function schedule(){
    setTimeout(()=>{
      if(document.querySelector("dialog[open], #v5m.on, .v6-sr.on, .v6-dr.on, #glb.on") ||
         document.activeElement?.matches("input,textarea,select")) return;
      if(typeof notice.showModal==="function") notice.showModal();
      else notice.setAttribute("open","");
      closeTimer=setTimeout(close,7000);
    },3000);
  }
  const pre=document.getElementById("pre");
  if(pre) {
    const observer=new MutationObserver(()=>{
      if(!pre.isConnected){observer.disconnect();schedule();}
    });
    observer.observe(pre.parentNode,{childList:true});
  } else if(document.readyState==="complete") schedule();
  else window.addEventListener("load",schedule,{once:true});
})();
