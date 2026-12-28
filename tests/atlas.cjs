const fs=require('node:fs'),ts=require('typescript'),react=require("react"),assert=require("node:assert/strict")
const {renderToStaticMarkup}=require("react-dom/server")
let configured=false
const nil=()=>null
const mocks={
"@/components/app/PlanEditor":{PlanEditor:nil},
"@/components/app/RepairLinks":{RepairLinks:nil},
"@/components/ui/button":{Button:"button"},
"@/components/ui/popover":{Popover:react.Fragment,PopoverTrigger:({children})=>children,PopoverContent:nil},
"@/components/app/ApiKey":{ApiKey:() => react.createElement("button",null,"Connect AI")},
"@/components/app/Readings":{PermanentStorage:react.createContext(true)},
"@/lib/month-two":require("../src/lib/month-two.ts"),
"@tanstack/react-query":{useQuery:({queryKey})=>({data:queryKey[0]==="atlas-status"?{configured}:{roadmap:{title:"Test plan",plan:{},mode:"exam"},messages:[]}}),useQueryClient:nil,useMutation:()=>({})},
"@tanstack/react-router":{createFileRoute:()=>opts=>({...opts,useParams:()=>({id:"test"})}),useNavigate:nil,Link:"a"},
"@tanstack/react-start":{useServerFn:nil},
"@/components/app/Logo":{Logo:nil},"@/components/app/RoadmapTimeline":{RoadmapTimeline:nil},
"@/components/app/roadmap-progress":{progressStats:()=>({done:1,total:3,pct:33})},
"react-markdown":{default:nil}
}
function load(file){
const code=ts.transpileModule(fs.readFileSync("src/"+file+".tsx","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText
const out={}
new Function("exports","require",code)(out,id=>mocks[id]??(["react","react/jsx-runtime","framer-motion","lucide-react"].includes(id)?require(id):{}))
return out
}
mocks["@/components/app/PlanOverview"]=load("components/app/PlanOverview")
mocks["@/components/app/AtlasChat"]=load("components/app/AtlasChat")
const page=load("routes/_authenticated/roadmap.$id").Route.component
globalThis.location={hash:"#atlas"}
globalThis.window={location,localStorage:{getItem:nil},addEventListener:nil,removeEventListener:nil}
for(const width of [375,1366]){
globalThis.innerWidth=width
for(configured of [false,true]){
const html=renderToStaticMarkup(react.createElement(page))
assert.match(html,/aria-label="Open Atlas tutor"/)
assert.match(html,/Plan overview/)
assert.match(html,/1 of 3 topics/)
assert.match(html,/aria-label="Close Atlas"/)
assert.match(html,/aria-label="Send message"/)
assert.doesNotMatch(html,/Online|API_KEY|provider keys/)
assert.match(html,configured?/AI enabled/:/Try a self-check/)
assert.match(html,width<1024?/rounded-t-3xl/:/max-w-6xl/)
}}
globalThis.location.hash=""
globalThis.innerWidth=1366
const docked=renderToStaticMarkup(react.createElement(page))
assert.match(docked,/role="separator"/)
assert.match(docked,/aria-orientation="vertical"/)
assert.match(docked,/aria-controls="atlas-dock"/)
assert.match(docked,/aria-valuenow="400"/)
assert.match(docked,/tabindex="0"/)
console.log("Atlas compact and desktop render checks passed")
