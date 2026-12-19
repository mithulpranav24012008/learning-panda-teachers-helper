# Reference check (19 Dec 2026)

Every research reference used by the app (`src/lib/pedagogy/misconceptions.ts`) and in [pedagogy.md](pedagogy.md) was checked against its published record. Nothing here was used to train a model: the app gives Gemini short summaries we wrote, and shows teachers the reference.

## Method

1. **Citation:** looked up in Crossref (articles) and Open Library by ISBN (books); compared authors, year, title, journal, volume, issue and pages, and recorded the DOI or ISBN.
2. **Finding:** compared the claim we make with the paper's published abstract (OpenAlex, Semantic Scholar). Where there is no abstract (books, some older articles) the finding is marked as not yet checked against the text.
3. Anything wrong was corrected; anything unsupported was rewritten to match the paper or removed.

## Citations

| Reference | Record | Result |
|---|---|---|
| Anderson & Krathwohl (2001) | ISBN 0-321-08405-5 (Longman, released 29 Dec 2000, © 2001) | ✓ |
| Bishop & Anderson (1990), *JRST* 27(5) 415–427 | [10.1002/tea.3660270503](https://doi.org/10.1002/tea.3660270503) | ✓ |
| Bradbury (2016), *Adv. Physiol. Educ.* 40(4) 509–513 | [10.1152/advan.00109.2016](https://doi.org/10.1152/advan.00109.2016) | ✓ |
| Driver, Squires, Rushworth & Wood-Robinson (1994), Routledge | ISBN 0-415-09765-7 (1994 edition) | ✓ |
| Freeman et al. (2014), *PNAS* 111(23) 8410–8415 | [10.1073/pnas.1319030111](https://doi.org/10.1073/pnas.1319030111) | ✓ |
| Goldberg & McDermott (1986), *Phys. Teach.* 24(8) | [10.1119/1.2342096](https://doi.org/10.1119/1.2342096) | **Corrected:** pages 472–481 (we had 472–480) |
| Goldberg & McDermott (1987), *Am. J. Phys.* 55(2) 108–119 | [10.1119/1.15254](https://doi.org/10.1119/1.15254) | ✓ |
| Gruber, Gelman & Ranganath (2014), *Neuron* 84(2) 486–496 | [10.1016/j.neuron.2014.08.060](https://doi.org/10.1016/j.neuron.2014.08.060) | ✓ |
| Guesne (1985), "Light", in *Children's Ideas in Science* | ISBN 0-335-15040-3; chapter start p. 10 confirmed via citing paper [10.1088/0031-9120/49/6/644](https://doi.org/10.1088/0031-9120/49/6/644) | **Corrected:** end page (32) could not be confirmed, so page range removed |
| Harp & Mayer (1998), *J. Educ. Psychol.* 90(3) 414–434 | [10.1037/0022-0663.90.3.414](https://doi.org/10.1037/0022-0663.90.3.414) | ✓ |
| Hulleman & Harackiewicz (2009), *Science* 326(5958) 1410–1412 | [10.1126/science.1177067](https://doi.org/10.1126/science.1177067) | ✓ |
| Loewenstein (1994), *Psychol. Bull.* 116(1) 75–98 | [10.1037/0033-2909.116.1.75](https://doi.org/10.1037/0033-2909.116.1.75) | ✓ |
| McDermott & Shaffer (1992), *Am. J. Phys.* 60(11) 994–1003 | [10.1119/1.17003](https://doi.org/10.1119/1.17003) | **Corrected:** full title includes "Part I: Investigation of student understanding" |
| Risko et al. (2012), *Appl. Cogn. Psychol.* 26(2) 234–242 | [10.1002/acp.1814](https://doi.org/10.1002/acp.1814) | ✓ (online 2011, issue 2012) |
| Shipstone (1984), *Eur. J. Sci. Educ.* 6(2) 185–198 | [10.1080/0140528840060208](https://doi.org/10.1080/0140528840060208) | ✓ |
| Sweller (1988), *Cognitive Science* 12(2) 257–285 | [10.1207/s15516709cog1202_4](https://doi.org/10.1207/s15516709cog1202_4) | ✓ |
| Szpunar, Khan & Schacter (2013), *PNAS* 110(16) 6313–6317 | [10.1073/pnas.1221764110](https://doi.org/10.1073/pnas.1221764110) | ✓ |

## Findings

**Stated in the abstract** (our wording matches):

| Our claim | Paper |
|---|---|
| Mind wandering rises over a lecture and memory falls | Risko et al. (2012): university students, video lecture |
| Short tests during a lecture reduce mind wandering and improve learning | Szpunar et al. (2013): online lectures, adults |
| Active learning beats lecturing | Freeman et al. (2014): meta-analysis of 225 undergraduate STEM studies |
| The "10–15 minute attention span" is not supported by data | Bradbury (2016). Our 8–10 minute rhythm is a design choice, not a research finding |
| Curiosity comes from an information gap | Loewenstein (1994) |
| Curiosity improves memory, even for incidental material | Gruber et al. (2014) |
| Linking science to students' lives raised interest and grades | Hulleman & Harackiewicz (2009): mainly for students with **low** expectations of success |
| Interesting but irrelevant details lower learning | Harp & Mayer (1998) |
| Problem solving without guidance uses capacity needed for learning | Sweller (1988) |
| Students explain evolution by need and ignore variation (`evo-need-drives-change`) | Bishop & Anderson (1990): college biology students |
| Students think the whole population changes together (`evo-whole-population-changes`) | Bishop & Anderson (1990) |

**Citation checked, finding not yet checked against the text** (the work is a study of students' ideas on exactly this topic; the app says so to teachers):

| Entries | Source | Why not checked |
|---|---|---|
| 4 electric-circuit misconceptions | Shipstone (1984); McDermott & Shaffer (1992) | No abstract (Shipstone); McDermott & Shaffer's abstract is general. Full texts are paywalled |
| Image on the mirror's surface; half-covered lens | Goldberg & McDermott (1986, 1987) | 1986 has no abstract; the 1987 abstract reports general difficulties with real images, not the half-lens result specifically |
| Seeing without light entering the eye | Guesne (1985); Driver et al. (1994) | Books |
| Plants feed from soil; plants don't respire; energy is recycled; mass is lost when burning | Driver et al. (1994) | Book |

**Changed after the check:**

- Removed "acquired traits are inherited". It was attributed to Bishop & Anderson (1990), but their abstract does not report it, and we have no checked source.
- Rewrote "individuals evolve during their lifetime" to match what Bishop & Anderson report ("traits change gradually in all members of a population").

## Still to do

- Read the full texts of Shipstone (1984), McDermott & Shaffer (1992), Goldberg & McDermott (1986, 1987) and the Driver et al. (1994) chapters, and upgrade each entry to checked or fix it.
- Have a science-education expert or experienced CBSE teacher review the list.
