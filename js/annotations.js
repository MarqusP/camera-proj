/* ================================================================
   Video annotations (freeze frames + highlights)
   ----------------------------------------------------------------
   Keyed by the figure's data-annotate="..." value.
   t      = second in the video where it freezes
   hold   = seconds to stay frozen before resuming
   boxes  = highlight rectangles, in fractions of the video frame
            (x, y = top-left corner; w, h = size; 0..1)
            kind "motion" = yellow (people/motion), default = cyan (hardware)
            labelBelow: true puts the label under the box instead of above
   ================================================================ */
window.ANNOTATIONS = {
  final: [
    {
      t: 0.8, hold: 6,
      title: "The tracker at rest",
      text: "The hexagonal base houses the AM312 PIR sensors, one per face, each watching its own zone of the room. On top, the MG996R servo carries the ESP32-CAM.",
      boxes: [
        { x: 0.46, y: 0.385, w: 0.19, h: 0.085, label: "PIR sensor base", labelBelow: true },
        { x: 0.515, y: 0.305, w: 0.095, h: 0.08, label: "ESP32-CAM on servo" },
      ],
    },
    {
      t: 6.0, hold: 5.5,
      title: "Motion detected",
      text: "Someone walks past. The PIR facing that zone senses the change in body heat and outputs HIGH. The ESP32 gives that sensor ownership of the servo.",
      boxes: [{ x: 0.56, y: 0.01, w: 0.43, h: 0.95, label: "motion", kind: "motion" }],
    },
    {
      t: 7.8, hold: 6.5,
      title: "Camera snaps to that zone",
      text: "The servo turns the camera to that zone's preset angle, one of three fixed positions. It points at the zone rather than smoothly centering the person. The short delay is the PIR's response time plus servo travel.",
      boxes: [{ x: 0.425, y: 0.285, w: 0.11, h: 0.09, label: "new position" }],
    },
    {
      t: 10.0, hold: 6,
      title: "Why tracking is coarse",
      text: "The camera only moves when a sensor that isn't already in control picks up motion, and only after the current owner's signal drops. PIRs report motion, not location, so the camera can only aim at zones.",
      boxes: [{ x: 0.0, y: 0.0, w: 0.64, h: 0.99, label: "passing again", kind: "motion" }],
    },
  ],

  testing: [
    {
      t: 0.5, hold: 5.5,
      title: "Test setup",
      text: "The tracker is just out of frame on the table. Our tester moves between the three detection zones and watches how the camera responds.",
      boxes: [{ x: 0.37, y: 0.18, w: 0.4, h: 0.8, label: "tester", kind: "motion" }],
    },
    {
      t: 5.5, hold: 5.5,
      title: "Entering another zone",
      text: "Walking into a zone triggers its PIR. The AM312 detects moving infrared (body heat crossing its view), not a person's exact position.",
      boxes: [{ x: 0.21, y: 0.19, w: 0.36, h: 0.74, label: "new zone", kind: "motion" }],
    },
    {
      t: 9.0, hold: 5.5,
      title: "Position inside a zone doesn't matter",
      text: "Each zone is a wide cone. Any motion inside it sends the camera to that zone's single preset angle, whether you're near or far, left or right within it.",
      boxes: [{ x: 0.43, y: 0.16, w: 0.4, h: 0.82, label: "same zone", kind: "motion" }],
    },
    {
      t: 12.5, hold: 6,
      title: "Standing still",
      text: "When the tester stops moving, the PIR output drops after its hold time and the camera stays where it is. This is why a person standing still can't be tracked.",
      boxes: [{ x: 0.4, y: 0.13, w: 0.43, h: 0.86, label: "no motion", kind: "motion" }],
    },
  ],
};
