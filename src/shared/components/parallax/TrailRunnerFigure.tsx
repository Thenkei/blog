/**
 * The Trail theme's runner, shared by the home hero and the article reading
 * progress: a small stroke figure in the warm light of the trail, about 33
 * units tall, drawn facing right with its feet on the origin.
 *
 * Two poses of one stride: the flight (`a`, the Alpenglow comp's figure,
 * back foot kicked up) and the full stride (`b`, both feet reaching for the
 * ground). Either one reads as running when the scroll stops on it. The
 * parent `<g>` carries `data-stride="a" | "b"`; scene-trail.css shows the
 * matching pose by its opacity, so switching poses changes nothing but an
 * opacity.
 */

/** Torso, legs and arms of the flight: the front knee lifted, the back foot kicked up. */
const FLIGHT_POSE =
  "M2.4 -24.6L-1.8 -13.8" +
  "M-1.8 -13.8L5.6 -9.4L3.4 -1" +
  "M-1.8 -13.8L-6.4 -6.6L-13 -4.4" +
  "M1.6 -23.4L7 -18.4L11.4 -20.6" +
  "M1.4 -23.4L-4.6 -20.4L-7.4 -15.6";

/** The full stride: the front leg reaching forward, the back leg pushing off. */
const STRIDE_POSE =
  "M2.4 -24.6L-1.8 -13.8" +
  "M-1.8 -13.8L3.6 -8L8.8 -2.6" +
  "M-1.8 -13.8L-5 -7.4L-10.6 -3.4" +
  "M1.6 -23.4L5.6 -19.6L9.2 -21.4" +
  "M1.4 -23.4L-3.6 -20.8L-6.4 -17.2";

export function TrailRunnerFigure() {
  return (
    <>
      <path className="mountain-runner-pose mountain-runner-pose-a" d={FLIGHT_POSE} />
      <path className="mountain-runner-pose mountain-runner-pose-b" d={STRIDE_POSE} />
      <circle className="mountain-runner-head" cx="4.4" cy="-29.6" r="3.5" />
    </>
  );
}
