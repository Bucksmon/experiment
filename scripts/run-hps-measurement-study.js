import { generateHpsInstance } from "../src/hps.js";
import { runHiddenHpsExhaustiveAttack } from "../src/hps-hidden-attack.js";

const [nArg="3",mArg="2",qArg="4",copiesArg="5000",limitArg="1000",seedArg="20261205"] = process.argv.slice(2);
const n=Number(nArg),m=Number(mArg),q=Number(qArg),copies=Number(copiesArg),maxCandidates=Number(limitArg),seed=Number(seedArg);
const instance=generateHpsInstance({n,m,q,seed});
const strategies=["x-only","y-only","z-only","xy-balanced","random-local-pauli"];
const results=strategies.map((strategy,index)=>runHiddenHpsExhaustiveAttack(instance,{
  trainingCopies:copies,
  evaluationCopies:copies,
  maxCandidates,
  seed:(seed+index*104729)>>>0,
  strategy
}));
console.log(JSON.stringify({
  experiment:"HPS hidden-architecture product-Pauli measurement comparison",
  instance:{n,m,q,seed},
  measurementCopiesPerStrategy:2*copies,
  maxCandidates,
  results,
  interpretation:"Compare strategies only at matched quantum-copy budgets and report incomplete searches. X, Y, Z and random-local-Pauli use different measurement POVMs. XY-balanced splits copies equally between all-X and all-Y product bases. Random-local-Pauli chooses an independent X/Y/Z basis per qubit and copy. Z-only is a negative control: computational-basis probabilities are uniform for HPS. This is a classical state-vector simulation, not hardware."
},null,2));
