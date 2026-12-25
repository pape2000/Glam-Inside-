// Règles de saisie propres à chaque réseau. Partagé par le formulaire et le serveur.
export type Network = { id: string; name: string; label: string; hint: string; placeholder: string; hosts?: string[]; handle?: (h: string) => string };
const at = (base: string) => (h: string) => `${base}${h}`;
export const NETWORKS: Network[] = [
  { id: "whatsapp", name: "WhatsApp", label: "Numéro WhatsApp", hint: "Au format international, avec l'indicatif du pays. Le lien est créé pour vous.", placeholder: "+221 77 123 45 67" },
  { id: "instagram", name: "Instagram", label: "Profil Instagram", hint: "L'adresse du profil, ou simplement votre identifiant.", placeholder: "@glaminside", hosts: ["instagram.com"], handle: at("https://www.instagram.com/") },
  { id: "facebook", name: "Facebook", label: "Page Facebook", hint: "Copiez l'adresse affichée sur votre page.", placeholder: "https://www.facebook.com/votrepage", hosts: ["facebook.com", "fb.com", "fb.me"], handle: at("https://www.facebook.com/") },
  { id: "tiktok", name: "TikTok", label: "Profil TikTok", hint: "L'adresse du profil, ou votre identifiant.", placeholder: "@glaminside", hosts: ["tiktok.com"], handle: at("https://www.tiktok.com/@") },
  { id: "youtube", name: "YouTube", label: "Chaîne YouTube", hint: "L'adresse de la chaîne, ou son identifiant.", placeholder: "@glaminside", hosts: ["youtube.com", "youtu.be"], handle: at("https://www.youtube.com/@") },
  { id: "pinterest", name: "Pinterest", label: "Profil Pinterest", hint: "L'adresse du profil, ou votre identifiant.", placeholder: "glaminside", hosts: ["pinterest.com", "pinterest.fr", "pin.it"], handle: at("https://www.pinterest.com/") },
  { id: "snapchat", name: "Snapchat", label: "Compte Snapchat", hint: "Votre identifiant, ou l'adresse du compte.", placeholder: "glaminside", hosts: ["snapchat.com"], handle: at("https://www.snapchat.com/add/") },
  { id: "x", name: "X", label: "Compte X", hint: "Votre identifiant, ou l'adresse du compte.", placeholder: "@glaminside", hosts: ["x.com", "twitter.com"], handle: at("https://x.com/") },
  { id: "link", name: "Autre lien", label: "Adresse", hint: "Une adresse complète, qui commence par https://.", placeholder: "https://" },
];
/** Transforme la saisie en adresse sûre, ou explique ce qui ne va pas. */
export function socialUrl(id: string, raw: string): { url: string } | { error: string } {
  const n = NETWORKS.find((x) => x.id === id), v = raw.trim(); if (!n) return { error: "Choisissez un réseau." }; if (!v) return { error: `${n.label} : ce champ est obligatoire.` };
  if (id === "whatsapp") {
    const m = /^https:\/\/(?:wa\.me|api\.whatsapp\.com)\/(?:send\?phone=)?\+?(\d+)/.exec(v), d = (m ? m[1] : v).replace(/[^\d+]/g, "").replace(/^\+|^00/, ""), full = /^7\d{8}$/.test(d) ? `221${d}` : d;
    return /^[1-9]\d{9,14}$/.test(full) ? { url: `https://wa.me/${full}` } : { error: "Numéro incomplet. Exemple : +221 77 123 45 67." };
  }
  if (n.handle && /^@?[\w.\-]{2,60}$/.test(v) && !/\.(com|fr|be|me|it)$/i.test(v)) return { url: n.handle(v.replace(/^@/, "")) };
  let u: URL; try { u = new URL(/^https?:\/\//i.test(v) ? v.replace(/^http:/i, "https:") : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(v) ? `https://${v}` : v); } catch { return { error: `Adresse non reconnue. Exemple : ${n.placeholder}` }; }
  if (u.protocol !== "https:") return { error: "L'adresse doit commencer par https://." };
  const host = u.hostname.toLowerCase(); if (n.hosts && !n.hosts.some((h) => host === h || host.endsWith(`.${h}`))) return { error: `Cette adresse ne mène pas à ${n.name}.` };
  return { url: u.toString() };
}
export const waDisplay = (url: string) => { const d = /wa\.me\/(\d+)/.exec(url)?.[1]; return d ? `+${d.startsWith("221") ? d.replace(/^(221)(\d{2})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5") : d}` : url; };
