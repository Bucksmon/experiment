import { generateHpsInstance } from "../src/hps.js";
import { runPublicHpsAngleRecovery } from "../src/hps-public-attack.js";

const [nArg="8", mArg="4", qArg="16", copiesArg="5000", repeatsArg="30"] = process.argv.slice(2);
const n=Number(nArg), m=Number(mArg), q=Number(qArg), copiesPerBasis=Number(copiesArg), repeats=Number(repeatsArg);
if (![n,m,q,copiesPerBasis,repeats].every(Number.isSafeInteger) || n<2 || m<1 || m>n || q<2 || copiesPerBasis<2 || repeats<1) {
  throw new RangeError("Usage: node scripts/run-hps-noise-study.js [n m q copiesPerBasis repeats]");
}
const rates=[0,0.01,0.025,0.05,0.075,0.10,0.15,0.20];
const rows=[];
for (const scenario of [{name:"balanced",x:r=>r,y:r=>r},{name:"Y-basis double",x:r=>r,y:r=>Math.min(0.5,2*r)}]) {
for (const rate of rates) {
  const records=[];
  for (let r=0;r<repeats;r++) {
    let instance, seed=20261205+r;
    for (let attempt=0;attempt<100;attempt++) {
      instance=generateHpsInstance({n,m,q,seed:seed+attempt*repeats});
      try { runPublicHpsAngleRecovery(instance,{copiesPerBasis:2,seed:1}); break; }
      catch (e) { if (!String(e.message).includes("full row rank")) throw e; instance=null; }
    }
    if (!instance) throw new Error("Could not sample a full-row-rank architecture");
    const result=runPublicHpsAngleRecovery(instance,{copiesPerBasis,seed:seed+100000,readoutFlipX:scenario.x(rate),readoutFlipY:scenario.y(rate)});
    records.push(result);
  }
  const meanFidelity=records.reduce((s,x)=>s+x.verifierFidelity,0)/records.length;
  const exactRate=records.filter(x=>x.exactProjectiveMatch).length/records.length;
  const meanAngleError=records.reduce((s,x)=>s+x.meanAngleErrorModuloPi,0)/records.length;
  rows.push({scenario:scenario.name,nominalRate:rate,readoutFlipX:scenario.x(rate),readoutFlipY:scenario.y(rate),repeats,copiesPerBasis,totalCopiesPerRun:2*copiesPerBasis,meanVerifierFidelity:meanFidelity,exactProjectiveRecoveryRate:exactRate,meanAngleErrorModuloPi:meanAngleError});
}
}
console.log(JSON.stringify({study:"HPS public-architecture readout-noise sensitivity",model:"Independent symmetric classical readout bit flips; balanced and basis-imbalanced X/Y flip rates; no state-preparation noise; classical Monte Carlo only",n,m,q,copiesPerBasis,repeats,rows},null,2));
