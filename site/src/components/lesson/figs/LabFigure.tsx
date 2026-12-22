// Fig. 3: the 3D heart territory lab inside the lesson, with its labelled cut-face panel beside it.
import HeartLab from "../../p1/HeartLab";
export default function LabFigure() {
  return (
    <div className="lf-lab">
      <div className="lf-lab-box"><HeartLab /></div>
      <div id="slice-panel" className="lf-lab-side" />
    </div>
  );
}
