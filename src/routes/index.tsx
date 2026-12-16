import { createFileRoute } from "@tanstack/react-router";
import Index from "@/components/pages/Index";

const title = "العزب ارت | ALAZAB ART — المنصة الرقمية وإدارة المشروعات";
const description =
  "العزب ارت (ALAZAB ART) هي المنصة الرقمية الموحدة لإدارة المستندات المعمارية والهندسية والمشروعات وخدمات وأنظمة مجموعة العزب بواجهة عربية وإنجليزية متكاملة.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      {
        name: "keywords",
        content:
          "العزب ارت, ALAZAB ART, مستندات العزب, بوابة العزب, خدمات العزب, أنظمة العزب, التصميم المعماري والمقاولات, Alazab services, Alazab portals",
      },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1" },
      { property: "og:title", content: title },
      {
        property: "og:description",
        content:
          "منصة العزب ارت (ALAZAB ART) الموحدة لإدارة مستندات المشروعات وكافة خدمات وأنظمة مجموعة العزب في مكان واحد.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://alazab.art/" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      {
        name: "twitter:description",
        content:
          "منصة العزب ارت (ALAZAB ART) الموحدة لإدارة مستندات المشروعات وخدمات مجموعة العزب.",
      },
    ],
    links: [{ rel: "canonical", href: "https://alazab.art/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "العزب ارت — ALAZAB ART",
          url: "https://alazab.art/",
          inLanguage: ["ar", "en"],
          description:
            "منصة العزب ارت (ALAZAB ART) الموحدة لإدارة المستندات والمشروعات وخدمات العزب",
          publisher: {
            "@type": "Organization",
            name: "العزب ارت — ALAZAB ART",
            url: "https://alazab.art/",
          },
        }),
      },
    ],
  }),
  component: Index,
});
