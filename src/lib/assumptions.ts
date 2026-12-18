import type { Assumptions } from "./types";

// Editable scenario parameters. Never seed property or household amounts from a previous analysis.
const BASE: Assumptions = {
  // Le bien
  purchasePrice: 0,
  surface: 0,
  agencyFees: 0,
  notaryRatePct: 7.5,
  renovationBudget: 0,

  // Financement
  usesLoan: true,
  downPayment: 0,
  interestRate: 3.55,
  loanYears: 25,
  insuranceRate: 0.25,
  financeRenovation: true,

  // Exploitation
  monthlyRent: 0,
  vacancyRate: 8,
  managementFeePct: 0, // 0 % = gestion directe (par défaut)
  propertyTax: 0,
  condoCharges: 0,
  worksProvisionPct: 1, // %/yr of price for houses (provision travaux)
  isHouse: false,
  landlordInsurance: 0,
  unpaidRentInsurancePct: 2.5,
  maintenancePct: 5,
  capexPct: 3,
  otherCosts: 0,

  // Projection
  rentGrowth: 1.8,
  expenseGrowth: 2.2,
  propertyAppreciation: 1.5,

  // Acheter ou louer
  currentRent: 0,
  currentRentCharges: 0,
  currentSurface: 0,
  currentRentGrowth: 2,
  investmentReturn: 4,
  sellingFeesPct: 6,
  plannedStayYears: 8,
  ownerMaintenancePct: 0.8,
};

export function propertyAssumptions(
  purchasePrice: number,
  surface: number,
  type: string,
  overrides: Partial<Assumptions> = {},
): Assumptions {
  return {
    ...BASE,
    ...overrides,
    purchasePrice,
    surface,
    isHouse: /maison|villa|ch[aâ]let|\bmas\b|ferme|propri[ée]t[ée]|pavillon|long[èe]re|manoir|b[aâ]tisse/i.test(type),
  };
}
