import type { NormalisedSanctionsEntry, SanctionsTargetType } from "../contracts";

/**
 * Sanctions feed parsers (Milestone 3O, s.3).
 *
 * Parse the official machine-readable formats (XML and CSV) into the shared
 * {@link NormalisedSanctionsEntry} shape, so the whole pipeline reuses the 3N
 * matching engine. Pure and deterministic — no network, no clock. Malformed input
 * is rejected with a structured {@link SanctionsParseError} rather than producing
 * partial silent output.
 *
 * The XML/CSV schema below is the Enluka canonical interchange used by the fixture
 * feed. When live UK ingestion is enabled (3O staging, behind the flag + guard),
 * the UKSanctionsListFeedAdapter maps the confirmed official OFSI fields onto this
 * same canonical shape; that official field mapping is completed once the source
 * schema is confirmed. Nothing here assumes an undocumented API.
 */

export const PARSER_VERSION = "sanctions-parser-v1";

export class SanctionsParseError extends Error {
  readonly category: "MALFORMED_XML" | "MALFORMED_CSV" | "MISSING_FIELD" | "EMPTY";
  constructor(category: SanctionsParseError["category"], message: string) {
    super(message);
    this.name = "SanctionsParseError";
    this.category = category;
  }
}

// ---------------------------------------------------------------------------
// Minimal XML parser (elements, attributes, text, self-closing, comments, decl).
// Sufficient for the canonical sanctions schema; rejects malformed input.
// ---------------------------------------------------------------------------

interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function parseXmlToTree(xml: string): XmlNode {
  let i = 0;
  const n = xml.length;

  const skipDeclAndComments = () => {
    let progressed = true;
    while (progressed) {
      progressed = false;
      while (i < n && /\s/.test(xml[i])) i++;
      if (xml.startsWith("<?", i)) {
        const end = xml.indexOf("?>", i);
        if (end === -1) throw new SanctionsParseError("MALFORMED_XML", "Unterminated XML declaration.");
        i = end + 2;
        progressed = true;
      } else if (xml.startsWith("<!--", i)) {
        const end = xml.indexOf("-->", i);
        if (end === -1) throw new SanctionsParseError("MALFORMED_XML", "Unterminated comment.");
        i = end + 3;
        progressed = true;
      }
    }
  };

  const parseElement = (): XmlNode => {
    if (xml[i] !== "<") throw new SanctionsParseError("MALFORMED_XML", "Expected '<'.");
    i++;
    let tag = "";
    while (i < n && !/[\s/>]/.test(xml[i])) tag += xml[i++];
    if (!tag) throw new SanctionsParseError("MALFORMED_XML", "Empty tag name.");
    const attrs: Record<string, string> = {};
    // Attributes.
    while (i < n) {
      while (i < n && /\s/.test(xml[i])) i++;
      if (xml[i] === "/" || xml[i] === ">") break;
      let name = "";
      while (i < n && !/[\s=/>]/.test(xml[i])) name += xml[i++];
      while (i < n && /\s/.test(xml[i])) i++;
      if (xml[i] === "=") {
        i++;
        while (i < n && /\s/.test(xml[i])) i++;
        const quote = xml[i];
        if (quote !== '"' && quote !== "'") throw new SanctionsParseError("MALFORMED_XML", "Unquoted attribute.");
        i++;
        let value = "";
        while (i < n && xml[i] !== quote) value += xml[i++];
        if (i >= n) throw new SanctionsParseError("MALFORMED_XML", "Unterminated attribute.");
        i++;
        attrs[name] = decodeEntities(value);
      }
    }
    const node: XmlNode = { tag, attrs, children: [], text: "" };
    if (xml[i] === "/") {
      i++;
      if (xml[i] !== ">") throw new SanctionsParseError("MALFORMED_XML", "Malformed self-closing tag.");
      i++;
      return node;
    }
    if (xml[i] !== ">") throw new SanctionsParseError("MALFORMED_XML", "Expected '>'.");
    i++;
    // Children / text until closing tag.
    let text = "";
    while (i < n) {
      if (xml.startsWith("</", i)) {
        i += 2;
        let closeTag = "";
        while (i < n && xml[i] !== ">") closeTag += xml[i++];
        if (xml[i] !== ">") throw new SanctionsParseError("MALFORMED_XML", "Unterminated closing tag.");
        i++;
        if (closeTag.trim() !== tag) throw new SanctionsParseError("MALFORMED_XML", `Mismatched tag: ${tag} vs ${closeTag}.`);
        node.text = decodeEntities(text).trim();
        return node;
      }
      if (xml.startsWith("<!--", i)) {
        const end = xml.indexOf("-->", i);
        if (end === -1) throw new SanctionsParseError("MALFORMED_XML", "Unterminated comment.");
        i = end + 3;
        continue;
      }
      if (xml[i] === "<") {
        node.children.push(parseElement());
      } else {
        text += xml[i++];
      }
    }
    throw new SanctionsParseError("MALFORMED_XML", `Unterminated element: ${tag}.`);
  };

  skipDeclAndComments();
  if (i >= n) throw new SanctionsParseError("EMPTY", "No XML content.");
  return parseElement();
}

