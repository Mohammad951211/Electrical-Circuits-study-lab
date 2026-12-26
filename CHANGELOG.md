# Changelog

## 1.23.0 (2026-12-26)
- Motor Lab, both motors: new models with wound copper coils, a core of thin sheets, bearings, brush springs and a cut-open case. The DC motor has a battery with two wires.
- The current can be seen: yellow balls move from the battery through the brushes and the commutator into the coils (conventional direction). In the AC motor they show the stator currents and the currents induced in the cage.
- "How it works, step by step": five steps for each motor, with Pause and Slow motion. The AC steps show the three phase currents against time.
- The names stand beside the motor and are joined to the parts by lines. On a phone the parts have numbers, with the names below.
- Corrected: the AC model now shows the four poles that its speeds (1500 and 1800 rpm) belong to.
- About page and privacy section removed.

## 1.22.0 (2026-12-26)
- Quiz and exam: Previous button, a map of the question numbers, and answers that can be changed until the end. Unanswered questions are named before the result. Two questions that ask the same thing no longer appear in one quiz.
- Every page has its own address, for example `#ch6/the-capacitor`, `#ch6/quiz`, `#motors/practice/ac-motors`, `#ch9/formulas`, `#final`, `#about`. A refresh stays on the page. "Copy link" copies the address for a slide or a QR code.
- The site opens without internet after the first visit (`src/sw.js`, built to `sw.js`), and it can be added to the home screen.
- New About page with the sources and a privacy section. Description, icon and preview picture for shared links.
- Eleven repeated motor questions replaced by new ones from the motors slides. 34 questions moved to the topic they belong to.
- Three new questions on the polarity rule (Chapter 4).
- Fixed: "Reset all progress" no longer forgets the class-list state or shows the welcome page again. The right and the wrong option are coloured again after an answer in Practice. A question that gave its own answer (nodes, Chapter 2) was rewritten.
- Notes for the instructor removed from the student text.

## 1.21.0 (2026-12-26)
- Six new animations: capacitors in series and parallel, adding two sine waves with phasors, series and parallel impedances, instantaneous power, other types of transformers, and types of brushed DC motors. Every topic of Chapters 5, 6, 8, 9, 11 and Motors now has an animation. A topic can offer more than one (`wl` in the IDEAS entry, `src/watchmore.js`).
- Chapter 6 lessons: capacitor types, charging and discharging, i = C dv/dt, and the winding resistance of a coil. New worked solutions of Examples 6.9 and 6.10.
- Chapter 9 lessons: instantaneous power, the power of R, L and C, and the current divider for impedances.
- Quiz drawings: 34 of 51 questions of Chapter 8 and 43 of 64 of Chapter 9 now have a drawing.
- The angle labels of the wave drawings no longer cross the curve.

## 1.20.0 (2026-12-26)
- New "Final exam practice" on the chapter list: 20 multiple-choice questions in 20 minutes from Chapters 6, 8, 9, 11 and Motors, four from each. The fifth option is always "None of the above", and it is the right answer in up to three questions of a paper (`src/final.js`).
- A running quiz or exam is kept on the device. After a refresh or the back button it can be continued from the chapter list. The back button and Quit ask first.
- Typed answers: 1,250 is read as 1250, units such as Nm, deg and volts are accepted, and a text that is not a number gives a message instead of a wrong mark.
- Drawings corrected: Examples 4.2, 9.3 and 11.1, the line-loss example, the two-current-source example, three examples of Chapter 1, the ground examples of Chapter 3, and the torque-speed line (the marked point is now at its real place). Impedance and power triangles are drawn to scale, and a capacitive triangle points down.
- Quiz questions that needed a circuit from another question now carry their own values and drawing.
- Text corrected: the stall-current explanation in Motors, the units in Example 1.3, and a note about Z_L in Example 11.1.

## 1.19.0 (2026-12-16)
- New "Motor Lab" tab in the Electric Motors chapter, next to Study, Practice and Quiz. It is a 3D motor that students can turn, cut open and explode, with a name and a note for every part (click a part).
- DC motor: choose PM, series, shunt or compound. Move the supply voltage and the load torque, or press No load, Half of stall and Hold the shaft. Speed, current, back EMF, power and efficiency update at once, with a graph and a moving operating point. A warning appears for stall and for a series motor with no load.
- AC induction motor: 50 Hz or 60 Hz, a turning field, slip, and the torque-speed curve with the pull-out torque.
- The 3D library (three.js 0.160.0) is inside the page, so the site still works offline. It is loaded only when the tab is opened.
- The link circuithub-gju.com/#motor-lab opens the Motor Lab directly (used by the QR code on the motors slides).
- Source: `src/motorlab/motorlab.src.js`. After changing it, run `tools/bundle_motorlab.sh` and then `python3 build.py`.
- Tests: the tab appears only in the motors chapter, the numbers are checked, and the lab is removed when the student leaves the tab.

