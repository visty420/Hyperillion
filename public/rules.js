// Game rules shared by the page and the Worker
import {Q} from './questions.js';
// Tiers: name, points, colour, share emoji
export const T=[['Moisture Farmer',10,'#8a5a44','🟫'],['It\'s a Trap!',15,'#a8434a','🟥'],['Spice Smuggler',30,'#a84f12','🟧'],['Kessel Run',60,'#0a7d8c','🟦'],['Unknown Regions',85,'#5b3f8f','🟪'],['Under 12 Parsecs',100,'#2b1531','⭐']];
export const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\bthe\b|^(planet|planeta|battle of|siege of) /g,'').replace(/[^a-z0-9]/g,'');
const TITLES=/^(darth|captain|commander|admiral|general|grand|moff|master|queen|count|lieutenant|major|mandalore|agent|contele|constable|allegiant|mother|first|leader)$/;
// Per-prompt index: normalised spelling -> [name, tier]
export const IX=Q.map(q=>{const m=new Map(),w=new Map();
  q.slice(2).forEach((l,t)=>l.split(';').forEach(a=>{const v=a.split('|'),e=[v[0],t];
    v.forEach(x=>{const k=norm(x)||x.toLowerCase();if(!m.has(k))m.set(k,e)});
    if(q[1])new Set(v[0].split(/[\s]+/).filter(x=>!TITLES.test(x.toLowerCase())).map(norm).filter(x=>x.length>3)).forEach(x=>w.set(x,w.has(x)?0:e))}));
  w.forEach((e,k)=>{if(e&&!m.has(k))m.set(k,e)});return m});
const lev=(a,b,max)=>{if(Math.abs(a.length-b.length)>max)return 9;let p=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=c}return p[b.length]};
export const find=(qi,s)=>{const k=norm(s);if(!k)return null;const m=IX[qi];if(m.has(k))return m.get(k);
  if(IX.some(x=>x.has(k))||/\d/.test(k))return null; // belongs to another prompt, or is a code: no guessing
  const max=k.length<5?0:k.length<8?1:2;if(!max)return null;let b=null,d=max+1,tie=0;
  m.forEach((e,x)=>{if(x.length<5)return;const n=lev(k,x,max);if(n<d){d=n;b=e;tie=0}else if(n===d&&b&&e!==b)tie=1});return tie?null:b};
export const rnd=a=>()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export const shuf=r=>{const a=Q.map((_,i)=>i);for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
export const dayQ=n=>{const C=Math.floor(Q.length/7),s=shuf(rnd(Math.floor(n/C)*7919)),k=n%C*7;return s.slice(k,k+7)}; // no repeats within a cycle of C days
// Other players' data is untrusted: keep only well-formed days and answers this game knows
export const clean=h=>{const o={};if(h&&typeof h==='object')for(const[d,x]of Object.entries(h)){if(!/^\d{5}$/.test(d)||!Array.isArray(x?.r)||x.r.length!==7)continue;
  const row=x.r.map(y=>{const q=y?.q,e=Number.isInteger(q)&&Q[q]&&typeof y.a==='string'&&y.a?find(q,y.a.slice(0,80)):null;return{q:Number.isInteger(q)&&Q[q]?q:-1,t:e?e[1]:-1,a:e?e[0]:''}});
  o[d]={r:row,p:row.reduce((s,y)=>s+(y.t<0?0:T[y.t][1]),0)}}return o};
// Totals over rows of {p, r}; the same shape the Worker returns
export const tally=rows=>{const o={n:rows.length,scores:{},prompts:{}};for(const x of rows){o.scores[x.p]=(o.scores[x.p]||0)+1;
  for(const y of x.r){if(y.q<0)continue;const k=o.prompts[y.q]||={n:0,sum:0,ans:{}};k.n++;k.sum+=y.t<0?0:T[y.t][1];if(y.a)k.ans[y.a]=(k.ans[y.a]||0)+1}}return o};
