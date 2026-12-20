/**
 * Records request letters. Each jurisdiction names the access-to-records law a resident uses to ask a public body
 * for its licence plate reader records. Law names only (no section numbers), each checked against the government's
 * own name for the act. The wording of the letter is our own.
 */
export type Jurisdiction = {
  country: string;
  region: string;
  law: string;
  body: string;
  days: string;
  /** Who the law reaches or who may ask, where that changes what the reader should do. */
  note?: string;
};

const US_LAWS: [string, string][] = [
  ["Alabama", "Alabama Open Records Act"],
  ["Alaska", "Alaska Public Records Act"],
  ["Arizona", "Arizona Public Records Law"],
  ["Arkansas", "Arkansas Freedom of Information Act"],
  ["California", "California Public Records Act"],
  ["Colorado", "Colorado Open Records Act and the Colorado Criminal Justice Records Act"],
  ["Connecticut", "Connecticut Freedom of Information Act"],
  ["Delaware", "Delaware Freedom of Information Act"],
  ["District of Columbia", "District of Columbia Freedom of Information Act"],
  ["Florida", "Florida Public Records Act"],
  ["Georgia", "Georgia Open Records Act"],
  ["Hawaii", "Hawaii Uniform Information Practices Act (Modified)"],
  ["Idaho", "Idaho Public Records Act"],
  ["Illinois", "Illinois Freedom of Information Act"],
  ["Indiana", "Indiana Access to Public Records Act"],
  ["Iowa", "Iowa Open Records Law"],
  ["Kansas", "Kansas Open Records Act"],
  ["Kentucky", "Kentucky Open Records Act"],
  ["Louisiana", "Louisiana Public Records Law"],
  ["Maine", "Maine Freedom of Access Act"],
  ["Maryland", "Maryland Public Information Act"],
  ["Massachusetts", "Massachusetts Public Records Law"],
  ["Michigan", "Michigan Freedom of Information Act"],
  ["Minnesota", "Minnesota Government Data Practices Act"],
  ["Mississippi", "Mississippi Public Records Act of 1983"],
  ["Missouri", "Missouri Sunshine Law"],
  ["Montana", "Montana Public Records Act"],
  ["Nebraska", "Nebraska Public Records Statutes"],
  ["Nevada", "Nevada Public Records Act"],
  ["New Hampshire", "New Hampshire Right-to-Know Law"],
  ["New Jersey", "New Jersey Open Public Records Act"],
  ["New Mexico", "New Mexico Inspection of Public Records Act"],
  ["New York", "New York Freedom of Information Law"],
  ["North Carolina", "North Carolina Public Records Law"],
  ["North Dakota", "North Dakota Open Records Law"],
  ["Ohio", "Ohio Public Records Act"],
  ["Oklahoma", "Oklahoma Open Records Act"],
  ["Oregon", "Oregon Public Records Law"],
  ["Pennsylvania", "Pennsylvania Right-to-Know Law"],
  ["Rhode Island", "Rhode Island Access to Public Records Act"],
  ["South Carolina", "South Carolina Freedom of Information Act"],
  ["South Dakota", "South Dakota Public Records Law"],
  ["Tennessee", "Tennessee Public Records Act"],
  ["Texas", "Texas Public Information Act"],
  ["Utah", "Utah Government Records Access and Management Act"],
  ["Vermont", "Vermont Public Records Act"],
  ["Virginia", "Virginia Freedom of Information Act"],
  ["Washington", "Washington Public Records Act"],
  ["West Virginia", "West Virginia Freedom of Information Act"],
  ["Wisconsin", "Wisconsin Public Records Law"],
  ["Wyoming", "Wyoming Public Records Act"],
];

const RCMP_NOTE =
  "Where the RCMP polices the town, its own records fall under the federal Access to Information Act. The municipality still answers under this Act for the contracts it signed.";

