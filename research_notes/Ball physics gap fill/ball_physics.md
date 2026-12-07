# Ball physics for gap fill (football / soccer ball in motion), state as of December 2026

Scope: physics only. Tracking-method material (IMM modes, Viterbi, imputation) is in
`research_notes/Amateur ball tracking models and logic/gap_prediction_logic.md` and is not repeated.
Numbers marked "derived" were computed in this session from the cited inputs (script: point-mass
integration, dt = 1e-4 s, air density 1.2 kg/m^3, kinematic viscosity 1.5e-5 m^2/s). They are not
published figures.

Common notation used below (standard projectile model):

    m dv/dt = m g  - 0.5 rho A Cd |v| v  + 0.5 rho A Cl |v|^2 (w_hat x v_hat)
    A = pi d^2 / 4,  Re = |v| d / nu,  Sp = r |w| / |v|
    k = rho A / (2 m)  ->  drag deceleration = k Cd |v|^2

For a size 5 ball (m = 0.43 kg, d = 0.22 m): k = 0.053 1/m, so with Cd = 0.25 the drag deceleration
is 0.0133 v^2 (8.3 m/s^2 at 25 m/s, 1.3 m/s^2 at 10 m/s). Derived.

---

## Q1. Ball sizes, drag coefficient vs Reynolds number, drag crisis, and how much drag shortens a kick

### Takeaway
A size 5 match ball is 68 to 70 cm in circumference (d about 0.22 m) and 410 to 450 g; size 4 is 63.5 to 66 cm and 350 to 390 g. Modern balls show a drag crisis at Re about 1.8 to 3.0 x 10^5 (roughly 12 to 20 m/s for size 5), with supercritical Cd about 0.15 to 0.22. Derived: over a 20 to 40 m lofted kick, drag shortens the vacuum parabola by about 13 to 38 % (2.5 to 15 m) depending on Cd, so a gravity-only parabola is badly wrong for anything beyond a short chip.

