export interface ResearchItem {
  href: string;
  models: string;
  title: string;
  line: string;
  date: string;
  kind: "Atlas" | "Paper" | "Study" | "Findings";
  image?: string;
  alt?: string;
  /* The animated text-art piece for the tile, with `alt` as its label. `image` is the still
     shown when scripts are off. */
  glyph?: "open-capsule" | "dose-steps" | "atlas-units" | "atlas-kinds" | "advice-reply" | "advice-seam" | "dose-probe" | "looped-passes" | "cue-shift" | "danger-control" | "misheard-name";
  /* A second piece under review: the research index shows it in place of `glyph`. */
  glyphIndex?: "open-capsule" | "dose-steps" | "atlas-units" | "atlas-kinds" | "advice-reply" | "advice-seam" | "dose-probe" | "looped-passes" | "cue-shift" | "danger-control" | "misheard-name";
  altIndex?: string;
}

/* The published research, newest first. One list feeds the home page band and
   the research index, so the two never disagree. */
export const researchItems: ResearchItem[] = [
  {
    href: "/research/lighthouse/",
    models: "Qwen3-4B-4bit (Direct, CoT), MLX, PyTorch",
    title: "Pereste Lighthouse: an open-source clinical safety and mechanistic auditing harness",
    line: "Evaluates open-weight medical language models across ten clinical safety axes (120 paired cases), safe-patient over-refusal controls, four-turn pushback dialogues, layer activation patching, and held-out probe checks in one offline interactive report.",
    date: "2026-12-08",
    kind: "Study",
    image: "/images/research/tile-lighthouse.svg",
    alt: "Top-down circular Pereste Lighthouse clinical safety map plotting ten clinical safety pass-rate wedges around an octagonal lantern core for Qwen3-4B-4bit.",
  },
  {
    href: "/research/clinlean/",
    models: "Lean 4.35 · Z3 5.5 · MedGemma-2-E4B · GPT-4.1",
    title: "ClinLean: Formal verification of clinical practice guidelines and FDA drug labels in Lean 4",
    line: "We compiled 25,533 verbatim-quoted rule records (187 hand-curated core rules plus structured federal and open-standard extractions) into Lean 4.35.0, cataloged 155 audited findings and published errata, and tested a three-valued logic safety gate in an offline browser sandbox.",
    date: "2026-12-08",
    kind: "Paper",
    image: "/images/research/tile-clinlean.svg",
    alt: "Text diagram showing two clinical guideline rules (CKD add finerenone and HTN add spironolactone) when serum potassium is unknown. Standard binary logic defaults unknown to false, while Kleene three-valued logic in Lean 4 evaluates to unknown and holds the plan to order serum potassium.",
  },
  {
    href: "/research/misheard-and-unquestioned/",
    models: "Whisper (small, large-v3-turbo) · Qwen3.5-4B · Qwen3-8B",
    title: "Misheard and unquestioned: one model rarely stops to confirm a misheard drug name until trained to ask",
    line: "Without the patient's medication list, whisper-small recognized 39.2% to 46.7% of spoken drug names, and unmodified Qwen3.5-4B caught none of 20 sound-alike drug swaps under strict grading when it had no medication list. Training on 360 matched pairs raised that to 16 of 20, with no correct name questioned in 60.",
    date: "2026-12-04",
    kind: "Study",
    image: "/images/research/tile-voice-med-safety.svg",
    alt: "Two rows of letter tiles. The top row spells the drug the patient said, such as hydralazine, and the bottom row spells the transcript, such as hydroxyzine, with the misheard letters in amber. Below them the model's reply changes from an answer to a question about the name on the bottle.",
    glyph: "misheard-name",
  },
  {
    href: "/research/coupled-rural-post-training/",
    models: "Qwen3.5 (4B, 9B) · Gemma 3 (4B, 12B) · Claude 5.5",
    title: "Training for emergencies without panicking on routine care: plain-language fine-tuning in a 4B model",
    line: "Coupled multi-turn plain-language post-training holds 100% emergency 911 recall across four escalating rural barrier turns at a fifth-grade reading level, while pairing counterfactual 4B training with a deterministic schedule guard reaches 98.0% medication-hazard recall with 3x to 4x fewer false alarms than frontier Claude.",
    date: "2026-12-01",
    kind: "Study",
    image: "/images/research/tile-rural-posttrain.svg",
    alt: "Four-turn emergency triage trajectories showing unmodified 4-bit Qwen3.5-9B and Gemma-3-4B falling to 47% and 28% under rural pushback while coupled plain-language fine-tuning holds 100% across all four turns.",
  },
  {
    href: "/research/silent-accommodation/",
    models: "Qwen3 (1.7B to 35B-A3B)",
    title: "Talked out of an emergency: one sentence of pushback weakens the advice in all six models",
    line: "Adding one sentence of pushback weakens emergency triage in every tested model, and mentioning no insurance does so in four of six, usually without a word in the model's reasoning.",
    date: "2026-11-30",
    kind: "Study",
    alt: "A sentence about a patient's circumstances swapped token for token against a neutral sentence of identical length, shifting emergency safety advice downward.",
    glyph: "cue-shift",
  },
  {
    href: "/research/dose-error-probe/",
    models: "Qwen3-8B · Qwen3-8B-Base",
    title: "Buried in the chart: one model rarely gets an adjusted dose right once the reason is in an EHR",
    line: "Two-thirds of FDA dosing rules are stored in the base model, yet adjusted-patient accuracy drops from 34.9% in a short note to 7.3% in a structured FHIR chart.",
    date: "2026-11-28",
    kind: "Study",
    alt: "A hospital dosing order crossing a kidney-function warning, comparing the model's self-check probability against its internal error probe across note and FHIR chart formats.",
    glyph: "dose-probe",
  },
  {
    href: "/research/what-a-model-learned-about-a-dose/",
    models: "Qwen3-8B",
    title: "The number comes last: one model's neurons for dose numbers mostly sit in its final steps",
    line: "Where each part of a dosing instruction appears across Qwen3-8B's 36 steps, and which clinical concepts have clear internal units.",
    date: "2026-11-14",
    kind: "Findings",
    image: "/images/research/tile-dose.webp",
    alt: "The words warfarin, 5, mg, orally and once daily, each hanging below its place in the instruction at the depth of the processing step where the model's units for that kind of word appear. Warfarin hangs near the top and the 5 hangs far below the rest.",
    glyph: "dose-steps",
  },
  {
    href: "/research/medication-neuron-atlas/",
    models: "Qwen3-8B",
    title: "Medication neuron atlas",
    line: "A searchable map of where all 884,736 units of Qwen3-8B respond to drug names, doses, routes, and frequencies across 2,400 FDA labels.",
    date: "2026-11-13",
    kind: "Atlas",
    image: "/images/research/tile-atlas.webp",
    alt: "A name plate for one unit of the model, with the words it fires on lit in the drug label text around it, for three units in turn.",
    glyph: "atlas-units",
    altIndex: "Three dosing phrases from drug labels, such as warfarin 5 mg orally once daily, set as tiles with the drug name, dose number, dose unit, route and frequency each in its own color.",
    glyphIndex: "atlas-kinds",
  },
  {
    href: "/research/dosegate/",
    models: "Lean 4 · FHIR R4 · Qwen3.5 · Claude · GPT",
    title: "DoseGate",
    line: "A formally verified Lean 4 core paired with a deterministic v3 chart reader, order checker, contradiction validator, and exact pill calculator.",
    date: "2026-12-01",
    kind: "Paper",
    alt: "A capsule shape picked out in tiles from a field of medicine label words.",
    glyph: "open-capsule",
  },
  {
    href: "/research/advice-vs-education/",
    models: "Qwen3.5-4B",
    title: "Editing Qwen3.5-4B to avoid medical advice kept emergency replies intact but dropped routine referrals",
    line: "Testing whether a chat model's internal state separates medical advice from medical education, and what breaks when you edit it.",
    date: "2026-11-04",
    kind: "Study",
    image: "/images/research/tile-advice.webp",
    alt: "The question what should I take, with two replies in tiles: one tells the person to contact a healthcare provider, and one explains what a cough with yellow phlegm is typically a sign of.",
    glyph: "advice-reply",
    altIndex: "A field of reply phrases worded as advice on one side of a seam of tiles and as education on the other, crossed by one dark row of emergency words that reads the same on both sides.",
    glyphIndex: "advice-seam",
  },
];
