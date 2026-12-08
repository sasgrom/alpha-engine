// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one names the Russell company's industry.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { economicsStatements } from "./economics-fixture";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the business economics of a fee business in the Financials sector", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
    DESK_DATA.bankIndustry = "Transaction & Payment Processing Services";
    DESK_DATA.statements = economicsStatements();
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
    DESK_DATA.bankIndustry = null;
    DESK_DATA.statements = null;
  });

  it("are formed, and the card says by whose reading", async () => {
    desk = await mountDesk("admin", "/desk/company/FHN", "Business economics");
    const card = (title: string) => [...desk!.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === title);
    await waitUntil(() => !!card("Business economics")?.querySelector("table"));
    const economics = card("Business economics")!;
    expect(economics.querySelector("[data-econ-unread]")).toBeNull();
    expect(economics.querySelector('[data-econ="roic"]')).not.toBeNull();
    expect(economics.querySelector("[data-econ-fee]")!.textContent!.trim()).toBe(
      "Our reading: the company sits in the Financials sector but sells a service and borrows to finance itself, so it is read. Damodaran names banks, insurance companies, investment banks and investment firms as the financial firms these measurements do not fit; his own industry tables print no return on capital for the group that holds the payment networks and the exchanges. What the company owes clients for funds it holds is not counted as debt.",
    );
    // the price is read against the same statements, and the fund's measures are formed
    await waitUntil(() => !!card("What the price assumes"));
    await waitUntil(() => !!desk!.host.querySelector('[data-rules="fundsmith"] table'));
    expect(desk!.host.querySelector('[data-rules="fundsmith"] [data-rules-skipped]')).toBeNull();
  });
});