## 1.18.0 (2026-11-19)
- New Exam mode: tick any chapters, choose the number of questions (shared equally between the chapters), optional timer, answers only at the end, and a result for each chapter. Found in the Quiz tab and on the dashboard ("Take an exam").

## 1.17.1 (2026-11-15)
- The background photo is back as before.
- The header, the entry screen and the browser tab show only "Circuit Hub", without the course name and the instructor.

## 1.17.0 (2026-11-15)
- The university and school logos, the university name and the campus photo are removed. The header shows a simple Circuit Hub mark, and the background is a light dot pattern.
- The calculator no longer uses a brand name. The fallback e-mail address is removed; reports go to the feedback form.

## 1.16.0 (2026-11-07)
- Anonymous visit counts with GoatCounter (https://circuithub.goatcounter.com). It is loaded only on circuithub-gju.com, sets no cookies and collects no names or IDs.
- Counted: visits, the chapter and tab that are opened, the Start button on the entry screen, finished quizzes and joining the class list.

## 1.15.1 (2026-11-07)
- The light theme is always the default, whatever the device setting. The button in the header still switches to dark and the choice is remembered.

## 1.15.0 (2026-11-07)
- New entry screen on the first visit: the site name, a short description, and two optional fields (full name and university ID). Start opens the chapters, with or without details. The screen is not shown again on the same device; details can be changed from My progress.
- Optional class list: an unticked box lets the student share the name and ID with the instructor. Nothing is sent unless the box is ticked. The registration form is set in `REG` (src/lab.js); the box is hidden if it is empty. My progress shows the status and a Join button for students who decide later.
- Tests cover the entry screen, the optional fields, the consent box and the request that is sent.

## 1.14.1 (2026-11-05)
- Content check against the slides: removed the efficiency at maximum power transfer (chapter 5) and the numeric force on a wire F = B I ℓ (motors), which the slides do not cover. Two sentences in new examples that went beyond the slides were also removed.
- The README now says that chapters 7 and 10 are not part of the course.

## 1.14.0 (2026-11-05)
- Chapters 8, 9 and 11 are now complete: at least three worked examples, ten practice questions and a quiz pool for every topic.
- All slide examples of these chapters are added with their circuits and waveforms: 8.1 to 8.5, 8.9 to 8.12, 9.1, 9.3 to 9.6 and 11.1 to 11.3. Extra examples on the same topics were written for the course.
- Impedance triangles and power triangles are drawn in the examples.
- 33 new multiple-choice questions for these chapters, each with a step-by-step explanation.
- Quiz questions about Example 3.3 now show the circuit.
- The tests now require the full set for chapters 8, 9 and 11.

## 1.13.0 (2026-11-04)
- My progress: download your progress as a file and load it on another device or browser. The file is not sent anywhere.

## 1.12.0 (2026-11-04)
- The platform is now called Circuit Hub. Under the name: ME0212 Electrical Circuits & Machines and the instructor.
- Two themes only, light and dark, with sky blue and orange colours. A button in the header switches them. The first visit follows the device setting and the choice is remembered.
- Footer: "Developed by: Mohammad Alghweri" with a link to the portfolio.
- Quiz numeric questions have no Check button: type the number and press Next or Enter.
- Calculator menus show the selected line with an arrow, and the lines can be clicked.
- Report a problem and Send feedback open the Google Form, with the student's name and ID filled in when entered.
- The version number in the page code is now filled in at build time.

## 1.11.0 (2026-11-04)
- One topic at a time: Study, Practice and Quiz now show a single topic with a topic bar on top. Previous topic and Next topic buttons sit at the end of the page. After the last topic, Next goes to the first topic of the next chapter.
- Circuit drawings: 72 worked examples, 13 random question types and 125 quiz questions that describe a circuit now show it as a drawing. Drawings of random questions use the numbers of the question.
- Calculator redesigned to look and behave like a real scientific calculator: metal body, round REPLAY pad, gold SHIFT and red ALPHA functions, pressed-key feel.
- Calculator modes (MENU): Calculate, Complex, Base-N (DEC, HEX, BIN, OCT, and, or, xor, xnor, Not, Neg), Matrix, Vector (VctA, VctB, VctC, dot, cross, angle, unit vector), Statistics (1-variable and 7 regression types), Table, Equation.
- New functions: CALC (ask values of variables), SOLVE, definite integral, derivative, sum, Pol and Rec, Ran#, physical constants (CONST), CLR menu. Not included: CONV, spreadsheet, distribution, inequality, ratio.
- Tests check the new navigation, the drawings and the calculator modes.

## 1.10.0 (2026-11-04)
- Chapter pages now have three main tabs: Study, Practice and Quiz. Practice and Quiz mix questions from the whole chapter.
- Study: every topic has its own Examples drop-down. A Watch button appears only when an animation exists for that topic and shows that circuit only.
- The instructor name is shown under the course name.
- New Calculator button next to Formula sheet. It opens a floating scientific calculator with SHIFT, ALPHA, STO, RCL, S⇔D, complex numbers (polar and rectangular), equation solving (2 and 3 unknowns, quadratic and cubic), matrices and determinants. Calculus, statistics, base-n, vector and table modes are not included.

## 1.9.0 (2026-11-03)
- New chapter layout with four tabs: Study, Examples, Practice and Quiz. Each tab shows the topics of the chapter as buttons, so the student works on one topic at a time.
- Study: all topics of the chapter are listed under each other. Each topic has a Watch button that opens the circuit and the animation in a panel inside the topic, without leaving the page. The calculator is a drop-down at the end of the page.
- Examples: three or more worked examples per topic (book and slide examples plus similar ones written for the course), each step with a short reason. Chapters 1 to 6 and Motors are complete. Chapters 8, 9 and 11 follow after their slides are processed.
- Practice: at least 10 questions per topic, solved step by step. Quiz: a quiz for one topic or for the whole chapter.
- Formulas in the solutions are written as stacked fractions (numerator over denominator).
- Circuit figures are larger.
- New tests check that every topic has the required examples, practice questions and quiz questions.

## 1.8.0 (2026-11-02)
- Back button: every tab switch and filter change is kept in the page history. Back returns to the previous page and tab, and the phone Back gesture follows the same history.
- Every quiz question (456) now explains the rule, the application to the numbers, and why the other options fail, in numbered steps.
- Every practice question (84) has a worked answer with the idea, the formula, the values and the result. Circuit questions also show a check.
- Every random question (84 types) starts with an Idea line and ends with a unit check.
- Every worked example (80) starts with an Idea line that names the rule and why it is used.
- New tests make sure that no question, answer or example is left without steps, and that Back works step by step.

## 1.7.0 (2026-11-01)
- Worked examples moved from the Study page into Exercises: each chapter opens with 8 examples solved step by step, then the practice questions.
- Examples now stay inside the slide material: book examples only where the slides name them, plus practice examples written for the slide topics (80 in total).
- Content beyond the slides removed: leakage current, the full dielectric table, mutual inductance, the rotating factor j and pulsing DC.

## 1.6.0 (2026-11-01)
- New "Examples" tab in every chapter: 51 book examples solved step by step (one step at a time), plus a "New random example" with fresh numbers.
- All solutions in exercises and quizzes are shown as numbered steps (formula, values, result).
- The back button returns to the previous page.
- Students enter their full name and university ID in white fields. Both appear in the header and on the progress report.
- 8 more number generators for chapters 5, 6, 8 and 9.

## 1.5.0 (2026-11-01)
- Chapter 11 (transformers) and the motors part added: lessons, animations, calculators, questions and drawings.
- Chapters 5, 6, 8 and 9 checked against the textbook. Examples 8.11 and 8.12 now show the book's peak form. The superposition animation follows Example 5.1.
- Every lesson and question shows its source (book page or slide number), with a "Report a problem" email link.
- About 100 new questions for chapters 5, 6, 8 and 9.
- Numeric answers accept prefixes (for example 710 µA). The 1.5% tolerance is shown.
- Printable formula sheet for each chapter, a 10-minute quiz clock and a "How to use" card.
- Accessibility check (axe) passes with zero issues in all themes. The hidden error and order tabs were removed from the code.

## 1.4.0 (2026-11-01)
- Source files, build script and tests are kept in this repository (src/, assets/, tests/).
- Automatic tests run on GitHub for every push.
- Version number and a feedback link in the page footer.

## 1.3.0 (2026-10-31)
- Current is drawn as small moving arrows.
- Simpler navigation: chapter cards with Study, Exercises and Quiz, and a back button.

## 1.2.0 (2026-10-31)
- Chapters 5, 6, 8 and 9 added.

## 1.0.0 (2026-10)
- First release with chapters 1 to 4.
