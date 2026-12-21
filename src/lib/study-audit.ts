export function searchTerms(course:string,title:string){
const seen=new Set<string>()
return (course+" "+title.split(" + ")[0]).split(/[\s·,()]+/).filter(word=>{
const key=word.toLowerCase()
if(!key||seen.has(key)||/^[—–-]$/.test(key))return false
seen.add(key);return true
}).join(" ")
}
export function projectWork(skill:string,goal:string,week:number,day:number,theme:string){
const robotics=/robot|rover|line.follow/i.test(skill+" "+goal)
const tasks=robotics?(week===1?[
"Sketch a simulated robot with a distance sensor. Define the inputs and expected movement.",
"Write a function that returns stop below 20 cm and forward otherwise. Run it with 10, 20 and 30.",
"Rebuild the function from memory. Explain the boundary case at 20 cm.",
"Loop through [40, 25, 12, 8, 30] and print each simulated movement decision.",
"Add a turn command for a blocked path and log the simulated robot’s position.",
"Test zero, negative and missing readings. Have the simulator stop for invalid input.",
"Demonstrate a route with two obstacles. Save the movement trace and explain each turn."
]:[
"Define a new simulated course with three obstacles. Predict its movement trace.",
"Represent the route as coordinates and implement one step of movement.",
"Draw the control loop from memory and explain how sensor input changes direction.",
"Add noise to simulated readings and compare the trace with last week’s version.",
"Combine the controller and route into a repeatable simulation.",
"Write checks for collisions, invalid readings and reaching the destination.",
"Record a demo and summarise the remaining differences from your project goal."
]):[
"Define one deliverable and write three acceptance checks for it.",
"Create the smallest example using "+theme+". Record one input and the expected result.",
"Recreate yesterday’s example from memory and compare both outputs.",
"Change one constraint on your example and record what breaks.",
"Integrate the example into your deliverable and document the steps.",
"Run your three checks and correct the first failure.",
"Demonstrate your deliverable and list one improvement for next time."
]
return "Week "+week+" · "+goal.slice(0,160)+" — "+tasks[day]
}
export function readiness(done:number,total:number,minutes:number,days:number){
if(total<1||done<Math.min(2,total)||minutes<15)return null
return Math.min(100,Math.round(80*done/total+Math.min(10,minutes/30)+Math.min(10,days)))
}
export function examDay(days:number,now=new Date()){
now=new Date(now);now.setDate(now.getDate()+days)
return [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-")
}
