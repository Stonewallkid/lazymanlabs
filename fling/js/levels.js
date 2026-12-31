// Ten levels in each world. Every goal was set from what a test pilot could really do.
// kind: target (best landing on one island), score (whole card), far (metres), skips, reach (a far island).
// build: a loaner glider the level lends you.
import { MATERIALS } from './sim.js';

export const LEVELS = [
  [
    {"kind":"target","seed":1000,"isl":0,"throws":4,"goal":[25,75,100]},
    {"kind":"score","seed":1011,"throws":6,"goal":[60,140,240]},
    {"kind":"target","seed":1020,"isl":2,"throws":4,"goal":[25,75,100],"build":["gum","paper","foil"]},
    {"kind":"far","seed":1031,"throws":3,"goal":[450,590,720],"build":["foil","feather","rubber"]},
    {"kind":"target","seed":1040,"isl":1,"throws":5,"goal":[25,75,100]},
    {"kind":"skips","seed":1051,"throws":4,"goal":[2,4,6],"build":["rubber","balsa","rubber"]},
    {"kind":"target","seed":1060,"isl":4,"throws":5,"goal":[25,75,100],"build":["gum","foil","balsa"]},
    {"kind":"score","seed":1071,"throws":8,"goal":[100,200,320],"build":["balsa","balsa","feather"]},
    {"kind":"reach","seed":1081,"far":2,"throws":4,"goal":[410,550,680],"build":["foil","feather","can"]},
    {"kind":"score","seed":1091,"throws":8,"goal":[180,300,425]},
  ],
  [
    {"kind":"target","seed":1500,"isl":0,"throws":4,"goal":[25,75,100]},
    {"kind":"score","seed":1511,"throws":6,"goal":[60,140,240]},
    {"kind":"target","seed":1523,"isl":2,"throws":4,"goal":[25,75,100],"build":["gum","foil","feather"]},
    {"kind":"far","seed":1531,"throws":3,"goal":[520,680,820],"build":["can","balsa","can"]},
    {"kind":"target","seed":1541,"isl":1,"throws":5,"goal":[25,75,100]},
    {"kind":"skips","seed":1551,"throws":4,"goal":[2,4,6],"build":["balloon","rubber","balsa"]},
    {"kind":"target","seed":1562,"isl":4,"throws":5,"goal":[25,75,100],"build":["cardboard","can","bubble"]},
    {"kind":"score","seed":1571,"throws":8,"goal":[100,200,320],"build":["gum","bubble","feather"]},
    {"kind":"reach","seed":1581,"far":2,"throws":4,"goal":[410,540,680],"build":["can","feather","can"]},
    {"kind":"score","seed":1591,"throws":8,"goal":[180,300,425]},
  ],
  [
    {"kind":"target","seed":2000,"isl":0,"throws":4,"goal":[25,75,100]},
    {"kind":"score","seed":2011,"throws":6,"goal":[60,140,240]},
    {"kind":"target","seed":2020,"isl":2,"throws":4,"goal":[25,75,100],"build":["bubble","paper","gum"]},
    {"kind":"far","seed":2031,"throws":3,"goal":[550,720,870],"build":["can","paper","can"]},
    {"kind":"target","seed":2040,"isl":1,"throws":5,"goal":[25,75,100]},
    {"kind":"skips","seed":2051,"throws":4,"goal":[3,5,6],"build":["rubber","foil","can"]},
    {"kind":"target","seed":2060,"isl":4,"throws":5,"goal":[25,75,100],"build":["gum","can","carbon"]},
    {"kind":"score","seed":2071,"throws":8,"goal":[100,200,320],"build":["toast","toast","toast"]},
    {"kind":"reach","seed":2081,"far":2,"throws":4,"goal":[410,550,690],"build":["foil","feather","can"]},
    {"kind":"score","seed":2091,"throws":8,"goal":[180,300,425]},
  ],
  [
    {"kind":"target","seed":2500,"isl":0,"throws":4,"goal":[25,75,100]},
    {"kind":"score","seed":2511,"throws":6,"goal":[60,140,240]},
    {"kind":"target","seed":2521,"isl":2,"throws":4,"goal":[25,75,100],"build":["feather","feather","feather"]},
    {"kind":"far","seed":2531,"throws":3,"goal":[520,680,830],"build":["balloon","balloon","can"]},
    {"kind":"target","seed":2540,"isl":1,"throws":5,"goal":[25,75,100]},
    {"kind":"skips","seed":2551,"throws":4,"goal":[2,4,6],"build":["balloon","can","rubber"]},
    {"kind":"target","seed":2560,"isl":4,"throws":5,"goal":[25,75,100],"build":["gum","balsa","carbon"]},
    {"kind":"score","seed":2571,"throws":8,"goal":[100,200,320],"build":["silk","silk","silk"]},
    {"kind":"reach","seed":2581,"far":2,"throws":4,"goal":[410,540,680],"build":["carbon","silk","can"]},
    {"kind":"score","seed":2591,"throws":8,"goal":[180,300,425]},
  ],
  [
    {"kind":"target","seed":3000,"isl":0,"throws":4,"goal":[25,75,100]},
    {"kind":"score","seed":3011,"throws":6,"goal":[60,140,240]},
    {"kind":"target","seed":3020,"isl":2,"throws":4,"goal":[25,75,100],"build":["gum","toast","foil"]},
    {"kind":"far","seed":3031,"throws":3,"goal":[470,610,740],"build":["foil","leaf","can"]},
    {"kind":"target","seed":3040,"isl":1,"throws":5,"goal":[25,75,100]},
    {"kind":"skips","seed":3051,"throws":4,"goal":[3,5,6],"build":["rubber","can","can"]},
    {"kind":"target","seed":3060,"isl":4,"throws":5,"goal":[25,75,100],"build":["carbon","foil","toast"]},
    {"kind":"score","seed":3071,"throws":8,"goal":[100,200,320],"build":["leaf","leaf","leaf"]},
    {"kind":"reach","seed":3081,"far":2,"throws":4,"goal":[410,540,680],"build":["carbon","feather","can"]},
    {"kind":"score","seed":3091,"throws":8,"goal":[180,300,425]},
  ],
  [
    {"kind":"target","seed":3500,"isl":0,"throws":4,"goal":[25,75,100]},
    {"kind":"score","seed":3511,"throws":6,"goal":[60,140,240]},
    {"kind":"target","seed":3520,"isl":2,"throws":4,"goal":[25,75,100],"build":["jelly","jelly","bubble"]},
    {"kind":"far","seed":3531,"throws":3,"goal":[300,400,480],"build":["carbon","paper","feather"]},
    {"kind":"target","seed":3540,"isl":1,"throws":5,"goal":[25,75,100]},
    {"kind":"skips","seed":3551,"throws":4,"goal":[2,4,6],"build":["jelly","rubber","rubber"]},
    {"kind":"target","seed":3561,"isl":4,"throws":5,"goal":[25,75,100],"build":["gum","carbon","bubble"]},
    {"kind":"score","seed":3571,"throws":8,"goal":[100,200,320],"build":["gum","can","silk"]},
    {"kind":"reach","seed":3581,"far":2,"throws":4,"goal":[410,550,690],"build":["foil","feather","can"]},
    {"kind":"score","seed":3591,"throws":8,"goal":[180,300,425]},
  ],
  [
    {"kind":"target","seed":4000,"isl":0,"throws":4,"goal":[25,75,100]},
    {"kind":"score","seed":4011,"throws":6,"goal":[60,140,240]},
    {"kind":"target","seed":4022,"isl":2,"throws":4,"goal":[25,75,100],"build":["cardboard","carbon","carbon"]},
    {"kind":"far","seed":4031,"throws":3,"goal":[550,720,870],"build":["carbon","can","can"]},
    {"kind":"target","seed":4040,"isl":1,"throws":5,"goal":[25,75,100]},
    {"kind":"skips","seed":4051,"throws":4,"goal":[2,4,6],"build":["balloon","carbon","can"]},
    {"kind":"target","seed":4060,"isl":4,"throws":5,"goal":[25,75,100],"build":["gum","carbon","carbon"]},
    {"kind":"score","seed":4071,"throws":8,"goal":[100,200,320],"build":["can","can","can"]},
    {"kind":"reach","seed":4081,"far":2,"throws":4,"goal":[410,550,680],"build":["carbon","carbon","can"]},
    {"kind":"score","seed":4091,"throws":8,"goal":[180,300,425]},
  ],
  [
    {"kind":"target","seed":4500,"isl":0,"throws":4,"goal":[25,75,100]},
    {"kind":"score","seed":4511,"throws":6,"goal":[60,140,240]},
    {"kind":"target","seed":4521,"isl":2,"throws":4,"goal":[25,75,100],"build":["bubble","leaf","silk"]},
    {"kind":"far","seed":4531,"throws":3,"goal":[360,470,570],"build":["foil","silk","silk"]},
    {"kind":"target","seed":4540,"isl":1,"throws":5,"goal":[25,75,100]},
    {"kind":"skips","seed":4551,"throws":4,"goal":[2,4,5],"build":["rubber","carbon","jelly"]},
    {"kind":"target","seed":4560,"isl":4,"throws":5,"goal":[25,75,100],"build":["carbon","carbon","silk"]},
    {"kind":"score","seed":4571,"throws":8,"goal":[100,200,320],"build":["jelly","jelly","jelly"]},
    {"kind":"reach","seed":4581,"far":1,"throws":4,"goal":[320,430,540],"build":["carbon","carbon","carbon"]},
    {"kind":"score","seed":4591,"throws":8,"goal":[180,300,425]},
  ],
];

