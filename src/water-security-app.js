import { runWaterComparison, runThicknessSweep, simulateWaterSecurity } from "./water-security.js";
const $ = id => document.getElementById(id);
const defaults = { thickness:2, incidence:0, spread:0, absorption:0.05, scattering:0.1, leak:2, end:1, offset:4, aperture:10, noise:0.06, bits:12000 };
function config() {
  return {
    thicknessMm:+$("thickness").value,
    absorptionM1:+$("absorption").value,
    scatteringM1:+$("scattering").value,
    incidentAngleDeg:+$("incidence").value,
    incidentAngleSpreadDeg:+$("spread").value,
    sideLeakageFraction:+$("leak").value/100,
    endAccessFraction:+$("end").value/100,
    eveOffsetM:+$("offset").value/100,
    eveApertureMm:+$("aperture").value,
    noiseStd:+$("noise").value,
    bits:+$("bits").value,
    photonPackets:5000,
    seed:20261205
  };
}
function sync() {
  const formats = {
    thickness:v=>v.toFixed(1)+" mm", absorption:v=>v.toFixed(2)+" m⁻¹",
    scattering:v=>v.toFixed(1)+" m⁻¹", incidence:v=>v.toFixed(0)+"°", spread:v=>v.toFixed(0)+"°", leak:v=>v.toFixed(1)+"%",
    end:v=>v.toFixed(1)+"%", offset:v=>v.toFixed(1)+" cm",
    aperture:v=>v.toFixed(0)+" mm", noise:v=>v.toFixed(2)
  };
  for (const [id,format] of Object.entries(formats)) $(id+"-out").textContent=format(+$ (id).value);
}
function pct(v){return (v*100).toFixed(3)+"%";}
function renderRows(results) {
  $("comparison").innerHTML=results.map(r=>"<tr><td>"+({baseline:"Free-space",jacket:"Air core + water jacket",watercore:"Water core + air cladding"}[r.design])+"</td><td>"+pct(r.bobPowerFraction)+"</td><td>"+pct(r.evePowerFraction)+"</td><td>"+pct(r.bobBer)+"</td><td>"+pct(r.eveBer)+"</td></tr>").join("");
}
function drawChart(results) {
  const canvas=$("chart"),ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);ctx.strokeStyle="#26374d";ctx.fillStyle="#91a4bc";ctx.font="12px monospace";
  if(!results.length)return;
  const max=Math.max(...results.map(r=>r.evePowerFraction),0.0001);
  for(let i=0;i<5;i++){const y=15+i*(h-35)/4;ctx.beginPath();ctx.moveTo(50,y);ctx.lineTo(w-15,y);ctx.stroke();ctx.fillText((max*(1-i/4)*100).toFixed(3)+"%",4,y+4);}
  ctx.strokeStyle="#68e4ed";ctx.lineWidth=2;ctx.beginPath();
  results.forEach((r,i)=>{const x=55+i*(w-90)/Math.max(1,results.length-1),y=h-20-(r.evePowerFraction/max)*(h-45);i?ctx.lineTo(x,y):ctx.moveTo(x,y);ctx.fillStyle="#68e4ed";ctx.fillRect(x-3,y-3,6,6);});
  ctx.stroke();ctx.fillStyle="#91a4bc";ctx.fillText("Jacket thickness increases →",w-230,h-5);
}
function renderMetrics(result) {
  $("bob-power").textContent=pct(result.bobPowerFraction);
  $("eve-power").textContent=pct(result.evePowerFraction);
  $("bob-ber").textContent=pct(result.bobBer);
  $("eve-ber").textContent=pct(result.eveBer);
}
function run() {
  const c=config(), result=simulateWaterSecurity({...c,design:"jacket"});
  renderMetrics(result);
  $("interpretation").textContent="Bob decodes with "+pct(result.bobBer)+" bit error; Eve decodes with "+pct(result.eveBer)+". The water layer's calculated ballistic transmission is "+pct(result.water.ballistic)+". The jacket does not attenuate the axial air-core beam in this model; it only affects the assumed side-leakage path. Exposed-end access bypasses it.";
  $("assumptions").textContent="Analytical Beer–Lambert ballistic transmission: "+result.water.ballistic.toFixed(6)+". Monte Carlo outer transmission: "+pct(result.transport.outerTransmittedFraction)+" ± "+(1.96*result.transport.outerTransmissionStandardError*100).toFixed(3)+" percentage points (approx. 95% interval). Eve angular capture: "+pct(result.transport.eveCapturedFraction)+" ± "+(1.96*result.transport.captureStandardError*100).toFixed(3)+" percentage points. Entry reflection: "+pct(result.transport.entryReflectedFraction)+". Return through inner boundary: "+pct(result.transport.returnedToCoreFraction)+". Absorbed: "+pct(result.transport.absorbedFraction)+". Safety-cap truncation: "+pct(result.transport.truncatedFraction)+". Mean scattering events: "+result.transport.meanScatterEvents.toFixed(3)+". Planar slab approximation, not a cylindrical wave solver."
  return result;
}
function compare() {
  const results=runWaterComparison({...config(),photonPackets:2500});
  renderRows(results);
  renderMetrics(results[1]);
  $("interpretation").textContent="Geometry comparison completed with 2,500 photon packets per design. Compare Bob and Eve estimates; these are model outputs, not measurements.";
}
function sweep() {
  const c=config();
  const results=runThicknessSweep({...c,photonPackets:2500},[0.2,0.5,1,2,5,10,15,20]);
  drawChart(results);
  renderRows(results);
  $("interpretation").textContent="Thickness sweep completed. Compare Eve's power across the rows. With clear-water coefficients and millimetre-scale thickness, Beer–Lambert attenuation is expected to be very small. A larger effect under highly turbid settings must be weighed against scattering and practical reliability.";
}
for(const id of Object.keys(defaults)) $(id).addEventListener("input",()=>{sync();});
$("run").addEventListener("click",()=>{try{const result=run();renderRows([result]);drawChart(runThicknessSweep({...config(),photonPackets:1500}));}catch(error){$("interpretation").textContent="Simulation error: "+error.message;}});
$("sweep").addEventListener("click",sweep);
$("compare").addEventListener("click",compare);
for(const [id,value] of Object.entries(defaults)) $(id).value=value;
sync();
try {
  const initialResult=run();
  renderRows([initialResult]);
  drawChart(runThicknessSweep({...config(),photonPackets:1000}));
} catch (error) {
  $("interpretation").textContent="The experiment could not start: "+error.message;
  $("assumptions").textContent="Check the browser console for technical details.";
}