### Cited Findings
Ball specification
- FIFA Quality Programme requirements (2018 testing manual, Table 4.1, outdoor balls). Size 5: circumference 68.5 to 69.5 cm (FIFA Quality Pro) or 68.0 to 70.0 cm (FIFA Quality / Basic); weight 420 to 445 g (Pro) or 410 to 450 g (Quality / Basic); sphericity max 1.5 % (Pro) or 1.8 %; water absorption max 10 %; pressure loss max 20 % (Pro) or 25 %. Size 4: circumference 63.5 to 66.0 cm, weight 350 to 390 g. Futsal: 62.0 to 64.0 cm, 400 to 440 g. — [FIFA testing manual for footballs 2018](https://digitalhub.fifa.com/m/4e93a32cd03542cf/original/testing-manual-fifa-quality-programme-for-footballs-2018.pdf)
- Test inflation pressure: outdoor 0.8 bar, futsal 0.6 bar; tests at 20 +/- 2 C, 65 % humidity. — [FIFA testing manual 2018](https://digitalhub.fifa.com/m/4e93a32cd03542cf/original/testing-manual-fifa-quality-programme-for-footballs-2018.pdf)
- No size 3 requirement appears in the FIFA ball manual (only sizes 5 and 4, futsal, beach). — [FIFA testing manual 2018](https://digitalhub.fifa.com/m/4e93a32cd03542cf/original/testing-manual-fifa-quality-programme-for-footballs-2018.pdf)
- Youth ball sizes (England): size 3 for U9 (and below), size 4 from U10; other leagues use size 4 up to U14. — [FA guidance for officiating youth football, 2018](https://www.thefa.com/-/media/cfa/hampshirefa/files/referees/guidance-for-officials---officiating-youth-football---march-2018.ashx); [Goals Soccer Schools format guide](https://www.goalssoccerschools.co.uk/resources/football-formats) (via search summary, page not opened)
- A Brazilian youth study used size 4 (65 cm, 375 g) for U9 and U11 and size 5 (70 cm, 430 g) for U13 to U20, which shows ball size per age varies by country. — [Vieira et al. 2018, Res Q Exerc Sport 89(2)](https://pure.port.ac.uk/ws/files/8868158/Kicking_Performance_in_Young_Up_to_U20_Soccer_Players.pdf)

Drag coefficient and drag crisis
- Critical Reynolds number for soccer balls is roughly 2.2 to 3.0 x 10^5 across wind-tunnel studies (Asai et al., Sports Engineering 2007). — search summary of [Asai et al. 2007 (doi 10.1007/bf02844207)](https://doi.org/10.1007/bf02844207)
- Wind-tunnel range used by Hong and Asai: 7 m/s (Re about 1.0 x 10^5) to 35 m/s (Re about 5.5 x 10^5). — [Hong & Asai 2017, Sci Rep / PMC5714554](https://pmc.ncbi.nlm.nih.gov/articles/PMC5714554) (via search summary; the page itself blocked fetch)
- 2026 World Cup ball comparison: Trionda has the lowest critical Re (about 1.78 x 10^5), then Al Rihla, Brazuca, Telstar; Trionda's supercritical Cd is about 0.22. — [Scientific Reports 2026, s41598-026-56275-1](https://link.springer.com/10.1038/s41598-026-56275-1) (via search summary)
- Brazuca Cd = 0.16 and Jabulani Cd = 0.20 at 35 m/s; Brazuca's drag drops at a lower speed than Jabulani's, Brazuca's supercritical Cd is larger, and Brazuca has less knuckle instability. — [Goff, Asai & Hong 2014, J Sports Eng Tech 228:188-194](https://tsukuba.repo.nii.ac.jp/record/32041/files/JSET_228-3.pdf) (via search summary); another Hong/Asai source gives about 0.15 for Jabulani, so values differ between studies.
- Panel orientation changes Cd significantly for balls without grooves; grooved balls vary less with orientation. — [Hong & Asai, groove structure paper](https://researchgate.net/publication/343851774_Effect_of_Surface_Groove_Structure_on_the_Aerodynamics_of_Soccer_Balls/fulltext/6419bb2ea1b72772e4175bc5/Effect-of-Surface-Groove-Structure-on-the-Aerodynamics-of-Soccer-Balls.pdf) (via search summary)
- Goff (JHU press summary): for a free kick at about 45 mph (20 m/s) and 22 degrees, Jabulani passes the goal plane about a yard lower than Brazuca because of higher drag. — [Johns Hopkins press newsroom](https://www.press.jhu.edu/newsroom/world-cup-soccer-balls-can-be-drag)
- Goff and Carre obtained drag coefficients from range measurements of no-spin launches over Re 1.3 to 3.0 x 10^5. — [Goff & Carre, Eur J Phys 31 (2010) 775-784](https://www.researchgate.net/publication/228375759_Soccer_ball_lift_coefficients_via_trajectory_analysis) (via search summary)

### Inferences
- Critical speed for size 5 (d = 0.22 m, nu = 1.5e-5): Re 1.78e5 -> 12 m/s; 2.2e5 -> 15 m/s; 3.0e5 -> 20.5 m/s. Derived. Youth passes and shots (10 to 20 m/s, see Q5) sit right inside the drag-crisis band, so Cd is not a constant for youth play: it can be about twice as high at the slow end of a kick as at the fast end.
- Derived drag shortening, 30 degree launch, ranges that would be 20 / 30 / 40 m in vacuum (v0 = 15.1 / 18.4 / 21.3 m/s), size 5:
  - Cd 0.20: lands at 17.5 / 24.7 / 31.2 m (short by 13 / 18 / 22 %), flight 1.48 / 1.78 / 2.02 s vs vacuum 1.53 / 1.88 / 2.17 s.
  - Cd 0.30: 16.5 / 22.8 / 28.3 m (18 / 24 / 29 %).
  - Cd 0.45 (assumed subcritical value, not sourced in this session): 15.2 / 20.5 / 24.9 m (24 / 32 / 38 %).
  - Size 4 (0.37 kg, 0.207 m) and size 3 (0.31 kg, 0.191 m, assumed nominal) give almost identical results (within 0.4 m), because area/mass is similar across sizes. Derived.
- Landing speed is 70 to 85 % of launch speed; flight time changes only 3 to 13 %. For gap fill this means: time-of-flight from a parabola is roughly right, but the landing point and the post-landing speed are not. A quadratic drag term with one constant Cd of about 0.25 to 0.3 removes most of the error; modelling the drag crisis is a second-order refinement.
- Practical model: constant Cd = 0.25 (supercritical, fast kicks) to 0.35 (slower youth kicks), fitted per track if sightings allow.

### Gaps
- No published Cd vs Re data found for size 4 or size 3 balls, or for cheap stitched training balls typical of amateur play. Rougher, deeper-seamed balls usually have a lower critical Re, but no source was found to quantify this.
- A sourced subcritical Cd (Re below 1.5e5) was not retrieved this session; the 0.45 used above is an assumption to bracket the result.
- IFAB Law 2 text (circumference 68 to 70 cm, weight 410 to 450 g, pressure 0.6 to 1.1 atm) was not re-fetched; the FIFA manual figures above agree on size and weight.

---

## Q2. Magnus / spin: lift coefficient vs spin parameter, spin rates, curve over 20 m, worth modelling?

### Takeaway
Measured lift (Magnus) coefficients for spinning soccer balls average about 0.25 for spin parameters 0 to 1 (Goff and Carre), and a 2020 motion-capture study found a side-force coefficient falling from 0.27 to 0.24 during one curved kick. Derived: that gives 1 to 2 m of sideways curve for a 15 to 20 m/s kick over about 1 s (13 to 17 m), and up to 4 to 6.5 m for a 30 m driven ball. For a gap filler with a few sightings, curve is better absorbed by fitting a constant lateral acceleration than by a spin model.

### Cited Findings
- Goff and Carre measured lift coefficients from trajectories right after launch, for spin parameter Sp = r w / v from 0 to 1 and Re 1.3 to 3.0 x 10^5. — [Goff & Carre 2010, Eur J Phys](https://www.researchgate.net/publication/228375759_Soccer_ball_lift_coefficients_via_trajectory_analysis) (via search summary)
- Average lift coefficient reported from Goff and Carre's kicked-ball data: about 0.25. — [NASA Glenn, Lift of a Soccer Ball](https://www.grc.nasa.gov/www/k-12/airplane/soclift.html) (secondary source)
- Curve-kick motion-capture study: side-force coefficient Cs decreased about 10 % from 0.27 to 0.24 over one flight, and Cs increases with spin parameter. — [Proceedings 2020, 49, 88: Measurements of the flight trajectory of a spinning soccer ball and the Magnus force](https://doi.org/10.3390/proceedings2020049088)
- Kelley and Goff built drag and lift curves from soccer trajectories (method paper). — [Goff & Kelley, Creating drag and lift curves from soccer trajectories](https://shura.shu.ac.uk/15728/1/Kelley%20-%20Creating%20drag%20and%20lift%20curves%20(AM).pdf) (not opened: site blocked automated fetch)

### Inferences
- Magnus acceleration = k Cl v^2. With Cl 0.25, size 5: 5.3 m/s^2 at 20 m/s, 1.3 m/s^2 at 10 m/s. Derived.
- Derived lateral curve (spin axis vertical, Cd 0.25, constant Cl):
  - 15 m/s, 20 deg: range 13 m, t 1.0 s, side 0.7 m (Cl 0.15) / 1.2 m (Cl 0.25).
  - 20 m/s, 15 deg: range 17 m, t 1.0 s, side 1.2 / 2.1 m.
  - 25 m/s, 10 deg: range 18 m, t 0.85 s, side 1.4 / 2.3 m.
  - 25 m/s, 20 deg: range 30 m, t 1.6 s, side 3.9 / 6.5 m.
- Because the Magnus term is near constant over a short flight, its effect over 1 s is close to 0.5 a t^2 sideways: a parabola in the ground plane. A tracker can capture it with one extra lateral-acceleration parameter (bounded to about +/- 6 m/s^2) fitted from sightings, without knowing spin. With only one sighting before and one after a gap, it is not identifiable, so leave it out and widen the uncertainty instead (about +/- 1 to 2 m over 20 m).
- Backspin lift (spin axis horizontal) also lengthens or shortens flight; the same Cl magnitudes apply. Youth kicks are slower, so Magnus forces (proportional to v^2) are smaller in absolute terms: likely under 1 m of curve for most U9 to U13 passes. Derived, not measured.

### Gaps
- Typical spin rates (rev/s) for passes, driven shots and free kicks were not found in a source retrieved this session. No youth spin data found.
- No published Cl vs Sp table was retrieved in full; the 0.25 is an average from a secondary source.

---

## Q3. Bounce: restitution, friction, grass vs 3G vs wet, FIFA turf figures, spin change

### Takeaway
FIFA's ball test fixes the ball's own vertical restitution on steel: size 5 rebounds 125 to 155 cm from 2 m (e = 0.79 to 0.88), at an impact speed of 6.25 m/s. On real surfaces restitution is lower and very variable: modelling studies use about 0.65 for artificial turf vs about 0.825 for a hard surface, natural grass varies more across a pitch than 3G, and turf rebound falls as infill loosens. No direct measurement of oblique bounce friction or spin change on football grass or 3G was found.

### Cited Findings
- FIFA ball rebound test: free fall from 2.00 m onto a steel anvil (at least 1000 kg base), impact speed 6.25 +/- 0.15 m/s; 10 drops per ball, panel centres. — [FIFA testing manual 2018](https://digitalhub.fifa.com/m/4e93a32cd03542cf/original/testing-manual-fifa-quality-programme-for-footballs-2018.pdf)
- Rebound height requirements at 20 C: size 5 FIFA Quality Pro 135 to 155 cm, Quality/Basic 125 to 155 cm; size 4 110 to 160 cm; futsal 50 to 65 cm (Pro 55 to 65 cm); beach 100 to 150 cm. At 5 C: size 5 min 125 cm (Pro) / 115 cm; size 4 min 110 cm. Max spread between the three balls 10 cm. — [FIFA testing manual 2018](https://digitalhub.fifa.com/m/4e93a32cd03542cf/original/testing-manual-fifa-quality-programme-for-footballs-2018.pdf)
- UEFA turf testing adjusts ball pressure so the ball rebounds 1.35 +/- 0.03 m from 2.0 m on concrete. — [Gabrielsen, ISSS Technical Meeting 2004, Ball Roll](https://www.isss-sportsurfacescience.org/downloads/documents/A7ZD60AH55_Gabrielsen_Ball_Roll.pdf.pdf)
- A rebound-test methodology paper uses e = 0.65 for artificial turf and 0.825 for a hard surface as illustrative values (modelling assumptions, not measurements). — [Novel Methodology for Football Rebound Test Method, PMC7146741](https://pmc.ncbi.nlm.nih.gov/articles/PMC7146741/)
- Temperature: mean restitution 0.82 at 40 C vs 0.73 at 0 C (reported in a simulation study of soccer ball impact). — [Spin generation during an oblique impact of a compliant ball](https://www.researchgate.net/publication/258179002_Spin_generation_during_an_oblique_impact_of_a_compliant_ball_on_a_non-compliant_surface) (via search summary)
- Sports Engineering technical note (2006, vol 9, pp 59-64): on two natural pitches and one new 3G pitch, all ball rebound data and some rotational resistance values were outside FIFA specs (worn natural turf late season); rebound and rotational resistance were inversely related on natural turf; natural turf varied more with position on the pitch than 3G. — [Spatial characterisation of natural and 3G pitches](https://link.springer.com/article/10.1007/BF02844263) (via search summary)
- Loosening of 3G performance infill reduces hardness and resilience, lowering rebound height. — [Fleming, Watts & Forrester 2023, 3G degradation model](https://journals.sagepub.com/doi/10.1177/1754337120961602) (via search summary)
- Differences between artificial turf systems (fibre height, infill, sub-base) can exceed differences between natural grass and turf. — [PMC6533268](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6533268/) (via search summary)
- An FE plus experimental study of oblique soccer ball bounce exists (Price et al.), not opened. — [Finite element modelling and experimental study of oblique soccer ball bounce](https://www.researchgate.net/publication/51509670_Finite_element_modelling_and_experimental_study_of_oblique_soccer_ball_bounce)

### Inferences
- Derived: e = sqrt(h_rebound / h_drop). Size 5 on steel: 0.79 (125 cm) to 0.88 (155 cm); UEFA-tuned ball: 0.82; size 4: 0.74 to 0.89; futsal: 0.50 to 0.57.
- Suggested vertical restitution for gap fill (judgement, not measured): dry 3G 0.55 to 0.75; good natural grass similar but wider spread; long, wet or soft grass lower (0.4 to 0.6). Treat e as uncertain per pitch and fit it from observed bounce heights where possible.
- Horizontal behaviour at a bounce (standard rigid-sphere contact model, Cross-style): if the ball slides through the whole contact, v_x drops by mu (1 + e) v_z_in; if it grips, it leaves in rolling. For a thin-shell ball (I = 2/3 m r^2) with no spin, the grip limit is v_x_out = 0.6 v_x_in. Derived from rigid-body mechanics, not from a football source. So a low, fast ball typically keeps 60 to 90 % of its horizontal speed through a bounce and gains topspin.
- A lofted ball landing at 12 to 16 m/s (Q1 derived landing speeds) at 30 to 40 degrees has v_z of about 7 to 10 m/s; with e 0.6 the first bounce reaches about 0.9 to 1.8 m, then decays geometrically (each bounce height times e^2, about 0.36). Two to three visible bounces, then rolling. Derived.

### Gaps
- No measured friction coefficient, horizontal restitution or spin-after-bounce data for football on grass or 3G was found. The Cross PDF fetched (49. Football.pdf) turned out to be about oval footballs, not soccer balls, and is not used.
- FIFA Football Turf vertical ball rebound limits (FIFA Quality / Quality Pro tables in the 2024 test manual) were not retrieved. The 2024 manual covers ball roll under test method 2024-02. — [FIFA new edition of test manual](https://inside.fifa.com/technical/football-technology/standards/football-turf/new-edition-of-fifa-test-manual)
- No wet vs dry bounce measurements found.

---

## Q4. Rolling: deceleration on grass and 3G, FIFA/UEFA ball roll distances, sliding-to-rolling

### Takeaway
Turf standards release a ball down a 1 m ramp (about 3.2 m/s at the surface) and require it to roll about 4 to 10 m (UEFA 5 to 8 m; FIFA via velocity change 6.0 to 10.6 m). That is an average rolling deceleration of about 0.5 to 1.3 m/s^2 at low speed. Deceleration rises with speed (dec = a + b v), and aerodynamic drag adds about 0.013 to 0.024 v^2 for a rolling ball, so a fast ground pass at 10 m/s decelerates at roughly 2 to 3.5 m/s^2 at first. Derived from cited inputs.

### Cited Findings
- UEFA ball roll: ball pressure set for 1.35 m rebound from 2.0 m on concrete; release height 1000 +/- 5 mm on the ramp; roll measured from first ground contact to rest; wind max 1 m/s; requirement 5 to 8 m. — [Gabrielsen 2004 ISSS](https://www.isss-sportsurfacescience.org/downloads/documents/A7ZD60AH55_Gabrielsen_Ball_Roll.pdf.pdf)
- FIFA (EN 12234) velocity-change method: initial speed about 2.5 m/s, gates 1 m apart; FIFA requirement delta-V 0.4 to 0.75 m/s, which by delta-V = -1.434 log10(DR) + 1.87 corresponds to roll distance 6.0 to 10.6 m. EN 12234 ball pressure 0.9 +/- 0.1 bar (FIFA 0.8 bar). — [Gabrielsen 2004](https://www.isss-sportsurfacescience.org/downloads/documents/A7ZD60AH55_Gabrielsen_Ball_Roll.pdf.pdf)
- From a 1 m release the ball strikes the surface at 3.2 m/s. — [Gabrielsen 2004 (Kolitzus method)](https://www.isss-sportsurfacescience.org/downloads/documents/A7ZD60AH55_Gabrielsen_Ball_Roll.pdf.pdf)
- Kolitzus method: deceleration measured between two gates as dec = (Va^2 - Vb^2) / (2 dist); plotted against mean speed it is close to a straight line dec = a + b v; deceleration decreases as the ball slows. — [Gabrielsen 2004](https://www.isss-sportsurfacescience.org/downloads/documents/A7ZD60AH55_Gabrielsen_Ball_Roll.pdf.pdf)
- UEFA/NBI 2003 study (six 3G pitches outdoors, three natural grass, one lab 3G at 15/20/25 mm free pile, 360 measurements): BRD = 4.3404 VC^-0.9789 (R^2 = 0.87), VC measured over 2 m; e.g. VC 0.40 -> 10.6 m, 0.50 -> 8.6 m, 0.60 -> 7.2 m, 0.75 -> 5.8 m. — [Gabrielsen 2004](https://www.isss-sportsurfacescience.org/downloads/documents/A7ZD60AH55_Gabrielsen_Ball_Roll.pdf.pdf)
- Ball roll tests show significant differences between some synthetic turfs and natural turf. — [Gabrielsen 2004](https://www.isss-sportsurfacescience.org/downloads/documents/A7ZD60AH55_Gabrielsen_Ball_Roll.pdf.pdf)
- English FA (2007/08) artificial pitch conditions: ball roll 4 to 10 m for certification, 4 to 12 m tolerated during the season; FIFA 2015 handbook lowered the re-test upper roll limit from 10 m to 8 m at FIFA Quality level. — [FA AGP conditions 2007/08](https://www.thefa.com/GetIntoFootball/Facilities/~/media/Files/PDF/Get%20into%20Football/AGP_Conditions_of_use_in_FA_Comps_2007_08.ashx); [FIFA Quality handbook 2015](https://www.footballvictoria.com.au/sites/ffv/files/2023-04/FIFA_Quality_Manual_Handbook-of-requirements-2015.pdf) (both via search summary)
- FIFA natural pitch rating: top ball roll band 4.0 to 10.0 m. — [FIFA natural pitch rating system](https://digitalhub.fifa.com/m/58aa765dd3e85f26/original/FIFA-natural-pitch-rating-system_EN.pdf) (via search summary)

### Inferences
- Derived average deceleration over a ramp roll starting at 3.2 m/s: a = v^2 / (2 d) = 1.28 m/s^2 (4 m), 0.85 (6 m), 0.64 (8 m), 0.51 (10 m), 0.43 (12 m). FIFA gate figure (delta-V 0.4 to 0.75 m/s over 1 m at 2.5 m/s) gives 0.92 to 1.59 m/s^2 locally, higher than the whole-roll average, consistent with dec rising with speed.
- Equivalent rolling resistance coefficient mu_r = a / g: about 0.05 to 0.13 (derived, includes the initial bounce/skid off the ramp).
- Aerodynamic drag on a rolling ball is not negligible at pass speeds: k Cd v^2 = 0.013 v^2 (Cd 0.25) to 0.024 v^2 (Cd 0.45): 1.3 to 2.4 m/s^2 at 10 m/s, 0.3 to 0.6 at 5 m/s. Derived. Suggested rolling model: dv/dt = -(a0 + b v + k Cd v^2), with a0 about 0.4 to 0.8 m/s^2 and b about 0.1 to 0.2 1/s fitted per pitch (a0 and b ranges are judgement consistent with the turf data above).
- Derived stopping distances with constant decel only (no drag): from 5 m/s, 25 / 12 / 8 m for a = 0.5 / 1.0 / 1.5; from 10 m/s, 100 / 50 / 33 m. Real 10 m/s passes stop far shorter because of the v^2 term; a constant-deceleration model overshoots fast passes.
- Sliding-to-rolling after a kick or bounce: a ball struck without spin first skids, friction converts speed to spin until v = r w. For a thin shell (I = 2/3 m r^2) it ends rolling at 3/5 of its skid-start speed (for a solid sphere 5/7). Derived from rigid-body mechanics; skid length depends on sliding friction (not sourced here). Practically, expect a fast drop in speed over the first metre or two after a low kick or a bounce, then the slower rolling law.
- Natural grass: expect wider pitch-to-pitch and within-pitch variation, longer grass and wet conditions changing roll distance considerably; amateur pitches will often lie outside the 4 to 10 m band.

### Gaps
- No peer-reviewed table of rolling deceleration vs speed for natural grass vs 3G, wet vs dry, was found. The Sheffield Hallam field study (Mills, "Field-based analysis") blocked automated fetch. — [SHU repository](https://shura.shu.ac.uk/37177/1/Mills-A_Field-based_Analysis%28VoR%29.pdf)
- Current FIFA Quality / Quality Pro ball roll limits (2024 manual) not retrieved.

---

## Q5. Typical speeds in youth and amateur football, lofted heights, flight times, max plausible speed

### Takeaway
Maximal instep kick speeds rise from about 48.5 km/h (13.5 m/s) at U9 to 98.7 km/h (27.4 m/s) at U20; elite adult professionals average about 100 km/h (27.7 m/s). These are maximal penalty-style kicks, so match passes are slower. A per-age speed gate (mean + 2 SD) is about 18 m/s for U9, 22 m/s for U11, 26 m/s for U13, 30 m/s for U15, 32 m/s for U17 and 37 m/s for U20.

### Cited Findings
- Vieira et al. 2018 (n = 366 Brazilian academy players, 3D kinematics at 300 Hz, maximal instep kicks at a 1 x 1 m target 11 m away; size 4 for U9/U11, size 5 for U13+). Ball speed mean +/- SD (km/h): U9 48.54 +/- 8.31 (n 11); U11 57.87 +/- 10.93 (n 73); U13 66.70 +/- 13.0 (n 80); U15 76.92 +/- 15.58 (n 105); U17 81.35 +/- 16.04 (n 78); U20 98.74 +/- 16.35 (n 19). Foot speed U9 49.08 to U20 78.24 km/h; ball/foot speed ratio 0.99 (U9) to 1.26 (U20). — [Vieira et al. 2018](https://pure.port.ac.uk/ws/files/8868158/Kicking_Performance_in_Young_Up_to_U20_Soccer_Players.pdf) Note: the abstract attributes 48.54 km/h to U11, but Table 1 (and its 95 % CI 42.96 to 54.12, matching n = 11) places it under U9. The table is used here.
- Same paper's comparison values: Brazilian elite professionals 99.74 +/- 8.45 km/h; NCAA Division III adults 81.72 +/- 11.16 km/h; age-matched U20 elsewhere 63 to 67.7 km/h; McLean and Tumilty 64 to 79 km/h. — [Vieira et al. 2018](https://pure.port.ac.uk/ws/files/8868158/Kicking_Performance_in_Young_Up_to_U20_Soccer_Players.pdf)
- Dominant vs non-dominant kick speed in U15 to U19 Croatian players: 86 vs 74 km/h. — [Rada et al. 2019, PMC6524813](https://pmc.ncbi.nlm.nih.gov/articles/PMC6524813) (via search summary)
- Ball speed rises with age, leg strength and neuromuscular activity in academy players aged 12 to 17 (Cerrah et al. 2024, Sports Biomechanics; numbers not seen, link not retrieved). A separate kinematic analysis of the youth instep kick exists. — [PMC4234773](https://pmc.ncbi.nlm.nih.gov/articles/PMC4234773) (via search summary)

### Inferences
- In m/s: U9 13.5 (SD 2.3), U11 16.1 (3.0), U13 18.5 (3.6), U15 21.4 (4.3), U17 22.6 (4.5), U20 27.4 (4.5). Derived.
- Amateur adults (NCAA D-III as a proxy) average 22.7 m/s maximal. The 28 m/s gate the app uses is above the mean + 2 SD for U9 to U13 maximal kicks and close to U20 means; an age-aware gate would be tighter for young players.
- Lofted ball heights and flight times (derived from Q1 sims): a 20 to 40 m lofted ball at 30 degrees takes 1.5 to 2.0 s and peaks at about 2.9 to 5.8 m (vacuum apex v0^2 sin^2 / 2g: 2.9 m at 15.1 m/s, 5.8 m at 21.3 m/s; drag lowers this slightly). A U9 player's best kick (13.5 m/s) cannot carry a ball much beyond about 16 m in the air (vacuum maximum v^2/g = 18.6 m at 45 degrees, less with drag).

### Gaps
- No measured match pass speed distributions for youth or amateur play were found (only maximal kick tests). No measured lofted-ball heights or flight times for youth match play.

---

## Q6. Player contact: dribbling touches, headers, chest, deflections, ball-state models

### Takeaway
Little quantitative physics exists. Pose-tracking work on Champions League dribbles defines a touch as a local minimum of foot-ball distance below 0.15 m and treats touch frequency (touches per second) as a style marker; no youth touch-distance figures were found. Published ball-state models use in flight / possessed / rolling (Maksai 2016) or jumping / possession / wait / out (Yandex 2025).

### Cited Findings
- Dribble analysis (1,736 one-on-one dribbles, 125 UEFA Champions League 2022/23 games, Hawk-Eye 2D and 3D pose tracking at 25 Hz): touch = local minimum of foot-ball distance, below 0.15 m; touch frequency = contacts / dribble duration; higher frequency indicates a technical style, lower a speed-based style; ball control = mean distance between ball and nearest foot. — [What Makes a Dribble Successful? arXiv 2506.22503](https://arxiv.org/pdf/2506.22503)
- 4v4 small-sided games with touch limits (2, 3, free) measured time between first and second touch in junior players. — [PMC12360936](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12360936/) (via search summary)
- A model of dribbling dynamics fitted to MLS player trajectories exists. — [Scientific Reports 2023, s41598-023-45914-6](https://link.springer.com/10.1038/s41598-023-45914-6) (via search summary, not opened)
- Ball-state models: Maksai et al. CVPR 2016 (in flight, possessed, rolling) and Yandex arXiv 2506.07981 (jumping, possession, wait-after-possession, out-of-pitch). Already summarised in gap_prediction_logic.md. — [Maksai 2016](https://openaccess.thecvf.com/content_cvpr_2016/html/Maksai_What_Players_Do_CVPR_2016_paper.html); [Yandex 2025](https://arxiv.org/html/2506.07981v1)

### Inferences
- With ball control distances under about 0.15 m at touch and pro running speeds, a possessed ball can be modelled as the player's ground position plus an offset of up to about 1 to 2 m in the running direction (judgement; no source for the offset). For gap fill, "possessed" should mean "within a few metres of a player, moving with the player".
- Headers and deflections: no physics data found. Treat as an instantaneous velocity change of unknown direction and magnitude, bounded by the incoming speed times a restitution-like factor below about 0.8 (judgement based on the ball's own e on rigid surfaces, Q3).

### Gaps
- No numbers found for distance between dribble touches, touch frequency values, header or chest-trap restitution, or for youth players. Per-minute touch counts for pro midfielders appeared in a search snippet without a traceable source and are not used.

---

## Q7. Which ball-trajectory papers use these physics, and what they simplified

### Takeaway
Most vision papers use gravity-only parabolas (Kim 1998, Ribnick) or EKF/spline plus ballistics (Silva 2011, Shen 2015); the Yandex 2025 model uses discrete modes with free flight and bounces. A 2026 CVPR workshop benchmark compares a basic parabola against a soccer-specific physics model for monocular soccer video, but its contents could not be read.

### Cited Findings
- Early monocular methods estimated depth by fitting a parabola to the 2D trajectory (Kim 1998, offline); Ribnick et al. developed that in detail; Silva 2011 is an online EKF that fails under extended occlusion; Shen 2015 is offline spline plus ballistics. — related-work section of [Yandex arXiv 2506.07981](https://arxiv.org/html/2506.07981v1) (via search summary)
- "Where Is The Ball" (2025): 3D trajectory from 2D monocular tracking; notes that in soccer the camera-ball distance is too large for size-based depth. — [arXiv 2506.05763](https://arxiv.org/html/2506.05763v1) (via search summary)
- "Physics-Based 3D Ball Trajectory Reconstruction from Monocular Soccer Video: A Multi-Model Benchmark" (Grad et al., CVPRW 2026) compares models including a basic parabola and a soccer-specific model. — [CVPRW 2026 supplemental](https://openaccess.thecvf.com/content/CVPR2026W/CVsports/supplemental/Grad_Physics-Based_3D_Ball_CVPRW_2026_supplemental.pdf) (title only: fetch returned 403)
- Maksai 2016 uses first- and second-order motion constraints with ball states. — [Maksai 2016](https://openaccess.thecvf.com/content_cvpr_2016/html/Maksai_What_Players_Do_CVPR_2016_paper.html)

### Inferences
- Q1 shows a gravity-only parabola misplaces the landing point of a 30 m lofted ball by about 5 to 10 m, so any physics gap fill for long balls needs at least quadratic drag. For ground passes (the bulk of youth play), the rolling law in Q4 matters more than flight aerodynamics.
- Recommended minimal model for an 8 Hz, pitch-plane tracker (judgement): states {possessed, rolling, airborne}; rolling with dv/dt = -(a0 + b v + k Cd v^2); airborne with gravity + constant-Cd drag (+ optional fitted lateral acceleration for curve); bounce with e about 0.6 and 60 to 90 % horizontal speed kept; per-age speed gates from Q5.

### Gaps
- Metzler's work was not found. Whether the Yandex jumping mode includes air drag was not confirmed. The CVPRW 2026 benchmark's model equations, parameters and results could not be read.
