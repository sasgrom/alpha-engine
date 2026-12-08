// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { fmtNet, timesNormal, weekLabel } from "./flows/data";
import { shortFlow } from "./flows/map/TradingParts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

describe("volume flows on the desk", () => {
  it("writes weeks and ratios plainly", () => {
    expect(weekLabel("2026-11-27")).toBe("week to 27 Nov");
    expect(timesNormal(1.364)).toBe("1.36× normal");
    expect(timesNormal(3.87)).toBe("3.9× normal");
    expect(timesNormal(null)).toBe("—");
  });

  it("the money map's trading layer: the week, each sector's share and its fund's money in or out", async () => {
    desk = await mountDesk("admin", "/desk/flows?show=trading", "Money map");
    const text = () => desk!.host.textContent ?? "";
    await waitUntil(() => text().includes("Most net buying") || text().includes("Fund flow"));
    expect(desk.calls).toContain("desk.flowsTrading");
    expect(text()).toContain("How it trades");
    expect(text()).toContain("week to 27 Nov");
    expect(text()).toContain("4 companies traded $342B");
    // sectors with their share of trading and the SPDR fund's real flow from its share count
    expect(text()).toContain("92.1%");
    expect(text()).toContain("+$1.0B");
    expect(text()).toContain("−$430M");
    expect(shortFlow(-55.9e6)).toBe("−$56M");
    // the market fund, and the honest note that every share bought was also sold
    expect(text()).toContain("SPY");
    expect(text()).toContain("+$7.26B");
    expect(text()).toContain("Every share bought was also sold");
    // net buying from intraday bars: the market line and the most bought and sold; the sector table keeps "vs usual"
    expect(text()).toContain("net buying +6.7%");
    expect(text()).toContain("vs usual");
    expect(text()).not.toContain("−8.7%");
    expect(text()).toContain("Most net buying");
    expect(text()).toContain("Most net selling");
    expect(text()).toContain("−11%");
    // the switch between volume and net buying
    expect(text()).toContain("VolumeNet buying");
    expect(desk.host.querySelector('[aria-label="Trading shown as"]')).not.toBeNull();
    // the 13F quarter line is not shown in this layer
    expect(text()).not.toContain("bought $90.00B");
  });

  it("the map's net-buying colours: the legend and the sector notes change, the numbers stay", async () => {
    desk = await mountDesk("admin", "/desk/flows?show=trading&tc=net", "Money map");
    const text = () => desk!.host.textContent ?? "";
    await waitUntil(() => text().includes("Most net buying") || text().includes("Fund flow"));
    expect(text()).toContain("net selling −15%");
    expect(text()).toContain("net buying +15%");
    expect(text()).toContain("1-minute bars from 2026-10-12");
    // the sector table shows net buying in place of "vs usual" (Energy −8.7%)
    expect(text()).toContain("−8.7%");
    expect(text()).not.toContain("vs usual");
    expect(fmtNet(0.042)).toBe("+4.2%");
    expect(fmtNet(-0.112)).toBe("−11%");
    expect(fmtNet(null)).toBe("—");
  });

  it("the company page: measured peers with their correlation and this week's trading", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Peers");
    const text = () => desk!.host.textContent ?? "";
    await waitUntil(() => text().includes("share an industry fund"));
    expect(desk.calls).toContain("desk.flowsTradingCompany");
    expect(text()).toContain("share an industry fund (SMH, SOXX)");
    expect(text()).toContain("0.41");
    expect(text()).toContain("1.36× normal");
    // a measured peer the desk does not hold is named, not dropped
    expect(text()).toContain("CRDO");
    expect(text()).toContain("not on the desk");
    // the trading strip under the price chart, with net buying per session and the peers' net buying
    expect(text()).toContain("Trading, last 3 sessions");
    expect(text()).toContain("net +29%");
    expect(text()).toContain("net buying (blue) or selling (red)");
    expect(text()).toContain("net buying +5.2%");
  });
});
