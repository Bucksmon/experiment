import { generateHpsInstance } from "../src/hps.js";
import { runHiddenHpsExhaustiveAttack } from "../src/hps-hidden-attack.js";

const [nArg="3",mArg="2",qArg="4",copiesArg="5000",limitArg="1000",seedArg="20261205",trialsArg="20"] = process.argv.slice(2);
const n=Number(nArg),m=Number(mArg),q=Number(qArg),copies=Number(copiesArg),maxCandidates=Number(limitArg),seed=Number(seedArg),trials=Number(trialsArg);
if(!Number.isSafeInteger(trials)||trials<1||trials>1000)throw new RangeError("trials must be an integer in [1,1000]");
const strategies=["x-only","y-only","z-only","xy-balanced","random-local-pauli"];
const all=[];
for(let trial=0;trial<trials;trial++){
 const instanceSeed=(seed+trial*100003)>>>0;
 const instance=generateHpsInstance({n,m,q,seed:instanceSeed});
 for(let index=0;index<strategies.length;index++){
  const strategy=strategies[index];
  const attackSeed=(seed+trial*100003+index*104729+1)>>>0;
  all.push({trial,instanceSeed,...runHiddenHpsExhaustiveAttack(instance,{
    trainingCopies:copies,evaluationCopies:copies,maxCandidates,seed:attackSeed,strategy
  })});
 }
}
function mean(values){return values.reduce((a,b)=>a+b,0)/values.length;}
function wilson(successes,total,z=1.96){
 const p=successes/total,den=1+z*z/total;
 const center=(p+z*z/(2*total))/den;
 const margin=z*Math.sqrt((p*(1-p)+z*z/(4*total))/total)/den;
 return {lower:Math.max(0,center-margin),upper:Math.min(1,center+margin)};
}
const summaries=strategies.map(strategy=>{
 const rows=all.filter(row=>row.measurementStrategy===strategy);
 const projective=rows.filter(row=>row.projectiveStateMatch).length;
 const parameter=rows.filter(row=>row.canonicalParameterMatch).length;
 return {
  strategy,trials:rows.length,
  projectiveRecoveryRate:projective/rows.length,
  projectiveRecoveryWilson95: wilson(projective,rows.length),
  canonicalParameterRecoveryRate:parameter/rows.length,
  meanHeldOutAverageNegativeLogLikelihood:mean(rows.map(row=>row.heldOutAverageNegativeLogLikelihood)),
  meanClassicalRuntimeMilliseconds:mean(rows.map(row=>row.elapsedMilliseconds)),
  meanDistinctTrainingSettings:mean(rows.map(row=>row.trainingDistinctSettings)),
  allSearchesComplete:rows.every(row=>row.searchComplete),
  meanCandidatesTested:mean(rows.map(row=>row.candidatesTested))
 };
});
console.log(JSON.stringify({
 experiment:"HPS hidden-architecture product-Pauli measurement comparison",
 design:{n,m,q,copiesPerTrainingSet:copies,copiesPerHeldOutSet:copies,totalCopiesPerStrategyPerTrial:2*copies,maxCandidates,seed,trials,strategies},
 summaries,trialResults:all,
 caveats:[
  "Wilson intervals quantify variation across generated instances and seeds in this finite simulation; they are not cryptographic security bounds.",
  "Each strategy gets matched quantum-copy counts, but classical runtime and number of distinct basis settings can differ.",
  "Search is exhaustive only if all canonical hypotheses are visited; truncated searches are flagged.",
  "The learner sees only sampled basis labels and outcomes. State-vector simulation generates data and computes post-selection verifier fidelity.",
  "All measurements are product Pauli measurements on independent copies; no collective measurement or quantum hardware is implemented."
 ]
},null,2));