function childrenNamed(node: XmlNode, tag: string): XmlNode[] {
  return node.children.filter((c) => c.tag === tag);
}
function childText(node: XmlNode, tag: string): string {
  return childrenNamed(node, tag)[0]?.text ?? "";
}

function toTargetType(raw: string): SanctionsTargetType {
  const v = raw.trim().toUpperCase();
  if (v === "PERSON" || v === "INDIVIDUAL") return "PERSON";
  if (v === "ORGANISATION" || v === "ENTITY" || v === "ORGANIZATION") return "ORGANISATION";
  if (v === "VESSEL" || v === "AIRCRAFT") return v as SanctionsTargetType;
  return "UNKNOWN";
}

function emptyEntry(id: string, targetType: SanctionsTargetType): NormalisedSanctionsEntry {
  return {
    sourceUniqueId: id,
    targetType,
    officialNames: [],
    aliases: [],
    weakAliases: [],
    nonLatinNames: [],
    regime: null,
    designationSource: null,
    sanctionsImposed: null,
    designationDate: null,
    datesOfBirth: [],
    nationalities: [],
    addresses: [],
    passports: [],
    nationalIdentifiers: [],
    companyRegistrationNumbers: [],
    associatedOrganisations: [],
    statementOfReasons: null,
    sourceUrl: null,
    snapshotDate: null,
  };
}

/** Parse canonical sanctions XML into normalised entries. */
export function parseSanctionsXml(xml: string): NormalisedSanctionsEntry[] {
  const root = parseXmlToTree(xml);
  const designations = childrenNamed(root, "designation");
  if (designations.length === 0) throw new SanctionsParseError("EMPTY", "No designations found.");

  return designations.map((d) => {
    const id = childText(d, "uniqueId");
    if (!id) throw new SanctionsParseError("MISSING_FIELD", "Designation is missing uniqueId.");
    const entry = emptyEntry(id, toTargetType(childText(d, "type")));

    const officialNames: string[] = [];
    const aliases: string[] = [];
    const weakAliases: string[] = [];
    const nonLatin: string[] = [];
    for (const namesNode of childrenNamed(d, "names")) {
      for (const nameNode of childrenNamed(namesNode, "name")) {
        const type = (nameNode.attrs.type ?? "official").toLowerCase();
        const full = childText(nameNode, "full") || nameNode.text;
        if (!full) continue;
        if (type === "alias") aliases.push(full);
        else if (type === "weak_alias" || type === "weak") weakAliases.push(full);
        else if (type === "non_latin" || type === "nonlatin") nonLatin.push(full);
        else officialNames.push(full);
      }
    }

    const addresses: string[] = [];
    for (const addrsNode of childrenNamed(d, "addresses")) {
      for (const addr of childrenNamed(addrsNode, "address")) {
        const line = childText(addr, "line");
        const country = childText(addr, "country");
        const combined = [line, country].filter(Boolean).join(", ");
        if (combined) addresses.push(combined);
      }
    }

    const passports: string[] = [];
    const nationalIds: string[] = [];
    const companyRegs: string[] = [];
    for (const idsNode of childrenNamed(d, "identifiers")) {
      for (const idNode of childrenNamed(idsNode, "identifier")) {
        const type = (idNode.attrs.type ?? "other").toLowerCase();
        const value = childText(idNode, "value") || idNode.text;
        if (!value) continue;
        if (type === "passport") passports.push(value);
        else if (type === "national_id" || type === "nationalid") nationalIds.push(value);
        else if (type === "company_registration" || type === "companyreg") companyRegs.push(value);
      }
    }

    const regimeLinks = childrenNamed(d, "regimes").flatMap((r) => childrenNamed(r, "regime"));
    const firstRegime = regimeLinks[0];

    return {
      ...entry,
      officialNames,
      aliases,
      weakAliases,
      nonLatinNames: nonLatin,
      regime: firstRegime ? childText(firstRegime, "name") || firstRegime.text : null,
      designationSource: firstRegime ? childText(firstRegime, "source") || null : null,
      sanctionsImposed: firstRegime ? childText(firstRegime, "imposed") || null : null,
      designationDate: childText(d, "designationDate") || null,
      datesOfBirth: childrenNamed(d, "dateOfBirth").map((x) => x.text).filter(Boolean),
      nationalities: childrenNamed(d, "nationality").map((x) => x.text).filter(Boolean),
      addresses,
      passports,
      nationalIdentifiers: nationalIds,
      companyRegistrationNumbers: companyRegs,
      statementOfReasons: childText(d, "statementOfReasons") || null,
    };
  });
}

