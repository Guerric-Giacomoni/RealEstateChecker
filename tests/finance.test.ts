import { test } from "node:test";
import assert from "node:assert/strict";
import { propertyAssumptions } from "../src/lib/assumptions";
import {
  buyVsRent, compareProperty, derive, interestBetween, monthlyPrincipalInterest,
  projection, remainingBalance, scoreDeal,
} from "../src/lib/finance";
import { DEFAULTS, MARKET, RENT_COMPARABLES } from "../src/lib/mock";

const near = (x: number, expected: number) =>
  assert.ok(Math.abs(x - expected) < 0.005, `${x} expected ${expected}`);
const property = propertyAssumptions(120000, 60, "Appartement");

test("new properties never inherit demo amounts or a previous user's edits", () => {
  const prior = propertyAssumptions(300000, 150, "Villa", { monthlyRent: 2000 });
  assert.equal(prior.isHouse, true);
  assert.equal(property.isHouse, false);
  for (const field of [
    "monthlyRent", "propertyTax", "condoCharges", "agencyFees", "renovationBudget",
    "landlordInsurance", "otherCosts", "downPayment", "currentRent", "currentRentCharges", "currentSurface",
  ] as const) {
    assert.equal(property[field], 0, field);
    assert.ok(DEFAULTS[field] > 0, field);
  }
});

test("only demo has example prices and rents when sales and listings are missing", () => {
  const demo = compareProperty(DEFAULTS, [], [], MARKET);
  assert.ok(demo.suggestedRent && demo.salePerM2.median > 0);
  const real = compareProperty(property, [], [], null);
  assert.equal(real.suggestedRent, null);
  assert.equal(real.rentVsComps, null);
  assert.equal(real.priceVsComps, null);
  assert.equal(compareProperty(property, [], [{ ...RENT_COMPARABLES[0], pricePerM2: 0 }], null).suggestedRent, null);
  assert.equal(compareProperty(property, [], [{ ...RENT_COMPARABLES[0], pricePerM2: 15 }], null).suggestedRent, 900);
});

test("missing market factors carry no score weight or verdict claims", () => {
  const a = { ...property, monthlyRent: 800 };
  const ctx = { localVacancy: null, priceVsComps: null, marketHealth: null };
  const result = scoreDeal(derive(a), a, ctx);
  assert.equal(result.totalWeight, 76);
  assert.equal(result.factors.length, 5);
  assert.doesNotMatch(result.explanation, /comparables|vacants/);
  const measured = scoreDeal(derive(a), a, { ...ctx, localVacancy: 0, priceVsComps: 0 });
  assert.equal(measured.totalWeight, 94);
  assert.equal(measured.factors.length, 7);
  assert.equal(result.score, Math.round(result.factors.reduce((sum, f) => sum + f.score * f.weight, 0) / 76));
});

test("fixed-rate amortization reconciles principal and interest to the cent", () => {
  const pay = monthlyPrincipalInterest(100000, 6, 30);
  near(pay, 599.55);
  near(remainingBalance(100000, 6, 30, 1), 99900.45);
  near(remainingBalance(100000, 6, 30, 360), 0);
  near(interestBetween(100000, 6, 30, 0, 360), pay * 360 - 100000);
  near(monthlyPrincipalInterest(120000, 0, 10), 1000);
  near(remainingBalance(120000, 0, 10, 60), 60000);
});

test("cash flow, projection, loan payoff and break-even rent agree", () => {
  const a = {
    ...property, monthlyRent: 1500, notaryRatePct: 0, vacancyRate: 10, propertyTax: 1200,
    interestRate: 0, insuranceRate: 0, loanYears: 10, unpaidRentInsurancePct: 0,
    maintenancePct: 10, capexPct: 0, rentGrowth: 0, expenseGrowth: 0,
  };
  const d = derive(a);
  near(d.monthlyCashFlow, 115); // 1500 × 90% collected × 90% retained − 100 tax − 1000 debt
  near(derive({ ...a, monthlyRent: d.breakEvenRent }).monthlyCashFlow, 0);
  const rows = projection(a, 11);
  near(rows[0].cashFlow, 1380);
  near(rows[10].cashFlow, 13380);
  near(rows[10].loanRemaining, 0);
});

test("cash purchase vs rent with flat prices and no returns breaks even at month 12", () => {
  const a = {
    ...property, usesLoan: false, monthlyRent: 1000, notaryRatePct: 10, ownerMaintenancePct: 0,
    sellingFeesPct: 0, propertyAppreciation: 0, rentGrowth: 0, investmentReturn: 0,
  };
  const model = buyVsRent(a, 2);
  assert.equal(model.breakEvenYears, 1);
  near(model.rows[0].buyWealth, 132000);
  near(model.rows[0].rentWealth, 132000);
  near(model.rows[1].buyWealth - model.rows[1].rentWealth, 12000);
});
