/**
 * Identity + citation constants for Tornado Activity Shift Analysis, 1954–2024.
 *
 * Kept in one place so the page header, the PDF report and the credits can
 * never disagree about who wrote it, for which course, or whose method it is.
 * The author string matches the attribution used by the hub's other reports.
 */
export const PROJECT = {
  title: "Tornado Activity Shift Analysis, 1954–2024",
  /** short form for file names */
  fileStem: "tornado-shift-analysis",
  subtitle:
    "Replication and extension of Agee et al. (2016) using NOAA tornado records",
  author: "Asrar ul Haq",
  courseLine: "Final Mini-Project, EAPS 22500",
  instructor: "Professor Daniel Chavas",
  department: "Department of Earth, Atmospheric, and Planetary Sciences",
  university: "Purdue University",
  place: "West Lafayette, Indiana",
} as const;

/** The study this project re-does and extends. Credited on the page and in the PDF. */
export const PAPER_CREDIT = {
  authors: "Ernest Agee, Jennifer Larson, Samuel Childs and Alexandra Marmo",
  short: "Agee et al. (2016)",
  title:
    "Spatial Redistribution of U.S. Tornado Activity between 1954 and 2013",
  journal: "Journal of Applied Meteorology and Climatology, 55, 1681–1697",
  doi: "10.1175/JAMC-D-15-0342.1",
  url: "https://doi.org/10.1175/JAMC-D-15-0342.1",
  note: "Method, grid, periods and statistical tests are theirs; the code and the post-2013 extension are my own.",
} as const;

/** The raw data file, linked at its source (NOAA allows direct download, CORS *). */
export const DATA_SOURCE = {
  file: "1950-2024_all_tornadoes.csv",
  size: "8.2 MB, 73,271 rows",
  url: "https://www.spc.noaa.gov/wcm/data/1950-2024_all_tornadoes.csv",
  page: "https://www.spc.noaa.gov/wcm/",
  guide:
    "https://www.spc.noaa.gov/wcm/data/SPC_severe_database_description.pdf",
} as const;

/**
 * The processing notebook (built by tornado-analysis/scripts/build_notebook.py),
 * served from public/downloads and opened in Colab straight from GitHub.
 */
export const NOTEBOOK = {
  path: "/downloads/tornado-shift-processing.ipynb",
  colab:
    "https://colab.research.google.com/github/asrarhulq/tools/blob/main/public/downloads/tornado-shift-processing.ipynb",
} as const;

/** The EAPS 22500 final mini-project submission, served from public/downloads. */
export const SUBMISSION = {
  report: "/downloads/Haq_Asrar_Report.pdf",
  bundle: "/downloads/Haq_Asrar_Data_and_Processing.zip",
  bundleSize: "2.3 MB",
} as const;

export const REFERENCES: readonly string[] = [
  "Agee, E., J. Larson, S. Childs, and A. Marmo, 2016: Spatial redistribution of U.S. tornado activity between 1954 and 2013. J. Appl. Meteor. Climatol., 55, 1681–1697, doi:10.1175/JAMC-D-15-0342.1.",
  "Elmore, K. L., M. E. Baldwin, and D. M. Schultz, 2006: Field significance revisited: Spatial bias errors in forecasts as applied to the Eta Model. Mon. Wea. Rev., 134, 519–531, doi:10.1175/MWR3077.1.",
  "Livezey, R. E., and W. Y. Chen, 1983: Statistical field significance and its determination by Monte Carlo techniques. Mon. Wea. Rev., 111, 46–59.",
  "NOAA/NWS Storm Prediction Center: Severe Weather Database, 1950–2024 all tornadoes (CSV). https://www.spc.noaa.gov/wcm/data/1950-2024_all_tornadoes.csv",
  "NOAA/NWS Storm Prediction Center: Severe Weather Database, 1950–2014 (CSV, as published in 2015; Internet Archive copy), used to check the data.",
  "U.S. Census Bureau cartographic boundaries (public domain), via us-atlas 3.0.1, Copyright 2013–2019 Michael Bostock, ISC License, for state outlines.",
];

/**
 * How the paper check was done, in plain words. Shared by the page (paper check)
 * and the PDF (Section 2) so the two never disagree. The figures quoted here
 * come from tornado-analysis/scripts/replicate.py (out/replication/).
 */
export const CHECK_NOTES = {
  /** The one counting choice that closes most gaps with the paper. */
  counting:
    "Counting rule: the NOAA file lists a tornado that crosses a state line once for its whole path and once for each state it touches. Like the paper, I count every one of those lines, so such a tornado can count twice in a box. Counting each tornado only once moves several boxes 5–12% below the paper.",
  /** Why the gaps are not a data problem. */
  data: "Data check: I also ran everything on the NOAA file as it was published in 2015, the version the authors had. Every number came out the same.",
  /** The two published numbers we could not reproduce. */
  unreproduced:
    "Not reproduced: the paper's central Tennessee gains of 29 tornado days and 25 significant-tornado days. I get 14 and 15 and tried seven ways of defining a tornado day without getting closer. Every other tornado-day number in the paper matches, including the same box's (E)F3+ days (14 to 28), so this looks like an inconsistency in the paper rather than in the data.",
} as const;

/**
 * What we use from whom, and on what terms. Shown under "Credits & licences"
 * on the page and in the method report, so the reuse terms are stated once.
 */
export const CREDITS: readonly { what: string; terms: string }[] = [
  {
    what: `${PAPER_CREDIT.short}, "${PAPER_CREDIT.title}"`,
    terms:
      "Its method is followed and credited. Only its published numbers are quoted, to compare with mine; none of its text, figures or tables is reproduced, and the article itself is not hosted here. Read it at the publisher via the DOI.",
  },
  {
    what: "NOAA/NWS Storm Prediction Center tornado database",
    terms:
      "U.S. Government work, public domain. The page itself uses yearly totals (per box and season, and by distance from West Lafayette); the raw file is linked at NOAA and an unchanged copy is included in the submission bundle.",
  },
  {
    what: "Internet Archive copy of the 2015 SPC file",
    terms: "Used only to check the data; not redistributed.",
  },
  {
    what: "State outlines (us-atlas 3.0.1)",
    terms:
      "Derived from public-domain U.S. Census boundaries; us-atlas is Copyright 2013–2019 Michael Bostock, ISC License, which permits reuse with this notice.",
  },
  {
    what: "Purdue University, EAPS 22500",
    terms:
      "Named only to say where this student project was done. No Purdue logo or other marks are used, and the project is not endorsed by Purdue University.",
  },
];