export const STAR_POINTS = 60; // career points for each new star
export const levelAt = (w, n) => LEVELS[w]?.[n] || null;
export const loaner = L => (L.build ? { nose: L.build[0], wings: L.build[1], tail: L.build[2] } : null);

// Progress towards the goal, as one number: points, metres or skips.
export function levelStars(L, value, landed) {
  if (L.kind === 'reach') return landed ? 3 : value >= L.goal[1] ? 2 : value >= L.goal[0] ? 1 : 0;
  return L.goal.filter(g => value >= g).length;
}
const unit = { score: ' points', far: ' m', skips: ' skips' };
export function levelText(L, course) {
  const n = L.throws, tries = `${n} throws`;
  if (L.kind === 'target') return `Hit ${course.islands[L.isl].name}. ${tries}.`;
  if (L.kind === 'score') return `Score ${L.goal[2]} points. ${tries}.`;
  if (L.kind === 'far') return `Fly ${L.goal[2]} m. ${tries}.`;
  if (L.kind === 'skips') return `Skip ${L.goal[2]} times in one throw. ${tries}.`;
  return `Land on ${course.far[L.far].name}, ${Math.round(course.far[L.far].d)} m out. ${tries}.`;
}
export function starText(L) {
  if (L.kind === 'target') return 'One star for a red ring, two for yellow, three for the red centre.';
  if (L.kind === 'reach') return `One star at ${L.goal[0]} m, two at ${L.goal[1]} m, three for landing on it.`;
  return `Stars at ${L.goal.join(', ')}${unit[L.kind]}.`;
}
export const loanerName = L => L.build.map(m => MATERIALS[m].short || MATERIALS[m].name).join(', ');
