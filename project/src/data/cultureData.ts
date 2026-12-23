export interface Festival {
  id: string;
  name: string;
  category: 'cultural' | 'religious' | 'music' | 'seasonal' | 'arts-crafts';
  description: string;
  longDescription: string;
  dates: string;
  duration: string;
  location: string;
  highlights: string[];
  activities: string[];
  images: string[];
  bestTime: string;
  tips: string[];
  bookingInfo?: string;
}

export const festivals: Festival[] = [
  {
    id: 'goa-carnival',
    name: 'Goa Carnival',
    category: 'cultural',
    description: 'A vibrant, week-long celebration with parades, music, and dance, marking the start of Lent.',
    longDescription: 'The Goa Carnival is one of the most famous and colorful festivals in India, celebrated with great enthusiasm across the state. This vibrant celebration features elaborate parades with floats, dancers in elaborate costumes, live music performances, and street parties. The carnival has its roots in Portuguese tradition and is celebrated just before Lent, making it a final celebration before the period of abstinence.',
    dates: 'February/March (before Lent)',
    duration: '3-4 days',
    location: 'Panaji, Margao, Vasco, Mapusa',
    highlights: [
      'Colorful parades with floats',
      'Traditional dance performances',
      'Live music and bands',
      'Street food stalls',
      'Costume competitions',
      'Fireworks displays'
    ],
    activities: [
      'Watch parade floats',
      'Join street parties',
      'Try traditional Goan food',
      'Dance to live music',
      'Photography of costumes',
      'Shop for carnival masks'
    ],
    images: [
      'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=800',
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800',
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800'
    ],
    bestTime: 'February 10-13',
    tips: [
      'Book accommodations early',
      'Wear comfortable shoes',
      'Bring camera for photos',
      'Try local street food',
      'Stay hydrated'
    ]
  },
  {
    id: 'shigmo',
    name: 'Shigmo',
    category: 'cultural',
    description: 'A spring festival with traditional folk dances, vibrant floats, and water activities, celebrating Goas cultural roots.',
    longDescription: 'Shigmo is Goas version of Holi, celebrated as a spring festival that marks the end of winter and beginning of spring. This traditional festival showcases Goas rich cultural heritage through folk dances like Ghode Modni and Fugdi, colorful processions with mythological themes, and water celebrations. The festival is particularly significant in rural Goa where farmers celebrate the harvest season.',
    dates: 'March/April (around Holi)',
    duration: '14 days',
    location: 'Across Goa, especially rural areas',
    highlights: [
      'Traditional folk dances',
      'Colorful processions',
      'Mythological floats',
      'Water celebrations',
      'Harvest rituals',
      'Cultural performances'
    ],
    activities: [
      'Watch folk dances',
      'Participate in processions',
      'Enjoy water activities',
      'Visit villages',
      'Photography of traditions',
      'Taste seasonal sweets'
    ],
    images: [
      'https://images.unsplash.com/photo-1551858448-63a1e5d0acdd?w=800',
      'https://images.unsplash.com/photo-1551858448-63a1e5d0acdd?w=800'
    ],
    bestTime: 'March 15-30',
    tips: [
      'Visit rural villages for authentic experience',
      'Respect local traditions',
      'Wear clothes that can get wet',
      'Bring waterproof camera'
    ]
  },
  {
    id: 'sao-joao',
    name: 'Sao Joao',
    category: 'religious',
    description: 'Celebrated in June, honoring St. John the Baptist, with people jumping into wells and rivers.',
    longDescription: 'Sao Joao is a unique monsoon festival celebrated on June 24th to honor St. John the Baptist. The most distinctive feature is the tradition of young men jumping into wells, streams, and ponds, often wearing crowns of leaves and flowers. The festival includes boat races, traditional music, dance performances, and the famous Sangodd (boat parade) where boats are decorated with themes.',
    dates: 'June 24th',
    duration: '1 day',
    location: 'Across Goa, especially Siolim, Assagao, Calangute',
    highlights: [
      'Jumping into wells/rivers',
      'Leaf and flower crowns',
      'Boat races',
      'Traditional music',
      'Sangodd boat parade',
      'Local feasts'
    ],
    activities: [
      'Watch well-jumping',
      'Attend boat races',
      'Join boat parades',
      'Dance to traditional music',
      'Try local food',
      'Photography of traditions'
    ],
    images: [
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800',
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800'
    ],
    bestTime: 'June 24',
    tips: [
      'Visit Siolim for best celebrations',
      'Bring rain gear',
      'Respect religious aspects',
      'Join local celebrations'
    ]
  },
  {
    id: 'st-francis-xavier',
    name: 'Feast of St. Francis Xavier',
    category: 'religious',
    description: 'A major religious festival honoring Goas patron saint, with prayers, processions, and celebrations.',
    longDescription: 'The Feast of St. Francis Xavier is one of the most important religious festivals in Goa, held every year on December 3rd. The nine-day novena precedes the feast day, attracting thousands of pilgrims from across India and abroad. The celebrations include special masses, processions carrying the relics of the saint, cultural programs, and a large fair near the Basilica of Bom Jesus.',
    dates: 'December 3rd (Novena starts November 24)',
    duration: '10 days',
    location: 'Old Goa, Basilica of Bom Jesus',
    highlights: [
      'Special masses',
      'Religious processions',
      'Pilgrimage activities',
      'Cultural programs',
      'Traditional fair',
      'Religious ceremonies'
    ],
    activities: [
      'Attend mass',
      'Join processions',
      'Visit Basilica',
      'Shop at fair',
      'Photography of ceremonies',
      'Meet pilgrims'
    ],
    images: [
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800',
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800'
    ],
    bestTime: 'November 24 - December 3',
    tips: [
      'Book accommodations early',
      'Respect religious customs',
      'Visit early morning for mass',
      'Try local food at fair'
    ]
  },
  {
    id: 'ganesh-chaturthi',
    name: 'Ganesh Chaturthi',
    category: 'religious',
    description: 'A grand celebration of Lord Ganeshas arrival, with traditional rituals, idol processions, and feasts.',
    longDescription: 'Ganesh Chaturthi in Goa is celebrated with great devotion and grandeur. The festival lasts for 1.5 to 11 days, with beautifully decorated Ganesh idols installed in homes and public pandals. The celebrations include daily prayers, cultural programs, traditional music, and on the final day, grand processions for visarjan (immersion) accompanied by dancing and singing.',
    dates: 'August/September (varies by lunar calendar)',
    duration: '1.5 to 11 days',
    location: 'Across Goa',
    highlights: [
      'Decorated Ganesh idols',
      'Daily prayers and rituals',
      'Cultural programs',
      'Traditional music',
      'Grand processions',
      'Community feasts'
    ],
    activities: [
      'Visit decorated pandals',
      'Attend prayers',
      'Watch cultural programs',
      'Join processions',
      'Try modak sweets',
      'Photography of idols'
    ],
    images: [
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800',
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800'
    ],
    bestTime: 'August-September',
    tips: [
      'Visit both home and public celebrations',
      'Respect religious sentiments',
      'Try traditional sweets',
      'Photograph decorated pandals'
    ]
  },
  {
    id: 'bonderam',
    name: 'Bonderam',
    category: 'seasonal',
    description: 'A monsoon festival celebrated on Divar Island, commemorating historical disputes.',
    longDescription: 'Bonderam is a unique monsoon festival celebrated on Divar Island on the fourth Saturday of August. The festival commemorates the historical disputes between villagers over land boundaries, where flags were used to mark territories. Today, it features colorful flag parades, traditional music, dance performances, and a festive atmosphere despite the monsoon rains.',
    dates: 'Fourth Saturday of August',
    duration: '1 day',
    location: 'Divar Island',
    highlights: [
      'Colorful flag parades',
      'Traditional music',
      'Dance performances',
      'Monsoon celebrations',
      'Island atmosphere',
      'Local traditions'
    ],
    activities: [
      'Watch flag parades',
      'Enjoy monsoon atmosphere',
      'Try local food',
      'Photography of celebrations',
      'Explore Divar Island',
      'Interact with locals'
    ],
    images: [
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800',
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800'
    ],
    bestTime: 'Fourth Saturday of August',
    tips: [
      'Take ferry to Divar Island',
      'Bring rain gear',
      'Try local island food',
      'Respect island traditions'
    ]
  },
  {
    id: 'sunburn',
    name: 'Sunburn Festival',
    category: 'music',
    description: 'Asias biggest electronic dance music festival, held in December, attracting international DJs and music lovers.',
    longDescription: 'Sunburn Festival is Asia\'s largest electronic dance music festival, held annually in December in Goa. This three-day extravaganza features world-renowned DJs, spectacular stage designs, light shows, and attracts music lovers from across the globe. The festival offers multiple stages, food courts, merchandise stalls, and camping options.',
    dates: 'December 27-29',
    duration: '3 days',
    location: 'Vagator Beach (venue may vary)',
    highlights: [
      'International DJs',
      'Multiple stages',
      'Spectacular light shows',
      'Food courts',
      'Merchandise stalls',
      'Camping options'
    ],
    activities: [
      'Dance to EDM music',
      'Meet international artists',
      'Enjoy light shows',
      'Shop merchandise',
      'Camp at venue',
      'Photography of performances'
    ],
    images: [
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800',
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800'
    ],
    bestTime: 'December 27-29',
    tips: [
      'Book tickets early',
      'Stay hydrated',
      'Wear comfortable shoes',
      'Bring portable charger'
    ]
  },
  {
    id: 'supersonic',
    name: 'Supersonic Festival',
    category: 'music',
    description: 'Another popular EDM festival with international artists and beach parties.',
    longDescription: 'Supersonic Festival is another major EDM festival in Goa, offering a unique beach party experience with international artists, multiple stages, and a vibrant atmosphere. The festival combines music with beach activities, water sports, and luxury experiences.',
    dates: 'February',
    duration: '3 days',
    location: 'Candolim Beach',
    highlights: [
      'Beach parties',
      'International artists',
      'Water activities',
      'Luxury experiences',
      'Multiple stages',
      'Sunset sessions'
    ],
    activities: [
      'Beach parties',
      'Water sports',
      'Sunset sessions',
      'Meet artists',
      'Luxury dining',
      'Photography'
    ],
    images: [
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800',
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800'
    ],
    bestTime: 'February',
    tips: [
      'Book beach accommodations',
      'Try water sports',
      'Attend sunset sessions',
      'Book luxury packages'
    ]
  },
  {
    id: 'grape-escapade',
    name: 'Grape Escapade',
    category: 'seasonal',
    description: 'A gourmet and cultural festival celebrating wine.',
    longDescription: 'Grape Escapade is Goa\'s premier wine and gourmet festival, celebrating the region\'s growing wine culture. The festival features wine tastings from local and international wineries, gourmet food stalls, cooking demonstrations, live music, and cultural performances. It\'s a perfect blend of culinary excellence and cultural entertainment.',
    dates: 'January',
    duration: '3-4 days',
    location: 'Panaji',
    highlights: [
      'Wine tastings',
      'Gourmet food',
      'Cooking demos',
      'Live music',
      'Cultural shows',
      'Wine workshops'
    ],
    activities: [
      'Wine tasting',
      'Food sampling',
      'Cooking classes',
      'Live music',
      'Wine shopping',
      'Meet winemakers'
    ],
    images: [
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800',
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800'
    ],
    bestTime: 'January',
    tips: [
      'Book wine tasting sessions',
      'Try food pairings',
      'Attend workshops',
      'Buy wine souvenirs'
    ]
  },
  {
    id: 'christmas-newyear',
    name: 'Christmas and New Year\'s Eve',
    category: 'seasonal',
    description: 'Goa is known for its lively Christmas celebrations and New Year\'s Eve parties.',
    longDescription: 'Christmas and New Year celebrations in Goa are legendary, with the entire state transforming into a festive wonderland. Churches are beautifully decorated, midnight masses are held, and the beaches come alive with parties, fireworks, and celebrations. From traditional Christmas feasts to beach parties on New Year\'s Eve, Goa offers the perfect blend of tradition and modern celebration.',
    dates: 'December 24-31',
    duration: '8 days',
    location: 'Across Goa',
    highlights: [
      'Church decorations',
      'Midnight masses',
      'Beach parties',
      'Fireworks displays',
      'Traditional feasts',
      'New Year countdowns'
    ],
    activities: [
      'Attend midnight mass',
      'Enjoy beach parties',
      'Watch fireworks',
      'Try Christmas sweets',
      'Join New Year celebrations',
      'Photography of decorations'
    ],
    images: [
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800',
      'https://images.unsplash.com/photo-1544731612-dee97a9c1a4d?w=800'
    ],
    bestTime: 'December 24-31',
    tips: [
      'Book accommodations months in advance',
      'Attend midnight mass',
      'Try traditional sweets',
      'Book beach party tickets'
    ]
  },
  {
    id: 'lairai-jatra',
    name: 'Lairai Jatra',
    category: 'religious',
    description: 'Sacred overnight fire-walking pilgrimage festival honoring Goddess Lairai in Shirgao village.',
    longDescription: 'Held annually at Shirgao in Bicholim, Lairai Jatra gathers tens of thousands of devotees and white-clad Dhonds who observe strict vows before walking barefoot across a pit of glowing homkund embers at dawn.',
    dates: 'April / May (Chaitra Purnima)',
    duration: '1 night & day',
    location: 'Shirgao, Bicholim',
    highlights: ['Homkund sacred fire walk', 'Traditional dhol & zanj', 'Village lamp processions'],
    activities: ['Observe devotional fire-walking', 'Attend early morning palkhi', 'Cultural photography (respectfully)'],
    images: ["https://www.susegadsuitesgoa.com/wp-content/uploads/2025/02/shirgao.jpg",
      "https://static.toiimg.com/thumb/resizemode-72,width-1280,height-720,msid-128045705/128045705.jpg"
    ],
    bestTime: 'Late evening through dawn',
    tips: ['Respect temple barriers', 'Dress modestly']
  },
  {
    id: 'sangodd',
    name: 'Sangodd Boat Festival',
    category: 'cultural',
    description: 'Colorful riverine festival celebrating Goa’s fisherfolk with decorated twin-canoe floating stages.',
    longDescription: 'Celebrated on June 29 alongside the Feast of Saints Peter and Paul, coastal villagers tie two wooden canoes together (Sangodd) and deck them with banana stems, lights, and Konkani folk plays floating across rivers.',
    dates: 'June 29',
    duration: '1 day',
    location: 'Baga, Siolim, Assagao, Nerul, Aldona rivers',
    highlights: ['Decorated twin canoes', 'Konkani music on riverbanks', 'Fisherfolk community heritage'],
    activities: ['Watch river parades', 'Listen to Konkani folk songs'],
    images: ["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR6JRs5JaKhIAMJ-4xhxBGGvz8PP9VvyTFlk1bYUXO6JxzClcZ8-HlIcbo&s=10",
      "https://media.assettype.com/gomantaktimes/2025-06-30/6sfzn9ce/WhatsApp-Image-2025-06-30-at-12.17.16-PM.jpeg"
    ],
    bestTime: 'Morning & afternoon',
    tips: ['Carry monsoon rain gear']
  },
  {
    id: 'chikal-kalo',
    name: 'Chikal Kalo',
    category: 'cultural',
    description: 'Joyful monsoon mud-festival celebrating childhood pastimes of Lord Krishna in Marcel.',
    longDescription: 'Held on Ashadh Ekadashi in Marcel (Mashel), Devaki Krishna temple courtyards turn into a traditional mud arena where villagers apply sacred sandal-oil and play traditional Konkan games together.',
    dates: 'June / July (Ashadh Ekadashi)',
    duration: '1 day',
    location: 'Marcel (Mashel), Ponda',
    highlights: ['Traditional mud games', 'Communal spirit', 'Ancient Konkan village games'],
    activities: ['Watch cultural mud games', 'Attend Devaki Krishna temple prayers'],
    images: ["https://akm-img-a-in.tosshub.com/indiatoday/images/photo_gallery/202507/2-pti07_07_2025_000315b.jpg?VersionId=vjdSMuDaBe8uT.5DKFOE2fpPFqvrgMi_&size=686:",
      "https://akm-img-a-in.tosshub.com/indiatoday/images/photo_gallery/202507/4-pti07_07_2025_000286a.jpg?VersionId=fxLpb02JwbiwOdD76Ub391j_Iomneg0G&size=686:",
      "https://s7ap1.scene7.com/is/image/incredibleindia/Chikhal%20Kalo%202-active%20wallpaper?qlt=82&ts=1791444063575&wid=1200"],
    bestTime: 'Mid-morning',
    tips: ['Prepare for monsoon rain and mud']
  },
  {
    id: 'touxeachem-fest',
    name: 'Touxeachem Fest (Cucumber Feast)',
    category: 'religious',
    description: 'Unique harvest thanksgiving feast at Talaulim where devotees offer cucumbers at St. Anne’s Church.',
    longDescription: 'Hosted annually at the historic Santa Ana Church in Talaulim, Touxeachem Fest draws couples and families from across Goa who offer fresh monsoon cucumbers alongside prayers for harmony and gratitude.',
    dates: 'Late July (Sunday nearest July 26)',
    duration: '1 day',
    location: 'St. Anne Church, Talaulim, Tiswadi',
    highlights: ['Traditional cucumber offerings', '400-year-old heritage church', 'Monsoon parish fair'],
    activities: ['Attend morning feast mass', 'Explore village sweet stalls'],
    images: ["https://thrillingtravel.in/wp-content/uploads/2016/08/IMG_9902-edited-1024x727.jpg",
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTuRPJaZ1tnJQp-Rb15wIrYfau_xTfk7XfnZ3eBw3i1FrTfd2Mkwd3iSg9q&s=10"
    ],
    bestTime: 'Morning',
    tips: ['Arrive early for morning feast service']
  },
  {
    id: 'patoyo-fest',
    name: 'Patoyo (Patolleancho) Fest',
    category: 'seasonal',
    description: 'Monsoon culinary and harvest festival honoring fragrant turmeric-leaf steamed Patoleo rice cakes.',
    longDescription: 'Celebrated around Independence Day and Assumption Feast across coastal and hinterland Goa (especially Soccoro and Divar), Patoyo Fest highlights aromatic steamed rice-jaggery sweets wrapped in fresh turmeric leaves.',
    dates: 'August 15',
    duration: '1 day',
    location: 'Socorro, Divar & Salcete villages',
    highlights: ['Turmeric-leaf Patoleo sweets', 'Women-led SHG food stalls', 'Konkani folk performances'],
    activities: ['Taste heirloom Goan monsoon delicacies', 'Learn traditional leaf steaming'],
    images: ["https://thevoiceforgoem.com/uploads/articles/article_6a804f1381ff3.jpg",
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTmgSYTQhVlxtWoXakvPLw1NEjiNdBWIaEKwLq0lDNaiRvg1A_8GSyZ3nc&s=10"
    ],
    bestTime: 'Afternoon',
    tips: ['Sample freshly steamed patoleo from SHG counters']
  },
  {
    id: 'konsachem-fest',
    name: 'Konsachem Fest (First Corn Harvest)',
    category: 'seasonal',
    description: 'Ancient agrarian thanksgiving blessing Goa’s first monsoon rice sheaves in Taleigao and Aldona.',
    longDescription: 'Every August, villagers cut the season’s first golden paddy sheaves in joyful processions led by priests and village elders, sharing blessed stalks across households for abundance.',
    dates: 'August',
    duration: '1-3 days',
    location: 'Taleigao, Divar, Saligao & Aldona',
    highlights: ['Blessing of first rice paddy sheaves', 'Brass band village processions', 'Agrarian heritage'],
    activities: ['Join morning harvest procession', 'Enjoy festive village meals'],
    images: ["https://www.goaprism.com/wp-content/uploads/2026/08/raias-first-harvest-why-konsachem-fest-still-matters-to-modern-goa-20260805-113852-optimised-optimised-1200x800.webp",
      "https://cdn.magzter.com/1440251661/1789993989/articles/Ugkghl9T5mWB2E0gLs/KONSACHEM-FEST-GOAS-CELEBRATION-OF-THE-FIRST-HARVEST.jpg"
    ],
    bestTime: 'Morning',
    tips: ['Taleigao and Saligao host particularly historic celebrations']
  },
  {
    id: 'tripurari-purnima',
    name: 'Tripurari Purnima Boat Festival',
    category: 'religious',
    description: 'Magical Kartik Purnima river festival featuring glowing oil-lit Saranga model boats at Sanquelim.',
    longDescription: 'Celebrated at Vithalapur (Sanquelim) along the Valvanta River, artisans craft illuminated thermocol and bamboo boats holding hundreds of oil lamps, sailing them amid ghumot beats after Krishna’s Tulsi Vivah.',
    dates: 'November (Kartik Purnima)',
    duration: '1 evening',
    location: 'Vithalapur, Sanquelim',
    highlights: ['Floating illuminated model boats', 'Valvanta riverbanks', 'Traditional Goan craft'],
    activities: ['Watch boat competition at dusk', 'Visit Vitthal Mandir'],
    images: ["https://s7ap1.scene7.com/is/image/incredibleindia/Tripurari%20Pornima%20(5)?qlt=82&ts=1792135932546",
      "https://goatourism.gov.in/wp-content/uploads/2018/12/Image-of-Tripurari-Poornima-festival-1.webp"
    ],
    bestTime: 'Dusk to Night',
    tips: ['Arrive before sunset for riverbank viewpoints']
  },
  {
    id: 'purumentachem-fest',
    name: 'Purumentachem Fest',
    category: 'seasonal',
    description: 'Traditional pre-monsoon fair where families stock dried seafood, spices, clay pots, and pickles before the rains.',
    longDescription: 'Derived from the Portuguese word for provisions, Purumentachem fairs blossom near churches across Goa in May, uniting potters, basket weavers, dry-fish vendors, and spice growers before monsoon rains arrive.',
    dates: 'May (Pre-Monsoon)',
    duration: '1-7 days',
    location: 'Panjim, Mapusa, Margao & village squares',
    highlights: ['Sun-dried Goan mangoes & fish', 'Bicholim clay pots', 'Monsoon preparedness'],
    activities: ['Shop handicrafts & earthen cookware', 'Try local pickles & preserves'],
    images: ["https://marquishotels.in/wp-content/uploads/2022/05/Purumentachem-Fest-1.jpg",
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcThQxnhe0i9yQZnjYFteU_5Bpi_ipv3ME62KHdZofTj9ZRoALRhGj6fvXPf&s=10"
    ],
    bestTime: 'Morning & Evening',
    tips: ['Bring reusable cloth bags']
  },
  {
    id: 'samvatsar-padvo',
    name: 'Samvatsar Padvo (Gudi Padwa)',
    category: 'cultural',
    description: 'Traditional Konkani & Marathi Hindu Lunar New Year marked with floral Torans, Gudi flags, and festive feasts.',
    longDescription: 'Households across Goa raise colorful silk Gudis topped with copper kalashes and neem-jaggery garlands at dawn, ushering in the Chaitra lunar calendar with classical music and family gatherings.',
    dates: 'March / April',
    duration: '1 day',
    location: 'Across Goa',
    highlights: ['Decorated doorway Gudis', 'Konkani New Year cuisine', 'Sunrise temple visits'],
    activities: ['Experience traditional household greetings', 'Enjoy Puran Poli & sweet payasam'],
    images: ["https://kidsstoppress.com/wp-content/uploads/2024/04/Gudi-Padwa-Kidsstoppress-.jpg",
      "https://media.assettype.com/gomantaktimes/2024-04/fc2b2d73-5518-4bfa-9a36-947076842fc4/1.jpg"
    ],
    bestTime: 'Morning',
    tips: ['Major temple complexes hold morning rituals']
  },
  {
    id: 'ram-navami',
    name: 'Ram Navami',
    category: 'religious',
    description: 'Spring celebration of Lord Rama’s birth honored across Goa with bhajan recitals and midday aarti.',
    longDescription: 'Goa’s temples—notably Partagal Jeevottam Math, Shri Ram Temple Panaji, and Ponda shrines—celebrate Ram Navami with classical kirtan sessions, floral cradle rituals at noon, and prasad distribution.',
    dates: 'March / April',
    duration: '1 day',
    location: 'Panaji, Partagal (Canacona) & Ponda temples',
    highlights: ['Partagal Math celebrations', 'Classical kirtan singing', 'Midday cradle aarti'],
    activities: ['Attend noon aarti', 'Listen to traditional bhajans'],
    images: [],
    bestTime: 'Morning to Noon',
    tips: ['Modest temple dress applies']
  },
  {
    id: 'nag-panchami',
    name: 'Nag Panchami',
    category: 'religious',
    description: 'Monsoon reverence honoring nature spirits with clay Nag idols and steamed Patoleo delicacies.',
    longDescription: 'Celebrated during Shravan across Goan villages, families offer fresh flowers, milk, and traditional turmeric-steamed sweets before sacred motifs symbolizing reverence for the monsoon earth and wildlife.',
    dates: 'July / August',
    duration: '1 day',
    location: 'Across Goa villages',
    highlights: ['Traditional clay motifs', 'Shravan vegetarian feast', 'Ecological respect'],
    activities: ['Try traditional Konkani Shravan sweets', 'Visit village shrines'],
    images: ["https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSpYXZfCN2qAsMMxQBDzcc5GINB1YcOvSDtzwIchl5Als8kZr0EBDSDbO_o&s=10",
      "https://blog.parrikar.com/wp-content/uploads/2023/08/20-33168-post/Naga-Panchami-Goa-1.jpg"
    ],
    bestTime: 'Morning',
    tips: ['Eco-friendly clay idols preserve traditions safely']
  },
  {
    id: 'gokulashtami',
    name: 'Gokulashtami (Janmashtami)',
    category: 'religious',
    description: 'Midnight celebration of Krishna’s birth followed by joyous community Dahi Handi festivities.',
    longDescription: 'Across Marcel, Mapusa, and Panaji, temples stay vibrantly lit till midnight with devotional songs before lively Dahi Handi pyramid teams gather in markets the next morning.',
    dates: 'August / September',
    duration: '2 days',
    location: 'Marcel, Mapusa, Panaji & Ponda',
    highlights: ['Midnight temple hymns', 'Dahi Handi celebrations', 'Marcel celebrations'],
    activities: ['Watch daytime Dahi Handi', 'Visit Devaki Krishna Temple'],
    images: ["https://cdn.vedicvaani.in/post/image/1742819265ec1b86a6e2.png",
      "https://s7ap1.scene7.com/is/image/incredibleindia/Janmashtami-fes-hero?qlt=82&ts=1726639391030"

    ],
    bestTime: 'Evening & Afternoon',
    tips: ['Expect cheerful town square gatherings']
  },
  {
    id: 'dussehra',
    name: 'Dussehra (Dasara & Taranga Procession)',
    category: 'religious',
    description: 'Sacred Shakti festival highlighted in Pernem and Ponda by ceremonial Taranga umbrella processions and Apta leaf exchanges.',
    longDescription: 'Following nine nights of Navratri temple music and garba/dandiya, Goan communities celebrate Dasara by carrying towering sacred Tarangas across village boundaries and exchanging Apta leaves as symbols of gold.',
    dates: 'October',
    duration: '1-2 days',
    location: 'Pernem, Ponda temples & Mapusa',
    highlights: ['Traditional sacred Tarangas', 'Apta leaf goodwill exchange', 'Bhagavati Pernem ceremonies'],
    activities: ['Attend temple palkhi rituals', 'Explore festive illuminated courtyards'],
    images: [],
    bestTime: 'Afternoon & Evening',
    tips: ['Bhagavati Temple in Pernem is particularly famous during Dasara']
  },
  {
    id: 'diwali',
    name: 'Diwali & Narkasur Effigy Festival',
    category: 'cultural',
    description: 'Goa’s distinct Diwali Eve tradition featuring creative towering Narkasur effigies, Akash Kandils, and Poha breakfasts.',
    longDescription: 'Unlike elsewhere in India, Goa welcomes Diwali before dawn on Narak Chaturdashi: neighborhood youths build monumental artistic Narkasur effigies paraded with lights and drums before ritual burning at sunrise, followed by five varieties of flattened rice (Fov).',
    dates: 'October / November',
    duration: '4-5 days',
    location: 'Panaji, Margao, Mapusa, Ponda & all villages',
    highlights: ['Dawn Narkasur effigy competitions', 'Handmade star Akash Kandils', '5-variety Fov breakfast'],
    activities: ['Admire Narkasur floats at night', 'Shop local artisan lanterns'],
    images: [],
    bestTime: 'Night before Diwali until Dawn',
    tips: ['Visit Margao or Panaji squares around 11 PM for Narkasur displays']
  },
  {
    id: 'maha-shivratri',
    name: 'Maha Shivratri',
    category: 'religious',
    description: 'All-night sacred vigil celebrated across Goa’s ancient Shiva shrines at Tambdi Surla, Mangueshi, and Harvalem.',
    longDescription: 'Devotees fast and sing sacred chants through four night-watches (prahars), gathering notably at 12th-century Tambdi Surla Mahadev temple, Mangueshi, and Rudreshwar at Harvalem.',
    dates: 'February / March',
    duration: '1 night & day',
    location: 'Tambdi Surla, Mangueshi, Harvalem & Ramnathi',
    highlights: ['Tambdi Surla candle-lit night fair', 'Harvalem holy dips', 'Mangueshi Ratha'],
    activities: ['Experience dusk-to-dawn temple music', 'Explore temple fairs'],
    images: [],
    bestTime: 'Evening through Night',
    tips: ['Carry warm wraps for forested Tambdi Surla night visits']
  },
  {
    id: 'village-temple-jatras',
    name: 'Village Temple Jatras (Zatras)',
    category: 'religious',
    description: 'Seasonal neighborhood village fairs celebrating guardian deities with illuminated palkhis, markets, and Konkani drama.',
    longDescription: 'Throughout winter and spring (November–April), almost every Goan village hosts its annual Zatra featuring brass bands, red flower garlands, traditional khaje sweet stalls, and all-night folk plays (Dashavatari / Kalo).',
    dates: 'November to April',
    duration: '1-5 days per village',
    location: 'Shiroda, Mardol, Kavlem, Bicholim & Canacona villages',
    highlights: ['Silver & gold Palkhi processions', 'Traditional Goan Khaje stalls', 'All-night folk drama'],
    activities: ['Browse village sweet fairs', 'Watch folk theatrical performances'],
    images: [],
    bestTime: 'Evening to Midnight',
    tips: ['Check local village calendars for weekly Zatras']
  },
  {
    id: 'feast-three-kings',
    name: 'Feast of the Three Kings',
    category: 'religious',
    description: 'Iconic hilltop Epiphany procession atop Cansaulim–Cuelim hill honoring three village boys dressed as Magi.',
    longDescription: 'Held every January 6 at the scenic Three Kings Chapel perched overlooking Velsao and Salcete, boys from neighboring villages process atop white horses dressed as the Three Kings before a vibrant hilltop fair.',
    dates: 'January 6',
    duration: '1 day',
    location: 'Cuelim Hill, Cansaulim, South Goa',
    highlights: ['Hilltop Magi horse procession', '16th-century chapel vistas', 'Village sweet & craft fair'],
    activities: ['Walk up Cuelim hill morning procession', 'Enjoy coastal views across Velsao'],
    images: [],
    bestTime: 'Morning',
    tips: ['Arrive by 8:30 AM before hillside crowds gather']
  },
  {
    id: 'feast-our-lady-of-miracles',
    name: 'Feast of Our Lady of Miracles',
    category: 'religious',
    description: 'Historic Milagres feast in Mapusa celebrated by both Christian and Hindu communities with shared oil offerings.',
    longDescription: 'Standing as a cherished symbol of Goan communal harmony sixteen days after Easter, Mapusa’s Our Lady of Miracles feast blends grand church litanies, flower garlands, and traditional fairs welcoming pilgrims of all faiths.',
    dates: '16 Days after Easter (April / May)',
    duration: '1 day & week-long fair',
    location: 'St. Jerome / Milagres Church, Mapusa',
    highlights: ['Interfaith Goan harmony', 'Mapusa town market fair', 'Historic candle & oil offerings'],
    activities: ['Explore traditional street stalls', 'Witness floral litany celebrations'],
    images: [],
    bestTime: 'Morning & Evening',
    tips: ['Nearby streets host extensive artisan stalls']
  },
  {
    id: 'feast-immaculate-conception',
    name: 'Feast of the Immaculate Conception',
    category: 'religious',
    description: 'Illuminated December patron feast at Panaji’s iconic hilltop white church overlooking Church Square.',
    longDescription: 'Celebrated every December 8, Panaji’s snow-white Our Lady of the Immaculate Conception Church gleams in festive lights accompanied by choral music, street bazaars, and evening fireworks.',
    dates: 'December 8',
    duration: '1 day (9-day Novena prior)',
    location: 'Church Square, Panaji',
    highlights: ['Illuminated zig-zag steps', 'Vibrant evening fair', 'Sacred choral music'],
    activities: ['Join evening lights near Panaji Square', 'Try traditional Goan chana-farsan & sweets'],
    images: [],
    bestTime: 'Evening',
    tips: ['Walk from Fontainhas for festive lights photography']
  },
  {
    id: 'eid-goa',
    name: 'Eid al-Fitr and Eid al-Adha',
    category: 'religious',
    description: 'Joyous community feasts across Panaji, Vasco, Margao, and Ponda marked by morning prayers and shared culinary hospitality.',
    longDescription: 'Goa’s Muslim communities welcome neighbors and travelers with fragrant sheer kurma, biryani, and charitable hospitality centered around historic mosques such as Ponda’s Safa Shahouri Masjid and town Jama Masjids.',
    dates: 'Varies by Islamic Lunar Calendar',
    duration: '1-3 days',
    location: 'Panaji, Margao, Vasco & Ponda (Safa Masjid)',
    highlights: ['Hospitality and shared meals', 'Ponda Safa Masjid heritage', 'Festive markets'],
    activities: ['Visit historic Safa Shahouri grounds', 'Enjoy festive culinary specialties'],
    images: [],
    bestTime: 'Morning & Evening',
    tips: ['Follow respectful attire at heritage mosque grounds']
  },
  {
    id: 'monte-music-festival',
    name: 'Monte Music Festival',
    category: 'music',
    description: 'Soulful sunset classical Indian & Western chamber concerts set inside the 16th-century Chapel of Our Lady of the Mount.',
    longDescription: 'Organized each February by Cidade de Goa and Fundacao Oriente, this intimate festival showcases sitar, vocal recitals, fado, and guitar ensembles against sunlit Old Goa river vistas.',
    dates: 'February',
    duration: '3 days',
    location: 'Our Lady of the Mount Chapel, Old Goa',
    highlights: ['Acoustic chapel setting', 'Indian classical meets Western fado', 'Old Goa sunset hill'],
    activities: ['Attend late-afternoon concerts', 'Explore historic Old Goa monuments beforehand'],
    images: [],
    bestTime: 'Late Afternoon (4:30 PM - 8:00 PM)',
    tips: ['Check seating availability in advance; calm respectful audience etiquette']
  },
  {
    id: 'lokotsav',
    name: 'Lokotsav (Goa Folk Arts Fair)',
    category: 'cultural',
    description: 'Vibrant annual crafts & folk culture fair at Darya Sangam Panaji showcasing indigenous artisans from across Goa and India.',
    longDescription: 'Hosted by West Zone Cultural Centre and Kala Academy each January, Lokotsav turns Panaji promenade into an open-air village of Kunbi weavers, potters, woodcarvers, and evening folk dances.',
    dates: 'January',
    duration: '10 days',
    location: 'Kala Academy / Darya Sangam, Panaji',
    highlights: ['Direct village artisan stalls', 'Nightly folk dances', 'Handwoven textiles & terracotta'],
    activities: ['Shop directly from self-help artisans', 'Watch evening Fugdi & Dhangar dances'],
    images: [],
    bestTime: 'Evening (4:00 PM - 9:30 PM)',
    tips: ['Great venue to buy genuine Goan handicrafts directly from makers']
  },
  {
    id: 'iffi-goa',
    name: 'International Film Festival of India (IFFI)',
    category: 'cultural',
    description: 'Prestigious world cinema festival hosted annually every November along Panaji’s Mandovi promenade and Kala Academy.',
    longDescription: 'Since 2004, Panaji serves as the permanent home of IFFI, welcoming global filmmakers, open-air beach screenings, film craft masterclasses, and Indian Panorama showcases.',
    dates: 'November 20-28',
    duration: '9 days',
    location: 'INOX, Kala Academy & Miramar, Panaji',
    highlights: ['Global cinema & Konkani film showcase', 'Open-air Miramar screenings', 'Masterclasses'],
    activities: ['Attend delegate film screenings', 'Visit outdoor promenade exhibitions'],
    images: [],
    bestTime: 'Afternoon & Evening',
    tips: ['Delegate passes open online weeks before November']
  },
  {
    id: 'serendipity-arts-festival',
    name: 'Serendipity Arts Festival',
    category: 'cultural',
    description: 'Multi-disciplinary contemporary arts, culinary design, craft, and theatre festival transforming heritage buildings across Panaji each December.',
    longDescription: 'Staged across Old GMC, Adil Shah Palace, Santa Monica Jetty, and Jardim Garcia d’Orta, Serendipity brings contemporary visual arts, craft residencies, Goan culinary labs, and live theatre into historic spaces.',
    dates: 'December',
    duration: '8 days',
    location: 'Heritage Buildings along Mandovi Riverfront, Panaji',
    highlights: ['Curated Goan craft & design labs', 'Free heritage gallery venues', 'Experimental theatre & music'],
    activities: ['Walk heritage exhibition venues', 'Join artisan & culinary workshops'],
    images: [],
    bestTime: 'Afternoon & Evening',
    tips: ['Pre-register free passes online for popular evening performances']
  },
  // ARTS & CRAFTS TRADITIONS
  {
    id: 'mando-dekhni',
    name: 'Mando and Dekhni Traditions',
    category: 'arts-crafts',
    description: 'Goa’s signature poetic Konkani vocal-and-dance art blending serene waltz cadence (Mando) with spirited folk rhythm (Dekhni).',
    longDescription: 'Born in 19th-century Salcete salons, Mando pairs lyrical Konkani verse and violin-ghumot accompaniment with graceful fan movements, while Dekhni brings lively rhythmic steps honoring village boatmen and temple traditions.',
    dates: 'Festivals, Mando Festival (Dec) & Cultural Evenings',
    duration: '1-2 hours',
    location: 'Salcete heritage homes, Margao & Panaji Kala Academy',
    highlights: ['UNESCO/state intangible cultural heritage', 'Violin & Ghumot accompaniment', 'Traditional Torop-Baju attire'],
    activities: ['Attend December Mando Festival', 'Book verified cultural performances'],
    images: [],
    bestTime: 'October to March & December Mando Festival',
    tips: ['Look for Goa Cultural Center & local Mando choir listings in Margao/Panaji']
  },
  {
    id: 'fugdi-dhalo',
    name: 'Fugdi and Dhalo Folk Dances',
    category: 'arts-crafts',
    description: 'Joyous rhythmic women’s circle dances celebrating Chovoth harvests, rural sisterhood, and Konkan devotion.',
    longDescription: 'Performed in rural Goa especially during Bhadrapad (Ganesh Chaturthi) and Pausha moonlit nights, women stand in circles chanting Konkani verses while accelerating into high-energy rhythmic spins and hand claps.',
    dates: 'August – September & Winter Moonlit Nights',
    duration: 'Evening gatherings',
    location: 'Rural villages across Ponda, Pernem, Bicholim & Canacona',
    highlights: ['Ancient Konkani women’s folk art', 'Traditional village courtyards', 'Zero instrumental backing or pure Ghumot'],
    activities: ['Observe community folk evenings respectfully', 'Learn local Konkani chorus heritage'],
    images: [],
    bestTime: 'Ganesh Chaturthi & Shigmo season',
    tips: ['Kala Academy cultural showcases feature skilled rural Fugdi troupes']
  },
  {
    id: 'ghumot-music',
    name: 'Ghumot Music & Clay Percussion Craft',
    category: 'arts-crafts',
    description: 'Goa’s officially recognized State Heritage Instrument crafted by potters from fired red clay and stretched parchment.',
    longDescription: 'An iconic narrow-necked terracotta drum resonating at the heart of Konkani aartis, Mando evenings, and Shigmo processions—traditionally hand-thrown on wheels in Bicholim, Bardez, and Cuncolim potter quarters.',
    dates: 'Year-round & Ganesh Chaturthi / Shigmo',
    duration: 'Cultural craft experience',
    location: 'Bicholim potter wards & temples across Goa',
    highlights: ['Official State Heritage Instrument of Goa', 'Hand-thrown clay acoustics', 'Aarti & folk ensembles'],
    activities: ['Visit potter artisans in Bicholim', 'Hear live Ghumot ensembles during Chovoth'],
    images: [],
    bestTime: 'Year-round',
    tips: ['Support traditional village potter families crafting authentic clay ghumots']
  },
  {
    id: 'tiatr-theatre',
    name: 'Tiatr Theatre Heritage',
    category: 'arts-crafts',
    description: 'Beloved musical Konkani stage drama blending sharp social satire, witty political commentary, and live brass-band cantos.',
    longDescription: 'Dating back to 1892, Tiatr (Konkani musical theatre) remains wildly popular across village open-air mandaps, Kala Academy Panaji, and Ravindra Bhavan Margao—mixing multi-act moral stories with side-splitting comedy.',
    dates: 'Year-round (Peak Oct–May & Village Feasts)',
    duration: '3 hours',
    location: 'Kala Academy Panaji, Ravindra Bhavan Margao & village mandaps',
    highlights: ['Born 1892 in Konkani tradition', 'Live brass & violin Cantos', 'Sharp Goan social satire'],
    activities: ['Watch an authentic Konkani Tiatr show', 'Visit Ravindra Bhavan Margao stage'],
    images: [],
    bestTime: 'Weekend afternoons & festive evenings',
    tips: ['Afternoon matinees in Margao & Panaji welcome visitors warmly']
  },
  {
    id: 'azulejo-tile-art',
    name: 'Azulejo Hand-Painted Tile Art',
    category: 'arts-crafts',
    description: 'Cobalt-blue and white ceramic house plaques, biblical panels, and village street signs defining Goa’s Indo-Portuguese visual identity.',
    longDescription: 'Goan studio artists preserve and reimagine glazed ceramic tile painting—creating delicate cobalt coastal scenes, Konkani house nameplates, and architectural murals inspired by heritage townhouses in Fontainhas and Salcete.',
    dates: 'Year-round',
    duration: '1-3 hours workshop',
    location: 'Fontainhas (Panaji), Assagao & Carmona artisan studios',
    highlights: ['Hand-painted kiln-fired tiles', 'Fontainhas street signage heritage', 'Custom house plaques'],
    activities: ['Visit local ceramic artists', 'Shop locally painted tiles in Marketplace'],
    images: [],
    bestTime: 'Year-round',
    tips: ['Look for genuine studio makers in Fontainhas & Sushegaad Marketplace']
  },
  {
    id: 'kunbi-weaving',
    name: 'Kunbi Weaving Craft',
    category: 'arts-crafts',
    description: 'Goa’s indigenous handloom red-and-white checkered organic cotton weave revived by women’s cooperatives.',
    longDescription: 'Historically draped short at the knee (*kapod*) by the indigenous Kunbi farming community for breathable work in paddy fields, handloom weavers and women SHGs now craft scarves, sarees, and stoles using natural dyes.',
    dates: 'Year-round',
    duration: 'Workshop / Studio visit',
    location: 'Quepem, Taleigao, Bardez & SHG Craft Clusters',
    highlights: ['Indigenous Goan red-white handloom', 'Revived by women SHG cooperatives', 'Organic cotton craft'],
    activities: ['Meet local weavers via Discover Local', 'Order authentic Kunbi weaves in Marketplace'],
    images: [],
    bestTime: 'Year-round',
    tips: ['Verify handloom provenance when buying Kunbi textiles—prefer genuine SHG weavers']
  }
];