// ---------------------------------------------------------------------------
// CSV parser (RFC4180-ish: quoted fields, embedded commas/newlines, "" escape).
// One row per designation; multi-valued fields are ';'-separated within a cell.
// ---------------------------------------------------------------------------

function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  let i = 0;
  const n = csv.length;
  while (i < n) {
    const c = csv[i];
    if (inQuotes) {
      if (c === '"') {
        if (csv[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i++;
        }
      } else {
        field += c;
        i++;
      }
    } else if (c === '"') {
      inQuotes = true;
      i++;
    } else if (c === ",") {
      row.push(field);
      field = "";
      i++;
    } else if (c === "\r") {
      i++;
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
    } else {
      field += c;
      i++;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

function splitMulti(cell: string): string[] {
  return (cell ?? "").split(";").map((s) => s.trim()).filter(Boolean);
}

/**
 * Parse canonical sanctions CSV. Required header columns:
 * uniqueId,type,officialNames,aliases,weakAliases,nonLatinNames,datesOfBirth,
 * nationalities,addresses,passports,nationalIds,companyRegs,regime,designationSource,
 * sanctionsImposed,designationDate,statementOfReasons
 */
export function parseSanctionsCsv(csv: string): NormalisedSanctionsEntry[] {
  const rows = parseCsv(csv);
  if (rows.length < 2) throw new SanctionsParseError("EMPTY", "CSV has no data rows.");
  const header = rows[0].map((h) => h.trim());
  const idx = (name: string) => header.indexOf(name);
  if (idx("uniqueId") === -1) throw new SanctionsParseError("MISSING_FIELD", "CSV is missing the uniqueId column.");

  return rows.slice(1).map((cols) => {
    const get = (name: string) => cols[idx(name)] ?? "";
    const id = get("uniqueId").trim();
    if (!id) throw new SanctionsParseError("MISSING_FIELD", "CSV row is missing uniqueId.");
    const entry = emptyEntry(id, toTargetType(get("type")));
    return {
      ...entry,
      officialNames: splitMulti(get("officialNames")),
      aliases: splitMulti(get("aliases")),
      weakAliases: splitMulti(get("weakAliases")),
      nonLatinNames: splitMulti(get("nonLatinNames")),
      datesOfBirth: splitMulti(get("datesOfBirth")),
      nationalities: splitMulti(get("nationalities")),
      addresses: splitMulti(get("addresses")),
      passports: splitMulti(get("passports")),
      nationalIdentifiers: splitMulti(get("nationalIds")),
      companyRegistrationNumbers: splitMulti(get("companyRegs")),
      regime: get("regime").trim() || null,
      designationSource: get("designationSource").trim() || null,
      sanctionsImposed: get("sanctionsImposed").trim() || null,
      designationDate: get("designationDate").trim() || null,
      statementOfReasons: get("statementOfReasons").trim() || null,
    };
  });
}
