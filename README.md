# Circuit Hub

Interactive study platform for ME0212 Electrical Circuits and Machines.
The live site is the single file `index.html` (GitHub Pages), served at https://circuithub-gju.com (the `CNAME` file keeps the domain; do not delete it).
Content: chapters 1, 2, 3, 4, 5, 6, 8, 9 and 11 of the textbook, plus the motors part (Introduction to Motors.pdf). Chapters 7 and 10 are not part of the course. Put course files in the `materials/` folder (it is ignored by git and never published). It works offline and stores progress only on the student's device.

## Edit and release
1. Change the files in `src/` (content, figures, animations) or `assets/`.
2. Build: `python3 build.py` (writes `index.html`).
3. Test: `python3 build.py --test && python3 tests/run_tests.py`
4. Raise the number in `VERSION`, add a line to `CHANGELOG.md`, commit and push.

## Layout
- `src/template.html`, `src/lab.css`, `src/lab.js`: page, style and platform.
- `src/fig-*.js`, `src/figs*.js`: circuit drawings and drawing questions.
- `src/content*.js`: lessons, calculators.
- `src/watch*.js`: animations.
- `src/mcq*.js`, `src/gens*.js`: multiple-choice questions and number generators.
- `src/exfigs.js`, `src/mcqfigs.js`, `src/mcqfigs2.js`: circuit drawings for worked examples, random questions and quiz questions (the quiz drawings are built from the numbers in the question text).
- `src/fxcalc.js`, `src/fxmodes.js`, `src/fxui.js`: the calculator (engine, extra modes, keys and screen).
- `src/final.js`: the lists of the final exam practice (extra wrong values for "None of the above", and questions that ask the same thing).
- `src/sw.js`, `manifest.webmanifest`, `icon-*.png`, `og.png`, `src/icon.svg`: use without internet, icons and the picture for shared links. `build.py` writes `sw.js` with the version number.
- `src/ideas*.js`: "In plain words" and "Common slip" notes.
- `src/motorlab/`: the 3D Motor Lab of the motors chapter. Edit `motorlab.src.js`, run `tools/bundle_motorlab.sh` (it adds three.js and writes `motorlab.bundle.js`), then `python3 build.py`.
- `tests/run_tests.py`: content, interface, animation and accessibility checks.
