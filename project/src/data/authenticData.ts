export interface AuthenticExperience {
  id: number;
  name: string;
  type: string;
  location: string;
  region: string;
  description: string;
  duration: string;
  price: string;
  highlights: string[];
  image: string;
  distanceFromPanaji: string;
  bestTimeToVisit: string;
  includes: string[];
}

export const goaAuthenticExperiences: AuthenticExperience[] = [
  {
    id: 1,
    name: "Traditional Goan Cooking Class",
    type: "Culinary",
    location: "Local Village, North Goa",
    region: "North Goa",
    description: "Learn to cook authentic Goan dishes with local ingredients and traditional methods from experienced local chefs.",
    duration: "4 hours",
    price: "₹2,500",
    highlights: ["Hands-on cooking", "Local ingredients", "Traditional recipes", "Take-home recipes"],
    image: "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg",
    distanceFromPanaji: "15 km",
    bestTimeToVisit: "October to May",
    includes: ["Ingredients", "Recipe booklet", "Traditional spices", "Lunch"]
  },
  {
    id: 2,
    name: "Feni Distillery Tour",
    type: "Cultural",
    location: "Local Distillery, South Goa",
    region: "South Goa",
    description: "Experience the traditional art of cashew feni making, Goa's famous spirit, and learn about local distillation techniques.",
    duration: "3 hours",
    price: "₹1,800",
    highlights: ["Traditional distillation", "Tasting session", "History of feni", "Local culture"],
    image: "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg",
    distanceFromPanaji: "30 km",
    bestTimeToVisit: "November to April",
    includes: ["Guided tour", "Tasting", "Traditional snacks", "Photo session"]
  },
  {
    id: 3,
    name: "Local Village Homestay",
    type: "Cultural Immersion",
    location: "Traditional Village, Central Goa",
    region: "Central Goa",
    description: "Stay with a local Goan family, experience village life, participate in daily activities, and learn about Goan traditions.",
    duration: "2 days/1 night",
    price: "₹4,500",
    highlights: ["Local family stay", "Village life", "Traditional activities", "Cultural exchange"],
    image: "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg",
    distanceFromPanaji: "20 km",
    bestTimeToVisit: "October to May",
    includes: ["Accommodation", "Local meals", "Cultural activities", "Village tour"]
  },
  {
    id: 4,
    name: "Traditional Fishing Experience",
    type: "Adventure",
    location: "Local Fishing Village, North Goa",
    region: "North Goa",
    description: "Join local fishermen for a traditional fishing expedition, learn about sustainable fishing practices, and enjoy fresh seafood.",
    duration: "6 hours",
    price: "₹3,200",
    highlights: ["Traditional fishing", "Sustainable practices", "Fresh seafood", "Ocean experience"],
    image: "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg",
    distanceFromPanaji: "25 km",
    bestTimeToVisit: "November to April",
    includes: ["Boat ride", "Fishing equipment", "Fresh seafood lunch", "Local guide"]
  },
  {
    id: 5,
    name: "Coconut Toddy Tapping Experience",
    type: "Cultural",
    location: "Rural Village, North Goa",
    region: "North Goa",
    description: "Witness and participate in the traditional art of coconut toddy tapping with local toddy tappers, learning age-old techniques passed through generations.",
    duration: "2 hours",
    price: "₹1,200",
    highlights: [
      "Live toddy tapping",
      "Traditional techniques",
      "Local interaction",
      "Cultural learning"
    ],
    image: "https://images.pexels.com/photos/4202924/pexels-photo-4202924.jpeg",
    distanceFromPanaji: "18 km",
    bestTimeToVisit: "October to March",
    includes: ["Local guide", "Demonstration", "Fresh toddy tasting"]
  },
  {
    id: 6,
    name: "Backwater Kayaking at Chorao Island",
    type: "Nature & Adventure",
    location: "Chorao Island, Mandovi River",
    region: "North Goa",
    description: "Kayak through serene mangroves and backwaters of Chorao Island, spotting birds and experiencing Goa’s untouched natural beauty.",
    duration: "3 hours",
    price: "₹2,000",
    highlights: [
      "Mangrove kayaking",
      "Bird watching",
      "Peaceful backwaters",
      "Eco-tourism experience"
    ],
    image: "https://images.pexels.com/photos/1005417/pexels-photo-1005417.jpeg",
    distanceFromPanaji: "10 km",
    bestTimeToVisit: "November to February",
    includes: ["Kayak & gear", "Safety equipment", "Local instructor"]
  },
  {
    id: 7,
    name: "Pottery Village Experience at Bicholim",
    type: "Craft & Culture",
    location: "Bicholim Village",
    region: "North Goa",
    description: "Explore the traditional pottery-making process in Bicholim, interact with artisans, and try your hand at shaping clay.",
    duration: "2.5 hours",
    price: "₹1,500",
    highlights: [
      "Pottery demonstration",
      "Hands-on clay work",
      "Meet local artisans",
      "Traditional craftsmanship"
    ],
    image: "https://images.pexels.com/photos/3095769/pexels-photo-3095769.jpeg",
    distanceFromPanaji: "35 km",
    bestTimeToVisit: "October to April",
    includes: ["Workshop materials", "Artisan guidance", "Souvenir item"]
  },
  {
    id: 8,
    name: "Cashew Plantation Walk & Tasting",
    type: "Agriculture & Culture",
    location: "Cashew Plantation, South Goa",
    region: "South Goa",
    description: "Walk through lush cashew plantations, learn about cashew harvesting, processing, and taste fresh cashew products.",
    duration: "2 hours",
    price: "₹1,400",
    highlights: [
      "Cashew cultivation",
      "Processing explanation",
      "Local tasting",
      "Plantation walk"
    ],
    image: "https://images.pexels.com/photos/5946081/pexels-photo-5946081.jpeg",
    distanceFromPanaji: "40 km",
    bestTimeToVisit: "February to May",
    includes: ["Guided walk", "Cashew tasting", "Local snacks"]
  },
  {
    id: 9,
    name: "Goan Village Bicycle Tour",
    type: "Cultural Immersion",
    location: "Aldona & Surrounding Villages",
    region: "North Goa",
    description: "Cycle through scenic Goan villages, paddy fields, and heritage homes while learning about local life and traditions.",
    duration: "4 hours",
    price: "₹2,200",
    highlights: [
      "Village cycling",
      "Heritage houses",
      "Local interactions",
      "Scenic countryside"
    ],
    image: "https://images.pexels.com/photos/276517/pexels-photo-276517.jpeg",
    distanceFromPanaji: "25 km",
    bestTimeToVisit: "November to February",
    includes: ["Bicycle", "Helmet", "Local guide", "Refreshments"]
  },
  {
    id: 10,
    name: "Traditional Goan Folk Dance Evening",
    type: "Cultural Performance",
    location: "Cultural Center, South Goa",
    region: "South Goa",
    description: "Enjoy an evening of traditional Goan folk dances like Fugdi and Dhalo, performed by local artists in authentic attire.",
    duration: "1.5 hours",
    price: "₹1,000",
    highlights: [
      "Live folk dance",
      "Traditional costumes",
      "Cultural storytelling",
      "Music & rhythm"
    ],
    image: "https://images.pexels.com/photos/7525075/pexels-photo-7525075.jpeg",
    distanceFromPanaji: "28 km",
    bestTimeToVisit: "October to March",
    includes: ["Live performance", "Cultural briefing"]
  },
  {
    id: 11,
    name: "Fish curry rice at a local eatery",
    type: "Culinary",
    location: "Neighborhood Khanavals, Panaji & Margao",
    region: "North Goa",
    description: "Savor authentic Goan Xitti Kodi (coconut fish curry, steamed ukde brown rice, kismur, and solkadhi) served fresh at family-run village khanavals.",
    duration: "1.5 hours",
    price: "₹250 - ₹450",
    highlights: ["Traditional Goan Thali", "Kokum solkadhi", "Family-run local kitchens"],
    image: "https://commons.wikimedia.org/wiki/Special:FilePath/Fish_Curry_Rice_(8095133096).jpg?width=960",
    distanceFromPanaji: "Across Goa",
    bestTimeToVisit: "Year-round (Lunch 12:30 PM - 3:00 PM)",
    includes: ["Full traditional fish thali", "Kokum solkadhi"]
  },
  {
    id: 12,
    name: "Poi from a village bakery",
    type: "Culinary Heritage",
    location: "Salcete & Bardez Village Poder Bakeries",
    region: "South Goa",
    description: "Visit a dawn wood-fired Goan bakery (poder) in Majorda, Benaulim, or Assagao to taste warm crusty poie, unddo, and katrichem pao straight from the clay oven.",
    duration: "1 hour",
    price: "₹150",
    highlights: ["Wood-fired clay oven bread", "Toddy-fermentation heritage", "Dawn poder cycle bells"],
    image: "",
    distanceFromPanaji: "Village networks across Goa",
    bestTimeToVisit: "Year-round (Early morning 6:30 AM - 9:00 AM)",
    includes: ["Assorted warm breads", "Bakery tour interaction"]
  },
  {
    id: 13,
    name: "Bebinca and other sweets",
    type: "Culinary Heritage",
    location: "Old Goa, Panaji & Salcete Sweet Kitchens",
    region: "South Goa",
    description: "Discover Goa’s celebrated festive desserts—seven-to-sixteen-layered Bebinca baked over coconut husk embers, Dodol, Bathk, and Serradura made by local home bakers.",
    duration: "1.5 hours",
    price: "₹450",
    highlights: ["Layered caramelized Bebinca", "Coconut-jaggery Dodol", "Home-kitchen recipes"],
    image: "",
    distanceFromPanaji: "Across Goa",
    bestTimeToVisit: "Year-round",
    includes: ["Multi-sweet tasting platter", "Recipe stories"]
  },
  {
    id: 14,
    name: "Feni and urrak tasting",
    type: "Heritage Craft",
    location: "Sattari & Bicholim Cashew Distilleries",
    region: "North Goa",
    description: "Explore seasonal spring Urrak (first-distillate cashew apple spirit) and aged GI-tagged Cashew or Coconut Feni paired with roasted salted cashews and green chili limca.",
    duration: "2 hours",
    price: "₹950",
    highlights: ["Seasonal spring Urrak", "GI-tagged Cashew Feni", "Copper bhatti craft"],
    image: "https://images.unsplash.com/photo-1527281400683-1aae777175f8?auto=format&fit=crop&q=80&w=800",
    distanceFromPanaji: "38 km",
    bestTimeToVisit: "March to May (Urrak harvest) & Year-round",
    includes: ["Distillery walkthrough", "Guided tasting flight"]
  },
  {
    id: 15,
    name: "Spice plantation visit",
    type: "Agro-Tourism",
    location: "Ponda & Savoi Verem Spice Estates",
    region: "South Goa",
    description: "Guided eco-walk beneath pepper vines, nutmeg, cardamom, cinnamon, and vanilla orchids followed by a traditional farm lunch served on banana leaves.",
    duration: "3 hours",
    price: "₹700",
    highlights: ["Organic Konkan spice groves", "Aromatics & ayurvedic herbs", "Traditional farm lunch"],
    image: "https://images.unsplash.com/photo-1509358211425-24953c9cb697?auto=format&fit=crop&q=80&w=800",
    distanceFromPanaji: "28 km",
    bestTimeToVisit: "October to April",
    includes: ["Guided agro tour", "Herbal welcome tea", "Farm lunch"]
  },
  {
    id: 16,
    name: "Friday market at Mapusa",
    type: "Local Market",
    location: "Mapusa Municipal Market, Bardez",
    region: "North Goa",
    description: "Walk Goa’s liveliest weekly bazaar held every Friday in Mapusa, packed with Kunbi textiles, clay pottery, spices, chouris, salted fish, and village produce.",
    duration: "2.5 hours",
    price: "Free / Optional Guide ₹500",
    highlights: ["Traditional Goan spices & sausages", "Bicholim clay pottery", "Direct village farmers"],
    image: "",
    distanceFromPanaji: "13 km",
    bestTimeToVisit: "Fridays Year-round (8:00 AM - 2:00 PM)",
    includes: ["Bazaar trail suggestions"]
  },
  {
    id: 17,
    name: "Heritage walk in Fontainhas",
    type: "Heritage Walk",
    location: "Fontainhas & Mala, Panaji",
    region: "North Goa",
    description: "Stroll cobblestone lanes of Asia’s iconic Latin Quarter lined with ochre and indigo Indo-Portuguese townhouses, hand-painted azulejos tiles, and heritage bakeries.",
    duration: "2 hours",
    price: "₹750",
    highlights: ["Azulejo tile facades", "Wishing Well & St. Sebastian Chapel", "Historic bakeries"],
    image: "",
    distanceFromPanaji: "1 km",
    bestTimeToVisit: "October to March (Morning / Late Afternoon)",
    includes: ["Local historian stories", "Tea & snack stop"]
  },
  {
    id: 18,
    name: "Traditional salt pans",
    type: "Living Heritage",
    location: "Batim, Curca & Ribandar Mithagars",
    region: "North Goa",
    description: "Witness Goa’s ancient tidal salt-harvesting (mithagar) heritage in Batim and Ribandar where artisanal mitkars channel estuarine seawater into terraced earthen pans.",
    duration: "1.5 hours",
    price: "₹500",
    highlights: ["Ancient tidal mithagar pans", "Artisanal sea salt harvest", "Wetland birdlife"],
    image: "",
    distanceFromPanaji: "9 km",
    bestTimeToVisit: "January to May (Dry salt-harvesting months)",
    includes: ["Salt pan walk", "Artisan interaction"]
  },
  {
    id: 19,
    name: "Toddy tapping and village walks",
    type: "Village Walk",
    location: "Aldona, Chandor & Salcete Groves",
    region: "South Goa",
    description: "Morning stroll through serene Konkan coconut orchards learning how traditional renders climb palms to harvest fresh neera sap for vinegar, jaggery, and feni.",
    duration: "2 hours",
    price: "₹650",
    highlights: ["Fresh palm neera demo", "Traditional coconut vinegar", "Quiet village lanes"],
    image: "",
    distanceFromPanaji: "24 km",
    bestTimeToVisit: "October to April",
    includes: ["Orchard walk", "Fresh neera tasting"]
  },
  {
    id: 20,
    name: "Mangrove or backwater trips",
    type: "Eco-Nature",
    location: "Chorao, Divar & Chapora Backwaters",
    region: "North Goa",
    description: "Quiet wooden boat or kayak paddle through peaceful estuarine mangrove channels bordering Salim Ali Bird Sanctuary, spotting kingfishers, otters, and eagles.",
    duration: "2.5 hours",
    price: "₹1,200",
    highlights: ["Salim Ali mangrove channels", "Quiet morning birdwatching", "Eco-friendly local boatmen"],
    image: "https://images.pexels.com/photos/1482193/pexels-photo-1482193.jpeg",
    distanceFromPanaji: "8 km",
    bestTimeToVisit: "November to March (Early Morning)",
    includes: ["Local boatman or kayak", "Safety gear"]
  }
];

export const getAuthenticExperiencesByRegion = (region: string): AuthenticExperience[] => {
  return goaAuthenticExperiences.filter(experience => experience.region === region);
};

export const getAuthenticExperiencesByType = (type: string): AuthenticExperience[] => {
  return goaAuthenticExperiences.filter(experience => experience.type === type);
};
