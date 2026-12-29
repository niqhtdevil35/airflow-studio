import demo from '../../O11D_RTX4090.json' with {type:'json'};
import {caseInput} from './case-input.js';
import {settings} from './twin-settings.js';
import {writeFileSync} from 'node:fs';
writeFileSync('../validation/case6.json',JSON.stringify(caseInput({...demo.studio,twin:{...settings}}),null,2));
