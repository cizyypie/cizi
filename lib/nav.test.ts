import { describe, expect, it } from "vitest";
import {
  goBack,
  HOME_LOCATION,
  INITIAL_NAV,
  isHomeLocation,
  lastLocation,
  locationLabel,
  navigateTo,
  sameLocation,
} from "./nav";

describe("nav history", () => {
  it("starts at home with empty history", () => {
    expect(isHomeLocation(INITIAL_NAV.current)).toBe(true);
    expect(lastLocation(INITIAL_NAV)).toBeNull();
    expect(goBack(INITIAL_NAV)).toBe(INITIAL_NAV);
  });

  it("records visited pages and steps back in order", () => {
    let s = INITIAL_NAV;
    s = navigateTo(s, { tab: "home", homePage: "journal" });
    s = navigateTo(s, { tab: "create", homePage: "home" });
    s = navigateTo(s, { tab: "board", homePage: "home" });

    expect(lastLocation(s)).toEqual({ tab: "create", homePage: "home" });

    s = goBack(s);
    expect(s.current.tab).toBe("create");
    expect(lastLocation(s)).toEqual({ tab: "home", homePage: "journal" });

    s = goBack(s);
    expect(s.current).toEqual({ tab: "home", homePage: "journal" });

    s = goBack(s);
    expect(isHomeLocation(s.current)).toBe(true);
    expect(lastLocation(s)).toBeNull();
  });

  it("ignores navigating to the exact same location", () => {
    const s1 = navigateTo(INITIAL_NAV, HOME_LOCATION);
    expect(s1).toBe(INITIAL_NAV);

    const s2 = navigateTo(INITIAL_NAV, { tab: "create", homePage: "home" });
    const s3 = navigateTo(s2, { tab: "create", homePage: "journal" });
    expect(s3).toBe(s2);
  });

  it("distinguishes Silence Mode pages by date", () => {
    expect(
      sameLocation(
        { tab: "write", homePage: "home", writeDate: "2026-12-10" },
        { tab: "write", homePage: "home", writeDate: "2026-12-11" },
      ),
    ).toBe(false);

    let s = navigateTo(INITIAL_NAV, { tab: "write", homePage: "home", writeDate: "2026-12-10" });
    s = navigateTo(s, { tab: "write", homePage: "home", writeDate: "2026-12-11" });
    expect(s.history).toHaveLength(2);
    expect(lastLocation(s)?.writeDate).toBe("2026-12-10");
  });

  it("allows going Home and then Back to the page opened before Home", () => {
    let s = navigateTo(INITIAL_NAV, { tab: "board", homePage: "home" });
    s = navigateTo(s, HOME_LOCATION);
    expect(isHomeLocation(s.current)).toBe(true);
    expect(lastLocation(s)?.tab).toBe("board");

    s = goBack(s);
    expect(s.current.tab).toBe("board");
  });

  it("formats readable labels", () => {
    expect(locationLabel(HOME_LOCATION)).toBe("Home");
    expect(locationLabel({ tab: "home", homePage: "carousel" })).toBe("Carousel Studio");
    expect(locationLabel({ tab: "write", homePage: "home", writeDate: "2026-12-11" }, "2026-12-11")).toBe("Silence Mode");
    expect(locationLabel({ tab: "write", homePage: "home", writeDate: "2026-12-10" }, "2026-12-11")).toBe("Silence Mode (2026-12-10)");
    expect(locationLabel({ tab: "settings", homePage: "home" })).toBe("Settings");
  });
});
