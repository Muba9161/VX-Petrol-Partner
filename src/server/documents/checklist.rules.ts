import type { EntityType, RequirementLevel } from "@/db/schema/enums";

export interface ChecklistRuleItem {
  docCode: string;
  title: string;
  category:
    | "tax_identity"
    | "entity_incorporation"
    | "omc_authorization"
    | "statutory_safety"
    | "environmental"
    | "banking";
  requirementLevel: RequirementLevel;
  needsReviewer: boolean;
  hint: string;
}

/** Regulatory & OMC documents that MUST NEVER auto-approve on OCR alone. */
export const ALWAYS_REVIEWER_DOC_CODES = new Set<string>([
  "OMC_DEALERSHIP_LOI",
  "PESO_EXPLOSIVE_LICENCE",
  "LEGAL_METROLOGY_CERT",
  "FIRE_SAFETY_NOC",
  "STATE_PCB_CONSENT",
  "PARTNERSHIP_DEED",
  "LLP_AGREEMENT",
  "MOA_AOA",
  "BOARD_RESOLUTION",
]);

const ENTITY_INCORPORATION_RULES: Record<EntityType, ChecklistRuleItem[]> = {
  proprietorship: [
    {
      docCode: "SHOP_ESTABLISHMENT_UDYAM",
      title: "Shop & Establishment / Udyam registration",
      category: "entity_incorporation",
      requirementLevel: "mandatory",
      needsReviewer: false,
      hint: "State Shop & Establishment certificate or MSME Udyam registration.",
    },
  ],
  partnership: [
    {
      docCode: "PARTNERSHIP_DEED",
      title: "Registered partnership deed",
      category: "entity_incorporation",
      requirementLevel: "mandatory",
      needsReviewer: true,
      hint: "Registered deed listing all partners and authorized signatory.",
    },
  ],
  llp: [
    {
      docCode: "LLP_COI",
      title: "LLP certificate of incorporation",
      category: "entity_incorporation",
      requirementLevel: "mandatory",
      needsReviewer: false,
      hint: "MCA Certificate of Incorporation showing LLPIN.",
    },
    {
      docCode: "LLP_AGREEMENT",
      title: "Registered LLP agreement",
      category: "entity_incorporation",
      requirementLevel: "mandatory",
      needsReviewer: true,
      hint: "Executed LLP agreement naming designated partners.",
    },
  ],
  pvt_ltd: [
    {
      docCode: "CIN_COI",
      title: "Certificate of incorporation (CIN)",
      category: "entity_incorporation",
      requirementLevel: "mandatory",
      needsReviewer: false,
      hint: "MCA Certificate of Incorporation displaying 21-character CIN.",
    },
    {
      docCode: "MOA_AOA",
      title: "Memorandum & Articles of Association (MOA/AOA)",
      category: "entity_incorporation",
      requirementLevel: "mandatory",
      needsReviewer: true,
      hint: "Registered MOA & AOA covering petroleum retail objects.",
    },
    {
      docCode: "BOARD_RESOLUTION",
      title: "Board resolution & authorized signatory",
      category: "entity_incorporation",
      requirementLevel: "mandatory",
      needsReviewer: true,
      hint: "Signed board resolution authorizing the portal signatory.",
    },
  ],
  public_ltd: [
    {
      docCode: "CIN_COI",
      title: "Certificate of incorporation (CIN)",
      category: "entity_incorporation",
      requirementLevel: "mandatory",
      needsReviewer: false,
      hint: "MCA Certificate of Incorporation displaying 21-character CIN.",
    },
    {
      docCode: "MOA_AOA",
      title: "Memorandum & Articles of Association (MOA/AOA)",
      category: "entity_incorporation",
      requirementLevel: "mandatory",
      needsReviewer: true,
      hint: "Registered MOA & AOA covering petroleum retail objects.",
    },
    {
      docCode: "BOARD_RESOLUTION",
      title: "Board resolution & authorized signatory",
      category: "entity_incorporation",
      requirementLevel: "mandatory",
      needsReviewer: true,
      hint: "Signed board resolution authorizing the portal signatory.",
    },
  ],
};

export function buildComplianceChecklist(params: {
  entityType: EntityType;
  omcBrand: string;
  hasGstin: boolean;
}): ChecklistRuleItem[] {
  const brandLabel = params.omcBrand.trim() || "OMC";
  const core: ChecklistRuleItem[] = [
    {
      docCode: "ENTITY_PAN",
      title: "Entity PAN card",
      category: "tax_identity",
      requirementLevel: "mandatory",
      needsReviewer: false,
      hint: "Income Tax PAN card matching the registered business entity.",
    },
    {
      docCode: "GSTIN_CERT",
      title: "GSTIN certificate",
      category: "tax_identity",
      requirementLevel: params.hasGstin ? "mandatory" : "conditional",
      needsReviewer: false,
      hint: params.hasGstin
        ? "GST Registration Certificate (Form GST REG-06) matching entity GSTIN."
        : "Required if the business entity is GST-registered.",
    },
    ...ENTITY_INCORPORATION_RULES[params.entityType],
    {
      docCode: "OMC_DEALERSHIP_LOI",
      title: "OMC dealership agreement / LOI",
      category: "omc_authorization",
      requirementLevel: "mandatory",
      needsReviewer: true,
      hint: `Valid ${brandLabel} Dealership Agreement or Letter of Intent (LOI).`,
    },
    {
      docCode: "PESO_EXPLOSIVE_LICENCE",
      title: "PESO explosive licence (Form XIV)",
      category: "statutory_safety",
      requirementLevel: "mandatory",
      needsReviewer: true,
      hint: "Petroleum & Explosives Safety Organisation Form XIV licence with expiry.",
    },
    {
      docCode: "LEGAL_METROLOGY_CERT",
      title: "Legal Metrology stamping & verification",
      category: "statutory_safety",
      requirementLevel: "mandatory",
      needsReviewer: true,
      hint: "State Legal Metrology dispensing unit calibration & stamping certificate.",
    },
    {
      docCode: "FIRE_SAFETY_NOC",
      title: "Fire safety NOC",
      category: "statutory_safety",
      requirementLevel: "mandatory",
      needsReviewer: true,
      hint: "Current municipal / state fire department No Objection Certificate.",
    },
    {
      docCode: "STATE_PCB_CONSENT",
      title: "State PCB consent to operate",
      category: "environmental",
      requirementLevel: "mandatory",
      needsReviewer: true,
      hint: "State Pollution Control Board Consent to Operate (CTO).",
    },
    {
      docCode: "BANK_ACCOUNT_PROOF",
      title: "Cancelled cheque / bank account proof",
      category: "banking",
      requirementLevel: "optional",
      needsReviewer: false,
      hint: "Optional cancelled cheque or bank statement showing entity account name.",
    },
  ];

  return core;
}
