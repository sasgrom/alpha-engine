import { useMemo, useState } from "react";
import { bondPrice, bondRisk, bondYield, type BondRisk, type BondTerms, type CouponFrequency } from "../bond-math";
import { Card, Segmented } from "../components";
import { fmtNum } from "../format";

type Solve = "yield" | "price";
const parse = (text: string) => {
  const value = Number(text.replace(/[$,%\s]/g, ""));
  return text.trim() !== "" && Number.isFinite(value) ? value : null;
};
const signedPct = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${fmtNum(Math.abs(value) * 100, 2)}%`;

/**
 * Price, yield to maturity and rate sensitivity of a fixed-coupon bond (src/desk/bond-math.ts). Starts on a 10-year
 * bond paying the 10-year Treasury's yield as its coupon, twice a year, at par.
 */
export default function BondCalculator({ tenYear }: { tenYear: number | null }) {
  const start = tenYear === null ? "4.00" : tenYear.toFixed(2);
  const [face, setFace] = useState("1000");
  const [coupon, setCoupon] = useState(start);
  const [years, setYears] = useState("10");
  const [frequency, setFrequency] = useState<"2" | "1">("2");
  const [solve, setSolve] = useState<Solve>("yield");
  const [price, setPrice] = useState("1000");
  const [ytm, setYtm] = useState(start);

  const result = useMemo((): { error: string } | { bond: BondTerms; rate: number; risk: BondRisk; price: number } => {
    const terms = { face: parse(face), coupon: parse(coupon), years: parse(years) };
    if (terms.face === null || terms.face <= 0 || terms.coupon === null || terms.coupon < 0 || terms.years === null || terms.years <= 0 || terms.years > 100) return { error: "Enter a face value above zero, a coupon of zero or more and a maturity of up to 100 years." };
    const bond = { face: terms.face, coupon: terms.coupon / 100, years: terms.years, frequency: Number(frequency) as CouponFrequency };
    let rate: number | null;
    if (solve === "yield") {
      const given = parse(price);
      if (given === null || given <= 0) return { error: "Enter a price above zero." };
      rate = bondYield(bond, given);
      if (rate === null) return { error: "No yield gives that price." };
    } else {
      const given = parse(ytm);
      if (given === null || given <= -50 || given > 1000) return { error: "Enter a yield between −50% and 1,000%." };
      rate = given / 100;
    }
    const risk = bondRisk(bond, rate);
    return { bond, rate, risk, price: solve === "price" ? bondPrice(bond, rate) : parse(price)! };
  }, [face, coupon, years, frequency, solve, price, ytm]);

  const field = (label: string, value: string, set: (value: string) => void, suffix: string, name: string) => (
    <label className="desk-bond-field">
      <span>{label}</span>
      <span className="desk-bond-input"><input name={name} inputMode="decimal" value={value} onChange={(event) => set(event.target.value)} aria-label={label} />{suffix && <em>{suffix}</em>}</span>
    </label>
  );
  const ok = "risk" in result ? result : null;
  return (
    <Card className="desk-span-12" title="Bond calculator" subtitle="A fixed-coupon bond bought on a coupon date: its price and yield to maturity, and how much its price moves with the yield">
      <div className="desk-bond-calc">
        <div className="desk-bond-inputs">
          {field("Face value", face, setFace, "$", "face")}
          {field("Coupon, a year", coupon, setCoupon, "%", "coupon")}
          {field("Years to maturity", years, setYears, "years", "years")}
          <div className="desk-bond-field">
            <span>Coupons paid</span>
            <Segmented<"2" | "1"> label="Coupons paid" options={[{ value: "2", label: "Twice a year" }, { value: "1", label: "Once a year" }]} value={frequency} onChange={setFrequency} />
          </div>
          <div className="desk-bond-field">
            <span>Find</span>
            <Segmented<Solve> label="Find" options={[{ value: "yield", label: "Yield from price" }, { value: "price", label: "Price from yield" }]} value={solve} onChange={setSolve} />
          </div>
          {solve === "yield" ? field("Price paid", price, setPrice, "$", "price") : field("Yield to maturity", ytm, setYtm, "%", "ytm")}
        </div>
        {ok ? (
          <div className="desk-bond-results" data-bond-results>
            <div><span>Price</span><strong>${fmtNum(ok.price, 2)}</strong><em>{fmtNum((ok.price / ok.bond.face) * 100, 3)} per 100 of face</em></div>
            <div><span>Yield to maturity</span><strong>{fmtNum(ok.rate * 100, 3)}%</strong><em>a year, compounded {ok.bond.frequency === 2 ? "twice a year" : "once a year"}</em></div>
            <div><span>Current yield</span><strong>{fmtNum(ok.risk.currentYield * 100, 3)}%</strong><em>the coupon over the price</em></div>
            <div><span>Macaulay duration</span><strong>{fmtNum(ok.risk.macaulay, 2)} years</strong><em>average time of the payments, by present value</em></div>
            <div><span>Modified duration</span><strong>{fmtNum(ok.risk.modified, 2)}</strong><em>% the price moves for a 1-point move of the yield</em></div>
            <div><span>Convexity</span><strong>{fmtNum(ok.risk.convexity, 1)}</strong><em>the bend the duration leaves out</em></div>
            <div className="wide">
              <span>Price change if the yield moves</span>
              <table className="desk-table tight">
                <thead><tr>{[-0.02, -0.01, -0.005, 0.005, 0.01, 0.02].map((shift) => <th key={shift} className="num">{shift > 0 ? "+" : "−"}{fmtNum(Math.abs(shift) * 100, shift % 0.01 ? 1 : 0)} pt</th>)}</tr></thead>
                <tbody><tr>{[-0.02, -0.01, -0.005, 0.005, 0.01, 0.02].map((shift) => <td key={shift} className="num">{signedPct(ok.risk.move(shift))}</td>)}</tr></tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="desk-empty" style={{ padding: 20 }}>{"error" in result ? result.error : ""}</div>
        )}
      </div>
      <p className="desk-muted" style={{ fontSize: 12.5, margin: "12px 0 0" }}>
        The price is every coupon and the face discounted at the yield; the yield to maturity is the rate that makes them equal the price, found by halving a range of yields until it is narrower than a billionth of a point.
        The price changes are exact repricings, not the duration's straight line: a fall in yields lifts the price by more than the same rise lowers it.
        Bought between coupon dates, a bond's quoted price leaves out the interest accrued since the last coupon, which the buyer also pays.
        It starts on a 10-year bond paying the 10-year Treasury's latest yield, at par.
      </p>
    </Card>
  );
}
