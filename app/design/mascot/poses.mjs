// Draws the still pictures of Goricheco (assets/mascot/poses) from the same model as the living one.
// cp ../../src/components/goricheco/modello.js modello.mjs && node poses.mjs, then poses.py (needs playwright and Pillow).
import {poseAt,svgFrame,VIEWBOX} from './modello.mjs'; import fs from 'fs';
const D={yaw:0,tilt:0,tail:.52,expression:'smile',gaze:[0,0],feet:null};
const P={home:{},welcome:{yaw:.12,expression:'joy',tail:.42},daily:{yaw:-.28,tilt:-3,expression:'curious',tail:.35,gaze:[-.24,.02]},training:{yaw:.24,tilt:2,expression:'focused',tail:.28,gaze:[-.18,.12]},victory:{yaw:.08,tilt:4,expression:'joy',tail:.65},steady:{yaw:-.18,tilt:1,expression:'curious',tail:.35,gaze:[.1,.05]},defeat:{yaw:-.22,tilt:-6,expression:'sleepy',tail:.08,gaze:[0,-.25]}};
for(const [k,p] of Object.entries(P)){const s={...D,...p};const m=Object.fromEntries(['smile','curious','sleepy','focused','surprised','joy'].map(n=>[n,Number(n===s.expression)]));
 fs.writeFileSync(k+'.html','<body style="margin:0;background:transparent"><div id=a style="width:556px;height:524px">'+svgFrame(poseAt(0,{section:s,expressionMix:m,reducedMotion:true}),k)+'</div>');}