export const JURISDICTIONS: Jurisdiction[] = [
  ...US_LAWS.map(([region, law]) => ({
    country: "United States",
    region,
    law,
    body: "police department or city clerk",
    days: "the time the law allows",
  })),
  ...["England", "Wales", "Northern Ireland"].map((region) => ({
    country: "United Kingdom",
    region,
    law: "Freedom of Information Act 2000",
    body: "police force or council",
    days: "20 working days",
  })),
  {
    country: "United Kingdom",
    region: "Scotland",
    law: "Freedom of Information (Scotland) Act 2002",
    body: "Police Scotland or council",
    days: "20 working days",
  },
  {
    country: "Ireland",
    region: "Ireland",
    law: "Freedom of Information Act 2014",
    body: "An Garda Síochána or council",
    days: "four weeks",
    note: "The council answers for all five items. An Garda Síochána answers under this Act only for its staffing, finance and procurement records, which covers the contracts and invoices.",
  },
  {
    country: "Canada",
    region: "Ontario",
    law: "Municipal Freedom of Information and Protection of Privacy Act",
    body: "police service or municipality",
    days: "45 business days",
  },
  {
    country: "Canada",
    region: "British Columbia",
    law: "Freedom of Information and Protection of Privacy Act",
    body: "police department or municipality",
    days: "30 business days",
    note: RCMP_NOTE,
  },
  {
    country: "Canada",
    region: "Alberta",
    law: "Access to Information Act",
    body: "police service or municipality",
    days: "30 business days",
    note: RCMP_NOTE,
  },
  {
    country: "Canada",
    region: "Quebec",
    law: "Act respecting Access to documents held by public bodies and the Protection of personal information",
    body: "police service or municipality",
    days: "20 days",
  },
  {
    country: "Australia",
    region: "New South Wales",
    law: "Government Information (Public Access) Act 2009",
    body: "NSW Police Force or council",
    days: "20 working days",
  },
  {
    country: "Australia",
    region: "Victoria",
    law: "Freedom of Information Act 1982 (Vic)",
    body: "Victoria Police or council",
    days: "30 days",
  },
  {
    country: "Australia",
    region: "Queensland",
    law: "Right to Information Act 2009",
    body: "Queensland Police Service or council",
    days: "25 business days",
  },
  {
    country: "New Zealand",
    region: "New Zealand",
    law: "Official Information Act 1982 (police) or Local Government Official Information and Meetings Act 1987 (councils)",
    body: "New Zealand Police or council",
    days: "20 working days",
    note: "Requests under either Act are open to New Zealand citizens and residents and to anyone who is in New Zealand.",
  },
];

export const COUNTRIES = [...new Set(JURISDICTIONS.map((j) => j.country))];

export function letter(j: Jurisdiction, place: string, cameras: number | null): string {
  const where = place || "[your town]";
  const seen =
    cameras && cameras > 0
      ? `OpenStreetMap volunteers have mapped ${cameras.toLocaleString("en-US")} automated licence plate reader cameras within 10 km of ${where}. `
      : "";
  return [
    `To the records officer, ${j.body} serving ${where}`,
    "",
    `Under the ${j.law}, I ask for copies of the following records about automated licence plate reader (ALPR) cameras used by or on behalf of your organisation:`,
    "",
    "1. Every contract, purchase order, invoice and renewal with a vendor of ALPR cameras or ALPR data services.",
    "2. Every agreement that shares ALPR data with another agency, company or network.",
    "3. The policy that sets how long plate reads are kept, who may search them, and for what reasons.",
    "4. The audit log of searches run on ALPR data in the last twelve months, or a count of them by reason.",
    "5. The list of camera locations and the date each one began operating.",
    "",
    `${seen}Electronic copies are fine. If any part is withheld, please tell me which part and the exemption relied on, and release the rest. I understand the law asks for a reply within ${j.days}.`,
    "",
    "Thank you,",
    "[your name]",
    "[your email or postal address]",
  ].join("\n");
}
