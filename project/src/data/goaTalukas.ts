export interface GoaTalukaInfo {
  name: string;
  district: 'North Goa' | 'South Goa';
  isRuralHinterland: boolean;
  keyVillages: string[];
}

export const GOA_TALUKAS: GoaTalukaInfo[] = [
  { name: 'Tiswadi', district: 'North Goa', isRuralHinterland: false, keyVillages: ['Panaji', 'Fontainhas', 'Old Goa', 'Divar Island', 'Chorao'] },
  { name: 'Bardez', district: 'North Goa', isRuralHinterland: false, keyVillages: ['Mapusa', 'Anjuna', 'Calangute', 'Candolim', 'Assagao', 'Aldona'] },
  { name: 'Pernem', district: 'North Goa', isRuralHinterland: true, keyVillages: ['Arambol', 'Morjim', 'Mandrem', 'Querim', 'Pernem Town'] },
  { name: 'Bicholim', district: 'North Goa', isRuralHinterland: true, keyVillages: ['Bicholim', 'Mayem', 'Sanquelim', 'Lamgao'] },
  { name: 'Sattari', district: 'North Goa', isRuralHinterland: true, keyVillages: ['Valpoi', 'Keri', 'Honda', 'Chorla', 'Mhadei'] },
  { name: 'Ponda', district: 'North Goa', isRuralHinterland: true, keyVillages: ['Ponda', 'Curti', 'Marcel', 'Priol', 'Mardol', 'Kundaim'] },
  { name: 'Salcete', district: 'South Goa', isRuralHinterland: false, keyVillages: ['Margao', 'Colva', 'Benaulim', 'Chandor', 'Loutolim', 'Betalbatim'] },
  { name: 'Mormugao', district: 'South Goa', isRuralHinterland: false, keyVillages: ['Vasco da Gama', 'Bogmalo', 'Cansaulim', 'Cortalim'] },
  { name: 'Quepem', district: 'South Goa', isRuralHinterland: true, keyVillages: ['Quepem', 'Avedem', 'Curchorem', 'Fatorpa'] },
  { name: 'Sanguem', district: 'South Goa', isRuralHinterland: true, keyVillages: ['Sanguem', 'Netravali', 'Rivona', 'Salaulim'] },
  { name: 'Dharbandora', district: 'South Goa', isRuralHinterland: true, keyVillages: ['Mollem', 'Collem', 'Dharbandora', 'Dudhsagar'] },
  { name: 'Canacona', district: 'South Goa', isRuralHinterland: true, keyVillages: ['Palolem', 'Agonda', 'Chaudi', 'Cotigao', 'Poinguinim'] }
];

export const OWNERSHIP_TYPES = [
  'Independent Local',
  'Family-Owned',
  'Women-Led / SHG',
  'Community Co-op'
] as const;

export const VERIFICATION_TIER_META: Record<string, { label: string; badgeClass: string; tooltip: string }> = {
  'Community Vouched': {
    label: 'Community Vouched',
    badgeClass: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    tooltip: 'Endorsed by a local village cooperative, SHG federation, or artisan guild.'
  },
  'Platform Verified': {
    label: 'Platform Verified',
    badgeClass: 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    tooltip: 'Owner identity and business details reviewed by Sushegaad GOA moderators (not an official government certificate).'
  },
  'Pending Verification': {
    label: 'Self-Listed (Pending Check)',
    badgeClass: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    tooltip: 'Self-submitted local listing awaiting document review.'
  }
};
