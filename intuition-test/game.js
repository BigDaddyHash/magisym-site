"use strict";
function initialState(target){return {target,choice:null,rounds:0,hits:0};}
function newRound(state,target){return {...state,target,choice:null};}
function choose(state,index){if(!Number.isInteger(index)||index<0||index>3||state.choice!==null)return state;return {...state,choice:index,rounds:state.rounds+1,hits:state.hits+(index===state.target?1:0)};}
function randomTarget(){const n=new Uint32Array(1);window.crypto.getRandomValues(n);return n[0]%4;}
const buttons=Array.from(document.querySelectorAll("[data-card]"));
const next=document.getElementById("next-round"), reset=document.getElementById("reset-session"), result=document.getElementById("game-result");
const count=document.getElementById("round-count"), hit=document.getElementById("hit-count"), rate=document.getElementById("hit-rate");
let state;
function render(){
  const revealed=state.choice!==null;
  buttons.forEach((button,index)=>{
    const gold=revealed&&index===state.target;
    button.classList.toggle("is-gold",gold);
    button.classList.toggle("is-picked",revealed&&index===state.choice);
    button.disabled=revealed;
    button.querySelector(".face").textContent=revealed?(gold?"✦":"◇"):"✧";
    button.querySelector(".card-label").textContent=revealed?(gold?"Gold": "Not gold"):"Card "+(index+1);
    button.setAttribute("aria-label","Card "+(index+1)+(revealed?(gold?", gold":", not gold")+(index===state.choice?", your choice":""):""));
  });
  next.disabled=!revealed;
  count.textContent=state.rounds;
  hit.textContent=state.hits;
  rate.textContent=state.rounds?Math.round(100*state.hits/state.rounds)+"%":"—";
}
function start(){state=initialState(randomTarget());render();result.textContent="Choose the card that feels gold.";}
buttons.forEach((button,index)=>button.addEventListener("click",()=>{
  if(state.choice!==null)return;
  state=choose(state,index);
  render();
  result.textContent=state.choice===state.target?"You found the Gold Card!":"The Gold Card was card "+(state.target+1)+". Try another round.";
  next.focus();
}));
next.addEventListener("click",()=>{if(state.choice===null)return;state=newRound(state,randomTarget());render();result.textContent="New round. Choose the card that feels gold.";buttons[0].focus();});
reset.addEventListener("click",()=>{start();buttons[0].focus();});
if(window.crypto&&window.crypto.getRandomValues){start();}
else{result.textContent="This game needs a modern browser with secure random number support.";buttons.forEach(b=>b.disabled=true);next.disabled=true;reset.disabled=true;}
