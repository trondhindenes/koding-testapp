import { describe, expect, it } from "vitest";
import { checkPicture, cleanPictureNames } from "./index.ts";

describe("cleanPictureNames", () => {
  it("lowercases and replaces anything but letters, digits, - _ and .", () => {
    expect(cleanPictureNames(["My Photo (1).PNG", "a_b-c.jpg"])).toEqual([
      "my-photo--1-.png",
      "a_b-c.jpg",
    ]);
  });

  it("numbers a name an earlier picture already has", () => {
    expect(cleanPictureNames(["photo.png", "Photo.png", "photo.png"])).toEqual([
      "photo.png",
      "photo-2.png",
      "photo-3.png",
    ]);
  });

  it("keeps the type of a name that is only a type", () => {
    expect(cleanPictureNames([".png"])).toEqual(["picture.png"]);
  });
});

describe("checkPicture", () => {
  it("accepts picture types up to 10 MB, whatever the case", () => {
    expect(checkPicture({ name: "A.JPEG", size: 10 * 1024 * 1024 })).toBeUndefined();
  });

  it("names the file it refuses", () => {
    expect(checkPicture({ name: "a.svg", size: 1 })).toContain("a.svg");
    expect(checkPicture({ name: "big.png", size: 10 * 1024 * 1024 + 1 })).toContain("big.png");
  });
});
