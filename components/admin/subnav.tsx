import type { ReactNode } from "react";
/** Sous-rubriques d'une page. Elles passent à la ligne sur petit écran : aucune n'est cachée. */
export const SubNav = ({ label, children }: { label: string; children: ReactNode }) => <nav aria-label={label} className="rubriques">{children}</nav>;