export const festivalCategories = [
  { id: 'all', name: 'All Culture & Heritage', icon: '' },
  { id: 'cultural', name: 'Cultural Festivals', icon: '' },
  { id: 'religious', name: 'Religious & Feasts', icon: '' },
  { id: 'music', name: 'Music & Arts Festivals', icon: '' },
  { id: 'seasonal', name: 'Seasonal & Harvests', icon: '' },
  { id: 'arts-crafts', name: 'Arts & Crafts', icon: '' }
];

export const getFestivalsByCategory = (category: string) => {
  if (category === 'all') return festivals;
  return festivals.filter(festival => festival.category === category);
};

export const getUpcomingFestivals = () => {
  const currentMonth = new Date().getMonth() + 1;
  return festivals.filter(festival => {
    const festivalMonth = getFestivalMonth(festival.dates);
    return festivalMonth >= currentMonth || festivalMonth <= (currentMonth + 2) % 12;
  });
};

const getFestivalMonth = (dates: string): number => {
  const monthMap: { [key: string]: number } = {
    'January': 1, 'February': 2, 'March': 3, 'April': 4, 'May': 5, 'June': 6,
    'July': 7, 'August': 8, 'September': 9, 'October': 10, 'November': 11, 'December': 12
  };

  for (const month in monthMap) {
    if (dates.includes(month)) return monthMap[month];
  }
  return 1;
};
