import { STOP_HALO, STOP_RADIUS, type DeviceStop } from "./readingDeviceGeometry";

type DeviceStopsProps = {
  stops: readonly DeviceStop[];
  /** How many sections the reader has reached; the last of them is current. */
  reached: number;
};

/**
 * The sections of the article as numbered rings on a device's line: open
 * ahead of the reader, filled once reached, and the current one circled in
 * ink as well, so that it reads without its colour.
 */
export function DeviceStops({ stops, reached }: DeviceStopsProps) {
  return (
    <g className="device-stops">
      {stops.map((stop) => {
        const isReached = stop.number <= reached;
        const isCurrent = stop.number === reached;
        return (
          <g
            key={stop.number}
            className="device-stop"
            transform={`translate(${stop.x.toFixed(2)} ${stop.y.toFixed(2)})`}
            data-reached={isReached ? "" : undefined}
            data-current={isCurrent ? "" : undefined}
            data-digits={stop.number > 9 ? "2" : undefined}
          >
            {isCurrent ? <circle className="device-stop-halo" r={STOP_HALO} /> : null}
            <circle className="device-stop-ring" r={STOP_RADIUS} />
            <text className="device-stop-number" dy="0.34em">
              {stop.number}
            </text>
          </g>
        );
      })}
    </g>
  );
}
