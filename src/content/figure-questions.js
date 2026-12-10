// Questions that use figures from FAA-CT-8080-2H (Airman Knowledge Testing Supplement for Sport Pilot,
// Recreational Pilot, Remote Pilot, and Private Pilot). fig = file in public/figures/. a[0] is always the correct answer.
// n is the permanent question number (continues from questions.js). Never renumber.
const F = (n, ext = 'jpg') => ({ file: `figure-${n}.${ext}`, label: `Figure ${n}` });

export const FQ = [
// ---- Figure 25: Dallas–Fort Worth sectional ----
{n:62,c:'PA.I.E.K2',fig:F(25),q:'(Refer to Figure 25, area 7.) What are the floor and ceiling of the Class B airspace over area 7?',a:['4,000 ft MSL to 11,000 ft MSL','Surface to 4,000 ft MSL','1,100 ft MSL to 4,000 ft MSL'],e:'The label 110 over 40 means the Class B shelf runs from 4,000 ft MSL up to 11,000 ft MSL (hundreds of feet MSL).',r:'FAA Aeronautical Chart User\'s Guide'},
{n:63,c:'PA.I.E.K4',fig:F(25),q:'(Refer to Figure 25, area 5.) The weather at Dallas/Fort Worth International is 800 overcast and 2 miles visibility. Can a VFR pilot get a special VFR clearance to land there?',a:['No, the chart shows NO SVFR for that airport','Yes, if the pilot requests it and stays clear of clouds','Yes, during the day only'],e:'NO SVFR next to the airport name means special VFR is not authorized there (14 CFR part 91, Appendix D, section 3).',r:'14 CFR 91.157; part 91 Appendix D'},
{n:64,c:'PA.I.E.K2',fig:F(25),q:'(Refer to Figure 25, area 2.) What is the ceiling of the Class D airspace around Addison (ADS)?',a:['3,000 ft MSL','3,000 ft AGL','2,500 ft MSL'],e:'The dashed blue Class D ring is labeled with a boxed 30: the Class D goes up to and including 3,000 ft MSL. The Class B above starts higher.',r:'FAA Aeronautical Chart User\'s Guide'},
];
