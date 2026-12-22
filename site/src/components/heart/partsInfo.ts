// Plain-language notes for each part of the BodyParts3D heart (general anatomy; checked against standard texts).
export const GROUPS = [
  { key: "chamber", label: "Chambers", color: "#b9473f" },
  { key: "septum", label: "Septum", color: "#9b3532" },
  { key: "valve", label: "Valves", color: "#efe0b8" },
  { key: "vessel", label: "Great vessels", color: "#c63a32" },
  { key: "coronary", label: "Coronary arteries", color: "#e3262f" },
  { key: "vein", label: "Cardiac veins", color: "#3f62b5" },
] as const;
export type GroupKey = (typeof GROUPS)[number]["key"];

/** Blue for vessels that carry blood low in oxygen, red for those that carry oxygenated blood. */
export const BLUE_VESSELS = ["Pulmonary trunk", "Superior vena cava", "Inferior vena cava"];

export const INFO: Record<string, string> = {
  "Right atrium": "Collects blood returning from the body through the venae cavae, and from the heart muscle itself through the coronary sinus. The sinus node, the heart's pacemaker, sits in its wall.",
  "Left atrium": "Receives oxygenated blood from the lungs through four pulmonary veins and passes it to the left ventricle through the mitral valve.",
  "Right ventricle": "A thin crescent wrapped around the left ventricle. It pumps blood into the lungs at low pressure.",
  "Left ventricle": "The thick-walled main pump. It drives blood into the aorta at full body pressure.",
  "Interventricular septum": "The wall shared by the two ventricles. It belongs mostly to the left ventricle's squeeze, and shifts towards the left when the right ventricle is overloaded.",
  "Tricuspid valve": "Three leaflets between the right atrium and right ventricle. It closes when the right ventricle contracts.",
  "Mitral valve": "Two leaflets between the left atrium and left ventricle, held by chordae and papillary muscles.",
  "Aortic valve": "Three cusps at the outlet of the left ventricle. The coronary arteries arise just above it.",
  "Pulmonary valve": "Three cusps at the outlet of the right ventricle, opening into the pulmonary trunk.",
  "Ascending aorta": "The first part of the aorta, carrying the whole output of the left ventricle.",
  "Aortic arch": "Curves over the heart and gives off the arteries to the head and arms.",
  "Pulmonary trunk": "Carries blood low in oxygen from the right ventricle towards both lungs.",
  "Superior vena cava": "Returns blood from the head, neck and arms to the right atrium.",
  "Inferior vena cava": "Returns blood from the abdomen and legs to the right atrium.",
  "Right superior pulmonary vein": "Brings oxygenated blood from the upper right lung to the left atrium.",
  "Right inferior pulmonary vein": "Brings oxygenated blood from the lower right lung to the left atrium.",
  "Left superior pulmonary vein": "Brings oxygenated blood from the upper left lung to the left atrium.",
  "Left inferior pulmonary vein": "Brings oxygenated blood from the lower left lung to the left atrium.",
  "Right coronary artery": "Runs in the groove between the right atrium and right ventricle. It feeds the right ventricle and, in most people, the inferior wall and the AV node. Lesson 1 is about its blockage.",
  "Left coronary artery": "The left main stem and its tree. It divides into the left anterior descending and circumflex arteries.",
  "LAD": "The left anterior descending artery runs down the front groove to the apex. It feeds the front wall and most of the septum.",
  "Circumflex artery": "Runs round the left side in the groove behind the left atrium and feeds the side wall of the left ventricle.",
  "Marginal branch (RCA)": "The acute marginal branch of the right coronary artery, running along the sharp right edge of the heart over the right ventricle.",
  "PDA": "The posterior descending artery runs in the groove under the heart and feeds the inferior part of the septum.",
  "Coronary sinus": "The main vein of the heart muscle. It lies in the groove behind and drains into the right atrium.",
  "Great cardiac vein": "Runs beside the LAD and then the circumflex, draining the front of the heart into the coronary sinus.",
  "Middle cardiac vein": "Runs beside the posterior descending artery and drains into the coronary sinus.",
  "Small cardiac vein": "Runs along the right side and drains into the coronary sinus.",
};
