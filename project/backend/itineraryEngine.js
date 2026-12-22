/**
 * Smart Geo-Clustered Goa Itinerary Engine
 * Produces distinct, non-repetitive, interest-aligned day plans across
 * North Coast, Panjim & Old Goa, South Coast, and Hinterland/Ghats,
 * weaving in real website destinations and active TiDB local partners.
 */

const CURATED_SPOTS = [
  // ================= NORTH COAST (Bardez & Pernem) =================
  {
    id: 'calangute', name: 'Calangute Beach & Seafront', zone: 'north_coast', corridor: 'Candolim–Calangute Belt',
    tags: ['beaches', 'adventure'], slots: ['morning', 'afternoon'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [0, 800],
    description: 'Vibrant coastal stretch famous for parasailing, banana boat rides, and sunrise beach walks before midday crowds arrive.'
  },
  {
    id: 'baga', name: 'Baga Beach & Tito\'s Lane', zone: 'north_coast', corridor: 'Baga–Calangute',
    tags: ['beaches', 'adventure', 'nightlife'], slots: ['afternoon', 'sunset', 'evening'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [300, 1500],
    description: 'Iconic northern bay offering jet-skiing, beachfront shacks, and lively dusk-to-midnight music along the shore.'
  },
  {
    id: 'anjuna', name: 'Anjuna Beach & Cliffside', zone: 'north_coast', corridor: 'Anjuna–Vagator',
    tags: ['beaches', 'food', 'local'], slots: ['morning', 'sunset'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [200, 1200],
    description: 'Dramatic red laterite cliffs meeting bohemian coastal cafes, local spice stalls, and scenic Arabian Sea views.'
  },
  {
    id: 'vagator', name: 'Vagator Beach & Chapora Sunset Point', zone: 'north_coast', corridor: 'Anjuna–Vagator',
    tags: ['beaches', 'history', 'hidden_gems'], slots: ['morning', 'sunset'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [0, 900],
    description: 'Crescent coves framed by red headlands and Chapora Fort panoramas, ideal for golden-hour photography.'
  },
  {
    id: 'candolim', name: 'Candolim Beach & Fort Aguada', zone: 'north_coast', corridor: 'Sinquerim–Candolim',
    tags: ['beaches', 'history'], slots: ['morning', 'sunset'], tier: ['mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [100, 1000],
    description: 'Long, relaxed golden shoreline below the historic 17th-century Portuguese Fort Aguada and lighthouse.'
  },
  {
    id: 'morjim', name: 'Morjim Turtle Nesting Beach', zone: 'north_coast', corridor: 'Pernem Coast',
    tags: ['beaches', 'nature', 'hidden_gems'], slots: ['morning', 'sunset'], tier: ['mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [200, 1200],
    description: 'Serene northern shore where the Chapora River meets the sea, known for Olive Ridley turtle conservation and calm sands.'
  },
  {
    id: 'ashwem', name: 'Ashwem & Mandrem Coastal Stretch', zone: 'north_coast', corridor: 'Pernem Coast',
    tags: ['beaches', 'food'], slots: ['morning', 'afternoon', 'sunset'], tier: ['mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [400, 1800],
    description: 'Unhurried boutique beach belt lined with quiet eco-huts, artisan bakeries, and swimmable gentle waves.'
  },
  {
    id: 'arambol', name: 'Arambol Beach & Sweet Water Lake', zone: 'north_coast', corridor: 'Far North Goa',
    tags: ['beaches', 'nature', 'hidden_gems'], slots: ['morning', 'sunset'], tier: ['budget', 'mid'],
    placeCategory: 'beach', type: 'internal', budgetRange: [150, 800],
    description: 'Lush coastal headland trail leading to Paliem Sweet Water Lake, sunset drum circles, and hilltop cliff views.'
  },
  {
    id: 'titos-baga', name: 'Tito\'s Nightlife Club (Baga)', zone: 'north_coast', corridor: 'Baga Lane',
    tags: ['nightlife'], slots: ['evening'], tier: ['mid', 'luxury'],
    placeCategory: 'nightlife', type: 'internal', budgetRange: [1200, 3000],
    description: 'One of North Goa\'s signature high-energy dance clubs with multiple music zones right off Baga Beach.'
  },
  {
    id: 'mambos-baga', name: 'Cafe Mambo\'s (Baga)', zone: 'north_coast', corridor: 'Baga Lane',
    tags: ['nightlife'], slots: ['evening'], tier: ['mid', 'luxury'],
    placeCategory: 'nightlife', type: 'internal', budgetRange: [1000, 2800],
    description: 'Open-air beachfront lounge hosting DJ sets, cocktails, and breezy coastal nightlife steps from the surf.'
  },
  {
    id: 'club-lpk', name: 'Club LPK Waterfront (Nerul)', zone: 'north_coast', corridor: 'Nerul–Candolim',
    tags: ['nightlife'], slots: ['evening'], tier: ['mid', 'luxury'],
    placeCategory: 'nightlife', type: 'internal', budgetRange: [1200, 3000],
    description: 'Unique terracotta-sculpted nightclub perched beside the Nerul River backwaters and historic church facade.'
  },
  {
    id: 'hammerzz-nightclub', name: 'Hammerzz Nightclub (Calangute)', zone: 'north_coast', corridor: 'Baga–Calangute',
    tags: ['nightlife'], slots: ['evening'], tier: ['luxury', 'mid'],
    placeCategory: 'nightlife', type: 'internal', budgetRange: [1500, 3500],
    description: 'Multi-level luxury club in North Goa known for live DJs, rooftop lounges, and vibrant late-night energy.'
  },
  {
    id: 'north-gunpowder', name: 'Gunpowder Heritage Courtyard (Assagao)', zone: 'north_coast', corridor: 'Assagao–Anjuna',
    tags: ['food', 'local'], slots: ['afternoon', 'evening'], tier: ['mid', 'luxury'],
    placeCategory: 'external', type: 'external', budgetRange: [700, 1600],
    description: 'Leafy Indo-Portuguese home courtyard in Assagao serving coastal curries, appams, and artisan boutique crafts nearby.'
  },
  {
    id: 'north-vinayak', name: 'Vinayak Family Fish Thali (Assagao)', zone: 'north_coast', corridor: 'Assagao Village',
    tags: ['food', 'local'], slots: ['afternoon'], tier: ['budget', 'mid'],
    placeCategory: 'external', type: 'external', budgetRange: [300, 750],
    description: 'Beloved local family-run Goan eatery serving authentic kingfish rava fry, xit-kodi, and tisreo clam dishes.'
  },
  {
    id: 'auth-cooking', name: 'Traditional Goan Cooking Class', zone: 'north_coast', corridor: 'North Goa Village',
    tags: ['food', 'local', 'history'], slots: ['afternoon'], tier: ['mid', 'luxury'],
    placeCategory: 'authentic', type: 'internal', budgetRange: [900, 2000],
    description: 'Hands-on culinary session with a local Goan home chef preparing coconut-rich fish curry, rechado masala, and bebinca.'
  },
  {
    id: 'auth-fishing', name: 'Traditional Artisanal Fishing Experience', zone: 'north_coast', corridor: 'North Backwaters',
    tags: ['adventure', 'local', 'nature'], slots: ['morning'], tier: ['budget', 'mid'],
    placeCategory: 'authentic', type: 'internal', budgetRange: [600, 1500],
    description: 'Join coastal Goan fisherfolk at dawn to cast traditional nets and learn sustainable estuary boat craft.'
  },
  {
    id: 'shri-kamleshwar', name: 'Shri Kamleshwar Temple & Korgao Heritage', zone: 'north_coast', corridor: 'Pernem Taluka',
    tags: ['spiritual', 'history', 'local'], slots: ['morning'], tier: ['budget', 'mid'],
    placeCategory: 'temple', type: 'internal', budgetRange: [0, 200],
    description: 'Centuries-old quiet village temple surrounded by betel palms in Pernem with sacred freshwater kund.'
  },

  // ================= PANJIM & OLD GOA (Tiswadi / Central Heritage) =================
  {
    id: 1, name: 'Basilica of Bom Jesus (Old Goa)', zone: 'panjim_oldgoa', corridor: 'Old Goa Heritage Precinct',
    tags: ['history', 'spiritual'], slots: ['morning', 'afternoon'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'church', type: 'internal', budgetRange: [0, 200],
    description: 'UNESCO World Heritage Baroque church built in 1605 housing the revered relics of St. Francis Xavier.'
  },
  {
    id: 2, name: 'Se Cathedral (Old Goa)', zone: 'panjim_oldgoa', corridor: 'Old Goa Heritage Precinct',
    tags: ['history', 'spiritual'], slots: ['morning', 'afternoon'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'church', type: 'internal', budgetRange: [0, 150],
    description: 'One of Asia\'s grandest churches featuring Portuguese-Manueline vaults, gilded altars, and the famous Golden Bell.'
  },
  {
    id: 3, name: 'Church of St. Francis of Assisi & Archaeological Museum', zone: 'panjim_oldgoa', corridor: 'Old Goa Heritage Precinct',
    tags: ['history', 'spiritual'], slots: ['morning', 'afternoon'], tier: ['budget', 'mid'],
    placeCategory: 'church', type: 'internal', budgetRange: [50, 250],
    description: 'Ornate painted frescoes, carved wooden pulpits, and museum artifacts tracing Goa\'s rich crossroads history.'
  },
  {
    id: 4, name: 'Our Lady of the Immaculate Conception Church (Panjim)', zone: 'panjim_oldgoa', corridor: 'Panjim–Fontainhas',
    tags: ['history', 'spiritual'], slots: ['morning', 'sunset'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'church', type: 'internal', budgetRange: [0, 100],
    description: 'Iconic chalk-white church with zigzagging staircases overlooking Panjim\'s palm-lined central square.'
  },
  {
    id: 'miramar', name: 'Miramar Beach & Mandovi Promenade', zone: 'panjim_oldgoa', corridor: 'Panjim Riverfront',
    tags: ['beaches', 'nature'], slots: ['sunset', 'morning'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [0, 300],
    description: 'Gentle estuary shoreline looking across to Aguada headland, ideal for evening breezes and sea-breeze walks.'
  },
  {
    id: 'dona-paula', name: 'Dona Paula Bay & Marine Viewpoint', zone: 'panjim_oldgoa', corridor: 'Panjim Peninsula',
    tags: ['beaches', 'history', 'adventure'], slots: ['sunset', 'morning'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [100, 600],
    description: 'Panoramic rocky promontory where the Zuari and Mandovi rivers converge into the Arabian Sea.'
  },
  {
    id: 'ext-fontainhas', name: 'Fontainhas Latin Quarter Heritage Walk', zone: 'panjim_oldgoa', corridor: 'Panjim Heritage District',
    tags: ['history', 'local', 'hidden_gems'], slots: ['morning', 'sunset'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'external', type: 'external', budgetRange: [0, 700],
    description: 'Stroll cobblestone lanes lined with ochre-and-indigo Portuguese-Goan homes, pottery studios, and Konkani bakeries.'
  },
  {
    id: 'ext-viva-panjim', name: 'Viva Panjim & Goan Bakery Tasting (Fontainhas)', zone: 'panjim_oldgoa', corridor: 'Panjim–Fontainhas',
    tags: ['food', 'local'], slots: ['afternoon', 'evening'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'external', type: 'external', budgetRange: [450, 1200],
    description: 'Heritage family house dining serving authentic Saraswat, Catholic xacuti, poi bread, and warm dodol desserts.'
  },
  {
    id: 'ext-divar', name: 'Divar Island Ferry & Countryside Cycle Trail', zone: 'panjim_oldgoa', corridor: 'Old Goa–Mandovi',
    tags: ['hidden_gems', 'local', 'nature', 'history'], slots: ['morning', 'afternoon'], tier: ['budget', 'mid'],
    placeCategory: 'external', type: 'external', budgetRange: [200, 700],
    description: 'Cross the Mandovi River by local ferry to slow village lanes, hilltop chapels, and emerald paddy sluice gates.'
  },
  {
    id: 'ext-mandovi-night', name: 'Mandovi Riverside Cultural Evening & Goan Dinner', zone: 'panjim_oldgoa', corridor: 'Panjim Riverfront',
    tags: ['nightlife', 'food'], slots: ['evening'], tier: ['mid', 'luxury'],
    placeCategory: 'external', type: 'external', budgetRange: [800, 2200],
    description: 'Evening folk music, Mandovi river breezes, and waterfront Goan dining along Panjim\'s illuminated promenade.'
  },

  // ================= SOUTH COAST (Salcete & Canacona) =================
  {
    id: 'palolem', name: 'Palolem Crescent Bay & Silent Kayaking', zone: 'south_coast', corridor: 'Canacona Coast',
    tags: ['beaches', 'adventure', 'food'], slots: ['morning', 'sunset'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [300, 1400],
    description: 'Calm palm-ringed bay with gentle turquoise water, early-morning dolphin kayaking, and relaxed eco beach huts.'
  },
  {
    id: 'agonda', name: 'Agonda Beach Sanctuary', zone: 'south_coast', corridor: 'Canacona Coast',
    tags: ['beaches', 'nature'], slots: ['morning', 'sunset'], tier: ['mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [200, 1200],
    description: 'Pristine 3-km quiet golden bay ideal for peaceful swimming, reading, and sea-facing artisanal lunches.'
  },
  {
    id: 'colva', name: 'Colva Beach & Coastal Village Market', zone: 'south_coast', corridor: 'Salcete Coast',
    tags: ['beaches', 'food', 'local'], slots: ['afternoon', 'sunset'], tier: ['budget', 'mid'],
    placeCategory: 'beach', type: 'internal', budgetRange: [200, 900],
    description: 'Classic South Goa white-sand beach with local Goan sweet vendors, church heritage nearby, and glowing sunsets.'
  },
  {
    id: 'benaulim', name: 'Benaulim Beach & Local Fishing Boats', zone: 'south_coast', corridor: 'Salcete Coast',
    tags: ['beaches', 'local', 'food'], slots: ['morning', 'sunset'], tier: ['budget', 'mid'],
    placeCategory: 'beach', type: 'internal', budgetRange: [200, 1000],
    description: 'Authentic coastal fishing village beach offering uncrowded shoreline walks and freshly caught seafood grills.'
  },
  {
    id: 'cavelossim', name: 'Cavelossim & Mobor River-Sea Spit', zone: 'south_coast', corridor: 'South Salcete',
    tags: ['beaches', 'adventure'], slots: ['afternoon', 'sunset'], tier: ['mid', 'luxury'],
    placeCategory: 'beach', type: 'internal', budgetRange: [400, 1800],
    description: 'Where the Sal River meets the sea amidst black lava outcrops, white sand dunes, and scenic backwater boat rides.'
  },
  {
    id: '1', name: 'Butterfly Beach Cove (via Palolem Boat / Trail)', zone: 'south_coast', corridor: 'Canacona Coast',
    tags: ['hidden_gems', 'beaches', 'nature', 'adventure'], slots: ['morning', 'afternoon'], tier: ['mid', 'luxury'],
    placeCategory: 'hidden-gem', type: 'internal', budgetRange: [400, 1200],
    description: 'Secluded forest-rimmed semicircular cove reached by coastal trail or local fishermen\'s boat from Palolem.'
  },
  {
    id: '5', name: 'Cabo de Rama Portuguese Cliff Fort', zone: 'south_coast', corridor: 'Canacona–Quepem Coast',
    tags: ['history', 'hidden_gems', 'spiritual'], slots: ['morning', 'sunset'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'hidden-gem', type: 'internal', budgetRange: [0, 200],
    description: 'Dramatic cliffside ramparts steeped in Ramayana and Portuguese lore with sweeping vistas of the Arabian Sea.'
  },
  {
    id: '6', name: 'Galgibaga & Talpona Quiet Turtle Shores', zone: 'south_coast', corridor: 'Deep South Canacona',
    tags: ['hidden_gems', 'nature', 'beaches'], slots: ['morning', 'sunset'], tier: ['budget', 'mid'],
    placeCategory: 'hidden-gem', type: 'internal', budgetRange: [100, 500],
    description: 'Untouched Casuarina-lined beaches protected for Olive Ridley sea turtles—pure coastal tranquility.'
  },
  {
    id: '2', name: 'Local Heritage Feni Craft & Distillery Visit', zone: 'south_coast', corridor: 'Salcete–Quepem Hinterland',
    tags: ['local', 'food', 'history'], slots: ['afternoon'], tier: ['mid', 'luxury'],
    placeCategory: 'authentic', type: 'internal', budgetRange: [500, 1200],
    description: 'Learn traditional earthen-pot cashew distillation and heirloom coconut craftsmanship from local Goan families.'
  },
  {
    id: 'south-martins', name: 'Martin\'s Corner (Betalbatim) Goan Feast', zone: 'south_coast', corridor: 'Salcete Coast',
    tags: ['food', 'local'], slots: ['afternoon', 'evening'], tier: ['mid', 'luxury'],
    placeCategory: 'external', type: 'external', budgetRange: [600, 1600],
    description: 'Celebrated South Goa family dining institution for crab xec-xec, Goan prawn curry, and live acoustic Konkani music.'
  },
  {
    id: 'south-palolem-night', name: 'Silent Noise / Acoustic Beachfront Evening (Palolem)', zone: 'south_coast', corridor: 'Canacona Coast',
    tags: ['nightlife', 'food'], slots: ['evening'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'external', type: 'external', budgetRange: [500, 1600],
    description: 'South Goa\'s signature starry-sky candlelit dinners and wireless headphone coastal evenings respectful of local peace.'
  },
  {
    id: 'south-chandor', name: 'Menezes Braganza Mansion & Chandor Heritage Village', zone: 'south_coast', corridor: 'Chandor–Salcete',
    tags: ['history', 'local'], slots: ['morning', 'afternoon'], tier: ['budget', 'mid'],
    placeCategory: 'external', type: 'external', budgetRange: [150, 500],
    description: '500-year-old Goan ancestral mansion preserved with hand-painted tiles, Chippendale furniture, and village stories.'
  },

  // ================= HINTERLAND, WATERFALLS & RURAL VILLAGES =================
  {
    id: 1, name: 'Dudhsagar Falls Jeep & Forest Trail', zone: 'hinterland_ghats', corridor: 'Mollem–Bhagwan Mahaveer Sanctuary',
    tags: ['nature', 'adventure'], slots: ['morning'], tier: ['mid', 'luxury'],
    placeCategory: 'waterfall', type: 'internal', budgetRange: [800, 2200],
    description: 'India\'s soaring four-tiered milky cascade inside Bhagwan Mahaveer Sanctuary reached by local forest jeep cooperatives.'
  },
  {
    id: 4, name: 'Tambdi Surla Falls & 12th-Century Kadamba Mahadev Temple', zone: 'hinterland_ghats', corridor: 'Bhagwan Mahaveer Forest',
    tags: ['nature', 'history', 'spiritual'], slots: ['morning', 'afternoon'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'waterfall', type: 'internal', budgetRange: [150, 600],
    description: 'Goa\'s oldest intact basalt temple nestled beside clear forest streams and guided ecological jungle trails.'
  },
  {
    id: 2, name: 'Arvalem Waterfalls & Ancient Rock-Cut Caves', zone: 'hinterland_ghats', corridor: 'Bicholim Taluka',
    tags: ['nature', 'history'], slots: ['morning', 'afternoon'], tier: ['budget', 'mid'],
    placeCategory: 'waterfall', type: 'internal', budgetRange: [50, 300],
    description: 'Scenic cascade right beside 6th-century laterite rock-cut Pandava caves and traditional village tea stalls.'
  },
  {
    id: 5, name: 'Netravali Waterfalls & Savari Eco-Trail', zone: 'hinterland_ghats', corridor: 'Sanguem–Netravali Sanctuary',
    tags: ['nature', 'hidden_gems', 'adventure'], slots: ['morning'], tier: ['budget', 'mid'],
    placeCategory: 'waterfall', type: 'internal', budgetRange: [200, 600],
    description: 'Biodiverse Western Ghats sanctuary trail featuring forest streams, spice farms, and hornbill sightings.'
  },
  {
    id: '4', name: 'Netravali Bubble Lake (Budbudyanchi Tali)', zone: 'hinterland_ghats', corridor: 'Sanguem–Netravali',
    tags: ['hidden_gems', 'spiritual', 'nature'], slots: ['afternoon'], tier: ['budget', 'mid'],
    placeCategory: 'hidden-gem', type: 'internal', budgetRange: [50, 200],
    description: 'Natural stepped temple pond where clapping triggers rhythmic streams of crystal-clear subterranean bubbles.'
  },
  {
    id: '3', name: 'Chorla Ghats Cloud Forest & Valley View', zone: 'hinterland_ghats', corridor: 'Sattari–Chorla Highland',
    tags: ['hidden_gems', 'nature', 'adventure'], slots: ['morning', 'afternoon'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'hidden-gem', type: 'internal', budgetRange: [300, 1200],
    description: 'Misty Sahyadri mountain pass rich in endemic birds, eco-farms, and cool green valley overlooks.'
  },
  {
    id: 'shantadurga', name: 'Shri Shantadurga Temple Complex (Kavlem)', zone: 'hinterland_ghats', corridor: 'Ponda Temple Circuit',
    tags: ['spiritual', 'history'], slots: ['morning', 'afternoon'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'temple', type: 'internal', budgetRange: [0, 150],
    description: 'Iconic Goan temple showcasing red-and-white Indo-Portuguese tower architecture and serene hilltop forest surroundings.'
  },
  {
    id: 'safa-shahouri', name: 'Safa Shahouri Historic Mosque (Ponda)', zone: 'hinterland_ghats', corridor: 'Ponda Heritage Corridor',
    tags: ['history', 'spiritual'], slots: ['afternoon'], tier: ['budget', 'mid'],
    placeCategory: 'temple', type: 'internal', budgetRange: [0, 100],
    description: '16th-century Adil Shahi stone monument surrounded by calm gardens and a historic terracotta water tank.'
  },
  {
    id: 'hinterland-spice', name: 'Ponda Organic Spice Farm & Traditional Banana-Leaf Lunch', zone: 'hinterland_ghats', corridor: 'Ponda Spice Belt',
    tags: ['food', 'local', 'nature'], slots: ['afternoon'], tier: ['budget', 'mid', 'luxury'],
    placeCategory: 'external', type: 'external', budgetRange: [500, 1000],
    description: 'Guided farm tour through cardamom, vanilla, nutmeg, and black pepper groves ending with an authentic Saraswat buffet.'
  },
  {
    id: 'hinterland-pottery', name: 'Bicholim Kunbi Weavers & Laterite Terracotta Craft Walk', zone: 'hinterland_ghats', corridor: 'Bicholim Villages',
    tags: ['local', 'hidden_gems', 'history'], slots: ['afternoon', 'evening'], tier: ['budget', 'mid'],
    placeCategory: 'external', type: 'external', budgetRange: [200, 700],
    description: 'Meet local rural artisans crafting red clay pottery and traditional handloom weaves—support community livelihoods directly.'
  }
];

const ZONE_DAY_THEMES = {
  north_coast: [
    'North Goa Beaches, Cliffs & Shacks',
    'Pernem Coast, Morjim & Artisanal Villages',
    'Assagao–Anjuna Sunsets & Coastal Dining'
  ],
  panjim_oldgoa: [
    'Old Goa UNESCO Heritage & Fontainhas Latin Quarter',
    'Mandovi Riverfront, Miramar & Divar Island Countryside'
  ],
  south_coast: [
    'South Goa Serene Bays & Cabo de Rama Fort',
    'Canacona Hidden Coves, Palolem & Coastal Culture',
    'Salcete Fishing Villages, Ancestral Homes & Seafood'
  ],
  hinterland_ghats: [
    'Sahyadri Waterfalls, Kadamba Heritage & Ponda Spice Farms',
    'Netravali Wildlife, Sacred Ponds & Rural Goan Artisans'
  ]
};

function parseInterests(interestsInput) {
  if (Array.isArray(interestsInput)) {
    return interestsInput.map((x) => String(x).toLowerCase().trim());
  }
  const str = String(interestsInput || '').toLowerCase();
  const mapped = [];
  if (str.includes('beach')) mapped.push('beaches');
  if (str.includes('night') || str.includes('club') || str.includes('party')) mapped.push('nightlife');
  if (str.includes('hist') || str.includes('herit')) mapped.push('history');
  if (str.includes('advent') || str.includes('sport') || str.includes('trek')) mapped.push('adventure');
  if (str.includes('food') || str.includes('shack') || str.includes('culin') || str.includes('din')) mapped.push('food');
  if (str.includes('spirit') || str.includes('templ') || str.includes('church')) mapped.push('spiritual');
  if (str.includes('natur') || str.includes('water') || str.includes('eco')) mapped.push('nature');
  if (str.includes('local') || str.includes('villag') || str.includes('artisan') || str.includes('communit')) mapped.push('local');
  if (str.includes('hidden') || str.includes('offbeat') || str.includes('gem')) mapped.push('hidden_gems');
  return mapped.length > 0 ? Array.from(new Set(mapped)) : ['beaches', 'food', 'history'];
}

function getZoneSequence(days, regionPreference, interests, variation) {
  const pref = String(regionPreference || 'Balanced Goa').toLowerCase();
  let pattern;
  if (pref.includes('north')) {
    pattern = ['north_coast', 'north_coast', 'panjim_oldgoa', 'hinterland_ghats'];
  } else if (pref.includes('south')) {
    pattern = ['south_coast', 'south_coast', 'hinterland_ghats', 'panjim_oldgoa'];
  } else if (pref.includes('hinterland') || pref.includes('offbeat') || pref.includes('village')) {
    pattern = ['hinterland_ghats', 'panjim_oldgoa', 'south_coast', 'north_coast'];
  } else {
    // Dynamically order zones based on interests + variation
    const hasWaterfalls = interests.includes('nature');
    const hasHeritage = interests.includes('history') || interests.includes('spiritual');
    if (hasWaterfalls && !interests.includes('nightlife')) {
      pattern = ['hinterland_ghats', 'south_coast', 'panjim_oldgoa', 'north_coast'];
    } else if (hasHeritage && variation % 2 === 1) {
      pattern = ['panjim_oldgoa', 'south_coast', 'hinterland_ghats', 'north_coast'];
    } else {
      pattern = ['north_coast', 'panjim_oldgoa', 'south_coast', 'hinterland_ghats'];
    }
  }

  const offset = variation % pattern.length;
  const result = [];
  for (let d = 0; d < days; d++) {
    result.push(pattern[(d + offset) % pattern.length]);
  }
  return result;
}

function formatInrBudget(range, dailyBudget) {
  const [rawMin, rawMax] = range || [200, 1000];
  if (rawMax === 0) return 'Free Entry';
  const scale = dailyBudget < 2200 ? 0.75 : dailyBudget > 7500 ? 1.35 : 1.0;
  const low = Math.round((rawMin * scale) / 50) * 50;
  const high = Math.max(low + 100, Math.round((rawMax * scale) / 50) * 50);
  return low === 0 ? `₹0 - ₹${high.toLocaleString('en-IN')}` : `₹${low.toLocaleString('en-IN')} - ₹${high.toLocaleString('en-IN')}`;
}

function buildPartnerSpots(activeVendors = []) {
  return (activeVendors || [])
    .filter((v) => v && v.title)
    .map((v) => {
      const text = `${v.type || ''} ${v.location || ''} ${v.taluka || ''}`.toLowerCase();
      let zone = 'north_coast';
      if (text.includes('south') || text.includes('palolem') || text.includes('colva') || text.includes('salcete') || text.includes('canacona') || text.includes('margao') || text.includes('benaulim')) {
        zone = 'south_coast';
      } else if (text.includes('ponda') || text.includes('sattari') || text.includes('sanguem') || text.includes('quepem') || text.includes('bicholim') || text.includes('mollem')) {
        zone = 'hinterland_ghats';
      } else if (text.includes('panjim') || text.includes('panaji') || text.includes('old goa') || text.includes('tiswadi')) {
        zone = 'panjim_oldgoa';
      }

      const tags = ['local'];
      if (text.includes('shack') || text.includes('restaurant') || text.includes('cafe') || text.includes('food')) tags.push('food', 'nightlife');
      if (text.includes('homestay') || text.includes('stay')) tags.push('hidden_gems', 'beaches');
      if (text.includes('farm') || text.includes('spice')) tags.push('nature');

      return {
        id: String(v.id),
        name: `${v.title} (Verified Local Partner)`,
        zone,
        corridor: v.taluka || v.location || 'Local Goa',
        tags,
        slots: text.includes('shack') ? ['afternoon', 'sunset', 'evening'] : ['afternoon', 'evening'],
        tier: ['budget', 'mid', 'luxury'],
        placeCategory: text.includes('homestay') ? 'homestay' : 'vendor',
        type: 'internal',
        budgetRange: [400, 1400],
        description: v.description || `Community-listed local Goan ${v.type || 'business'} in ${v.location || 'Goa'}. Supporting local livelihoods directly.`
      };
    });
}

function buildSmartGoaItinerary({
  days = 3,
  budgetAmount = 15000,
  interestsInput = '',
  regionPreference = 'Balanced Goa',
  travelStyle = 'Balanced',
  variation = 0,
  excludePlaces = [],
  activeVendors = []
}) {
  const safeDays = Math.min(Math.max(parseInt(days, 10) || 3, 1), 14);
  const numericBudget = Number(String(budgetAmount || '').replace(/[^\d.]/g, '')) || 15000;
  const dailyBudget = Math.round(numericBudget / safeDays);
  const tier = dailyBudget < 2500 ? 'budget' : dailyBudget >= 8000 ? 'luxury' : 'mid';
  const interests = parseInterests(interestsInput);
  const seed = Math.abs(parseInt(variation, 10) || 0);

  const partnerSpots = buildPartnerSpots(activeVendors);
  const fullCatalog = [...partnerSpots, ...CURATED_SPOTS];

  const usedNames = new Set((Array.isArray(excludePlaces) ? excludePlaces : []).map((n) => String(n).toLowerCase()));
  const usedIds = new Set();

  const zones = getZoneSequence(safeDays, regionPreference, interests, seed);
  const zoneCounts = {};

  const scoreSpot = (spot, targetZone, slotName, idxOffset) => {
    const key = `${spot.placeCategory}:${spot.id}`;
    if (usedIds.has(key) || usedNames.has(spot.name.toLowerCase())) return -9999;

    let score = 0;
    if (spot.zone === targetZone) score += 40;
    if (spot.slots.includes(slotName)) score += 18;
    if (spot.tier.includes(tier)) score += 8;
    if (spot.tags.some((t) => interests.includes(t))) {
      const matchCount = spot.tags.filter((t) => interests.includes(t)).length;
      score += 24 + matchCount * 10;
    }
    if (slotName === 'afternoon' && spot.tags.includes('food')) score += 14;
    if (slotName === 'evening' && interests.includes('nightlife') && spot.tags.includes('nightlife')) score += 20;
    if (slotName === 'evening' && !interests.includes('nightlife') && spot.tags.includes('nightlife') && !spot.tags.includes('food')) score -= 12;
    if (travelStyle.toLowerCase().includes('family') && spot.tags.includes('nightlife') && !spot.tags.includes('food')) score -= 18;
    if (travelStyle.toLowerCase().includes('relax') && spot.tags.includes('hidden_gems')) score += 10;

    // Slight boost for real local TiDB vendors
    if (spot.placeCategory === 'vendor' || spot.placeCategory === 'homestay') score += 7;

    // Deterministic tie-breaker varied by seed so Regenerate picks fresh routes cleanly
    const idHash = String(spot.name).split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 997, seed + idxOffset * 13);
    return score + (idHash % 7);
  };

  const pickSpot = (targetZone, slotName, fallbackRelaxed = false, idxOffset = 0) => {
    const ranked = fullCatalog
      .map((s) => ({ spot: s, score: scoreSpot(s, targetZone, slotName, idxOffset) }))
      .filter((x) => x.score > (fallbackRelaxed ? -500 : 10))
      .sort((a, b) => b.score - a.score);

    const chosen = ranked[0]?.spot;
    if (chosen) {
      usedIds.add(`${chosen.placeCategory}:${chosen.id}`);
      usedNames.add(chosen.name.toLowerCase());
    }
    return chosen || null;
  };

  const slotsConfig = [
    { key: 'morning', time: '09:00 AM - 12:30 PM', distBase: 'Starting morning leg' },
    { key: 'afternoon', time: '01:00 PM - 03:45 PM', distBase: '4–8 km along' },
    { key: 'sunset', time: '04:30 PM - 07:00 PM', distBase: '5–10 km to' },
    { key: 'evening', time: '07:30 PM - 10:00 PM', distBase: '3–6 km within' }
  ];

  // Relaxed pace -> 3 curated stops/day; others -> 4 rich balanced stops/day
  const activeSlots = travelStyle.toLowerCase().includes('relax')
    ? [slotsConfig[0], slotsConfig[1], slotsConfig[2]]
    : slotsConfig;

  return zones.map((zone, dayIndex) => {
    zoneCounts[zone] = (zoneCounts[zone] || 0) + 1;
    const themeOptions = ZONE_DAY_THEMES[zone] || ['Goan Coastal & Heritage Trail'];
    const themeTitle = themeOptions[(zoneCounts[zone] - 1) % themeOptions.length];

    const activities = [];
    for (let sIdx = 0; sIdx < activeSlots.length; sIdx++) {
      const slot = activeSlots[sIdx];
      let picked = pickSpot(zone, slot.key, false, dayIndex * 5 + sIdx);
      if (!picked) {
        picked = pickSpot(zone, slot.key, true, dayIndex * 5 + sIdx);
      }
      if (!picked) continue;

      const distanceText = sIdx === 0
        ? `Start in ${picked.corridor}`
        : `${slot.distBase} ${picked.corridor}`;

      activities.push({
        time: slot.time,
        place: picked.name,
        description: picked.description,
        budget: formatInrBudget(picked.budgetRange, dailyBudget),
        distance: distanceText,
        type: picked.type,
        placeId: picked.placeCategory === 'external' ? undefined : picked.id,
        placeCategory: picked.placeCategory
      });
    }

    return {
      day: dayIndex + 1,
      title: `Day ${dayIndex + 1}: ${themeTitle}`,
      activities
    };
  });
}

module.exports = {
  buildSmartGoaItinerary,
  CURATED_SPOTS
};
