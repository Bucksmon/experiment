import { OPTICS, criticalAngleDeg, fresnelUnpolarized, simulateSample, runBenchmark, mulberry32, validatePhysics } from "./physics.js";

const $ = (id) => document.getElementById(id);
const controls = ["design","attack","distance","turbulence","water","wavelength","eve-offset","eve-aperture","sensitivity"];
const state = { running:false, frame:0, lastSample:0, history:[], current:null, random:mulberry32(0xA17A5), events:0, detectionWindow:[] };
const canvas = $("scene"), ctx = canvas.getContext("2d"), historyCanvas = $("history"), hctx = historyCanvas.getContext("2d");
let raf = 0, lastTime = 0;

function config() {
  return {
    design:$("design").value, attack:$("attack").value,
    distanceM:+$("distance").value, turbulence:+$("turbulence").value,
    waterThicknessMm:+$("water").value, wavelengthNm:+$("wavelength").value,
    eveOffsetM:+$("eve-offset").value, eveApertureMm:+$("eve-aperture").value,
    sensitivity:+$("sensitivity").value, attackPower:0.22, internalIncidenceDeg:58
  };
}
function syncControls() {
  const units = {distance:["distance-out",v=>v+" m"],turbulence:["turbulence-out",v=>(+v).toFixed(2)],water:["water-out",v=>(+v).toFixed(1)+" mm"],wavelength:["wavelength-out",v=>v+" nm"],"eve-offset":["eve-offset-out",v=>v+" cm"],"eve-aperture":["eve-aperture-out",v=>v+" mm"],sensitivity:["sensitivity-out",v=>(+v).toFixed(2)]};
  for (const [id,[out,format]] of Object.entries(units)) $(out).textContent=format($(id).value);
  $("scene-design").textContent=({baseline:"FREE-SPACE BASELINE",jacket:"AIR CORE + WATER JACKET",watercore:"WATER CORE + AIR CLADDING"})[$("design").value];
  updatePhysicsReadout();
}
function log(message,kind="") {
  const el=document.createElement("div");el.className="log-entry "+kind;
  const time=document.createElement("time");time.textContent=new Date().toLocaleTimeString([], {hour12:false});
  const span=document.createElement("span");span.textContent=message;el.append(time,span);$("event-log").prepend(el);
  while($("event-log").children.length>40)$("event-log").lastChild.remove();
}
function updatePhysicsReadout() {
  const p=validatePhysics();$("critical-angle").textContent=p.criticalAngle.toFixed(2)+"°";
  $("reflectance").textContent=(p.normalReflectance*100).toFixed(2)+"%";
  const guided=$("design").value==="watercore" && 58>=p.criticalAngle;
  $("guiding").textContent=$("design").value==="watercore"?(guided?"TIR condition met*":"TIR condition not met"):$("design").value==="jacket"?"No (air core)":"Not applicable";
}
function sample() {
  const r=simulateSample(config(),state.random);state.current=r;state.lastSample=r;
  state.history.push(r.receivedPower);if(state.history.length>180)state.history.shift();
  state.detectionWindow.push(r.detected);if(state.detectionWindow.length>80)state.detectionWindow.shift();
  renderMetrics(r);drawHistory();
  if(r.detected && state.frame%15===0)log("Channel anomaly crossed the configured threshold.","alert");
}
function renderMetrics(r) {
  $("metric-power").textContent=(r.receivedPower*100).toFixed(1)+"%";
  $("metric-eve").textContent=(r.evePower*100).toFixed(3)+"%";
  $("metric-ber").textContent=(r.ber*100).toFixed(2)+"%";
  $("metric-alert").textContent=r.detected?"ALERT":"CLEAR";
  $("metric-alert").style.color=r.detected?"var(--amber)":"var(--green)";
  $("metric-power-note").textContent="Relative received power";
  $("metric-eve-note").textContent="Estimated aperture capture";
  $("metric-alert-note").textContent=r.detected?"Disturbance threshold exceeded":"No threshold crossing";
  $("intrusion-level").textContent=(r.disturbance*100).toFixed(1)+"%";
  $("detection").textContent=r.detected?"TRIGGERED":"NO ALERT";
  $("confidence").textContent=(Math.min(1,Math.abs(r.disturbance-r.threshold)/(r.threshold+0.01))*100).toFixed(0)+"%*";
}
function resizeCanvas(c,context) {
  const rect=c.getBoundingClientRect(), dpr=Math.min(devicePixelRatio||1,2);
  const w=Math.max(1,Math.floor(rect.width*dpr)),h=Math.max(1,Math.floor(rect.height*dpr));
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  context.setTransform(dpr,0,0,dpr,0,0);
}
function drawScene(time=0) {
  resizeCanvas(canvas,ctx);const w=canvas.clientWidth,h=canvas.clientHeight;
  ctx.clearRect(0,0,w,h);
  const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,"#091426");bg.addColorStop(1,"#07101b");ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  for(let i=0;i<70;i++){const x=(i*137.5)%w,y=(i*71.3)%h;ctx.fillStyle="rgba(125,165,205,.16)";ctx.fillRect(x,y,1,1);}
  const mid=h*.49, xA=48,xB=w-52, dx=xB-xA, c=config();
  // corridor envelope; water-jacket is an optical interface, not a magical barrier.
  if(c.design!=="baseline"){
    const shell=c.design==="jacket"?16:11;
    ctx.save();ctx.strokeStyle=c.design==="jacket"?"rgba(77,145,255,.36)":"rgba(77,145,255,.26)";
    ctx.lineWidth=shell*2;ctx.beginPath();ctx.moveTo(xA+5,mid);ctx.lineTo(xB-5,mid);ctx.stroke();
    ctx.strokeStyle="rgba(114,180,255,.55)";ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(xA+5,mid-shell);ctx.lineTo(xB-5,mid-shell);ctx.moveTo(xA+5,mid+shell);ctx.lineTo(xB-5,mid+shell);ctx.stroke();ctx.restore();
    ctx.fillStyle="#79aaff";ctx.font="9px DM Mono";ctx.fillText(c.design==="jacket"?"WATER JACKET / AIR CORE":"WATER CORE / AIR CLADDING",xA+8,mid-shell-12);
  }
  // legitimate beam with small modelled beam wander
  const r=state.current||simulateSample(c,mulberry32(99));
  const wander=Math.max(-10,Math.min(10,r.wanderM*500));
  const pulse=(time*.045)%1;
  ctx.save();ctx.shadowBlur=18;ctx.shadowColor="#64e8f0";ctx.strokeStyle="rgba(88,226,239,.2)";ctx.lineWidth=13;ctx.beginPath();ctx.moveTo(xA,mid);ctx.lineTo(xB,mid+wander);ctx.stroke();
  ctx.shadowBlur=7;ctx.strokeStyle="#78f1f2";ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(xA,mid);ctx.lineTo(xB,mid+wander);ctx.stroke();
  ctx.fillStyle="#eaffff";ctx.beginPath();ctx.arc(xA+dx*pulse,mid+wander*pulse,3.5,0,Math.PI*2);ctx.fill();ctx.restore();
  // passive observer and possible attack ray
  const ex=xA+dx*.55, ey=mid-70-(c.eveOffsetM-12)*1.1;
  ctx.save();ctx.setLineDash([5,5]);ctx.strokeStyle="rgba(255,124,139,.75)";ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(ex,ey+12);ctx.lineTo(ex,mid-5);ctx.stroke();ctx.restore();
  if(c.attack!=="passive"){
    ctx.save();ctx.strokeStyle="rgba(255,150,112,.8)";ctx.lineWidth=2;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(ex,ey+12);ctx.lineTo(ex+40,mid);ctx.stroke();ctx.restore();
  }
  ctx.fillStyle="#ff8795";ctx.beginPath();ctx.arc(ex,ey,8,0,Math.PI*2);ctx.fill();ctx.fillStyle="#210d15";ctx.font="bold 8px DM Mono";ctx.textAlign="center";ctx.fillText("E",ex,ey+3);ctx.textAlign="left";
  ctx.fillStyle="#93a9c1";ctx.font="9px DM Mono";ctx.fillText("EVE / OBSERVER",ex-40,ey-16);
  // terminals
  for(const [x,label] of [[xA,"A"],[xB,"B"]]){
    ctx.fillStyle="#14283b";ctx.strokeStyle="#62dce8";ctx.lineWidth=1.3;ctx.beginPath();ctx.roundRect(x-10,mid-19,20,38,5);ctx.fill();ctx.stroke();
    ctx.fillStyle="#e7faff";ctx.font="bold 10px DM Mono";ctx.textAlign="center";ctx.fillText(label,x,mid+4);ctx.textAlign="left";
  }
  ctx.fillStyle="#8da5bd";ctx.font="9px DM Mono";ctx.fillText(c.distanceM+" M LINK",w/2-30,h-19);
  $("scene-phase").textContent=state.running?"PROPAGATING":"READY";
}
function drawHistory() {
  resizeCanvas(historyCanvas,hctx);const w=historyCanvas.clientWidth,h=historyCanvas.clientHeight;
  hctx.clearRect(0,0,w,h);hctx.strokeStyle="#24364c";hctx.lineWidth=1;
  for(let i=1;i<4;i++){const y=h*i/4;hctx.beginPath();hctx.moveTo(0,y);hctx.lineTo(w,y);hctx.stroke();}
  const values=state.history;if(values.length<2)return;
  hctx.beginPath();values.forEach((v,i)=>{const x=i/(Math.max(1,values.length-1))*w,y=h-(Math.min(1.2,v)/1.2)*(h-8)-4;i?hctx.lineTo(x,y):hctx.moveTo(x,y);});
  hctx.strokeStyle="#65e5ed";hctx.lineWidth=2;hctx.stroke();
}
function tick(now) {
  if(!state.running)return;
  if(now-lastTime>100){sample();lastTime=now;}
  state.frame++;drawScene(now);raf=requestAnimationFrame(tick);
}
function start() {if(state.running){state.running=false;cancelAnimationFrame(raf);$("run-btn").textContent="▶ Resume simulation";$("run-status").textContent="SIMULATION PAUSED";log("Simulation paused.");return;}
  state.running=true;$("run-btn").textContent="Ⅱ Pause simulation";$("run-status").textContent="SIMULATION RUNNING";log("Simulation started with deterministic seed 0xA17A5.","good");raf=requestAnimationFrame(tick);}
