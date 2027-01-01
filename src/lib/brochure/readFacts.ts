/**
 * "Create from Brochure", without AI: finds facts in the text of a brochure by
 * fixed patterns. The result has the same shape as an AI answer, so
 * `toProjectDraft` turns either one into form values. Nothing is made up: what
 * no pattern finds stays empty, and anything doubtful becomes a note for staff.
 */

export interface BrochureLine {
  text: string;
  /** Letter height compared with the page height, 0 when unknown. */
  size: number;
}
export interface BrochurePage {
  source: "page" | "photo" | "notes";
  number: number;
  lines: BrochureLine[];
  /** Read from a picture by the text scanner, so letters and digits can be wrong. */
  scanned: boolean;
  /** 0 to 1: how much of the page is a photograph, not flat colour or text. */
  photo: number;
  /** 0 to 1: how much of the upper part looks like sky (a building seen from outside). */
  sky: number;
}

type Answer = Record<string, unknown>;

const CITIES = [
  "Navi Mumbai", "Greater Noida", "New Delhi", "Pimpri-Chinchwad", "Mumbai", "Thane", "Pune", "Nagpur", "Nashik", "Aurangabad",
  "Kolhapur", "Solapur", "Amravati", "Panvel", "Kalyan", "Dombivli", "Vasai", "Virar", "Lonavala", "Delhi", "Noida", "Gurugram",
  "Gurgaon", "Ghaziabad", "Faridabad", "Bengaluru", "Bangalore", "Mysuru", "Mysore", "Mangaluru", "Hubli", "Belagavi", "Chennai",
  "Coimbatore", "Madurai", "Trichy", "Salem", "Hosur", "Hyderabad", "Secunderabad", "Warangal", "Vijayawada", "Visakhapatnam",
  "Vizag", "Guntur", "Tirupati", "Kochi", "Ernakulam", "Thiruvananthapuram", "Kozhikode", "Thrissur", "Ahmedabad", "Gandhinagar",
  "Surat", "Vadodara", "Rajkot", "Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Indore", "Bhopal", "Jabalpur", "Gwalior",
  "Ujjain", "Raipur", "Bhilai", "Bilaspur", "Lucknow", "Kanpur", "Varanasi", "Prayagraj", "Agra", "Meerut", "Ayodhya", "Mathura",
  "Vrindavan", "Dehradun", "Haridwar", "Rishikesh", "Chandigarh", "Mohali", "Zirakpur", "Panchkula", "Ludhiana", "Amritsar",
  "Jalandhar", "Patna", "Ranchi", "Jamshedpur", "Kolkata", "Howrah", "Siliguri", "Durgapur", "Bhubaneswar", "Cuttack", "Guwahati",
  "Panaji", "Goa",
];
const CITY_NAMES: Record<string, string> = { Bangalore: "Bengaluru", Gurgaon: "Gurugram", Mysore: "Mysuru", Vizag: "Visakhapatnam", "New Delhi": "Delhi" };

