# Same Headline

[Open the lesson](https://hyunsikparker.github.io/same-headline/) · [Classroom pilot and answer keys](PILOT.md)

East had 74 passes in 100 tests. West had 56. Could West still have the higher pass rate among both first-time and returning students?

This short lesson puts introductory statistics students on a campus copy desk. They decide what to print by building two tables that agree on every published count but disagree on who led in each group.

## Try it

1. Make a prediction. The room totals and the number of students in each group are fixed.
2. In the Build step, change East’s first-time passes from 12 to 8 and West’s from 42 to 38. The remaining passes go to returning students. Use the sliders, arrow keys or step buttons.
3. Choose *Compare splits*. Predict what equal weights would do. Then change the mix, inspect the arithmetic and try another point on the map.
4. Check a baseball story against two seasons of batting records. Finish with a library report where the comparison stays in the same direction.

For class, open the *Teacher guide* before step 1. It includes a blank worksheet, a discussion guide and an answer key. Choose *Save offline copy* to download the lesson as one HTML file. Open it in a browser with JavaScript enabled. No installation or sign-in is needed.

The lesson keeps responses in this tab until you restart or reload. Select *Save exit slip* to download a text file with the prediction, saved counts, hints used and first attempts. No response goes to a server. The public site makes ordinary hosting requests; the downloaded lesson works without a connection. Source links need internet access.

## Why the counts work

East has 20 first-time students and 80 returning students. West has 80 and 20. If `x` and `y` count first-time passes in East and West, the returning counts are `74 - x` and `56 - y`. The table below shows two possible reports.

| Group | Starting East | Starting West | Revised East | Revised West |
| --- | ---: | ---: | ---: | ---: |
| First-time | 12/20 = 60% | 42/80 = 52.5% | 8/20 = 40% | 38/80 = 47.5% |
| Returning | 62/80 = 77.5% | 14/20 = 70% | 66/80 = 82.5% | 18/20 = 90% |
| Overall | 74/100 | 56/100 | 74/100 | 56/100 |

For West to lead in both groups, `y > 4x` and `4(56 - y) > 74 - x`. The feasible counts are 0 through 20 for East and 36 through 56 for West. Of 441 pairs, 29 meet both inequalities, 122 favor East in both groups, 280 split the lead and 10 include a tie. These counts describe the possible tables. They do not tell us how likely a particular result is at a school.

The reweighting control applies one shared first-time fraction to both rooms. At 50% in the revised example, East’s rate becomes 61.25% and West’s becomes 68.75%. The original overall rates describe the students who took the test. The reweighted rates describe a hypothetical mix. Neither comparison establishes what would happen to a student who changed rooms.

## Build and verify

To run the checked-in version, download the repository and open [docs/index.html](docs/index.html) in a browser. To rebuild with Node.js 22, run:

```sh
node build.js
node --test tests/*.test.js
```

- [site/model.js](site/model.js) compares integer fractions, enumerates the feasible tables and finds a shortest sequence of one-pass moves for the final hint.
- [site/app.js](site/app.js) runs the lesson, handles keyboard input and prepares the worksheet and exit slip.
- [build.js](build.js) combines the HTML, CSS and JavaScript into a single file. No package manager or remote libraries are involved.
- [tests/model.test.js](tests/model.test.js) checks the full grid against independent inequalities, tests hint distances with a breadth-first search and recomputes all 101 shared weights for each pair. The tests also check the baseball totals and the published file against the source.

## Sources and authorship

The campus, library and pilot examples use invented data. Regular-season hits and at-bats come from MLB’s records for [Derek Jeter](https://www.mlb.com/player/derek-jeter-116539) and [David Justice](https://www.mlb.com/player/david-justice-116798). [Illustrative Mathematics](https://tasks.illustrativemathematics.org/content-standards/tasks/1588) discusses this historical comparison. The lesson uses the player statistics and its own questions.

The [Stanford Encyclopedia of Philosophy](https://plato.stanford.edu/entries/paradox-simpson/) discusses Simpson’s paradox and causal interpretation. The [College GAISE recommendation on multivariable thinking](https://amstat.quarto.pub/college-gaise/recommendations/recommendation-05.html) guided the choice to let students construct and compare tables.

OpenAI Codex helped design the activity, write the code and teaching materials, test the calculations and edit the text. The lesson itself uses fixed arithmetic and contains no AI service. The [pilot](PILOT.md) describes a classroom study that has yet to run.