function step(){if(state.running)return;sample();state.frame++;drawScene();log("Advanced one measurement sample.");}
function reset(){state.running=false;cancelAnimationFrame(raf);state.frame=0;state.history=[];state.current=null;state.random=mulberry32(0xA17A5);state.detectionWindow=[];$("run-btn").textContent="▶ Run simulation";$("run-status").textContent="SIMULATION PAUSED";for(const id of controls){const el=$(id);if(el.type==="range"){const defaults={distance:20,turbulence:.25,water:2,wavelength:532,"eve-offset":12,"eve-aperture":25,sensitivity:.65};el.value=defaults[id];}else el.selectedIndex=0;}syncControls();sample();drawScene();log("Defaults restored; reproducible seed reset.");}
function benchmark(){const results=runBenchmark(config(),1200,0xA17A5);const labels={baseline:"Free-space",jacket:"Water jacket",watercore:"Water core"};const html='<table><thead><tr><th>DESIGN</th><th>BOB POWER</th><th>EVE CAPTURE</th><th>BER</th><th>ALERT RATE</th><th>OUTAGE</th></tr></thead><tbody>'+results.map(r=>'<tr><td>'+labels[r.design]+'</td><td>'+(r.meanReceived*100).toFixed(2)+'%</td><td>'+(r.meanEve*100).toFixed(3)+'%</td><td>'+(r.meanBer*100).toFixed(2)+'%</td><td>'+(r.detectionRate*100).toFixed(1)+'%</td><td>'+(r.outageRate*100).toFixed(1)+'%</td></tr>').join("")+'</tbody></table><p class="micro-note">1,200 simulated samples per design; same high-level channel settings, deterministic per-design seeds. Not measured hardware performance or a secrecy proof.</p>';
  $("benchmark-results").innerHTML=html;$("benchmark-results").classList.remove("hidden");log("Completed 3-design benchmark: 3,600 simulated samples.","good");}
