import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
import { courses } from "./learn/course-units";
import { beginnerGuides } from "./learn/beginner-guides";

export default function sitemap(): MetadataRoute.Sitemap {
  const fixed = ["/", "/about", "/learn", "/connect", "/works", "/get-involved", "/privacy"];
  const guides = beginnerGuides.map(({ slug }) => `/learn/${slug}/guide`);
  const courseRoutes = courses.flatMap(({ pathway, units }) => [
    `/learn/${pathway}/course`,
    ...units.map(({ slug }) => `/learn/${pathway}/course/${slug}`),
  ]);
  return [...fixed, ...guides, ...courseRoutes].map((path) => ({ url: `${siteUrl()}${path}` }));
}
