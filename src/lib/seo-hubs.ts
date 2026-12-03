import { SITE_URL } from "./seo";

export interface GenreHub {
  slug: string;
  anilistGenre: string;
  labelFr: string;
  title: string;
  metaDescription: string;
  intro: string;
}

export const SEO_GENRE_HUBS: readonly GenreHub[] = [
  {
    slug: "action",
    anilistGenre: "Action",
    labelFr: "Action",
    title: "Meilleurs animés et mangas Action",
    metaDescription:
      "Découvre les meilleurs animés et mangas d'action : shōnen cultes, combats épiques, notes et suivi d'épisodes sur AniBox.",
    intro:
      "Des combats chorégraphiés aux sagas shōnen incontournables, explore notre sélection d'animés et de mangas d'action les mieux notés et les plus suivis.",
  },
  {
    slug: "aventure",
    anilistGenre: "Adventure",
    labelFr: "Aventure",
    title: "Meilleurs animés et mangas Aventure",
    metaDescription:
      "Les meilleurs animés et mangas d'aventure : grandes épopées, quêtes et mondes à explorer. Suis ta progression sur AniBox.",
    intro:
      "Voyages initiatiques, chasses au trésor et univers immenses : retrouve les grandes séries d'aventure à voir en animé ou à lire en manga.",
  },
  {
    slug: "comedie",
    anilistGenre: "Comedy",
    labelFr: "Comédie",
    title: "Meilleurs animés et mangas Comédie",
    metaDescription:
      "Sélection des meilleurs animés et mangas comiques : humour absurde, parodies et romcoms. Note tes préférés sur AniBox.",
    intro:
      "Besoin de décompresser ? Parcours les meilleurs animés et mangas comiques, entre humour absurde, situations décalées et comédies romantiques.",
  },
  {
    slug: "drame",
    anilistGenre: "Drama",
    labelFr: "Drame",
    title: "Meilleurs animés et mangas Drame",
    metaDescription:
      "Les animés et mangas dramatiques les plus marquants : récits émouvants, personnages profonds et critiques sur AniBox.",
    intro:
      "Des histoires poignantes portées par une écriture soignée : découvre les animés et mangas dramatiques incontournables à ajouter à ton journal.",
  },
  {
    slug: "fantasy",
    anilistGenre: "Fantasy",
    labelFr: "Fantasy",
    title: "Meilleurs animés et mangas Fantasy",
    metaDescription:
      "Top des animés et mangas Fantasy & Isekai : magie, dark fantasy et royaumes légendaires. Suis tes saisons sur AniBox.",
    intro:
      "De la dark fantasy exigeante aux mondes magiques et isekai populaires, retrouve les œuvres fantasy incontournables du catalogue.",
  },
  {
    slug: "horreur",
    anilistGenre: "Horror",
    labelFr: "Horreur",
    title: "Meilleurs animés et mangas Horreur",
    metaDescription:
      "Les meilleurs animés et mangas d'horreur : frissons, survie et atmosphères sombres. Suis tes lectures et visionnages sur AniBox.",
    intro:
      "Ambiances oppressantes, récits de survie et chefs-d'œuvre glaçants : explore les animés et mangas d'horreur les plus marquants.",
  },
  {
    slug: "mystere",
    anilistGenre: "Mystery",
    labelFr: "Mystère",
    title: "Meilleurs animés et mangas Mystère",
    metaDescription:
      "Découvre les meilleurs animés et mangas de mystère et d'enquête : intrigues complexes, suspense et retournements sur AniBox.",
    intro:
      "Enquêtes haletantes, énigmes retorses et suspense maîtrisé : les meilleurs animés et mangas de mystère à dévorer sans te faire spoiler.",
  },
  {
    slug: "psychologique",
    anilistGenre: "Psychological",
    labelFr: "Psychologique",
    title: "Meilleurs animés et mangas Psychologique",
    metaDescription:
      "Top des animés et mangas psychologiques : seinen cultes, thrillers mentaux et duels d'intelligence sur AniBox.",
    intro:
      "Duels mentaux, dilemmes moraux et thrillers psychologiques : retrouve les animés et mangas qui retournent le cerveau.",
  },
  {
    slug: "romance",
    anilistGenre: "Romance",
    labelFr: "Romance",
    title: "Meilleurs animés et mangas Romance",
    metaDescription:
      "Les meilleurs animés et mangas romantiques : shōjo, comédies romantiques et histoires d'amour cultes sur AniBox.",
    intro:
      "Comédies romantiques pétillantes, shōjo cultes et drames sentimentaux : explore les meilleures romances en animé et en manga.",
  },
  {
    slug: "sci-fi",
    anilistGenre: "Sci-Fi",
    labelFr: "Science-Fiction",
    title: "Meilleurs animés et mangas Science-Fiction",
    metaDescription:
      "Sélection des meilleurs animés et mangas de science-fiction : cyberpunk, mecha, voyages temporels et space opera sur AniBox.",
    intro:
      "Cyberpunk, voyages dans le temps, mecha et space opera : les références absolues de la science-fiction japonaise.",
  },
  {
    slug: "tranche-de-vie",
    anilistGenre: "Slice of Life",
    labelFr: "Tranche de vie",
    title: "Meilleurs animés et mangas Tranche de vie",
    metaDescription:
      "Découvre les meilleurs animés et mangas Tranche de vie (Slice of Life) : récits apaisants, quotidien et émotions sur AniBox.",
    intro:
      "Des récits apaisants ancrés dans le quotidien, parfaits pour se détendre : explore les pépites Slice of Life en animé et manga.",
  },
  {
    slug: "sport",
    anilistGenre: "Sports",
    labelFr: "Sport",
    title: "Meilleurs animés et mangas Sport",
    metaDescription:
      "Top des animés et mangas de sport : dépassement de soi, matchs légendaires et équipes cultes à suivre sur AniBox.",
    intro:
      "Dépassement de soi, esprit d'équipe et matchs sous haute tension : les plus grands animés et mangas de sport réunis ici.",
  },
] as const;

const BY_SLUG = new Map<string, GenreHub>(
  SEO_GENRE_HUBS.map((hub) => [hub.slug, hub])
);

const BY_ANILIST = new Map<string, GenreHub>(
  SEO_GENRE_HUBS.map((hub) => [hub.anilistGenre.toLowerCase(), hub])
);

export function getGenreHubBySlug(slug: string): GenreHub | null {
  return BY_SLUG.get(slug.toLowerCase()) ?? null;
}

export function getGenreHubByAniListName(name: string): GenreHub | null {
  return BY_ANILIST.get(name.toLowerCase()) ?? null;
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}
