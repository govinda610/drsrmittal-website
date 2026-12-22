// "Explain it to me": a narrated walk through right ventricular infarction on the 3D heart.
// Each step: what is said (also shown as a caption), where the camera goes, what the pointer points at,
// and what happens to the heart. Wording follows Lesson 1; the order of events follows rviTimeline.ts.
export type View = "front" | "right" | "below";
export type TourStep = {
  say: string; view?: View; point?: string;                     // point: a label key (RV, RA, LV, Ao, PT, LAA, apex) or "O"
  act?: "healthy" | "block" | "reopen"; minutes?: number;         // set the clock (minutes after block / after reopening)
  slice?: number | false;                                         // slice height (heart units), or false to remove the cut
};

export const TOUR_RVI: TourStep[] = [
  { act: "healthy", slice: false, view: "front", point: "RV", say: "This is the heart, seen from the front. The right ventricle lies in front, a thin crescent wrapped around the thick left ventricle." },
  { view: "front", point: "LV", say: "The left ventricle is the main pump. Its wall is about three times thicker than the right ventricle's." },
  { view: "right", point: "RA", say: "Turn the heart. The right coronary artery, in red, runs in the groove between the right atrium and the right ventricle, and gives branches to the right ventricle." },
  { view: "front", act: "block", minutes: 0, point: "O", say: "Now the artery closes here, at the point marked O, before its right ventricular branches." },
  { minutes: 4, point: "RV", say: "Within minutes the right ventricular wall darkens and stops contracting, while the rest of the heart keeps beating." },
  { minutes: 12, say: "On the electrocardiogram, the ST segment rises in lead three more than in lead two, and in the right-sided lead V4R." },
  { minutes: 90, point: "RV", say: "The stiff right ventricle dilates inside the pericardium. Less blood reaches the left side, so the blood pressure falls, the neck veins rise, and the lungs stay clear." },
  { slice: -0.15, say: "Cut across the ventricles and look from below. The thin right ventricular wall and the inferior wall are infarcted, and the septum is pushed into the left ventricle." },
  { slice: false, view: "front", act: "reopen", minutes: 0, say: "Now the artery is opened. As flow returns, a reflex may briefly slow the pulse and drop the pressure." },
  { minutes: 3 * 1440, point: "RV", say: "Over days, the stunned right ventricle starts to move again and shrinks back. It usually recovers almost fully." },
  { minutes: 14 * 1440, say: "Remember: record V4R as soon as the patient arrives. Its ST elevation fades within hours, gone by ten hours in half of patients." },
];

/** Camera positions for each view (the CameraRig flies there). Patient's right is the viewer's left (−x). */
export const VIEWS: Record<View, [number, number, number]> = { front: [0, 0.2, 6.4], right: [-5.9, 0.7, 2.6], below: [0.4, -5.2, 3.2] };

/** Inverse of minutesAt (rviTimeline): scrubber position for a given number of minutes. */
export const uFor = (minutes: number, total: number) => Math.log(1 + (minutes * (Math.exp(6) - 1)) / total) / 6;
