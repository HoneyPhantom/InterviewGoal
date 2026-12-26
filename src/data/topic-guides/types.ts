export interface TopicGuide {
  id: string;
  title: string;
  subtitle: string;
  /** Full Markdown + KaTeX reference covering every concept, formula, edge case, and trade-off. */
  markdown: string;
  /** Canonical external references (books, RFCs, papers, specifications). */
  references: string[];
  /** Present on branch/subtopic/nested-subtopic guides to allow drilling into every child leaf guide inline. */
  childLeafIds?: string[];
}
