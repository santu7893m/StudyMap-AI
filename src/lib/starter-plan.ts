import {timeSplit} from "./month-two.ts";
import {projectWork} from "./study-audit.ts";
type Input = { hoursPerDay: number } & (
  | {
      mode: "exam";
      subject: string; alreadyStudied?: string; marksDistribution?: string; examType?: string;
      learningStyle?: string;
      syllabus: string;
      daysLeft: number;
    }
  | { mode: "skill"; skill: string; weeks: number; level: string; goal: string }
);
function topics(text: string) {
  return [
    ...new Set(
      text
        .split(/[,;\n•|]+|(?=\b(?:unit|chapter|module)\s+\d+\b)/i)
        .map((s) => s.replace(/\s+/g, " ").trim())
        .filter((s) => s.length > 0 && !/^\d+$/.test(s))
        .flatMap((s) => s.match(/.{1,90}(?:\s+|$)|.{1,90}/g) ?? [])
        .map((s) => s.trim()),
    ),
  ];
}
export function starterPlan(input: Input) {
  const hours = input.hoursPerDay;
  const minutes = Math.round(hours * 60);
  const label = "Starter plan · AI was unavailable.";
  if (input.mode === "exam") {
    const [context, syllabus] = input.syllabus.includes("--- SYLLABUS ---")
      ? input.syllabus.split("--- SYLLABUS ---")
      : ["", input.syllabus];
    const units = topics(syllabus);
    if (!units.length) units.push(input.subject);
    const weak = topics(context.match(/WEAK AREAS: ([^\n]+)/)?.[1] ?? "");
    const count = input.daysLeft;
    if(count<=3){
      const important=topics(context.match(/IMPORTANT TOPICS TO FOCUS:\n([\s\S]*?)(?:STUDENT CONSTRAINTS:|LEARNING STYLE PREFERENCE:|$)/)?.[1]??"")
      const matches=(list:string[],unit:string)=>list.some(s=>s.toLowerCase().includes(unit.toLowerCase())||unit.toLowerCase().includes(s.toLowerCase()))
      const completed=new Set(topics(input.alreadyStudied??"").map(s=>s.toLowerCase()))
      const fresh=units.filter(u=>!completed.has(u.toLowerCase())||matches([...weak,...important],u))
      if(fresh.length) units.splice(0,units.length,...fresh)
      const rank=(u:string)=>Number(matches(important,u))*2+Number(matches(weak,u))
      units.sort((a,b)=>rank(b)-rank(a))
    }
    const studyDays = count <= 3 ? count : Math.ceil(count * 0.75);
    const perDay = Math.max(1, Math.floor(minutes / 20));
    const chunks = Math.min(units.length, studyDays * perDay, 180);
    const groups = Array.from({ length: chunks }, (_, i) =>
      units.slice(
        Math.floor((i * units.length) / chunks),
        Math.floor(((i + 1) * units.length) / chunks),
      ),
    );
    const days = Array.from({ length: count }, (_, i) => {
      const review = i >= studyDays;
      const last = i === count - 1;
      const batch = review
        ? [weak.length && i === studyDays ? weak : [input.subject]]
        : chunks < studyDays
          ? [groups[i % chunks]]
          : groups.slice(
              Math.floor((i * chunks) / studyDays),
              Math.floor(((i + 1) * chunks) / studyDays),
            );
      const action = last
        ? "Timed practice"
        : review
          ? "Revision"
          : i >= chunks
            ? "Recall and apply"
            : "Study";
      const length = Math.floor(minutes / batch.length);
      return {
        day: i + 1,
        label: "Day " + (i + 1) + " · " + action,
        estimatedHours: hours,
        topics: batch.map((group, j) => {
          const time = length + Number(j < minutes % batch.length);
          const practice = Math.round(time * 0.6);
          const split=timeSplit(time)
          const task = count<=3 ? split.recall+" min • Recall "+group[0]+" without notes. "+split.practice+" min • Attempt a timed "+(input.examType||"exam")+" question"+(input.marksDistribution?" using this format ("+input.marksDistribution+")":"")+". "+split.correct+" min • Mark your answer and redo the hardest step." :
            last || review
              ? "Attempt a closed-book practice set for " +
                practice +
                " min. Spend " +
                (time - practice) +
                " min correcting errors and listing gaps."
              : i >= chunks
                ? "Recall the main ideas without notes for " +
                  (time - practice) +
                  " min. Solve problems for " +
                  practice +
                  " min."
                : "Study your " +
                  (input.learningStyle === "video" ? "lecture" : "course") +
                  " material for " +
                  practice +
                  " min. Use " +
                  (time - practice) +
                  " min to answer questions from memory.";
          return {
            title:
              group[0] +
              (group.length > 1
                ? " + " + (group.length - 1) + " related items"
                : ""),
            chapters: [
              count<=3 ? task : task + " Write a definition of "+group[0]+", work through one example and check it against your notes.",
              ...group.slice(1, 12),
              ...(group.length > 12
                ? [
                    "Continue in your syllabus through " +
                      group[group.length - 1],
                  ]
                : []),
            ],
          };
        }),
      };
    });
    return {
      generation: "rules",
      title:
        input.subject +
        " · " +
        count +
        "-day " +
        (count <= 3 ? "rapid revision" : "study plan"),
      summary:
        label +
        " " +
        minutes +
        (" minutes per day. "+(count<=3?"Survival Mode prioritizes matching focus and weak topics. If everything is familiar, use these blocks for practice.":"Topics follow your syllabus order.")+" Use your own course materials."),
      phases: [
        {
          name: count <= 3 ? "Rapid revision" : "Syllabus and practice",
          days: days.slice(0, studyDays),
        },
        ...(count > studyDays
          ? [{ name: "Revision and mock tests", days: days.slice(studyDays) }]
          : []),
      ],
    };
  }
  const [goal, extra = ""] = input.goal.split("--- ADDITIONAL CONTEXT ---");
  const focus = topics(
    extra
      .split("SPECIFIC TOPICS / FOCUS AREAS:")[1]
      ?.split("STUDENT CONSTRAINTS:")[0] ?? "",
  );
  const project =
    extra.match(/TARGET PROJECT \/ OUTCOME: ([^\n]+)/)?.[1] || goal.trim();
  const tracks: Record<string, string[]> = {
    accounting:["Accounting equation","Double-entry bookkeeping","Journal entries","Trial balance","Adjusting entries","Income statement","Balance sheet","Cash flow statement"],
    spanish:["Spanish pronunciation","Greetings in Spanish","Spanish personal pronouns","Ser and estar","Spanish articles","Present tense conjugation","Spanish past tenses","Spanish conversation"],
    astronomy:["Celestial sphere","Orbital mechanics","Solar system","Stellar spectra","Stellar evolution","Galaxies","Dark matter","Cosmology"],
    java:["Java syntax","Control flow","Methods","Classes and objects","Inheritance","Exceptions","Collections","Java streams"],
    economics:["Opportunity cost","Supply and demand","Price elasticity","Market structures","Gross domestic product","Inflation","Monetary policy","International trade"],
    python: [
      "Variables and expressions",
      "Conditions and loops",
      "Lists and dictionaries",
      "Functions and modules",
      "Files and exceptions",
      "Classes and objects",
      "Testing and debugging",
      "Build a small application",
    ],
    "web development": [
      "Semantic HTML",
      "CSS layouts",
      "Responsive design",
      "JavaScript basics",
      "DOM events",
      "Forms and validation",
      "API requests",
      "Deploy a website",
    ],
    "data science": [
      "Data types and sampling",
      "Descriptive statistics",
      "Cleaning data",
      "Exploratory plots",
      "Regression",
      "Classification",
      "Model validation",
      "Present findings",
    ],
    sql: [
      "Select and filter",
      "Sorting and aggregation",
      "Joins",
      "Subqueries",
      "Common table expressions",
      "Window functions",
      "Indexes",
      "Reporting project",
    ],
    javascript: [
      "Values and types",
      "Conditions and loops",
      "Arrays and objects",
      "Functions",
      "DOM events",
      "Promises and async",
      "API requests",
      "Build a small application",
    ],
  };
  if (!focus.length) {
    const track = /robot/i.test(input.skill)?["Sensor inputs and movement","Route simulation and testing"]:tracks[input.skill.toLowerCase().trim()];
    if (Array.isArray(track))
      focus.push(
        ...track.slice(
          input.level === "advanced"
            ? 4
            : input.level === "intermediate"
              ? 2
              : 0,
        ),
      );
  }
  const defaults =
    input.level === "beginner"
      ? [
          "Basic vocabulary and tools",
          "First guided exercise",
          "Independent practice",
        ]
      : ["Skill assessment", "Targeted drills", "Advanced techniques"];
  const tasks = [
    "Define a measurable milestone and try it without help.",
    "Study a worked example and explain each step.",
    "Repeat the example without looking at it.",
    "Change one requirement and adapt your approach.",
    "Apply this week's focus to your project.",
    "Test the result and fix the biggest issue.",
    "Demonstrate your progress and note what to revisit.",
  ];
  return {
    generation: "rules",
    title: input.skill + " · " + input.weeks + "-week plan",
    summary:
      label +
      " " +
      input.level +
      " level · " +
      minutes +
      " minutes per day. Goal: " +
      goal.trim(),
    phases: Array.from({ length: input.weeks }, (_, i) => {
      const stage =
        i === input.weeks - 1
          ? "Project and review"
          : i < input.weeks / 3
            ? defaults[0]
            : i < (input.weeks * 2) / 3
              ? defaults[1]
              : defaults[2];
      const theme = focus.length
        ? input.weeks < focus.length
          ? focus
              .slice(
                Math.floor((i * focus.length) / input.weeks),
                Math.floor(((i + 1) * focus.length) / input.weeks),
              )
              .join(" · ")
              .slice(0, 220)
          : focus[i % focus.length]
        : stage;
      const subset=focus.slice(Math.floor(i*focus.length/input.weeks),Math.floor((i+1)*focus.length/input.weeks))
      return {
        name: "Week " + (i + 1) + " · " + theme,
        days: tasks.map((task, j) => ({
          day: i * 7 + j + 1,
          label: "Day " + (i * 7 + j + 1),
          estimatedHours: hours,
          topics: [
            {
              title:
                input.skill +
                " · " +
                (subset.length>1?subset[j%subset.length]:theme) +
                " · " +
                [
                  "Set a target",
                  "Study",
                  "Recall",
                  "Experiment",
                  "Build",
                  "Test",
                  "Review",
                ][j],
              chapters: [
                projectWork(input.skill,project,i+1,j,subset.length>1?subset[j%subset.length]:theme),
                ...(j === 4 ? [project] : []),
                "Work for " +
                  Math.round(minutes * 0.8) +
                  " min, then spend " +
                  (minutes - Math.round(minutes * 0.8)) +
                  " min reviewing.",
              ],
            },
          ],
        })),
      };
    }),
  };
}
