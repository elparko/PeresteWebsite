export interface SocialCard {
  title?: string;
  description?: string;
  image: string;
  alt: string;
}

// Default link preview card for Pereste Health pages.
const painting: SocialCard = {
  image: "/social/pereste.jpg",
  alt: "Pereste Health link card showing the lighthouse logo, headline 'Clinical AI for rural chronic care backed by open safety research', and an evening oil painting of a distant lighthouse across sunlit water.",
};

const atlas = {
  image: "/social/medication-neuron-atlas.jpg",
  alt: "A pastel painting of a white lighthouse above a dark-blue harbour town, a band of teal sea and a large sky with a sunlit cloud. Some of the town's windows glow in five colours.",
};

const lighthouse = {
  image: "/social/lighthouse.jpg",
  alt: "A night painting of a coastal lighthouse casting twin beams across a starry sky and a trail of stepping stones into a dark teal sea.",
};

// Pages with their own, shorter card text.
const cards: Record<string, SocialCard> = {
  "/research/lighthouse/": {
    ...lighthouse,
    title: "Pereste Lighthouse",
    description:
      "Open-source clinical safety and mechanistic auditing harness for open-weight medical language models: 10 clinical tests, safe-patient controls, and layer patching.",
  },
  "/research/medication-neuron-atlas/browse/": {
    ...atlas,
    title: "Medication neuron atlas",
    description:
      "Browse what each unit of an open language model responds to in FDA drug label text. Not guidance for patient care.",
  },
  "/research/medication-neuron-atlas/": {
    ...atlas,
    title: "A neuron atlas of medication text",
    description:
      "A searchable map of where a model's 884,736 units respond to drug names, doses, routes and frequencies.",
  },
  "/research/clinlean/": {
    image: "/social/clinlean.jpg",
    alt: "A colorful painting of a rain-slicked French Quarter street at dusk with glowing iron balconies and cathedral spires in the distance.",
    title: "ClinLean: Formal verification of clinical guidelines and FDA labels",
    description:
      "Auditing federal clinical guidelines and FDA drug labels in Lean 4 and Z3, with an interactive three-valued logic sandbox. Research prototype, not medical advice.",
  },
};

export function socialCardFor(pathname: string): SocialCard {
  return cards[pathname.endsWith("/") ? pathname : `${pathname}/`] ?? painting;
}
