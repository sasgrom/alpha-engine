// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one needs the Russell companies in the snapshot.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the red flags and quality profile of a bank outside the S&P 500", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
  });
  const card = (title: string) => [...desk!.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === title)!;
  const flag = (name: string) => card("Red flags").querySelector(`tr[data-flag="${name}"]`)!;

  it("reads only the share count and the volatility, and forms no quality score", async () => {
    desk = await mountDesk("admin", "/desk/company/FHN", "Quality profile");
    await waitUntil(() => !!card("Red flags"));
    expect(desk.queried.find((call) => call.procedure === "desk.companyProfile")?.input).toEqual({ cik: 36966 });
    expect(card("Red flags").querySelector("[data-profile-count]")!.textContent).toBe("1 of 2 raised");
    expect([...flag("issuance").children].slice(1, 3).map((cell) => cell.textContent)).toEqual(["+6.3%above 93% of companies", "raised"]);
    for (const name of ["mscore", "dnoa", "assetGrowth"]) {
      expect(flag(name).children[2].textContent).toBe("not read");
      expect(flag(name).children[2].getAttribute("title")).toBe("not read for companies of the Financials and Real Estate sectors");
    }
    // no score, so no indices line
    expect(card("Red flags").querySelector("[data-mscore-parts]")).toBeNull();
    expect(card("Quality profile").querySelector("[data-profile-unscored]")!.textContent).toBe("Not formed for companies of the Financials and Real Estate sectors: the studies these readings come from leave financial companies out.");
  });
});
