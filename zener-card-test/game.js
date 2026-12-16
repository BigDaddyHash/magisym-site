"use strict";
function selectTarget(draw){let n;do{n=draw();}while(n>=4294967295);return n%5;}
function initial(target){return {target,choice:null,hits:0,rounds:0};}
function pick(s,i){if(s.choice!==null||!Number.isInteger(i)||i<0||i>4)return s;return {...s,choice:i,hits:s.hits+(i===s.target?1:0),rounds:s.rounds+1};}
function next(s,target){return s.choice===null?s:{...s,target,choice:null};}
const labels=["Circle","Cross","Waves","Square","Star"];
const symbols=["○","+","≋","□","☆"];
const buttons=[...document.querySelectorAll("[data-symbol]")],status=document.getElementById("game-result"),targetEl=document.getElementById("target-symbol"),nextBtn=document.getElementById("next-round"),reset=document.getElementById("reset-session");
let state;
function target(){return selectTarget(()=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0];});}
function render(){const done=state.choice!==null;buttons.forEach((b,i)=>{b.disabled=done;b.classList.toggle("is-gold",done&&state.target===i);b.classList.toggle("is-picked",done&&state.choice===i);});targetEl.textContent=done?symbols[state.target]:"?";targetEl.setAttribute("aria-label",done?labels[state.target]:"Hidden symbol");document.getElementById("round-count").textContent=state.rounds;document.getElementById("hit-count").textContent=state.hits;document.getElementById("hit-rate").textContent=state.rounds?Math.round(100*state.hits/state.rounds)+"%":"—";nextBtn.disabled=!done;}
function start(){state=initial(target());status.textContent="Choose the hidden symbol.";render();}
buttons.forEach((b,i)=>b.addEventListener("click",()=>{if(state.choice!==null)return;state=pick(state,i);render();status.textContent=(state.choice===state.target?"Correct! ":"The hidden symbol was ")+labels[state.target]+".";nextBtn.focus();}));
nextBtn.addEventListener("click",()=>{if(state.choice===null)return;state=next(state,target());status.textContent="New round. Choose a symbol.";render();buttons[0].focus();});
reset.addEventListener("click",()=>{start();buttons[0].focus();});
if(window.crypto&&crypto.getRandomValues)start();else{status.textContent="A modern browser is required.";reset.disabled=true;}
