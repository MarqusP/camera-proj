# Panopters Camera Tracking

Project site for Panopters Camera Tracking, an ME 480 final project by Group 18 (Ameena Majeed, David Rodriguez-Huerta, Nathan Yonas, Sindhu Jain).
Plain HTML/CSS/JS, no build step.

## Preview locally
```sh
python3 -m http.server 8000
# open http://localhost:8000
```
(Opening `index.html` directly also works.)

## Editing
- Content: `index.html`. Anything marked **TBD** (yellow) still needs real values.
- Images: see `images/README.md`. Save a file with the matching name and it replaces the placeholder.
- Tracking demo settings (PIR count, sweep angle, servo speed): top of the simulation block in `js/main.js`.

## Deploy to Vercel
1. Push this repo to GitHub.
2. On vercel.com, choose **Add New → Project**, import the repo, set Framework Preset to **Other**, then click Deploy.
   No build command or output directory is needed.
