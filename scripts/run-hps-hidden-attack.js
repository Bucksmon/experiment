import { generateHpsInstance } from "../src/hps.js";
import { runHiddenHpsExhaustiveAttack } from "../src/hps-hidden-attack.js";

const [nArg="2",mArg="1",qArg="4",trainArg="20000",evalArg="5000",limitArg="100000",seedArg="20261205"] = process.argv.slice(2);
const n=Number(nArg),m=Number(mArg),q=Number(qArg),trainingCopies=Number(trainArg),evaluationCopies=Number(evalArg),maxCandidates=Number(limitArg),seed=Number(seedArg);
const instance=generateHpsInstance({n,m,q,seed});
console.log(JSON.stringify(runHiddenHpsExhaustiveAttack(instance,{trainingCopies,evaluationCopies,maxCandidates,seed:seed+1}),null,2));