function exportCsv(){const r=runBenchmark(config(),1200,0xA17A5);const header="design,samples,mean_received_power,mean_eve_capture,mean_ber,detection_rate,outage_rate";const rows=r.map(x=>[x.design,x.samples,x.meanReceived,x.meanEve,x.meanBer,x.detectionRate,x.outageRate].join(","));const blob=new Blob([[header,...rows].join("\n")],{type:"text/csv"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="airshield-benchmark.csv";a.click();URL.revokeObjectURL(a.href);log("Exported benchmark results as CSV.","good");}
for(const id of controls){$(id).addEventListener("input",()=>{syncControls();sample();drawScene();});$(id).addEventListener("change",()=>{syncControls();sample();drawScene();});}
$("run-btn").addEventListener("click",start);$("step-btn").addEventListener("click",step);$("reset-btn").addEventListener("click",reset);$("benchmark-btn").addEventListener("click",benchmark);$("clear-log").addEventListener("click",()=>{$("event-log").replaceChildren();}); 
const exportBtn=document.createElement("button");exportBtn.className="secondary-btn small-btn";exportBtn.textContent="Export CSV";exportBtn.addEventListener("click",exportCsv);$("benchmark-btn").after(exportBtn);
window.addEventListener("resize",()=>{drawScene();drawHistory();});
syncControls();sample();drawScene();log("Physics checks: critical angle "+validatePhysics().criticalAngle.toFixed(2)+"°, normal air-water reflectance "+(validatePhysics().normalReflectance*100).toFixed(2)+"%.","good");

import { runKeyLab } from "./keylab.js";
const keyButton=document.getElementById("key-run");
keyButton.addEventListener("click",async()=>{
  keyButton.disabled=true;keyButton.textContent="Running protocol…";
  try{
    const result=await runKeyLab({samples:Number(document.getElementById("key-samples").value),eveDistanceCm:Number(document.getElementById("key-eve-distance").value),noise:Number(document.getElementById("key-noise").value)});
    const pct=(v)=>(v*100).toFixed(1)+"%";
    document.getElementById("key-ab").textContent=result.aliceBobCorrelation.toFixed(3);
    document.getElementById("key-eve").textContent=result.eveCorrelation.toFixed(3);
    document.getElementById("key-qber").textContent=pct(result.qber);
    document.getElementById("key-bits").textContent=result.estimatedRemainingBits.toLocaleString();
    document.getElementById("key-hmac").textContent=result.transcriptAuthenticated?"VERIFIED":"FAILED";
    document.getElementById("key-aes").textContent=result.aesGcmRoundTrip?"PASS":"FAILED";
    document.getElementById("key-eve-bits").textContent=pct(result.eveBitAgreement);
    document.getElementById("key-leak").textContent=result.reconciliationLeak+" bits (modelled)";
    document.getElementById("key-fingerprint").textContent=result.derivedKeyFingerprint;
    document.getElementById("key-warning").textContent=result.warning;
    log("Key-generation experiment completed: QBER "+pct(result.qber)+", estimated remaining bits "+result.estimatedRemainingBits+".","good");
  }catch(error){document.getElementById("key-warning").textContent="Experiment failed: "+error.message;log("Key-generation experiment failed: "+error.message,"alert");}
  finally{keyButton.disabled=false;keyButton.textContent="Run key-generation experiment";}
});
