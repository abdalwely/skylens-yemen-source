import { parseMediaUrl, normalizeMediaList, isTrustedSocialUrl, classifyMediaUrl, isSupabaseMediaUrl, isSupportedOriginalPostUrl } from "./mediaUtils";

describe("media URL helpers", () => {
  test("recognizes direct images and videos despite query strings", () => {
    expect(parseMediaUrl("https://cdn.example.com/a/photo.jpg?width=800").type).toBe("direct-image");
    expect(parseMediaUrl("https://cdn.example.com/a/clip.mp4?token=x").type).toBe("direct-video");
  });
  test("recognizes Instagram reels and Facebook posts", () => {
    expect(parseMediaUrl("https://www.instagram.com/reel/ABC123/").mediaHint).toBe("video");
    expect(parseMediaUrl("https://www.facebook.com/page/posts/123").type).toBe("facebook");
  });
  test("rejects unsafe schemes and credentials", () => {
    expect(parseMediaUrl("javascript:alert(1)").valid).toBe(false);
    expect(parseMediaUrl("https://user:pass@example.com/a.jpg").valid).toBe(false);
  });
  test("only trusts supported social domains for embeds", () => {
    expect(isTrustedSocialUrl("https://www.instagram.com/p/ABC/")).toBe(true);
    expect(isTrustedSocialUrl("https://evil.example/instagram.com/p/ABC/")).toBe(false);
  });
  test("classifies obvious video post permalinks even if entered in image list", () => {
    expect(classifyMediaUrl("https://www.instagram.com/reel/ABC/", "image")).toBe("video");
    expect(classifyMediaUrl("https://cdn.example.com/picture.jpg", "video")).toBe("image");
  });
  test("normalizes legacy lists safely", () => {
    expect(normalizeMediaList([" https://a.test/a.jpg ", null, ""])).toEqual(["https://a.test/a.jpg"]);
    expect(normalizeMediaList(null)).toEqual([]);
  });
});

describe("Supabase-only media policy", () => {
  test("accepts media files only from the configured public Supabase bucket path", () => {
    const cloudUrl = "https://project.supabase.co/storage/v1/object/public/skylens-media/media/2026/11/photo.jpg";
    expect(isSupabaseMediaUrl(cloudUrl)).toBe(true);
    expect(isSupabaseMediaUrl("https://images.example.com/photo.jpg")).toBe(false);
    expect(isSupabaseMediaUrl("https://project.supabase.co/storage/v1/object/public/skylens-media/avatars/photo.jpg")).toBe(false);
  });

  test("accepts original post links only from Instagram and Facebook", () => {
    expect(isSupportedOriginalPostUrl("https://www.instagram.com/p/ABC123/")).toBe(true);
    expect(isSupportedOriginalPostUrl("https://www.facebook.com/page/posts/123")).toBe(true);
    expect(isSupportedOriginalPostUrl("https://images.example.com/photo.jpg")).toBe(false);
    expect(isSupportedOriginalPostUrl("javascript:alert(1)")).toBe(false);
  });
});
