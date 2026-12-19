import { createFileRoute } from "@tanstack/react-router";
import { Wrapped } from "@/components/wrapped/Wrapped";
import { CONTENT } from "@/lib/wrapped-content";

const title = `${CONTENT.name}'s ${CONTENT.year} Wrapped`;
const description = `A year of us, wrapped: our top dates, our song, our favorite moments and a little love note for ${CONTENT.name}.`;

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <Wrapped />;
}
