// Native browser playback; load only the selected file. No autoplay or analytics.
document.querySelectorAll(".studio-player").forEach(player=>{
 const select=player.querySelector("select");
 const audio=player.querySelector("audio");
 const status=player.querySelector('[role="status"]');
 if(!select||!audio||!status)return;
 select.addEventListener("change",()=>{
  audio.pause();
  status.textContent="";
  audio.src=select.value;
  audio.load();
 });
 audio.addEventListener("error",()=>{status.textContent=player.dataset.error;});
 audio.addEventListener("playing",()=>{status.textContent="";});
});
