import { describe, expect, it } from "vitest";
import { getAllArticles, getAllArticleSlugs, getArticle } from "@/lib/articles";

describe("how-to articles", () => {
  const articles = getAllArticles();

  it("discovers the published article set", () => {
    expect(articles.length).toBeGreaterThanOrEqual(74);
  });

  it("has unique slugs", () => {
    const slugs = getAllArticleSlugs();
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("loads only discovered article slugs, never filesystem-relative names", async () => {
    const slug = getAllArticleSlugs()[0];
    const article = await getArticle(slug);
    expect(article?.slug).toBe(slug);
    expect(article?.contentHtml).toBeTruthy();
    for (const unknown of ["not-a-published-article", "../../README", "../how-to/" + slug, "%2e%2e%2fREADME", "..\\..\\README", "/README"]) {
      expect(await getArticle(unknown), unknown).toBeNull();
    }
  });

  it("has complete frontmatter on every article", () => {
    for (const article of articles) {
      expect(article.title, `${article.slug} is missing a title`).toBeTruthy();
      expect(article.description, `${article.slug} is missing a description`).toBeTruthy();
      expect(article.publishedAt, `${article.slug} is missing publishedAt`).toMatch(
        /^\d{4}-\d{2}-\d{2}/
      );
    }
  });
});