/** An amenity as the form may call it, and the words brochures use for it. */
const AMENITIES: Array<[string, RegExp]> = [
  ["Swimming Pool", /\b(swimming|infinity|splash|lap)[\s-]*pool/i],
  ["Gymnasium", /\bgym(nasium)?\b|\bfitness (cent(er|re)|studio|zone)/i],
  ["Clubhouse", /\bclub[\s-]*house\b/i],
  ["Children's Play Area", /\b(kid'?s?|child(ren)?'?s?)'?[\s-]*play\b|\bplay (area|zone|ground)\b/i],
  ["24/7 Power Backup", /\bpower[\s-]*back[\s-]*up\b|\b(d\.?g\.?|generator)\s+(set|back)/i],
  ["CCTV & 24/7 Security", /\bcctv\b|\bsecurity (system|guard|cabin|personnel)|\b24\s*[x×/]\s*7\s*security/i],
  ["Covered Car Parking", /\b(covered|stilt|basement|podium)( car)? parking\b|\bspace for parking\b/i],
  ["High Speed Lifts", /\b(high[\s-]*speed|automatic|passenger|branded|spacious)[\w\s-]{0,24}\b(lifts?|elevators?)\b/i],
  ["Fire Safety System", /\bfire[\s-]*(safety|fighting|extinguisher|alarm|sprinkler)/i],
  ["Rainwater Harvesting", /\brain[\s-]*water[\s-]*harvest/i],
  ["Landscaped Garden", /\blandscap\w* (garden|area|lawn)|\bgarden area\b/i],
  ["Jogging Track", /\b(jogging|walking|cycling)[\s-]*(track|trail)/i],
  ["Yoga Zone", /\b(yoga|meditation)\b/i],
  ["Banquet Hall", /\bbanquet[\s-]*hall\b/i],
  ["Multipurpose Hall", /\b(multi[\s-]*purpose|community|party)[\s-]*hall\b/i],
  ["Indoor Games", /\bindoor games?\b|\btable tennis\b|\bsnooker\b|\bbilliards?\b/i],
  ["Conference Room", /\b(conference|meeting)[\s-]*room\b/i],
  ["Co-working Space", /\bco[\s-]*working\b/i],
  ["Mini Theatre", /\b(mini|home|open[\s-]*air)[\s-]*theat(re|er)\b/i],
  ["Spa / Steam / Sauna", /\b(spa|sauna)\b/i],
  ["Senior Citizen Area", /\bsenior[\s-]*citizens?\b/i],
  ["Sports Court", /\b(tennis|badminton|basket[\s-]*ball|squash|volley[\s-]*ball|sports?)[\s-]*court\b/i],
  ["EV Charging", /\b(ev|electric(al)?)\b[\w\s]{0,20}\bcharging\b|\bcharging points? for electric/i],
  ["Solar Power", /\bsolar\b/i],
  ["Library", /\blibrary\b/i],
  ["Salon", /\bsalon\b/i],
  ["Amphitheatre", /\bamphi[\s-]*theat(re|er)\b/i],
  ["Temple", /\btemple\b(?! road)/i],
  ["Vaastu Compliant", /\bva+stu\b/i],
  ["Gated Community", /\bgated community\b/i],
];

const SPECIFICATIONS: Array<[string, RegExp]> = [
  ["Structure", /\brcc\b|earthquake/i],
  ["Kitchen", /\bkitchen (platform|counter|sink|cabinet|dado)|\bgranite kitchen|\bmodular kitchen|\bsink with/i],
  ["Bathrooms", /\b(sanitary|bath(room)?|cp) (and|&|fittings?|wares?)|\bdado tiles? in toilet|\btoilets? (with|fitting)/i],
  ["Flooring", /\b(vitrified|ceramic|wooden|anti[\s-]*skid|marble|italian)\b[\w\s-]{0,30}\b(tiles?|floor(ing)?|finish)\b/i],
  ["Doors", /\b(doors?|door frames?)\b.*\b(flush|frame|laminate|teak|wood\w*|veneer)|\b(flush|main|entrance|wood\w*) (door|frame)/i],
  ["Windows", /\bwindows?\b|\bsliding\b.*\bdoors?\b/i],
  ["Electrical", /\b(copper|concealed|modular|electrical)\b.*\b(wiring|wirings|switch(es)?|cabling|points)\b/i],
  ["Walls and paint", /\b(emulsion|acrylic|distemper|putty|plaster)\b/i],
  ["Lifts", /\b(elevators?|lifts?)\b.*\b(equivalent|brand|make)\b/i],
  ["Water supply", /\bwater supply\b/i],
];

const NEARBY: Array<[string, RegExp]> = [
  ["Railway station", /\b(railway|metro|train)\b|\bstation\b/i],
  ["Airport", /\bairport\b/i],
  ["Hospital", /\bhospital|\bclinic\b|\bmedical\b/i],
  ["College", /\bcollege|\buniversity|\binstitute\b|\biit\b|\biim\b/i],
  ["School", /\bschool|\bvidyalaya|\bacademy\b|\binternational\b/i],
  ["Retail", /\bmall\b|\bmarket\b|\bmart\b|\bbazaa?r\b/i],
  ["Business hub", /\bit park|\btech park|\bsez\b|\bmidc\b|\bbusiness\b|\bindustrial\b/i],
  ["Highway / road", /\bhighway|\broad\b|\bexpressway|\bring road|\bflyover/i],
];

/** Titles for picture pages, from the words on the page. */
const PICTURES: Array<[string, RegExp]> = [
  ["Gymnasium", /\bgym(nasium)?\b|\bfitness\b/i],
  ["Kids Play Area", /\bkid|\bchildren/i],
  ["Swimming Pool", /\bpool\b(?! table)/i],
  ["Conference Room", /\bconference\b|\bprivate study\b/i],
  ["Banquet Hall", /\bbanquet\b/i],
  ["Clubhouse", /\bclub[\s-]*house\b/i],
  ["Outdoor Lawn", /\blawn\b/i],
  ["Garden", /\bgarden\b/i],
  ["Entertainment Lounge", /\bentertain/i],
  ["Grand Lobby", /\blobby\b|\bentrance\b/i],
  ["Terrace", /\bterrace\b|\brooftop\b/i],
  ["Living Room", /\bliving\b/i],
  ["Bedroom", /\bbed[\s-]*room\b/i],
  ["Kitchen", /\bkitchen\b/i],
  ["Amenities", /\bamenit/i],
];

const COMPANY = /\b(group|developers?|builders?|realt(y|ors?)|realties|infra\w*|constructions?|estates?|propert(y|ies)|housing|buildcon|landmarks?|ventures?|projects|promoters|(pvt\.?|private) (ltd|limited)|ltd\.?|llp)\.?$/i;
const NOT_DEVELOPER = /\b(architects?|consultants?|bank|finance|advocates?|legal|associates|structural|designers?|photograph|print|marketing by|sole selling|about|our|other|similar)\b/i;
const UNIT = String.raw`(?:sq\.?\s*(?:ft|feet|foot)|sqft|sft)\b\.?`;
const NUMBER = String.raw`\d[\d,]*(?:\.\d+)?`;

const words = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "");
const unique = <T,>(values: T[]) => Array.from(new Set(values));
const titleCase = (v: string) =>
  v === v.toUpperCase() || v === v.toLowerCase() ? v.toLowerCase().replace(/(^|[\s(&/-])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : v;
const clean = (v: string) => v.replace(/^[\s:–—|•·*>~«»_-]+|[\s:|,;–—~«»_-]+$/g, "").trim();
const pageText = (page: BrochurePage) => page.lines.map((l) => l.text).join("\n");
/** The one value all matches agree on, otherwise "". */
const agreed = (values: string[]) => (unique(values).length === 1 ? values[0] : "");

/** "Label: value" on one line, or the value on the next line when the label stands alone. */
function labelled(lines: string[], label: RegExp): string {
  for (const [i, line] of lines.entries()) {
    const m = line.match(label);
    if (!m || m.index === undefined || m.index > 3) continue;
    const rest = clean(line.slice(m.index + m[0].length));
    if (rest) return rest;
    if (lines[i + 1]) return clean(lines[i + 1]);
  }
  return "";
}

/** Long text about the builder: its other projects must not be read as facts of this one. */
function isDeveloperPage(page: BrochurePage): boolean {
  if (page.source !== "page") return false;
  const text = pageText(page);
  return (
    text.length > 500 &&
    /\b(years|founded|established|vision|legacy|track record|experience)\b/i.test(text) &&
    (/^\s*about (us|the (developers?|builders?|group|company))/im.test(text) ||
      page.lines.some((l) => l.text.length < 45 && COMPANY.test(clean(l.text)) && !NOT_DEVELOPER.test(l.text)))
  );
}

function findRera(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(
    /\b(P\d{11}|PR[MJ]?\/[A-Z]{2}\/[A-Z0-9/.-]{8,60}|UPRERAPRJ\d{3,9}|TN\/\d{1,3}\/[A-Z]+\/\d{1,5}\/\d{4}|RAJ\/P\/\d{4}\/\d{2,6}|P-[A-Z]{3}-\d{2}-\d{2,6}|(?:RC\/REP\/)?HARERA\/[A-Z0-9/.-]{6,60}|PBRERA-[A-Z0-9-]{6,30}|K-RERA\/PRJ\/[A-Z0-9/]{5,40}|WBRERA\/P\/[A-Z0-9/]{5,40})/g,
  )) found.push(m[1]);
  if (!found.length) {
    for (const m of text.matchAll(/(.{0,20})\bRERA\b[^\S\n]*(?:registration|regn?\.?|reg\.)?[^\S\n]*(?:numbers?|nos?\.?|#)?[^\S\n]*(?:is\b)?[^\S\n]*[:.–-]*\s*([A-Z0-9][A-Z0-9/-]{5,50})/gi)) {
      if (/\d{2}/.test(m[2]) && !/agent|broker/i.test(m[1])) found.push(m[2]);
    }
  }
  return unique(found.map((v) => v.replace(/[.\-/]+$/, "")));
}

interface Money {
  rupees: number;
  printed: string;
  line: string;
  /** "onwards", "starting"… */
  from: boolean;
}
const SIDE_COST = /\b(book(ing)?|token|maintenance|parking|stamp|gst|registration|charges?|deposit|save|offer|discount|off|loan|emi|rent(al)?|club|corpus|turnover)\b/i;

function findMoney(line: string): Money[] {
  if (SIDE_COST.test(line) || new RegExp(`(/|per)\\s*${UNIT}`, "i").test(line)) return [];
  const out: Money[] = [];
  for (const m of line.matchAll(new RegExp(`(₹|\\brs\\.?|\\binr)?\\s*(${NUMBER})\\s*(lakhs?|lacs?|l|crores?|cr)?(?![\\w])`, "gi"))) {
    const value = Number(m[2].replace(/,/g, ""));
    const unit = (m[3] || "").toLowerCase();
    if (!unit && !(m[1] && value >= 100_000)) continue;
    if (unit === "l" && !m[1]) continue; // "3 L" may be litres
    const rupees = Math.round(value * (unit.startsWith("l") ? 1e5 : unit.startsWith("c") ? 1e7 : 1));
    if (rupees >= 100_000) out.push({ rupees, printed: m[0].trim(), line, from: /\b(start\w*|from|onwards?)\b|@/i.test(line) });
  }
  return out;
}

interface Found {
  answer: Answer;
  notes: string[];
}

/** Facts of one source: the brochure, or what staff typed. */
function readText(pages: BrochurePage[]): Found {
  const notes: string[] = [];
  const answer: Answer = {};
  const facts = pages.filter((p) => !isDeveloperPage(p));
  const all = pages.flatMap((p) => p.lines.map((l) => l.text));
  const lines = facts.flatMap((p) => p.lines.map((l) => l.text));
  const allText = all.join("\n");
  const text = lines.join("\n");
  const set = (key: string, value: unknown) => {
    if (Array.isArray(value) ? value.length : value) answer[key] = value;
  };

  /* name, developer */
  set("name", labelled(all, /^(project name|name of (the )?project|project)\s*[:–-]+\s*/i).slice(0, 80));
  set("developerName", developerName(all));

  /* RERA */
  const rera = findRera(allText);
  set("reraNumber", rera[0]);
  if (rera.length > 1) notes.push(`${rera.length} RERA numbers are printed (${rera.slice(0, 4).join(", ")}). The first one is filled in.`);

  /* place */
  const address = findAddress(all);
  const cityIn = (source: string) => {
    let best = "";
    let most = 0;
    let rest = source;
    for (const city of CITIES) {
      const pattern = new RegExp(`\\b${city.replace("-", "[\\s-]?")}\\b`, "gi");
      const count = (rest.match(pattern) ?? []).length;
      if (count > most) [best, most] = [city, count];
      rest = rest.replace(pattern, " "); // "Navi Mumbai" is not also "Mumbai"
    }
    return CITY_NAMES[best] ?? best;
  };
  const city = clean(labelled(all, /^city\s*[:–-]+\s*/i)) || cityIn(address) || cityIn(text) || cityIn(allText);
  set("city", city);
  set("address", address);
  const parts = address.split(",").map(clean).filter(Boolean);
  const cityAt = parts.findIndex((p) => city && cityIn(p) === city);
  const places = (cityAt >= 0 ? parts.slice(0, cityAt) : parts).filter((p) => !/\d|\b(near|opp\w*|behind|beside|next to|off|road|plot|survey)\b/i.test(p));
  set("locality", labelled(all, /^(locality|area)\s*[:–-]+\s*/i) || places[places.length - 1]);

  /* price */
  const scannedLines = new Set(facts.filter((p) => p.scanned).flatMap((p) => p.lines.map((l) => l.text)));
  // the scanner can read ₹ as a digit ("₹75" as "275"), so a scanned price needs a readable "Rs"
  const sure = (m: Money) => !scannedLines.has(m.line) || /^(rs|inr)/i.test(m.printed);
  const money = lines.filter((l) => !/\bbhk\b/i.test(l)).flatMap(findMoney);
  const doubtful = money.filter((m) => !sure(m));
  const prices = money.filter(sure);
  const starting = prices.filter((m) => m.from);
  const price = Math.min(...(starting.length ? starting : prices).map((m) => m.rupees));
  const priceLabel = labelled(all, /^(total |starting |base )?(price|cost|budget)\s*[:–-]+\s*/i);
  const labelledPrice = priceLabel ? findMoney(/₹|rs|inr/i.test(priceLabel) ? priceLabel : `Rs ${priceLabel}`).filter(() => !scannedLines.has(priceLabel))[0] : undefined;
  if (labelledPrice) set("price", labelledPrice.rupees);
  else if (Number.isFinite(price)) {
    set("price", price);
    if (unique(prices.map((m) => m.rupees)).length > 1) notes.push("More than one price is printed. The lowest starting price is filled in.");
  }
  if (answer.price && (starting.length || labelledPrice?.from)) set("priceNote", "Onwards");
  for (const line of unique(doubtful.map((m) => m.line)).slice(0, 3)) {
    notes.push(`A price is printed in a picture: “${line.slice(0, 90)}”. Enter it yourself, the scanner can misread prices.`);
  }
  const perSqft = lines.flatMap((l) =>
    Array.from(l.matchAll(new RegExp(`(₹|\\brs\\.?|\\binr)\\s*(${NUMBER})\\s*(?:/-)?\\s*(?:/|per)\\s*${UNIT}`, "gi")))
      .filter((m) => !SIDE_COST.test(l) && (m[1] !== "₹" || !scannedLines.has(l)))
      .map((m) => String(Number(m[2].replace(/,/g, "")))),
  );
  if (agreed(perSqft)) set("pricePerSqft", Number(perSqft[0]));

  /* unit types */
  const { types, problems } = unitTypes(facts);
  set("configurations", types);
  notes.push(...problems);

  /* size of the project */
  const one = (pattern: RegExp, format: (m: RegExpMatchArray) => string) => agreed(Array.from(text.matchAll(pattern)).map(format));
  set("landArea", one(/\b(\d+(?:\.\d+)?)\s*(?:\+\s*)?acres?\b/gi, (m) => `${m[1]} acres`));
  set("towers", one(/\b(\d{1,2})\s*(?:\w+\s+)?(?:towers|wings)\b/gi, (m) => m[1]));
  set("floors", one(/\bG\s*\+\s*(\d{1,2})\b/g, (m) => `G+${m[1]}`) || one(/\b(\d{1,2})[\s-]*(?:storey|storied|storeyed|floors)\b/gi, (m) => m[1]));
  set("units", one(/\b(\d{2,4})\s*(?:\w+\s+)?(?:units|apartments|flats|homes|residences)\b/gi, (m) => m[1]));

  /* possession, furnishing */
  const possession = text.match(/\b(?:possession|completion|handover)\b[^\n\d]{0,24}?((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s*(?:20\d{2})|q[1-4]\s*,?\s*20\d{2}|20\d{2})\b/i);
  set("completionNote", possession ? titleCase(possession[1]) : "");
  const furnishing = unique((text.match(/\b(un|semi|fully)[\s-]*furnished\b/gi) ?? []).map(words));
  if (furnishing.length === 1) set("furnishing", furnishing[0]);

  /* amenities and specifications */
  // a long sentence may only compare or describe; lists are short lines
  const short = lines.filter((l) => l.length <= 110);
  set("amenities", AMENITIES.filter(([, pattern]) => short.some((l) => pattern.test(l))).map(([name]) => name));
  const specs = SPECIFICATIONS.map(([label]) => ({ label, values: [] as string[] }));
  for (const line of lines.filter((l) => l.length >= 14 && l.length <= 160)) {
    const i = SPECIFICATIONS.findIndex(([, pattern]) => pattern.test(line));
    if (i >= 0) specs[i].values.push(clean(line));
  }
  const found = specs.filter((s) => s.values.length);
  // one stray word is not a specification list
  if (found.length >= 3) set("specifications", found.map((s) => ({ group: "Specifications", label: s.label, value: unique(s.values).join("; ") })));

  /* places nearby */
  const nearby = lines.flatMap((line) => {
    const m = line.match(/^(.{3,60}?)[\s:.–—-]+(\d+(?:\.\d+)?)\s*(kms?|m|mtrs?|meters?|metres?|mins?|minutes?)\b\.?/i);
    if (!m || !/[a-z]{3}/i.test(m[1]) || /\bbhk\b|\bsq|\bheight\b|\bwide\b|\bceiling\b/i.test(line)) return [];
    const name = clean(m[1]);
    const unit = /^k/i.test(m[3]) ? "km" : /^mi/i.test(m[3]) ? "min" : "m";
    const kind = NEARBY.find(([, pattern]) => pattern.test(name))?.[0];
    return kind ? [{ kind, name, distance: `${m[2]} ${unit}` }] : [];
  });
  set("nearby", nearby);

  /* texts, word for word */
  set("aboutUs", paragraph(facts, /^(about (the )?project|project overview|overview|introduction|about (?!us\b|the (developer|builder|group|company))[\w' ]{3,40})$/i));
  set("developerAbout", developerAbout(pages, String(answer.developerName ?? "")));

  const contacts = unique([
    ...(allText.match(/(?<![\d/-])(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d/-])/g) ?? []),
    ...(allText.match(/[\w.+-]+@[\w-]+\.[\w.]{2,}/g) ?? []).map((v) => v.toLowerCase()),
  ]).slice(0, 5);
  if (contacts.length) notes.push(`Contact printed in the brochure: ${contacts.join(", ")}. The project form has no field for it.`);
  return { answer, notes };
}

function findAddress(lines: string[]): string {
  const stop = /^(contact|call|phone|tel|mob|email|e-mail|website|www|rera|architect|developer|promoter|corporate|office|regd|price|possession)|@|\bwww\./i;
  const label = /^(site address|project address|site location|site office|site|address|location)\s*[:–-]+\s*/i;
  for (const [i, line] of lines.entries()) {
    const m = line.match(label);
    if (!m) continue;
    const parts = [line.slice(m[0].length)];
    for (const next of lines.slice(i + 1, i + 4)) {
      if (/\b\d{3}\s?\d{3}\b/.test(parts.join(" ")) || stop.test(next) || next.length > 110 || /^[\w ]{2,24}:/.test(next)) break;
      if (!parts[0] || /,\s*$/.test(parts[parts.length - 1]) || /\b\d{6}\b/.test(next)) parts.push(next);
      else break;
    }
    const value = clean(parts.join(" ").replace(/\s+/g, " "));
    if (value.length > 8) return value;
  }
  const place = /\b(near|opp\.?|opposite|behind|road|rd\.?|nagar|chowk|sector|highway|village|taluka|layout|colony|marg|phase|cross|plot no|survey no|s\.? ?no)\b/gi;
  const city = new RegExp(`\\b(${CITIES.join("|")})\\b`, "i");
  let best = "";
  let bestScore = 0;
  for (const [i, line] of lines.entries()) {
    if (line.length < 15 || line.length > 160 || !line.includes(",") || stop.test(line)) continue;
    if (/\b(office|regd)\b/i.test(line) || /\b(corporate|head|regd|registered|regional)\b.*\boffice\b|\boffice\s*:?$/i.test(lines[i - 1] ?? "")) continue;
    const signs = unique((line.match(place) ?? []).map((v) => v.toLowerCase())).length;
    const score = signs * 2 + (city.test(line) ? 2 : 0) + (/\b\d{3}\s?\d{3}\b/.test(line) ? 2 : 0);
    if (signs && score > bestScore) [best, bestScore] = [line, score];
  }
  return bestScore >= 4 ? clean(best) : "";
}

const isCompany = (v: string) => v.length >= 5 && v.length <= 60 && COMPANY.test(v) && !NOT_DEVELOPER.test(v) && v.split(/\s+/).length >= 2 && v.split(/\s+/).length <= 8;

function developerName(lines: string[]): string {
  const names: string[] = [];
  const add = (v: string) => {
    const name = clean(v).replace(/\.$/, "");
    if (name && !names.some((n) => words(n) === words(name))) names.push(name);
  };
  const label = /^(?:(?:developed|promoted|built|presented) by|(?:an? |another )?(?:\w+ )?(?:project|development|venture) (?:by|of)|(?:name of (?:the )?)?(?:developers?|promoters?|builders?)(?: name)?(?=\s*(?:[:–-]|$)))\s*[:–-]*\s*/i;
  for (const [i, line] of lines.entries()) {
    const m = line.match(label);
    if (!m) continue;
    const rest = clean(line.slice(m[0].length));
    if (rest && rest.length <= 80) {
      add(rest);
      break;
    }
    for (const next of lines.slice(i + 1, i + 4)) {
      if (!isCompany(clean(next))) break;
      add(next);
    }
    if (names.length) break;
  }
  if (!names.length) {
    const count = new Map<string, number>();
    for (const line of lines.map(clean).filter(isCompany)) count.set(words(line), (count.get(words(line)) ?? 0) + 1);
    const [best] = Array.from(count).sort((a, b) => b[1] - a[1])[0] ?? [];
    const line = lines.map(clean).find((l) => words(l) === best);
    if (line) add(line);
  }
  // the same name may be printed better elsewhere: "RSANDESH Group" and "R Sandesh Group"
  return names
    .map((name) => {
      const same = lines.map((l) => clean(l).replace(/\.$/, "")).filter((l) => words(l) === words(name));
      const quality = (v: string) => (v.match(/[a-z]/g)?.length ?? 0) + (v.match(/ /g)?.length ?? 0) * 2;
      return titleCase(same.sort((a, b) => quality(b) - quality(a))[0] ?? name);
    })
    .join(" & ")
    .slice(0, 160);
}

function unitTypes(pages: BrochurePage[]) {
  const problems: string[] = [];
  const types = new Map<string, { kind: string; areas: Array<{ value: number; type: string }>; prices: number[] }>();
  const area = new RegExp(`(${NUMBER})(?:\\s*(?:-|–|to)\\s*(${NUMBER}))?\\s*${UNIT}`, "gi");
  const areaType = (v: string) =>
    /super/i.test(v) ? "Super built-up area" : /built/i.test(v) ? "Built-up area" : /carpet/i.test(v) ? "Carpet area" : "";
  for (const page of pages) {
    const lines = page.lines.map((l) => l.text);
    for (const [i, line] of lines.entries()) {
      const names: string[] = [];
      for (const m of line.matchAll(/\b((?:[1-9](?:\.5)?\s*(?:,|&|\/|and|-|to)\s*)*[1-9](?:\.5)?)\s*-?\s*(BHK|RK)\b/gi)) {
        for (const n of m[1].match(/[1-9](?:\.5)?/g) ?? []) names.push(`${n} ${m[2].toUpperCase()}`);
      }
      const kind = /\bvillas?\b/i.test(line) ? "Villa" : /\bpenthouses?\b/i.test(line) ? "Penthouse" : /\b(flats?|apartments?)\b/i.test(line) ? "Flat" : "";
      for (const name of names) {
        const type = types.get(name) ?? { kind: "", areas: [], prices: [] };
        type.kind ||= kind;
        types.set(name, type);
        if (names.length > 1) continue; // which size belongs to which type is not clear
        const near = [line];
        for (const next of lines.slice(i + 1, i + 3)) {
          if (/\b(BHK|RK)\b/i.test(next)) break;
          near.push(next);
        }
        const block = near.join(" ");
        for (const a of block.matchAll(area)) {
          for (const v of [a[1], a[2]]) {
            const value = Number((v ?? "").replace(/,/g, ""));
            if (value >= 150 && value <= 20_000) type.areas.push({ value, type: areaType(block) });
          }
        }
        // ₹ is often misread by the scanner
        for (const m of near.flatMap(findMoney)) if (!page.scanned || /^(rs|inr)/i.test(m.printed)) type.prices.push(m.rupees);
      }
    }
  }
  const rows = Array.from(types)
    .sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
    .map(([name, { kind, areas, prices }]) => {
      const kinds = unique(areas.map((a) => a.type));
      const values = unique(areas.map((a) => a.value)).sort((a, b) => a - b);
      const format = (n: number) => n.toLocaleString("en-IN");
      let size = "";
      if (values.length && kinds.length === 1) {
        size = values.length === 1 ? `${format(values[0])} sq ft` : `${format(values[0])} to ${format(values[values.length - 1])} sq ft`;
      } else if (values.length) problems.push(`${name}: different kinds of area are printed. Enter the right one.`);
      return { name, kind, area: size, areaType: size ? kinds[0] : "", price: prices.length ? Math.min(...prices) : null };
    });
  return { types: rows, problems };
}

/** The text under a heading, until the next heading. */
function paragraph(pages: BrochurePage[], heading: RegExp): string {
  for (const page of pages) {
    const lines = page.lines.map((l) => l.text.trim());
    const at = lines.findIndex((l) => heading.test(clean(l)));
    if (at < 0) continue;
    const text = body(lines.slice(at + 1));
    if (text.length >= 120) return text.slice(0, 3000);
  }
  return "";
}

function body(lines: string[]): string {
  const out: string[] = [];
  for (const line of lines) {
    // a short line that ends a sentence still belongs to the text
    if (line.length < 30 && !(out.length && /[a-z,.]$/.test(line) && /^[a-z]/.test(line))) {
      if (out.length) break;
      continue;
    }
    out.push(line);
  }
  const text = out.join(" ").replace(/(\w)- (?=[a-z])/g, "$1-").replace(/\s+/g, " ").trim();
  // stop at the last full sentence
  const end = text.lastIndexOf(".");
  return end > text.length * 0.6 ? text.slice(0, end + 1) : text;
}

function developerAbout(pages: BrochurePage[], developer: string): string {
  const about = paragraph(pages, /^about (us|the (developers?|builders?|group|company))$/i);
  if (about) return about;
  const names = developer.split(" & ").filter(Boolean);
  const texts = names.flatMap((name) => {
    for (const page of pages.filter(isDeveloperPage)) {
      const lines = page.lines.map((l) => l.text.trim());
      const at = lines.findIndex((l) => words(l) === words(name));
      const text = at < 0 ? "" : body(lines.slice(at + 1));
      if (text.length >= 120) return [names.length > 1 ? `${name}: ${text}` : text];
    }
    return [];
  });
  return texts.join("\n\n").slice(0, 4000);
}

/** "Empire_Lashkaribag__final(2).pdf" → "Empire Lashkaribag" */
export function nameFromFile(fileName: string): string {
  const name = fileName
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[_\-.+()[\]]+/g, " ")
    .replace(/\b(e?brochures?|final|copy|new|low|high|res|resolution|web|print|pdf|compressed|project|document|scan(ned)?|file|img|image|whatsapp|v?\d+|download(ed)?|info(rmation)?|details?|booklet|leaflet|flyer)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return /[a-z]{3}/i.test(name) ? titleCase(name).slice(0, 80) : "";
}

function projectName(pages: BrochurePage[], fileName: string): { name: string; note: string } {
  const fromFile = nameFromFile(fileName);
  const text = words(pages.map(pageText).join(" "));
  const tokens = fromFile.split(" ").filter(Boolean);
  for (let n = tokens.length; n > 0; n--) {
    const part = tokens.slice(0, n).join(" ");
    if (words(part).length >= 4 && text.includes(words(part))) return { name: part, note: "Project name was taken from the file name. Check it." };
  }
  // the biggest line of the first pages, if the brochure repeats it (a slogan is printed once);
  // the scanner's letter sizes are not reliable enough
  const big = pages
    .filter((p) => p.source === "page" && !p.scanned && p.number <= 3)
    .flatMap((p) => p.lines)
    .filter((l) => {
      const v = clean(l.text);
      return v.length >= 4 && v.length <= 45 && /[a-z]{3}/i.test(v) && !/\b(welcome|brochure|bhk|amenit|location|price|contact|specification|plan|about|premium|luxur\w*|launch\w*|live|life|homes?)\b/i.test(v) && !isCompany(v) && text.split(words(v)).length > 2;
    })
    .sort((a, b) => b.size - a.size)[0];
  if (big) return { name: titleCase(clean(big.text)), note: "Project name is the biggest repeated line on the first pages. Check it." };
  return fromFile ? { name: fromFile, note: "Project name was taken from the file name. Check it." } : { name: "", note: "" };
}

/* pictures */

const PHOTO = 0.45;

function choosePictures(pages: BrochurePage[]) {
  const pictures: Array<{ source: string; number: number; use: string; title: string }> = [];
  const candidates = pages.filter((p) => p.source !== "notes");
  for (const page of candidates) {
    const text = pageText(page);
    if (page.photo >= PHOTO || text.length > 700) continue;
    const use = /\bmaster\s*(plan|layout)\b/i.test(text)
      ? "master"
      : /\b(site|layout)\s*plan\b/i.test(text)
        ? "site"
        : /\b\d(\.5)?\s*(BHK|RK)\b/i.test(text) && /\b(kitchen|dining|bed|toilet|balcony|living|flat|plan|type)\b/i.test(text)
          ? "unit"
          : /\b(basement|(ground|first|typical|podium|refuge|recreational)\s*floor|floor\s*plan)\b/i.test(text)
            ? "floor"
            : "";
    if (!use) continue;
    const types = unique((text.match(/\b\d(\.5)?\s*(BHK|RK)\b/gi) ?? []).map((v) => v.toUpperCase().replace(/\s*(BHK|RK)/, " $1")));
    const floor = text.match(/\b(basement|(ground|first|typical|podium|refuge|recreational)\s*floor)\b/i)?.[0];
    const title = use === "unit" ? `${types.join(" and ")} plan` : use === "floor" ? (floor ? `${titleCase(floor.toLowerCase())} plan` : "Floor plan") : use === "master" ? "Master plan" : "Site plan";
    pictures.push({ source: page.source, number: page.number, use, title });
  }
  const photos = candidates.filter((p) => p.photo >= PHOTO && !pictures.some((x) => x.source === p.source && x.number === p.number));
  // a building under the sky sells better than a room, and little text is better than much
  const score = (p: BrochurePage) => p.photo + p.sky * 2 - Math.min(0.4, pageText(p).length / 2000);
  const cover = [...photos].sort((a, b) => score(b) - score(a))[0];
  const used = new Set<string>();
  const others = photos
    .filter((p) => p !== cover)
    .map((p) => {
      const text = pageText(p);
      // the first words decide: they are usually the title
      const hit = PICTURES.map(([name, pattern]) => ({ name, at: text.search(pattern) }))
        .filter((x) => x.at >= 0)
        .sort((a, b) => a.at - b.at)[0];
      const title = hit && !used.has(hit.name) ? hit.name : "";
      used.add(title);
      return { page: p, title };
    })
    .sort((a, b) => Number(Boolean(b.title)) - Number(Boolean(a.title)) || score(b.page) - score(a.page));
  const features = others.filter((o) => o.title && o.title !== "Amenities").slice(0, 3);
  // plans last: when there are too many pictures, the cover and features stay
  return [
    ...(cover ? [{ source: cover.source, number: cover.number, use: "cover", title: "" }] : []),
    ...features.map((o) => ({ source: o.page.source, number: o.page.number, use: "feature", title: o.title })),
    ...pictures.slice(0, 4),
    ...others.filter((o) => !features.includes(o)).map((o) => ({ source: o.page.source, number: o.page.number, use: "gallery", title: o.title })),
  ];
}

/** Brochure pages, photos and staff's own text → an answer for `toProjectDraft`. */
export function readBrochureFacts(
  pages: BrochurePage[],
  options: { fileName: string; amenities: string[]; furnishing: string[] },
): Answer {
  const material = pages.filter((p) => p.source !== "notes" && p.lines.length);
  const brochure = readText(material);
  const typed = readText(pages.filter((p) => p.source === "notes"));
  // what staff typed is newer than the brochure
  const answer: Answer = { ...brochure.answer, ...typed.answer };
  const uncertain = [...brochure.notes, ...typed.notes.filter((n) => !n.startsWith("Contact"))];
  if (typed.answer.price && !typed.answer.priceNote) delete answer.priceNote;
  if (Array.isArray(brochure.answer.amenities) && Array.isArray(typed.answer.amenities)) {
    answer.amenities = unique([...brochure.answer.amenities, ...typed.answer.amenities]);
  }
  if (!answer.name) {
    const { name, note } = projectName(material, options.fileName);
    answer.name = name;
    if (note) uncertain.unshift(note);
  }

  // the names this agency's form uses
  const text = [...material.filter((p) => !isDeveloperPage(p)), ...pages.filter((p) => p.source === "notes")].map(pageText).join("\n");
  const found = Array.isArray(answer.amenities) ? (answer.amenities as string[]) : [];
  const fromList = options.amenities.filter((option) => option.length >= 4 && new RegExp(`\\b${option.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text));
  answer.amenities = unique([
    ...fromList,
    ...found.map((name) => {
      const pattern = AMENITIES.find(([n]) => n === name)?.[1];
      const same = options.amenities.find((o) => words(o) === words(name) || pattern?.test(o));
      return same ?? name;
    }),
  ]);
  const furnishing = options.furnishing.find((o) => words(o) === answer.furnishing);
  if (furnishing) answer.furnishing = furnishing;

  const scanned = material.filter((p) => p.scanned).length;
  if (scanned) uncertain.unshift(`${scanned} page(s) or photo(s) had no readable text and were scanned. Letters and numbers can be wrong, so compare them with the brochure.`);
  answer.pictures = choosePictures(pages);
  answer.uncertain = uncertain;
  return answer;
}
