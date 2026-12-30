import { Plugin } from '@opencode/plugin'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'

const actions = ['research-hardware','refresh-hardware','audit-showcase','check-gpu-mount','compare-gpu-mounts','capture-showcase']
const root = fileURLToPath(new URL('../../../',import.meta.url))
export default Plugin.define({
  id: 'poyraz-hardware-lab',
  setup(ctx) {
    ctx.tool.transform(editor => editor.add({
      name: 'poyraz_lab',
      description: 'Only on explicit user request: run a local Poyraz Hardware Lab operation. No network, publishing or automatic updates.',
      options: {codemode:true},
      input: {type:'object',properties:{action:{type:'string',enum:actions},argument:{type:'string',maxLength:96}},required:['action'],additionalProperties:false},
      execute: async (input, context) => {
        const {action,argument} = input as {action:string,argument?:string}
        if(!actions.includes(action)) throw new Error('Unknown lab action')
        const {stdout}=await promisify(execFile)('node',['tools/lab.mjs',action,...(argument?[argument]:[])],
          {cwd:root,timeout:480000,signal:context.signal,windowsHide:true})
        return {content:stdout}
      }
    }))
  }
})
