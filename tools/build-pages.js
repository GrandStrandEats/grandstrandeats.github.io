// Builds the static guide pages (one folder per page) from data.js.
// Run from the repo root after any data change:  node tools/build-pages.js
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
global.window = {};
require(path.join(ROOT, "data.js"));
const PLACES = window.PLACES;
require(path.join(ROOT, "todo.js"));
const THINGS = window.THINGS;

const SITE = "https://grandstrandeats.com/";
const GTAG = `<!-- Google tag -->
<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-MZS72267"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag("js", new Date());
</script>`;
const TAG_LABEL = {holiday:"Holiday", free:"Free", kids:"Kids", rainy:"Indoors", outdoor:"Outdoors", night:"Evenings", pier:"Pier", water:"Waterfront", music:"Live music", dog:"Dog-friendly", breakfast:"Breakfast", date:"Date night", brewery:"Brewery", family:"Family", oceanfront:"Oceanfront"};
const MB_AREAS = ["Myrtle Beach", "Market Common", "Boardwalk", "Downtown", "Carolina Forest", "Socastee"];
// Spots within km of a point (landmark coordinates from OpenStreetMap).
function near(p, lat, lon, km) {
  const x = (p.lat - lat) * Math.PI / 180, y = (p.lon - lon) * Math.PI / 180 * Math.cos(lat * Math.PI / 180);
  return 6371 * Math.hypot(x, y) < km;
}
const checked = p => p.id <= 124 || !!p.v;
const LUNCH = /lunch|sandwich|deli\b|burger|hot dog|bbq|barbecue|taco|quick bite|bowls|diner|poke|chicken|wings|soul food|caf[eé]|bagel|food truck/i;

// Thanksgiving 2026: id -> what the restaurant's own website says. Only add a spot once it has posted 2026 plans.
const THANKSGIVING = {
  140: "🦃 Open 10:30 AM–9 PM · Thanksgiving dinner $30.95, kids under 10 $15.95 · Regular menu too · Preorder to-go for pickup Nov 26",
  47: "🦃 Thanksgiving buffet 11 AM–8 PM · $51.99 · All 4 Captain George's locations",
  28: "🦃 Open 11 AM–8 PM · Thanksgiving dinner $30.95, kids $15.95 · Regular menu too · Preorder to-go",
  518: "🦃 Open Thanksgiving (call for hours: 843-215-5255) · Thanksgiving dinner $30.95, kids $15.95 · Regular menu too · Preorder to-go",
  18: "🦃 Seafood & traditional buffet 11 AM–4:30 PM · Adults $48.95, kids 6–11 $15.95, 5 & under free · 20% gratuity added · Reservations preferred: 843-651-5800",
  2: "🦃 Open 11 AM–10:30 PM · Thanksgiving buffet 11 AM–5 PM · Reservations recommended",
  234: "🦃 Thanksgiving Day feature (call 843-497-2636) · At-home dinner for 4, $225, pickup Nov 24–25, 1–5 PM · Order by Sat, Nov 21",
  39: "🦃 39th annual Thanksgiving Day Feast 1–3 PM · Turkey Trot post-race brunch 8–10 AM · Call 843-238-1013",
  652: "🦃 To-go Thanksgiving feast $49/person (serves 2–12) · Turkey, sides, rolls & pie · Order by Sun, Nov 22 at noon · Pickup Wed, Nov 25, 2–8 PM at 3200 S Ocean Blvd",
  656: "🦃 Thanksgiving Feast Thu, Nov 26, 11 AM–6 PM · Dessert display upstairs in Seaside Vista · Reservations recommended: 843-282-8080",
  504: "🦃 Thanksgiving Day Feast, opens 12 noon · Reservations: 843-839-0777 · No discounts honored",
  24: "🦃 Thanksgiving Day Feast, opens 12 noon · Reservations: 843-492-9777 · No discounts honored",
  391: "🦃 Thanksgiving menu 11 AM–7 PM · Adults $46, kids 12 & under $23 · Prime rib or turkey & ham, sides, pie · Reservations: 843-399-8888 · Takeout preorders welcome",
  661: "🦃 Thanksgiving Thu, Nov 26, 12–4 PM · Holiday menu · Reservations on crookedhammockbrewery.com/thanksgiving · Also open for Black Friday brunch from 10 AM",
};

const TRIPLE_D = {
  657: "📺 Aired Fri, Nov 13, 2026 (episode \"Northwest, Southeast\")",
  354: "📺 Aired Fri, Nov 13, 2026 (episode \"Northwest, Southeast\")",
  658: "📺 Scheduled for Fri, Dec 4, 2026 on Food Network (episode \"Fries, Pies & Taco-Fied\")",
  239: "📺 Filmed fall 2026 · Air date not announced yet",
  659: "📺 Filmed fall 2026 · Air date not announced yet",
  660: "📺 Scheduled for Fri, Dec 11, 2026 at 9 PM ET on Food Network",
};

// Buffets: id -> what the restaurant's own website says (checked 2026-11-17).
const BUFFETS = {
  47: "🦀 Crab legs on the buffet · All-you-can-eat seafood buffet $51.99 · Early adult price $48.99 (Mon–Sat) · Sunday $46.99, noon–4 PM",
  618: "🦀 Crab legs on the buffet · Early bird $44.99 if seated before 5 PM ($10 off) · Open daily: Mon–Thu 3–9 PM, Fri 3–9:30 PM, Sat 11 AM–9:30 PM, Sun 11 AM–9 PM · Closed Dec 24–25, reopens Dec 26 at 11 AM",
  112: "🦀 No buffet price posted on its website · Coupons: $5 off the adult buffet if seated 3:30–4:30 PM, $3 off if seated 4:30–5:30 PM (Sept 8–May 31, expires 3/31/27) · Opens 3:30 PM in winter, 2 PM in summer",
  524: "🦀 All-you-can-eat (AYCE) crab legs, plus shrimp and oysters",
  37: "⚠️ Closed until February 2027 · Snow crab on its Calabash-style buffet when open",
};
const BUFFET_IDS = [47, 618, 524, 37, 112, 392, 475, 450, 297];

// Steakhouses: id -> what the restaurant's own website says (checked 2026-11-17).
const STEAKS = {
  234: "🥩 Myrtle Beach fine dining since 1988 · Now called Thoroughbreds Chophouse · Reservations taken",
  523: "🥩 Over four decades in Myrtle Beach · Certified Angus Beef, hand-cut daily on site · Open daily at 4 PM · Senior and kids' menus",
  24: "🥩 Brazilian rodizio: beef, pork, lamb and poultry prepared and presented by gauchos · Also in Myrtle Beach",
  504: "🥩 Brazilian rodizio: beef, pork, lamb and poultry prepared and presented by gauchos · Also in North Myrtle Beach",
  5: "🥩 Steaks cut on site, served on a sizzling platter · Open daily at 3 PM · Early-bird dinner buffet from 3 PM",
  391: "🥩 Seafood and chophouse · Open daily from 11 AM",
  619: "🥩 Wood-fired steaks and local seafood · No reservations needed",
};
const STEAK_IDS = [234, 119, 523, 24, 504, 74, 5, 379, 46, 627, 391, 619, 120, 11, 19, 211, 616];

const PAGES = [
  {
    slug: "diners-drive-ins-and-dives-myrtle-beach",
    title: "Diners, Drive-Ins and Dives Myrtle Beach: Episodes & Air Dates",
    h1: "Diners, Drive-Ins and Dives restaurants in Myrtle Beach",
    desc: "The six Myrtle Beach and North Myrtle Beach restaurants Guy Fieri filmed for Diners, Drive-Ins and Dives in 2026, with addresses, a map and episode air dates.",
    intro: "Guy Fieri brought Diners, Drive-Ins and Dives to the Grand Strand in 2026 and filmed at six local restaurants. Two aired November 13, J-Mike's Flavor Station's episode was set for December 4, and Seasons By 10/Fold's was set for December 11. We haven't found dates for Toffino's or Old Town Crepes yet. Last checked December 30, 2026.",
    guide: [
      {h: "Which Myrtle Beach restaurants were on Diners, Drive-Ins and Dives?", p: [
        "<strong>Guy Fieri filmed at six Grand Strand restaurants in 2026: Krave Bagel, Brisket, J-Mike's Flavor Station, Toffino's Italian Bakery Deli Pizzeria, Old Town Crepes and Seasons By 10/Fold.</strong> Krave Bagel and Brisket are in North Myrtle Beach. The other four are in Myrtle Beach.",
      ]},
      {h: "When do the Myrtle Beach Triple D episodes air?", p: [
        "<strong>Krave Bagel and Brisket were on the episode \"Northwest, Southeast,\" which aired Friday, November 13, 2026, on Food Network.</strong> <strong>J-Mike's Flavor Station's episode, \"Fries, Pies & Taco-Fied,\" was scheduled for Friday, December 4, 2026, on Food Network.</strong> Check your TV listings for repeat showings. <strong>Seasons By 10/Fold's episode was scheduled for Friday, December 11, 2026, at 9 PM ET on Food Network</strong>, according to the restaurant's own Facebook page. The episodes with Toffino's and Old Town Crepes have no announced dates yet. We'll post each date here once it's announced.",
      ]},
      {h: "Where are the Triple D restaurants in Myrtle Beach?", p: [
        "<strong>In North Myrtle Beach, Krave Bagel (1434 Hwy 17 S) and Brisket (1501 Hwy 17 S) are just down the road from each other</strong>, so you can do breakfast at one and lunch at the other.",
        "<strong>In Myrtle Beach, Old Town Crepes (4205 N Kings Hwy) and Seasons By 10/Fold (4377 N Kings Hwy) are on the same stretch of Kings Highway.</strong> J-Mike's Flavor Station is at 2411 S Ocean Blvd, and Toffino's is at 550 Farrow Pkwy in Market Common.",
      ]},
    ],
    tips: [
      "Restaurants usually get much busier right after their episode airs. Go early or on a weekday.",
      "Check hours before you go. Several of these spots close in the afternoon.",
      "Seasons By 10/Fold is the old 10/Fold Biscuits, renamed after its renovation.",
      "J-Mike's Flavor Station is seasonal. It's inside Holiday Sands South OceanFront Resort and reopened December 3 for a limited run through New Year's Eve, then closes for January. Check its Facebook page for hours.",
    ],
    faq: [
      ["What are the Triple D restaurants in Myrtle Beach?", "The DDD list for Myrtle Beach and North Myrtle Beach from the 2026 filming is Krave Bagel, Brisket, J-Mike's Flavor Station, Toffino's Italian Bakery Deli Pizzeria, Old Town Crepes and Seasons By 10/Fold."],
      ["Was Guy Fieri in Myrtle Beach?", "Yes. Guy Fieri filmed Diners, Drive-Ins and Dives at six Myrtle Beach and North Myrtle Beach restaurants in 2026."],
      ["What North Myrtle Beach restaurants were on Diners, Drive-Ins and Dives?", "Krave Bagel and Brisket, both on Highway 17 South. Their episode aired November 13, 2026."],
      ["When is Seasons By 10/Fold on Diners, Drive-Ins and Dives?", "It was scheduled for Friday, December 11, 2026, at 9 PM ET on Food Network, according to the restaurant's Facebook page. Check your TV listings for repeat showings."],
      ["When is J-Mike's Flavor Station on Diners, Drive-Ins and Dives?", "Its episode, \"Fries, Pies & Taco-Fied,\" was scheduled for Friday, December 4, 2026, on Food Network. Check your TV listings for repeat showings."],
      ["Where is J-Mike's Flavor Station in Myrtle Beach?", "At 2411 S Ocean Blvd, inside the Holiday Sands South OceanFront Resort. It's seasonal and reopened December 3 for a run through New Year's Eve."],
      ["Is Seasons By 10/Fold the same as 10/Fold Biscuits?", "Yes. 10/Fold Biscuits renovated and reopened under the name Seasons By 10/Fold."],
    ],
    notes: TRIPLE_D,
    match: p => p.id in TRIPLE_D,
    stay: ["Myrtle Beach", "North Myrtle Beach"],
  },
  {
    slug: "restaurants-open-thanksgiving-myrtle-beach",
    title: "Restaurants Open on Thanksgiving 2026 in Myrtle Beach",
    h1: "Restaurants open on Thanksgiving 2026 in Myrtle Beach",
    desc: "Local Myrtle Beach and Grand Strand restaurants that posted plans for Thanksgiving Day 2026, with that year's holiday hours, prices and to-go options.",
    intro: "Thanksgiving 2026 has passed. This is the list of local Grand Strand restaurants that posted their own plans for Thursday, November 26, 2026, with the hours and prices they announced for that day. It is a handy starting point for next year, but check with each restaurant because plans change. Looking for what's next? Tap the Christmas lights and holiday events link above. Last checked November 18, 2026.",
    notes: THANKSGIVING,
    match: p => p.id in THANKSGIVING,
    stay: ["Myrtle Beach", "Murrells Inlet", "Surfside Beach"],
  },
  {
    slug: "waterfront-restaurants-myrtle-beach",
    title: "Waterfront Restaurants in Myrtle Beach & the Grand Strand",
    h1: "Waterfront restaurants on the Grand Strand",
    desc: "Local (no chains) waterfront and oceanfront restaurants in Myrtle Beach, Murrells Inlet, North Myrtle Beach and Garden City, with prices and links.",
    intro: "Eating with a view of the water is half the fun of a Grand Strand trip. These are the local, non-chain spots on our map that sit on the ocean, the inlet, the marsh or the Intracoastal Waterway. Many are busiest at sunset, so plan ahead on weekends.",
    guide: [
      {h: "What kinds of waterfront restaurants are on the Grand Strand?", p: [
        "<strong>You can eat by the ocean, on the Murrells Inlet MarshWalk, along the Intracoastal Waterway, or by the water in Little River and Garden City.</strong> Each one suits a different kind of night out.",
        "<strong>The ocean.</strong> Along the Myrtle Beach oceanfront you'll find beach bars and grills right on the sand, rooftop decks, and spots by the Boardwalk and the piers. Expect a breeze, a lively crowd and casual food like burgers, fish tacos and fried shrimp. Sea Captain's House and Pier 14 are good picks when you want a real sit-down meal with the ocean in view.",
        "<strong>The Murrells Inlet MarshWalk.</strong> A boardwalk along the salt marsh, lined with restaurants and bars with open decks. Drunken Jack's, Wahoo's Fish House, Creek Ratz, Dead Dog Saloon and The Claw House are all on it. Many have live music on summer evenings, and it's easy to walk the boardwalk between dinner and a drink. More inlet favorites, like Wicked Tuna and The Claw House, sit just off the MarshWalk on the same water.",
        "<strong>The Intracoastal Waterway.</strong> A calmer view of boats and marsh, away from the beach crowds. In North Myrtle Beach, Barefoot Landing has several restaurants on the waterway, and Boathouse Waterway Bar & Grill has a big outdoor deck on the water.",
        "<strong>Little River and Garden City.</strong> At the north end, Little River is an old fishing village with seafood spots like Captain Archie's on the waterfront. At the south end, Gulfstream Cafe in Garden City looks out over the inlet and is a favorite for a dressier dinner at sunset.",
      ]},
      {h: "When is the best time to eat at a waterfront restaurant?", p: [
        "<strong>Go before 5 PM or after 8 PM, and pick spring or fall if you can.</strong> Sunset is the busiest time at almost every place on this list. From late May through Labor Day, a 45-minute or longer wait at prime time is normal at the popular inlet and oceanfront spots. Eating at 4:30 or 5 PM, or after 8, makes a big difference.",
        "Spring and fall are the best seasons for eating outside: warm days, cooler evenings, fewer bugs and shorter waits. In winter some decks close, and a few spots cut back their hours or close one or two days a week, so check before you drive over.",
        "Summer afternoon thunderstorms are common. Most places will move you inside, but outdoor-only bars may close their decks until the storm passes.",
      ]},
      {h: "Which restaurants are on the water in Myrtle Beach itself?", p: [
        "<strong>On the ocean: Sea Captain's House, Pier 14, Wicked Tuna at 2nd Avenue Pier, Ocean Annie's, RipTydz, 8th Avenue Tiki Bar, Bummz Beach Cafe, Damon's and Beachfront Kitchen &amp; Bar. On the Intracoastal Waterway: Boathouse Waterway Bar &amp; Grill.</strong>",
        "For a sit-down meal, look at Sea Captain's House, Pier 14 or Wicked Tuna on the pier. For drinks and a beach-bar crowd, look at Ocean Annie's, 8th Avenue Tiki Bar or Bummz. RipTydz adds a rooftop bar.",
        "Pier 14 and Boathouse carry the dog-friendly tag on our map. The Murrells Inlet, North Myrtle Beach, Little River and Garden City places on this page are a drive from Myrtle Beach, so check the area on each listing.",
      ]},
    ],
    tips: [
      "Ask for a deck or window table when you put your name in. Those go first, and many places won't hold them.",
      "Bring bug spray for marsh-side tables around dusk, especially on the MarshWalk and the Intracoastal.",
      "Want the view without the wait? Go for lunch or an early happy hour instead of dinner.",
      "Some waterfront patios welcome dogs. Look for the dog-friendly tag below, and call to check, since rules can change by season.",
      "Parking near the MarshWalk and the Myrtle Beach oceanfront fills up on summer evenings. Arrive early or plan to walk a few blocks.",
    ],
    faq: [
      ["Where can I eat on the water in Myrtle Beach?", "For ocean views, try the beach bars and grills along the Myrtle Beach oceanfront and Boardwalk, or Sea Captain's House and Pier 14 for a sit-down meal. For marsh views and live music, head to the Murrells Inlet MarshWalk, about 25 minutes south. For a calmer view of the Intracoastal Waterway, try Barefoot Landing in North Myrtle Beach."],
      ["What is the Murrells Inlet MarshWalk?", "It's a boardwalk along the salt marsh in Murrells Inlet, lined with seafood restaurants and bars with outdoor decks. Many have live music in the evenings, and you can walk the boardwalk between spots."],
      ["What's the best time to get a waterfront table?", "Go before 5 PM or after 8 PM, especially from late May through Labor Day. Sunset is the busiest time everywhere on the water."],
    ],
    match: p => p.tags.includes("water") || p.tags.includes("oceanfront"),
    stay: ["Myrtle Beach", "North Myrtle Beach", "Murrells Inlet", "Garden City"],
  },
  {
    slug: "seafood-restaurants-myrtle-beach",
    title: "Best Seafood Restaurants in Myrtle Beach, SC (Local, No Chains)",
    h1: "Best seafood restaurants in Myrtle Beach",
    desc: "The best local seafood restaurants in Myrtle Beach, Murrells Inlet and North Myrtle Beach: fresh shrimp, oysters and Calabash-style platters, with hours, prices and directions. No chains.",
    intro: "Fresh shrimp, oysters, flounder and Calabash-style fried platters are what most people come to the Grand Strand to eat. These are the local, non-chain seafood spots on our map, from the Murrells Inlet MarshWalk up to Little River. Waits get long in summer, so go early or call ahead.",
    local: [
      "Of the seafood buffets I've tried, <a href=\"../spot/captain-georges-seafood-restaurant/\">Captain George's</a> is my favorite. They kept the fresh steamed crab legs coming, and there are so many options to choose from. If dessert is your thing, though, <a href=\"../spot/captain-benjamins-calabash-seafood/\">Captain Benjamin's</a> has a whole lot more dessert selections."
    ],
    guide: [
      {h: "What seafood should I order on the Grand Strand?", p: [
        "<strong>Try Calabash-style fried seafood, shrimp and grits, she-crab soup, a Lowcountry boil, or the fresh catch of the day.</strong> Here's what each one is.",
        "<strong>Calabash-style seafood.</strong> Shrimp, flounder, oysters and scallops in a light, thin breading, fried fast and served in big platters with hushpuppies and slaw. The style is named for Calabash, North Carolina, a fishing town just over the state line from Little River, and you'll see \"Calabash\" on menus all up and down the coast.",
        "<strong>Shrimp and grits.</strong> A Lowcountry staple. Every kitchen does it a little differently, usually with a gravy of sausage or bacon, peppers and onions over creamy stone-ground grits.",
        "<strong>She-crab soup.</strong> A rich, creamy crab soup from the South Carolina coast, traditionally finished with a splash of sherry. Most local seafood spots have their own version.",
        "<strong>Lowcountry boil.</strong> Also called Frogmore stew: shrimp, smoked sausage, corn on the cob and red potatoes boiled together with seasoning. It's a great order for a group.",
        "<strong>Fresh catch.</strong> Many places list a fish of the day, often grouper, flounder, mahi-mahi, tuna or wahoo, grilled, blackened or fried. Ask your server what came in locally that day.",
      ]},
      {h: "Should I pick a seafood buffet, a sit-down restaurant or a raw bar?", p: [
        "<strong>Pick a buffet for big eaters and families, a sit-down restaurant for the freshest fish, and a raw bar for a casual night of oysters and cold beer.</strong>",
        "<strong>Seafood buffets</strong> are a Myrtle Beach tradition, with crab legs, fried and steamed seafood, and a long dessert table. Captain George's, The Giant Crab and Crabby Mike's Calabash Seafood (closed until February 2027) are local, family-run options. They're a good deal for big eaters and groups with kids, but they cost more per person than a single platter, so they're not the best pick for a light appetite.",
        "<strong>Sit-down seafood restaurants</strong> are where you'll find the fresh catch, shrimp and grits and she-crab soup done well. The Murrells Inlet waterfront is the best-known stretch for this, and Wicked Tuna, Drunken Jack's and The Claw House are all there. In Myrtle Beach, Sea Captain's House and Hook and Barrel are popular for a nicer dinner.",
        "<strong>Raw bars and crab houses</strong> are the most casual of the three: oysters on the half shell, steamed shrimp by the pound, crab legs and cold beer. Rockefellers Raw Bar in North Myrtle Beach and Inlet Crab House & Raw Bar in Murrells Inlet are on our map.",
      ]},
      {h: "What hours are Myrtle Beach seafood buffets open?", p: [
        "<strong>Most open in the afternoon, and some cut back to fewer days outside summer.</strong> These hours are from each restaurant's own website in November 2026.",
        "<strong>Captain George's</strong> in Myrtle Beach lists 3:30 to 8:30 PM Monday through Thursday, 3:30 to 9 PM Friday, 2 to 9 PM Saturday and noon to 8:30 PM Sunday. <strong>The Giant Crab</strong> opens at 3:30 PM from September 2 through May 31, and at 2 PM from June 1 through September 1.",
        "<strong>Captain Benjamin's</strong> lists Monday through Thursday 3 to 9 PM, Friday 3 to 9:30 PM, Saturday 11 AM to 9:30 PM and Sunday 11 AM to 9 PM. It's closed December 24 and 25. <strong>Crabby Mike's</strong> is closed until February 2027.",
      ]},
      {h: "Which seafood restaurants take reservations or have water views?", p: [
        "<strong>Hook and Barrel takes reservations through Resy, and Sea Captain's House takes them online and has oceanfront dining.</strong> Captain George's in Myrtle Beach accepts reservations for groups of 20 or more. The Giant Crab advertises waterway views.",
      ]},
      {h: "How much is a seafood buffet for kids?", p: [
        "<strong>At Captain George's in Myrtle Beach, the website lists $26.99 for ages 5 to 12 and $5.99 for ages 4 and under, with adults at $51.99.</strong> Prices change, so check before you go. Captain Benjamin's advertises an early bird price of $44.99 if you're seated before 5 PM, which it says saves $10.",
      ]},
      {h: "What seafood is in season in South Carolina?", p: [
        "<strong>Local white shrimp are best in late summer and fall, oysters run from fall through spring, and offshore fish like mahi-mahi and tuna show up most in late spring and summer.</strong> South Carolina's wild shrimp are caught from late spring through early winter, and local white shrimp are at their best in late summer and fall. Wild oyster season on the South Carolina coast usually runs from fall through spring, and oyster roasts are a cool-weather tradition. Offshore fish like mahi-mahi, tuna and wahoo are most common on menus in late spring and summer.",
        "Not everything on a beach menu is local, especially in the busy summer months. If that matters to you, ask what's local today. Good seafood spots are happy to tell you.",
      ]},
      {h: "Where can I get good fish in Myrtle Beach?", p: [
        "<strong>For a sit-down fish dinner look at Hook and Barrel or Sea Captain's House, and for a casual plate try Mr. Fish Seafood Market &amp; Grill, which is a market and a grill.</strong> There is no official winner, so pick by the kind of meal you want.",
        "Hours in our listings, checked in November 2026: <strong>Hook and Barrel</strong> 4 to 9 PM Monday through Thursday and until 9:30 PM Friday and Saturday, closed Sunday. <strong>Sea Captain's House</strong> 7 AM to 9 PM daily. <strong>Mr. Fish</strong> grill from 11 AM, closing at 7 PM, or 8 PM Friday and Saturday, in fall and winter.",
        "For oysters, Bimini's Oyster Bar and Seafood Cafe is also on our map. Clearwater Oyster Bar &amp; Grill is closed for the fall and winter season.",
      ]},
    ],
    tips: [
      "\"MP\" on a menu means market price, which changes with the catch. Ask before you order if you're on a budget.",
      "In summer, eat early. Many seafood spots don't take reservations, and 6 to 8 PM waits can be long.",
      "Hushpuppies come free with most platters, and refills are often free too. Just ask.",
      "Order fried seafood \"Calabash style\" if you want it lightly breaded instead of heavy batter.",
      "Buffets usually charge less for kids, often by age or height. Check the price board before you sit down.",
    ],
    faq: [
      ["Where can I get fresh fish in Myrtle Beach?","Mr. Fish Seafood Market & Grill is both a seafood market and a place to eat. Hook and Barrel and Sea Captain's House are sit-down choices. Ask any of them what is fresh that day."],
      ["What is Calabash-style seafood?", "It's seafood, usually shrimp, flounder, oysters or scallops, in a thin, light breading, quickly fried and served in big platters with hushpuppies and slaw. It's named after Calabash, North Carolina, just north of Little River."],
      ["Where is the best seafood near Myrtle Beach?", "Murrells Inlet, about 25 minutes south, is the area best known for seafood, with many restaurants along the inlet and the MarshWalk. Myrtle Beach and North Myrtle Beach also have plenty of local seafood spots, from buffets to raw bars."],
      ["Are Myrtle Beach seafood buffets worth it?", "They can be for big eaters and families, since you get crab legs, fried and steamed seafood and desserts in one price. For a lighter meal or the freshest local fish, a sit-down seafood restaurant is usually the better choice."],
    ],
    match: p => /seafood/i.test(p.c),
    stay: ["Myrtle Beach", "Murrells Inlet", "North Myrtle Beach"],
  },
  {
    slug: "breakfast-myrtle-beach",
    title: "Best Breakfast in Myrtle Beach, SC: Local Breakfast & Brunch",
    h1: "Best breakfast in Myrtle Beach, SC",
    desc: "Where to get the best breakfast in Myrtle Beach and on the Grand Strand: local pancake houses, diners and brunch cafes (no chains), with hours, directions and a map of what is open now.",
    intro: "Pancake houses are a Myrtle Beach tradition, but the local diners and cafés are where the regulars go. Here are the independent breakfast spots in and around Myrtle Beach on our map. Morning hours change by season, so check before you go.",
    local: [
      "My favorite breakfast spot is <a href=\"../spot/conch-cafe/\">Conch Cafe</a> in Garden City. You can eat out on the deck right over the ocean, which is hard to beat in the morning. I had the pancakes and bacon, and they were the BEST pancakes I've ever had. My husband had an omelet with gravy.",
    ],
    guide: [
      {h: "Why does Myrtle Beach have so many pancake houses?", p: [
        "<strong>Families on beach vacations wanted a big, affordable breakfast before a long day on the sand, and local pancake houses opened along Kings Highway to serve them.</strong> Drive down Kings Highway and you'll pass one pancake house after another. Myrtle Beach has had a big breakfast culture since the early days of beach vacations, when families wanted a full meal before a long day on the sand. Some of the local pancake houses have been family-run for decades.",
        "A classic pancake house breakfast means big stacks of buttermilk pancakes, Belgian waffles, omelettes, bacon and sausage, and bottomless coffee, at prices that are easy on a family budget. Donald's Pancake House and Pan American Pancake & Omelette House are two long-running local spots on our map, and Pan American opens early for people heading out to fish or golf.",
      ]},
      {h: "Where can I get Southern breakfast or brunch in Myrtle Beach?", p: [
        "<strong>Blueberry's Grill and Mimosa Restaurant are good local picks, and Sea Captain's House serves breakfast with an ocean view.</strong> For something more Southern, look for biscuits and gravy, a side of grits, country ham, and shrimp and grits on brunch menus. Blueberry's Grill is a popular local breakfast and lunch spot, and Mimosa Restaurant is a good pick when you want brunch with a mimosa to match the name.",
        "Want breakfast with an ocean view? Sea Captain's House serves breakfast in its oceanfront dining room, and it's one of the few places where you can watch the waves over a plate of eggs.",
      ]},
      {h: "What time do Myrtle Beach breakfast spots open and close?", p: [
        "<strong>Pan American Pancake & Omelette House lists 6 AM to 1:30 PM daily, and Donald's Pancake House and Mimosa Restaurant list 7 AM to 2 PM seven days a week.</strong> Those hours are from each restaurant's own website.",
        "<strong>Sea Captain's House</strong> lists breakfast from 7 to 10:30 AM and says its hours may vary by season. This winter it lists closures December 24 to 26, and January 4 to 10 for renovations.",
        "<strong>Conch Cafe</strong> in Garden City says it is closed for the season and will see guests in 2027.",
      ]},
      {h: "Which breakfast spots take a waitlist or reservations, or have outdoor seating?", p: [
        "<strong>Sea Captain's House takes reservations online, and Blueberry's Grill has a Join the Waitlist link on its website.</strong> Sea Captain's House also lists a children's menu.",
        "For fresh air, Mimosa Restaurant describes large outdoor spaces and an indoor and outdoor bar, less than half a mile from the beach.",
      ]},
      {h: "Where else can I find breakfast on the Grand Strand?", p: [
        "<strong>This page covers the Myrtle Beach area. If you're staying north or south of town, check the guide for that area:</strong> <a href=\"../north-myrtle-beach-restaurants/\">North Myrtle Beach</a>, <a href=\"../surfside-beach-restaurants/\">Surfside Beach</a>, <a href=\"../garden-city-restaurants/\">Garden City</a>, <a href=\"../murrells-inlet-restaurants/\">Murrells Inlet</a>, <a href=\"../pawleys-island-restaurants/\">Pawleys Island</a> or <a href=\"../conway-sc-restaurants/\">Conway</a>.",
      ]},
      {h: "Where can I get coffee before the beach in Myrtle Beach?", p: [
        "<strong>Local coffee shops like Grand Strand Coffee and HiFi Coffeebar are good for a latte and a pastry before the beach.</strong> They're a nice pick if you're not a big-breakfast person. Check their hours before you go, since some open later in the morning.",
      ]},
    ],
    tips: [
      "Go before 8 AM or after 10:30 AM in summer. The busiest time at pancake houses is 8:30 to 10 on weekends.",
      "Most breakfast spots close by early afternoon, often around 1:30 or 2 PM, so this isn't a late-brunch town.",
      "Big groups should arrive early or split up. Large tables are the hardest to get during the summer rush.",
      "Hours change in the off-season. Several spots close one day a week in winter, so check before you drive over.",
    ],
    faq: [
      ["What is the best breakfast in Myrtle Beach, SC?", "There is no official winner, so pick by what you want: Donald's Pancake House or Pan American Pancake & Omelette House for a classic pancake house, Blueberry's Grill for a popular breakfast and lunch spot, Mimosa Restaurant for brunch, and Sea Captain's House for breakfast by the ocean."],
      ["Why are there so many pancake houses in Myrtle Beach?", "Breakfast has been a big part of a Myrtle Beach vacation for generations. Families wanted a filling, affordable meal before a day at the beach, and many local, family-run pancake houses opened along Kings Highway to serve them."],
      ["What time do breakfast places open in Myrtle Beach?", "Most open between 6 and 7:30 AM and close in the early afternoon, around 1:30 to 2:30 PM. Coffee shops often open a little later and stay open longer."],
      ["Where can I eat breakfast on the ocean in Myrtle Beach?", "Sea Captain's House serves breakfast in its oceanfront dining room. It's popular, so arrive early in summer."],
    ],
    match: p => p.tags.includes("breakfast") && MB_AREAS.includes(p.area),
    stay: ["Myrtle Beach"],
  },
  {
    slug: "murrells-inlet-restaurants",
    title: "Murrells Inlet Restaurants: Best Places to Eat on the MarshWalk",
    h1: "Best places to eat in Murrells Inlet, SC",
    desc: "Places to eat in Murrells Inlet, SC: every local restaurant on the MarshWalk and beyond, from waterfront seafood to breakfast, with hours, directions and a map of what is open now. No chains.",
    intro: "Murrells Inlet calls itself the seafood capital of South Carolina, and the MarshWalk boardwalk is lined with restaurants looking out over the marsh. Below is every local spot in Murrells Inlet on our map, MarshWalk places first.",
    guide: [
      {h: "What makes Murrells Inlet restaurants different?", p: [
        "<strong>Murrells Inlet is an old fishing village where most restaurants are local, family-run places with decks over the water, not chains.</strong> It sits about 15 miles south of Myrtle Beach. The town wraps around a saltwater inlet and marsh, and boats still head out from here for fishing charters and deep-sea trips. That's a big part of why it calls itself the seafood capital of South Carolina.",
        "Most of the restaurants sit along Business 17, which runs right beside the inlet. You won't find big resort hotels or a strip of chain restaurants here. It's mostly local, family-run places, and a lot of them have decks looking out over the water.",
        "<strong>The MarshWalk</strong> is the heart of it all. It's a half-mile wooden boardwalk along the saltwater estuary, lined with restaurants and bars. The MarshWalk's own website lists Drunken Jack's, Wahoo's Fish House, Creek Ratz, Dead Dog Saloon, The Claw House, Wicked Tuna and Bovine's, so you can walk from one to the next. On warm evenings there's often live music, and it's a fun place to watch the sunset and the boats coming in.",
      ]},
      {h: "Where else can I eat in Murrells Inlet besides the MarshWalk?", p: [
        "<strong>Hot Fish Club, Crab Daddy's Seafood and Inlet Crab House & Raw Bar are well-known inlet seafood spots that are not on the MarshWalk's restaurant list.</strong> Hot Fish Club has water views and is a good pick for a date night.",
        "For a plain, roll-up-your-sleeves seafood meal, try Crab Daddy's or Inlet Crab House. Harvest, J Peters Grill & Bar and Inlet Prohibition Company are a few more local options along the main road.",
        "Not every meal here has to be seafood. There's O'Keefe's Irish Pub, River City Cafe for burgers, and Southern buffet cooking at Judy Boone's. Carolina Food Park brings in a rotating lineup of food trucks. Suck Bang Blow is a well-known biker bar, and it gets packed during bike rally weeks.",
      ]},
      {h: "What hours are Murrells Inlet restaurants open?", p: [
        "<strong>Creek Ratz and Drunken Jack's list hours from 11 AM every day, while Hot Fish Club opens at 4 PM and is closed Mondays.</strong> These hours come from each restaurant's own website.",
        "<strong>Creek Ratz</strong> lists 11 AM to 10 PM Sunday through Thursday and 11 AM to 11 PM Friday and Saturday. <strong>Drunken Jack's</strong> lists 11 AM to 9 PM, and until 9:30 PM Friday and Saturday.",
        "<strong>Hot Fish Club</strong> lists 4 to 9 PM Tuesday through Thursday and Sunday, and 4 PM to 1:30 AM Friday and Saturday. <strong>Crab Daddy's</strong> lists 2:30 to 10 PM Monday through Thursday, noon to 10:30 PM Friday and Saturday, and noon to 10 PM Sunday. <strong>Inlet Crab House</strong> lists 11:30 AM to 9 PM Monday through Saturday and is closed Sunday.",
      ]},
      {h: "Which Murrells Inlet restaurants take reservations or have a kids menu?", p: [
        "<strong>Hot Fish Club takes reservations by phone or OpenTable, and Crab Daddy's takes them by phone or online.</strong>",
        "<strong>With kids or for outdoor seating,</strong> Creek Ratz lists a kids' menu, plus indoor and outdoor dining and bars overlooking the marsh.",
      ]},
      {h: "What is happening on the MarshWalk at Christmas?", p: [
        "<strong>The MarshWalk's Wonderland of Lights runs November 27 through December 31, 2026, with free admission and lights from 5 PM nightly.</strong> The MarshWalk website also listed a weekend Santa's Village, which ended December 20.",
      ]},
      {h: "How far is Murrells Inlet from Myrtle Beach, and when should I go?", p: [
        "<strong>It's about a 25 to 30 minute drive south on Highway 17, and spring and fall weeknights are the easiest time to get a table.</strong> Expect it to take longer on summer weekends. From Garden City and Surfside Beach it's only a few minutes.",
        "Summer evenings are the busiest. From late May through Labor Day, an hour wait at sunset is common at the waterfront spots. Spring and fall are lovely here: the marsh is green or gold, there are fewer bugs, and you can often walk right in on a weeknight.",
        "Want to make a day of it? Huntington Beach State Park and Brookgreen Gardens are both just south of the inlet on Highway 17, and they pair well with an early dinner on the water.",
      ]},
      {h: "Which restaurants are on the Murrells Inlet MarshWalk, and when are they open?", p: [
        "<strong>The MarshWalk's website lists Drunken Jack's, Wahoo's Fish House, Creek Ratz, Dead Dog Saloon, The Claw House, Wicked Tuna and Bovine's.</strong> Here are the hours in our listings for the ones not covered above, checked in November 2026.",
        "<strong>Dead Dog Saloon:</strong> 8 AM to 10 PM, until 11 PM Friday and Saturday. <strong>Wahoo's Fish House:</strong> 11:30 AM to 9 PM, until 10 PM Friday and Saturday. <strong>The Claw House:</strong> 11 AM to 8:30 PM, until 9 PM Friday and Saturday. <strong>Wicked Tuna:</strong> 11 AM to 10 PM daily. <strong>Bovine's:</strong> 4 to 10 PM daily. Check before you go, since winter hours can be shorter.",
      ]},
    ],
    tips: [
      "Walk the whole MarshWalk before you choose. It's short, and you can peek at each deck and see who has live music that night.",
      "Put your name in at one restaurant, then stroll the boardwalk while you wait.",
      "Parking near the MarshWalk fills up on summer nights. Come early or be ready to walk a few minutes.",
      "Bring bug spray for marsh-side tables around dusk.",
      "Ask your server what seafood came in fresh that day. Local catches change with the season.",
    ],
    faq: [
      ["What are the best places to eat in Murrells Inlet?","There is no official ranking, so choose by the night you want: the MarshWalk for water views and walking between spots, Hot Fish Club for a date night, Crab Daddy's or Inlet Crab House for a casual seafood meal, and Judy Boone's for Southern buffet cooking."],
      ["Is Murrells Inlet worth the drive from Myrtle Beach?", "Yes, if you like seafood and water views. It's about 25 to 30 minutes south, and it's mostly local, family-run restaurants instead of chains. The MarshWalk lets you try more than one spot in a single night."],
      ["Where is the Murrells Inlet MarshWalk?", "It runs along the marsh side of Business 17 in Murrells Inlet. Restaurants like Drunken Jack's, Wahoo's Fish House, Creek Ratz, Dead Dog Saloon, The Claw House and Wicked Tuna are right on the boardwalk."],
      ["Is the MarshWalk good for kids?", "Yes, especially earlier in the evening. The boardwalk is free to walk, and family-friendly spots like Creek Ratz and Drunken Jack's welcome kids. Later at night the bars get louder with live music."],
    ],
    match: p => p.area === "Murrells Inlet" || p.area === "MarshWalk",
    stay: ["Murrells Inlet", "Garden City"],
  },
  {
    slug: "north-myrtle-beach-restaurants",
    title: "North Myrtle Beach Restaurants: Local Spots, No Chains",
    h1: "North Myrtle Beach restaurants",
    desc: "Local (non-chain) restaurants in North Myrtle Beach, from Cherry Grove to Barefoot Landing, with prices, vibes and directions.",
    intro: "North Myrtle Beach has a slower, more local feel than the main strip. Here is every independent restaurant in North Myrtle Beach on our map, starting with the spots we've checked by hand.",
    guide: [
      {h: "What are the different areas of North Myrtle Beach?", p: [
        "<strong>North Myrtle Beach is made up of Cherry Grove, Ocean Drive, Crescent Beach and Windy Hill, plus Barefoot Landing on the waterway.</strong> North Myrtle Beach is really four old beach towns that joined together in 1968: Cherry Grove, Ocean Drive, Crescent Beach and Windy Hill. Each one still has its own feel, and the restaurants change as you go.",
        "<strong>Cherry Grove</strong>, at the north end, has marsh channels behind the beach and the Cherry Grove Pier. <strong>Ocean Drive</strong>, or OD, is the old center of town around Main Street. It's where the shag, South Carolina's state dance, grew up in the beach clubs. <strong>Crescent Beach</strong> and <strong>Windy Hill</strong>, to the south, are quieter and mostly homes and condos.",
        "<strong>Barefoot Landing</strong> sits on the Intracoastal Waterway near the south end of town, with shops and several restaurants on the water. And just north of the city line, <strong>Little River</strong> is an old fishing village with seafood spots on the waterfront.",
      ]},
      {h: "What should I eat in North Myrtle Beach?", p: [
        "<strong>Seafood is the big draw, from buffets like Preston's and The Giant Crab to oysters at Rockefellers Raw Bar.</strong> Preston's and The Giant Crab are big seafood buffets, Flying Fish has water views, and Rockefellers Raw Bar is a casual pick for oysters. Snooky's Oceanfront puts you right by the ocean, with live music and a dog-friendly spot to sit.",
        "For a special night out, SeaBlue Restaurant and Wine Bar, 21 Main Prime Steakhouse, Bistro90 and Rioz Brazilian Steakhouse are some of the dressier choices. For Italian, try Villa Tuscanna or Benny's Trattoria.",
        "Breakfast is easy to find too. Hoskin's Restaurant serves Southern breakfast and lunch, and Hot Stacks Pancake House, Kitchen Table and Souffle's are local morning spots. Finish the day with a cone at Original Painter's Homemade Ice Cream.",
        "If you want to see the shag up close, O D Lounge is a classic place to watch beach-music dancing, and Molly Darcy's Irish Pub is a lively spot for a pint.",
      ]},
      {h: "How far is North Myrtle Beach from Myrtle Beach?", p: [
        "<strong>It's about 20 to 30 minutes north of downtown Myrtle Beach on Highway 17, depending on traffic.</strong> Main Street, Barefoot Landing and Cherry Grove are spread out, so you'll want a car to get between them.",
        "Summer is busy, but it usually feels calmer than the Myrtle Beach strip. In spring and fall, shag dancing gatherings bring big crowds to Main Street, so expect longer waits on those weekends.",
        "Many restaurants keep shorter hours from November through February, and a few close a day or two a week. Check before you drive over.",
      ]},
      {h: "Which restaurants are on Main Street in North Myrtle Beach?", p: [
        "<strong>Daniello's Pizzeria &amp; Pub at 755 Main Street and Castaway Keys on Main at 661 Main Street are two on our map with confirmed Main Street addresses.</strong>",
        "Daniello's is listed from 4 to 11 PM Monday and Tuesday and 11 AM to 11 PM Wednesday through Sunday. We don't have confirmed hours for Castaway Keys, so call first. Several other places sit near Main Street, so check the address on each listing below before you walk.",
      ]},
      {h: "What hours are popular North Myrtle Beach restaurants open?", p: [
        "<strong>Hot Stacks Pancake House is listed 7 AM to 1:30 PM daily, and Brisket is listed 11:30 AM to 10 PM Tuesday through Sunday.</strong> These come from our listings, checked in November and December 2026.",
        "<strong>Crave Italian Oven &amp; Bar:</strong> 11:30 AM to 9 PM Monday through Wednesday, until 10 PM Thursday through Saturday, and 3 to 9 PM Sunday. <strong>Villa Tuscanna:</strong> 4 to 9 PM Tuesday through Thursday and Sunday, until 10 PM Friday and Saturday, closed Monday. <strong>Rioz Brazilian Steakhouse:</strong> 4 to 9 PM Monday through Saturday and noon to 9 PM Sunday. Hours can change with the season and holidays.",
      ]},
    ],
    tips: [
      "Main Street in Ocean Drive is the walkable part of town. Park once and walk between dinner, ice cream and the beach.",
      "Barefoot Landing is an easy pick with kids: shops, water views and several places to eat in one stop.",
      "Seafood buffets are busiest at peak dinner time in summer. Eating before 5 PM usually means a shorter line.",
      "Even if you don't dance, it's fun to watch the shag at a beach club on an early evening.",
      "Little River is only about 10 minutes north if you want more seafood on the water.",
    ],
    faq: [
      ["Is North Myrtle Beach a separate town from Myrtle Beach?", "Yes. North Myrtle Beach is its own city, made up of the old beach towns of Cherry Grove, Ocean Drive, Crescent Beach and Windy Hill. It's about 20 to 30 minutes north of downtown Myrtle Beach."],
      ["Where can I eat on the water in North Myrtle Beach?", "Barefoot Landing has several restaurants on the Intracoastal Waterway. For ocean views, try Snooky's Oceanfront or Pirate's Cove Rooftop. Flying Fish and Joe's Bar & Grill also have water views."],
      ["What is shag dancing?", "The shag is a laid-back partner dance done to beach music. It started in the beach clubs of the Carolinas, it's closely tied to Ocean Drive in North Myrtle Beach, and it's South Carolina's official state dance."],
    ],
    match: p => p.area === "North Myrtle Beach",
    stay: ["North Myrtle Beach"],
  },
  {
    slug: "myrtle-beach-restaurants",
    title: "Myrtle Beach Restaurants: Best Local Spots, No Chains",
    h1: "Myrtle Beach restaurants",
    desc: "The best local (non-chain) restaurants in Myrtle Beach, from oceanfront grills and seafood to pancake houses and date-night spots, with prices, vibes and directions.",
    intro: "Myrtle Beach has thousands of places to eat, and a lot of them are chains. Here is every independent restaurant in Myrtle Beach, Market Common and Carolina Forest on our map, starting with the spots we've checked by hand.",
    local: [
      "When friends visit, I send them to <a href=\"../spot/outriggers-bar-and-grill/\">Outriggers Bar &amp; Grill</a> in Murrells Inlet. I love the outdoor seating right on the water and the live entertainment, and the food is good too. The owners are very nice and very accommodating.",
      "The biggest mistake I see visitors make is sticking to the chains and never leaving Ocean Blvd. Some of the best meals around here are just a short drive away.",
      "On weekends I love to try new restaurants, and whenever I can, I'll pick lunch near or on the water.",
    ],
    guide: [
      {h: "What are the best restaurants in Myrtle Beach?", p: [
        "<strong>For a classic Myrtle Beach meal, locals point to Sea Captain's House for oceanfront seafood, Thoroughbreds or Aspen Grille for a special night, and Donald's Pancake House for breakfast.</strong> Sea Captain's House has been serving seafood on the ocean for decades, and Hook and Barrel is a newer favorite for fresh fish.",
        "For a casual night with a view, Pier 14 Restaurant sits right at the pier, and RipTydz Oceanfront Grille has a rooftop bar over the beach. Boathouse Waterway Bar & Grill puts you on the Intracoastal Waterway with live music.",
        "Want something besides seafood? Try Toscana Italian Kitchen or Villa Romana for Italian, Tu Taco for tacos, Fullbelly BBQ or Little Pigs BBQ for barbecue, and Thai-Lao Restaurant or Masala Bistro for something different.",
      ]},
      {h: "Where should I eat in each part of Myrtle Beach?", p: [
        "<strong>Myrtle Beach is spread out, so it helps to pick restaurants near where you're staying.</strong> Here's a quick map of the main areas:",
        "<strong>Oceanfront and the Boardwalk:</strong> beach bars and grills like Ocean Annie's, 8th Avenue Tiki Bar, Bummz Beach Cafe and Moe Moon's, all close to the sand.",
        "<strong>Broadway at the Beach:</strong> lots of places to eat around the lake, plus shows and shops. See our <a href=\"../broadway-at-the-beach-restaurants/\">Broadway at the Beach restaurants</a> guide.",
        "<strong>Market Common:</strong> a walkable shopping district near the south end, with King Street Grille, Tidal Creek Brewhouse, Travinia Italian Kitchen and Tupelo Honey. See our <a href=\"../market-common-restaurants/\">Market Common guide</a>.",
        "<strong>Grande Dunes and North Kings Highway:</strong> the dressier side of town, home to Thoroughbreds and Aspen Grille. See our <a href=\"../grande-dunes-restaurants/\">Grande Dunes guide</a>.",
        "<strong>Carolina Forest:</strong> inland neighborhoods west of the waterway, with family spots like The Sneaky Beagle.",
      ]},
      {h: "What food is Myrtle Beach known for?", p: [
        "<strong>Seafood, especially Calabash-style fried shrimp and fish, and big Southern breakfasts.</strong> Calabash seafood is lightly battered and fried, and you'll find it at buffets like The Original Benjamin's Calabash Buffet and Captain George's Seafood Restaurant. For oysters, try Bimini's Oyster Bar or Clearwater Oyster Bar & Grill. More in our <a href=\"../seafood-restaurants-myrtle-beach/\">seafood guide</a>.",
        "Pancake houses are a Myrtle Beach tradition too. Donald's Pancake House, Pan American Pancake & Omelette House and Blueberry's Grill are local favorites. See all of them in our <a href=\"../breakfast-myrtle-beach/\">breakfast guide</a>.",
      ]},
      {h: "How do I find places to eat in Myrtle Beach, SC by what I want?", p: [
        "<strong>Start with the list that matches your meal.</strong>",
        "<strong>By food:</strong> <a href=\"../seafood-restaurants-myrtle-beach/\">seafood</a>, <a href=\"../steakhouses-myrtle-beach/\">steakhouses</a>, <a href=\"../italian-restaurants-myrtle-beach/\">Italian</a>, <a href=\"../mexican-restaurants-myrtle-beach/\">Mexican</a>, <a href=\"../pizza-myrtle-beach/\">pizza</a> and <a href=\"../buffets-myrtle-beach/\">buffets</a>.",
        "<strong>By occasion:</strong> <a href=\"../breakfast-myrtle-beach/\">breakfast</a>, <a href=\"../lunch-myrtle-beach/\">lunch</a>, <a href=\"../romantic-restaurants-myrtle-beach/\">date night</a>, <a href=\"../family-restaurants-myrtle-beach/\">family dinners</a>, <a href=\"../cheap-eats-myrtle-beach/\">cheap eats</a>, <a href=\"../waterfront-restaurants-myrtle-beach/\">dining on the water</a> and <a href=\"../live-music-myrtle-beach/\">live music</a>.",
      ]},
      {h: "When is the best time to eat out in Myrtle Beach?", p: [
        "<strong>Go early: eating before 5:30 PM in summer usually means little or no wait.</strong> June through August is the busiest stretch, and popular spots like Sea Captain's House and the seafood buffets fill up fast at peak dinner time.",
        "From November through February, many restaurants keep shorter hours and a few close a day or two a week. Always check hours before you drive over.",
      ]},
    ],
    tips: [
      "Traffic on Kings Highway and Ocean Boulevard gets heavy on summer evenings. Pick dinner near your hotel or leave extra time.",
      "Many oceanfront bars are casual: flip-flops and beach cover-ups are fine at lunch.",
      "Seafood buffets are a big Myrtle Beach thing. Go hungry, and go early to skip the line.",
      "Some restaurants take call-ahead seating instead of reservations. It's worth a call.",
      "Bringing kids? See our family restaurants guide for spots with kids' menus and room to spread out.",
    ],
    faq: [
      ["What is the most famous restaurant in Myrtle Beach?", "Sea Captain's House is one of the best-known local restaurants. It's an oceanfront seafood spot that has been in Myrtle Beach for decades, with views right over the beach."],
      ["Where can I eat on the water in Myrtle Beach?", "For ocean views, try Sea Captain's House, Pier 14 Restaurant, RipTydz Oceanfront Grille or Ocean Annie's. For the Intracoastal Waterway, try Boathouse Waterway Bar & Grill."],
      ["What are good cheap eats in Myrtle Beach?", "Tu Taco, Fullbelly BBQ, Little Pigs BBQ, Blueberry's Grill and Donald's Pancake House are local favorites that won't break the budget."],
      ["What's a good date-night restaurant in Myrtle Beach?", "Thoroughbreds and Aspen Grille are two of the dressier choices. Toscana Italian Kitchen, Hook and Barrel and Villa Romana are good picks too."],
    ],
    match: p => MB_AREAS.includes(p.area),
    stay: ["Myrtle Beach"],
  },
  {
    slug: "surfside-beach-restaurants",
    title: "Surfside Beach Restaurants: Local Spots, No Chains",
    h1: "Surfside Beach restaurants",
    desc: "Local (non-chain) restaurants in Surfside Beach, SC, the family beach south of Myrtle Beach. Prices, vibes and directions.",
    intro: "Surfside Beach is known as \"The Family Beach,\" and its restaurants match: casual, friendly and close to the sand. Here is every independent restaurant in Surfside Beach on our map.",
    guide: [
      {h: "What are restaurants like in Surfside Beach?", p: [
        "<strong>They're casual, family-friendly and easy on the budget, and most are fine to walk into straight from the beach.</strong> Surfside Beach is a small town just south of Myrtle Beach, with Garden City on its other side. It's mostly beach homes, rentals and low-rise hotels, without a big amusement strip, which is how it earned the nickname The Family Beach.",
        "The restaurants fit that feel. Think pancake houses, diners, burger joints, pizza and seafood, at prices that work for a family on vacation. Most places are casual enough to walk in straight from the beach.",
        "The Surfside Beach Pier is the center of the beachfront, and most of the restaurants are a short drive away along Highway 17 and the roads that lead down to the ocean.",
      ]},
      {h: "Where should I eat in Surfside Beach?", p: [
        "<strong>Go to Surf Diner or Golden Egg Pancake House for breakfast, Crabby Mike's for seafood, and River City Cafe or Pizza Hyena for a casual meal.</strong>",
        "<strong>Breakfast</strong> is a big deal here. Surf Diner, Golden Egg Pancake House, Johnny D's Waffles and Wooden Spoon are all local morning spots, and Wooden Spoon serves Southern cooking too.",
        "<strong>Seafood:</strong> Crabby Mike's Calabash Seafood (closed until February 2027) is a big buffet with Calabash-style fried seafood, Pirate's Table is another seafood buffet, and Bubba's Fish Shack is a casual place for fried fish.",
        "<strong>Casual eats:</strong> River City Cafe for burgers, Pizza Hyena for pizza, and Neal & Pam's Bar and Grill for a drink and bar food. Pizza Hyena and Neal & Pam's are marked dog-friendly on our map. Hamburger Joe's in Surfside closed for good in November 2026, but the original in North Myrtle Beach is still open. End the night with a cone at Painter's Homemade Ice Cream.",
      ]},
      {h: "How far is Surfside Beach from Myrtle Beach?", p: [
        "<strong>Surfside is about 15 to 20 minutes south of downtown Myrtle Beach, and only a few minutes from Garden City and the MarshWalk.</strong> Staying here puts you close to both ends of the action.",
        "Summer weekends are busy, but waits are usually shorter than on the Myrtle Beach strip. Breakfast spots have the longest lines, mostly between 8:30 and 10 AM.",
        "In winter, a few places shorten their hours or close one day a week. It's a quiet, easy time to visit if you don't mind cooler beach days.",
      ]},
    ],
    tips: [
      "Eat breakfast early. The pancake houses fill up fast on summer mornings.",
      "Calabash-style means lightly breaded, fried seafood. It's a classic on this part of the coast.",
      "Several spots welcome dogs on their patios. Look for the dog-friendly tag below and call to check the rules.",
      "Beach parking near the pier fills up early in summer, and some of it is paid. Check the signs before you leave the car.",
      "Garden City and the MarshWalk are a short drive south if you want dinner on the water.",
    ],
    faq: [
      ["Why is Surfside Beach called The Family Beach?", "It's a small, quiet town with mostly homes, rentals and low-rise hotels, and its restaurants and shops lean casual and kid-friendly."],
      ["Where can I get breakfast in Surfside Beach?", "Surf Diner, Golden Egg Pancake House, Johnny D's Waffles and Wooden Spoon are local breakfast spots. Go before 8:30 AM on summer weekends to skip the longest waits."],
      ["How far is Surfside Beach from Myrtle Beach?", "About 15 to 20 minutes by car from downtown Myrtle Beach, depending on traffic. The Murrells Inlet MarshWalk is about 10 to 15 minutes south."],
    ],
    match: p => p.area === "Surfside Beach",
    stay: ["Surfside Beach"],
  },
  {
    slug: "romantic-restaurants-myrtle-beach",
    title: "Romantic Restaurants in Myrtle Beach: Local Date Night Spots",
    h1: "Romantic date night restaurants on the Grand Strand",
    desc: "Local (no chains) romantic restaurants for date night or an anniversary in Myrtle Beach, Murrells Inlet, Pawleys Island and North Myrtle Beach.",
    intro: "Planning an anniversary, a proposal or just a night out without the kids? These are the local spots on our map that we've marked as good for date night: quieter rooms, water views, good wine lists and food worth dressing up for. Most of them take reservations, and the best tables go first on summer weekends.",
    guide: [
      {h: "What's the best romantic restaurant in Myrtle Beach for my kind of night?", p: [
        "<strong>Pick Sea Captain's House or Gulfstream Cafe for a sunset water view, Aspen Grille or Thoroughbreds for a dressy dinner, and Toscana or Villa Romana for Italian.</strong>",
        "<strong>A water view at sunset.</strong> Sea Captain's House sits right on the ocean in Myrtle Beach. Gulfstream Cafe in Garden City looks out over the inlet. Wicked Tuna, Wahoo's Fish House and Hot Fish Club are all in Murrells Inlet, and Clark's Seafood and Chophouse is on the water in Little River. Joe's Bar & Grill in North Myrtle Beach is another water-view pick.",
        "<strong>A dressy, special-occasion dinner.</strong> Aspen Grille, Thoroughbreds, SeaBlue Restaurant and Wine Bar and 21 Main Prime Steakhouse are the most upscale spots on this list, with prices to match. Flamingo Grill and Hook and Barrel are good for steak and seafood in a nice room.",
        "<strong>Italian.</strong> Toscana Italian Kitchen and Bar, Villa Romana, Travinia Italian Kitchen, Villa Tuscanna, Benny's Trattoria and Angelo's Steak & Pasta all made our date-night list.",
        "<strong>Something a little different.</strong> Rioz Brazilian Steakhouse carves meat at your table. Co Sushi is fun for a more relaxed date, and Bistro90 is another good North Myrtle Beach choice.",
      ]},
      {h: "How do I plan a special date night in Myrtle Beach?", p: [
        "<strong>Reserve early, especially for summer weekends and around Valentine's Day, and tell the restaurant if it's a birthday, anniversary or proposal.</strong> If a place doesn't take reservations, go early.",
        "Many restaurants will try to give you a better table for a birthday, anniversary or proposal.",
        "Dress on the Grand Strand is relaxed. Even at the nicer spots, resort casual is fine: a collared shirt or a sundress. Save the flip-flops for the beach bars.",
        "Plan a walk after dinner. The Murrells Inlet MarshWalk, the Myrtle Beach Boardwalk, Barefoot Landing and the Market Common all make an easy, pretty stroll.",
      ]},
    ],
    tips: [
      "Book ahead for Friday and Saturday nights from Memorial Day through Labor Day. Off-season weeknights are much easier.",
      "Ask for a window or patio table when you book if you want a water view. Those go first.",
      "Check sunset time before you go. Inlet and marsh views are at their best in the half hour before dark.",
      "Several of these are on the Murrells Inlet MarshWalk, where you can walk the boardwalk after dinner.",
      "Mention a birthday or anniversary when you reserve. It can make a difference in where you're seated.",
    ],
    faq: [
      ["What's the most romantic restaurant in Myrtle Beach?", "It depends on the night you want. For a sunset view, try Sea Captain's House on the ocean or Gulfstream Cafe on the inlet. For a dressy dinner, Aspen Grille or Thoroughbreds. For Italian, Toscana or Villa Romana."],
      ["Do I need a reservation for date night in Myrtle Beach?", "For Friday and Saturday nights in summer, yes, if the restaurant takes them. Off-season weeknights are much easier, and you can often walk in."],
      ["What should I wear to a nice dinner in Myrtle Beach?", "Resort casual works almost everywhere: nice shorts or slacks with a collared shirt, or a sundress. A few upscale spots lean dressier, so call ahead if you're unsure."],
    ],
    match: p => p.tags.includes("date"),
    stay: ["Myrtle Beach", "Murrells Inlet", "Pawleys Island"],
  },
  {
    slug: "restaurants-open-late-myrtle-beach",
    title: "Restaurants Open Late in Myrtle Beach: Late-Night Food Near Me",
    h1: "Restaurants open late on the Grand Strand",
    desc: "Late-night food in Myrtle Beach, North Myrtle Beach, Murrells Inlet, Surfside and Garden City: local restaurants, pubs and grills open until 11 PM or later, with hours.",
    intro: "Finding food after 9 PM at the beach can be harder than it should be. These are the local restaurants and pubs on our map with posted hours running to 11 PM or later on at least one night. Closing times change by day and by season, so check the hours shown on each listing and call if it's close to closing.",
    guide: [
      {h: "What restaurants are open late in Myrtle Beach?", p: [
        "<strong>Your best late options are the pubs and grills that stay open until midnight or 2 AM, plus a few pizza shops and seafood spots open until 11 PM.</strong> The hours below come from each listing's posted hours.",
        "<strong>Myrtle Beach.</strong> Doyle's Pub and Grub, The Old Bull and Bush Pub and Eatery and Harry the Hats are open past midnight. Calli Baker's Firehouse & Grill is open until 11 PM every night, and River Oaks Pizzeria and Genova's Pizza & Pasta stay open until 11 PM on Friday and Saturday.",
        "<strong>North Myrtle Beach.</strong> Molly Darcy's Irish Pub & Restaurant, International Cafe and Clubhouse Food and Spirits are listed until 2 AM. Daniello's Pizzeria & Pub is open until 11 PM.",
        "<strong>Murrells Inlet, Surfside and Garden City.</strong> Inlet Sports Bar & Grill is listed until 2 AM, and Creek Ratz and Dead Dog Saloon on the MarshWalk stay open until 11 PM on Fridays and Saturdays. In Surfside Beach, Neal & Pam's Bar and Grill and Sundown Sports Pub are open until midnight.",
      ]},
      {h: "Is the kitchen open as late as the bar?", p: [
        "<strong>Not always. A bar can pour until 2 AM while the kitchen closes earlier.</strong> If you want a full meal after 10 PM, call and ask what's still on the menu.",
        "Hours are also shorter in the off-season, and many places close earlier on Sunday through Thursday than on weekends.",
      ]},
      {h: "Where can I get dessert late at night?", p: [
        "<strong>Mad Myrtle's Ice Creamery in Myrtle Beach is listed until 11 PM every night, and Scoop's Ice Cream is listed until 1 AM.</strong> In North Myrtle Beach, Original Painter's Homemade Ice Cream is listed until 11 PM, and Sugar Life Ice Cream and Candy stays open until 10 PM most nights (11 PM on Saturday). See our <a href=\"../ice-cream-myrtle-beach/\">ice cream guide</a> for more.",
      ]},
    ],
    tips: [
      "Look at the hours on the listing for the day you're going. Friday and Saturday closing times are often later than the rest of the week.",
      "Call if you arrive within an hour of closing. Some kitchens stop taking orders before the posted closing time.",
      "Want a full meal late? Pizza shops, pubs and grills on this list are the most reliable bets.",
    ],
    faq: [
      ["What is open late in Myrtle Beach?", "Pubs and grills such as Doyle's Pub and Grub, The Old Bull and Bush and Harry the Hats are listed past midnight, and Calli Baker's Firehouse & Grill is open until 11 PM nightly."],
      ["What restaurants are open late in North Myrtle Beach?", "Molly Darcy's Irish Pub & Restaurant, International Cafe and Clubhouse Food and Spirits are listed until 2 AM. Daniello's Pizzeria & Pub is open until 11 PM."],
      ["Is there late-night food in Murrells Inlet?", "Inlet Sports Bar & Grill is listed until 2 AM. On the MarshWalk, Creek Ratz and Dead Dog Saloon stay open until 11 PM on Friday and Saturday."],
    ],
    match: p => !!p.h && /-(23|0[0-4]):/.test(p.h) && !/^(Bar|Beach bar|Tiki bar|Daiquiri bar|Shag dancing bar|Biker bar)$/.test(p.c),
    stay: ["Myrtle Beach", "North Myrtle Beach", "Surfside Beach"],
  },
  {
    slug: "bbq-myrtle-beach",
    title: "Best BBQ & Brisket in Myrtle Beach and the Grand Strand",
    h1: "Local BBQ and brisket on the Grand Strand",
    desc: "Local BBQ and brisket in Myrtle Beach, North Myrtle Beach, Surfside Beach, Conway and Murrells Inlet: smokehouses, pit BBQ and an all-you-can-eat BBQ buffet, with hours.",
    intro: "Craving brisket, pulled pork or a plate of ribs? These are the local BBQ spots on our map, from a smokehouse that sells out to an all-you-can-eat BBQ buffet in Conway. Hours are posted on each listing, and some places close early when the food runs out, so call ahead.",
    guide: [
      {h: "Where can I get brisket in Myrtle Beach?", p: [
        "<strong>Brisket in North Myrtle Beach is the brisket specialist on our map.</strong> It's at 1501 Highway 17 South, was featured on Diners, Drive-Ins and Dives, and closes early when the brisket sells out, so go early and call ahead.",
        "For brisket and other smoked meats in Myrtle Beach, try Simply Southern Smokehouse. It keeps shorter hours (open Tuesday through Saturday, closed Sunday and Monday), so check before you go.",
      ]},
      {h: "What's the best BBQ in Myrtle Beach and the Grand Strand?", p: [
        "<strong>For pit-style Southern BBQ, check Big D's BBQ Trough in Conway, Little Pigs BBQ in Myrtle Beach and Bar-B-Que House in Surfside Beach or North Myrtle Beach.</strong>",
        "<strong>All-you-can-eat BBQ.</strong> Big D's BBQ Trough in Conway runs a buffet. A local told us it's under $15 at lunch and under $20 at dinner, with BBQ chicken and pork, a drink and homemade desserts.",
        "<strong>Lunch special.</strong> A local told us Little Pigs BBQ in Surfside has a pork or chicken sandwich with two sides and a drink for $14.",
        "<strong>Ribs and wings.</strong> Damon's Restaurant in Myrtle Beach is the ribs pick, and CW's Wings and Ribs is in Conway.",
      ]},
      {h: "Where can I find BBQ near Conway, Aynor or Socastee?", p: [
        "<strong>Big D's BBQ Trough and CW's Wings and Ribs are in Conway, Radd Dew's Bar-B-Que Pit is in Aynor, and True BBQ is in Socastee.</strong> Radd Dew's is open Friday and Saturday evenings and Sunday lunch. True BBQ is open Thursday to Saturday only.",
      ]},
    ],
    tips: [
      "Go early for brisket. The best smokehouses sell out and close when the meat is gone.",
      "Check the days: several BBQ spots on this list are closed on Sunday or Monday, and a few are only open a few days a week.",
      "Lunch is usually the cheapest time. Lunch specials and buffets cost less than dinner plates.",
      "Call ahead for large groups. Smokehouses make a set amount each day.",
    ],
    faq: [
      ["Where can I get brisket in Myrtle Beach?", "Brisket in North Myrtle Beach (1501 Highway 17 South) was featured on Diners, Drive-Ins and Dives and sells out some days. Simply Southern Smokehouse in Myrtle Beach is another smoked meat option."],
      ["Is there an all-you-can-eat BBQ buffet near Myrtle Beach?", "Yes. Big D's BBQ Trough in Conway has an all-you-can-eat BBQ buffet. A local told us it's under $15 at lunch and under $20 at dinner."],
      ["Where is good BBQ in Conway, SC?", "Big D's BBQ Trough and CW's Wings and Ribs are both in Conway. Radd Dew's Bar-B-Que Pit is in nearby Aynor."],
    ],
    match: p => [60, 83, 89, 117, 125, 354, 399, 448, 537, 601, 622, 668].includes(p.id),
    stay: ["Myrtle Beach", "North Myrtle Beach", "Surfside Beach"],
  },
  {
    slug: "ice-cream-myrtle-beach",
    title: "Best Ice Cream in Myrtle Beach & the Grand Strand | Painter's & More",
    h1: "Local ice cream shops on the Grand Strand",
    desc: "Local ice cream in Myrtle Beach, North Myrtle Beach, Surfside Beach, Garden City and Conway, including Painter's Homemade Ice Cream, with hours and which shops are open year-round.",
    intro: "Ice cream is a beach tradition, and the Grand Strand has plenty of local shops, from the Painter's Homemade Ice Cream locations to creameries and milkshake bars. Many shops cut their hours or close for the winter, so check the hours on each listing before you go.",
    guide: [
      {h: "Where is Painter's Homemade Ice Cream in Myrtle Beach?", p: [
        "<strong>There are three Painter's locations on our map: Surfside Beach, Garden City and North Myrtle Beach.</strong> Original Painter's Homemade Ice Cream in North Myrtle Beach is listed daily from noon to 11 PM. The Surfside Beach shop is listed from noon to 9 PM Sunday through Thursday and 9:30 PM on Friday and Saturday. Hours can change in the off-season, so call before you drive over.",
      ]},
      {h: "What are the best ice cream shops in Myrtle Beach?", p: [
        "<strong>Mad Myrtle's Ice Creamery, The Crazy Mason, Ocean Bay Creamery and The Pineapple Hut are local favorites to check in Myrtle Beach.</strong> Mad Myrtle's is listed until 11 PM nightly, Scoop's Ice Cream until 1 AM, and The Pineapple Hut serves soft serve.",
        "<strong>North Myrtle Beach.</strong> The Crafty Cow, Sweet Molly's Creamery, Mermaid's Dream Ice Cream, Sugar Life Ice Cream and Candy, Melt and The Crazy Mason Milkshake Bar are all local.",
        "<strong>Surfside, Garden City and Conway.</strong> Meyer's Ice Cream Parlor and Sweet & Hit Ice Cream are in Surfside Beach. Stella's Ice Cream, Froyoz and Sweet Adventures are in Garden City, and Stella's Homemade Ice Cream is in Conway.",
      ]},
      {h: "Which ice cream shops are open in winter?", p: [
        "<strong>Many beach ice cream shops close or cut hours from late fall until March.</strong> Dairy Hut in North Myrtle Beach is a seasonal stand that closes for the winter. Sweet Adventures in Garden City is only listed Friday through Sunday. For year-round hours, shops such as Mad Myrtle's, Melt and Sugar Life list hours every day.",
      ]},
    ],
    tips: [
      "Check the hours for the day you're going. Off-season hours are shorter than summer hours, and some shops close on weekdays.",
      "Evenings in summer mean lines. Go right at opening or after dinner to avoid the longest waits.",
      "Want more than a cone? Several spots here also serve milkshakes, candy or desserts.",
    ],
    faq: [
      ["Where is Painter's Ice Cream in Myrtle Beach?", "Painter's has locations in Surfside Beach, Garden City and North Myrtle Beach. Original Painter's Homemade Ice Cream in North Myrtle Beach is listed daily from noon to 11 PM."],
      ["Is there ice cream open late in Myrtle Beach?", "Mad Myrtle's Ice Creamery is listed until 11 PM every night, and Scoop's Ice Cream is listed until 1 AM."],
      ["Are Myrtle Beach ice cream shops open in winter?", "Some are. Many shops cut hours or close until spring. Check each listing's hours and call ahead."],
    ],
    match: p => /ice cream|creamery|frozen/i.test(p.c + " " + p.n) || [569, 586, 611].includes(p.id),
    stay: ["Myrtle Beach", "North Myrtle Beach", "Surfside Beach"],
  },
  {
    slug: "pizza-myrtle-beach",
    title: "Best Local Pizza in Myrtle Beach & the Grand Strand",
    h1: "Local pizza places on the Grand Strand",
    desc: "Local pizza in Myrtle Beach, North Myrtle Beach, Surfside Beach, Garden City, Murrells Inlet, Pawleys Island and Conway. Independent pizzerias, sorted by town.",
    intro: "Pizza is the easy answer after a long beach day, and the Grand Strand has a local pizzeria in almost every town. These are the pizza places in Myrtle Beach and the towns around it, from quick slice shops to sit-down Italian spots with a pizza oven. Spots we've checked by hand are listed first, and the map shows what's open right now.",
    guide: [
      {h: "Where can I get local pizza near me on the Grand Strand?", p: [
        "<strong>Every town on the Grand Strand has at least one local pizza place, so start with the one closest to where you're staying.</strong> Summer traffic on Kings Highway and Highway 17 can turn a short pizza run into a long one.",
        "<strong>Myrtle Beach.</strong> Scottos Pizzeria, Marco Polo Pizzeria, Nellies Pizza, River Oaks Pizzeria, Pizza de Roma, Amici Pizza and Genova's Pizza & Pasta are all local pizza shops. Hot Tomato and Ducati's Pizza Trattoria are sit-down Italian spots that also do pizza.",
        "<strong>North Myrtle Beach.</strong> Daniello's Pizzeria & Pub, North Beach Pizza Co., Georgio's Famous Pizza, The Main Slice, Basil's Pizza and Crave Italian Oven & Bar. Papa's Pizza is just up the road in Little River.",
        "<strong>Surfside Beach and Garden City.</strong> Pizza Hyena and Casa Calamari are in Surfside Beach. Francesco's Pizza Kitchen, Aromas, Milardo's Pizzeria and Franco's Pizza are in Garden City.",
        "<strong>Murrells Inlet and Pawleys Island.</strong> Danny's Pizza and a second Francesco's Pizza Kitchen are in Murrells Inlet. DeRoMa's Pizzeria, Rosie's Pizzeria and South End Bistro are in Pawleys Island.",
        "<strong>The Market Common and Conway.</strong> Mama Mia Pizzeria and Ultimate California Pizza are at the Market Common. Anto's Pizza Romana and Chantis are in Conway.",
      ]},
      {h: "Which pizza place is best for my group?", p: [
        "<strong>For kids and big groups, pick a casual pizzeria and order whole pies. For a nicer night out, pick a sit-down Italian spot that also makes pizza.</strong>",
        "<strong>With kids.</strong> Almost every pizzeria on this list is marked family-friendly on our map, and most show one dollar sign, which makes pizza one of the cheapest ways to feed a group at the beach.",
        "<strong>With a dog.</strong> Pizza Hyena in Surfside Beach is marked dog-friendly on our map. Call ahead to ask about patio seating.",
        "<strong>A nicer dinner.</strong> Crave Italian Oven & Bar, Hot Tomato, Ducati's Pizza Trattoria and Casa Calamari are sit-down restaurants where part of the table can order pasta. Bovine's Wood Fired Specialties on the Murrells Inlet MarshWalk is the upscale pick, with a water view.",
      ]},
      {h: "When is the best time to order pizza in Myrtle Beach?", p: [
        "<strong>Order before 5:30 PM or after 8 PM in summer to skip the longest waits.</strong> Friday and Saturday evenings are the busiest, and rainy days are busy all day because everyone has the same idea.",
        "Many local shops close earlier in the off-season, and some close one day a week. Use the open-now filter on the map or call before you drive over.",
      ]},
    ],
    tips: [
      "Call your order in before you leave the beach. Picking it up on the way back to the condo beats waiting in a full lobby.",
      "Want delivery? Ask if the shop delivers to your rental or resort before you count on it.",
      "Whole pies usually cost less per person than slices or individual plates, which helps with a big group.",
      "Check hours in the off-season. Smaller shops sometimes close early or take a day off each week.",
      "Staying a full week? Try a different local shop each time instead of the national chains. That's half the fun.",
    ],
    faq: [
      ["Where can I get good local pizza in Myrtle Beach?", "Local pizza shops in Myrtle Beach include Scottos Pizzeria, Marco Polo Pizzeria, Nellies Pizza, River Oaks Pizzeria, Pizza de Roma and Amici Pizza. For a sit-down meal with pizza on the menu, try Hot Tomato or Ducati's Pizza Trattoria."],
      ["Is there local pizza in North Myrtle Beach?", "Yes. Daniello's Pizzeria & Pub, North Beach Pizza Co., Georgio's Famous Pizza, The Main Slice, Basil's Pizza and Crave Italian Oven & Bar are all in North Myrtle Beach."],
      ["Where can I get pizza in Surfside Beach or Garden City?", "In Surfside Beach, try Pizza Hyena or Casa Calamari. In Garden City, try Francesco's Pizza Kitchen, Aromas, Milardo's Pizzeria or Franco's Pizza."],
    ],
    match: p => /pizza/i.test(p.c),
    stay: ["Myrtle Beach", "North Myrtle Beach", "Surfside Beach"],
  },
  {
    slug: "live-music-myrtle-beach",
    title: "Live Music in Myrtle Beach: Local Bars & Restaurants With Bands",
    h1: "Live music bars and restaurants on the Grand Strand",
    desc: "Local bars and restaurants with live music in Myrtle Beach, North Myrtle Beach, Murrells Inlet, Garden City and Pawleys Island: beach bars, the MarshWalk, Irish pubs and shag clubs.",
    intro: "You don't need a concert ticket to hear live music on the Grand Strand. These are the local bars and restaurants on our map that we've marked for live music, from oceanfront tiki bars to the Murrells Inlet MarshWalk. Bands and nights change with the season, so check the spot's own page or call before you go.",
    guide: [
      {h: "Where can I hear live music in Myrtle Beach tonight?", p: [
        "<strong>Head to an oceanfront beach bar in Myrtle Beach, the MarshWalk in Murrells Inlet, or North Myrtle Beach.</strong> Those three areas have the most live music spots on our map.",
        "<strong>Oceanfront beach bars.</strong> Ocean Annie's, RipTydz Oceanfront Grille & Rooftop Bar, 8th Avenue Tiki Bar & Grill and Bummz Beach Cafe & Bar are all on the ocean in Myrtle Beach. Snooky's Oceanfront is the oceanfront pick in North Myrtle Beach.",
        "<strong>Murrells Inlet and the MarshWalk.</strong> Dead Dog Saloon, Creek Ratz and Wahoo's Fish House are on the MarshWalk, where you can walk from one band to the next. Hot Fish Club, Outriggers Bar & Grill, On the Half Shell, O'Keefe's Irish Pub, Fire To Table and Suck Bang Blow are nearby in Murrells Inlet.",
        "<strong>North Myrtle Beach.</strong> O D Lounge is a shag dancing bar, and OD Arcade & Lounge is another music spot. Big Chill Island House, LuLu's North Myrtle Beach, Dick's Last Resort and Molly Darcy's Irish Pub & Restaurant are all on the water.",
        "<strong>Around Myrtle Beach.</strong> The Bowery is a country music bar. Dueling Pianos, Finn McCool's, Jake's Dive Bar, 44 & King, Señor Frogs and Boathouse Waterway Bar & Grill are also marked for live music.",
        "<strong>South end.</strong> Wild Horse Saloon and Fork'n Links are in Garden City, Neal & Pam's Bar and Grill is in Surfside Beach, and Pawleys Island Tavern is in Pawleys Island.",
      ]},
      {h: "Which live music spot fits my night?", p: [
        "<strong>Pick a waterfront restaurant for dinner with music, a beach bar for an afternoon, and a pub or dance bar for a late night.</strong>",
        "<strong>Dinner with music.</strong> Wahoo's Fish House and Hot Fish Club are also on our date-night list. Villa Romana is an Italian restaurant marked for music. LuLu's, Creek Ratz, Outriggers and Fire To Table are marked family-friendly.",
        "<strong>An afternoon by the water.</strong> The oceanfront bars and the MarshWalk are good for a daytime drink with a view.",
        "<strong>With a dog.</strong> Snooky's Oceanfront, Boathouse Waterway Bar & Grill and Neal & Pam's Bar and Grill are marked dog-friendly on our map. Call ahead to confirm.",
      ]},
      {h: "When is live music season in Myrtle Beach?", p: [
        "<strong>Summer has the most live music, with outdoor stages busiest from Memorial Day through Labor Day.</strong> Many places keep music going on weekends the rest of the year.",
        "Outdoor shows depend on the weather, and schedules change often. Check the bar's Facebook page or website for who is playing and what time.",
      ]},
    ],
    tips: [
      "Check the venue's Facebook page the day you go. That's where most local bars post that week's bands.",
      "On the MarshWalk you can park once and walk between several spots with music.",
      "Go early for a table near the stage on summer weekends. Seats near the band fill first.",
      "Outdoor music can be cancelled for rain or wind. Have an indoor backup.",
      "Bringing kids? Go for dinner-hour music at a family-friendly restaurant, and ask about age rules for later at night.",
    ],
    faq: [
      ["Where is the best place for live music in Myrtle Beach?", "For music on the ocean, try Ocean Annie's, RipTydz or 8th Avenue Tiki Bar & Grill in Myrtle Beach. For several spots within a short walk, go to the Murrells Inlet MarshWalk, where Dead Dog Saloon, Creek Ratz and Wahoo's Fish House all have music."],
      ["Where can I go shag dancing in North Myrtle Beach?", "O D Lounge in North Myrtle Beach is a shag dancing bar."],
      ["Are there family-friendly restaurants with live music near Myrtle Beach?", "Yes. LuLu's North Myrtle Beach, Creek Ratz, Outriggers Bar & Grill and Fire To Table are marked both family-friendly and live music on our map. Go at dinner time and check the schedule first."],
    ],
    match: p => p.tags.includes("music"),
    stay: ["Myrtle Beach", "North Myrtle Beach", "Murrells Inlet"],
  },
  {
    slug: "mexican-restaurants-myrtle-beach",
    title: "Mexican Restaurants in Myrtle Beach & the Grand Strand",
    h1: "Mexican restaurants on the Grand Strand",
    desc: "Mexican restaurants and taquerias in Myrtle Beach, North Myrtle Beach, Conway, Surfside Beach, Murrells Inlet and nearby, listed by town.",
    intro: "Tacos and a basket of chips are a nice break from fried seafood, and they're easy on a vacation budget. These are the Mexican restaurants and taquerias on our map, from Little River down to Georgetown. Spots we've checked by hand are listed first, and the map shows what's open right now.",
    guide: [
      {h: "Where can I find Mexican food near me on the Grand Strand?", p: [
        "<strong>There's a Mexican restaurant in nearly every town here, so start with the one closest to you.</strong>",
        "<strong>Myrtle Beach.</strong> Tu Taco, Taqueria Guanajuato, Mexico Lindo, Margaritas Mexican Restaurant and El Cerro Mexican Bar & Grill. Señor Frogs is a Mexican party bar with live music.",
        "<strong>North Myrtle Beach and Little River.</strong> Craft Taco, La Promesa Taqueria Y Pupuseria and El Cerro Mexican Bar & Grill are in North Myrtle Beach. Casa Villa Mexican Restaurant is in Little River.",
        "<strong>Conway.</strong> Bonfire Taqueria, El Patio, Margaritas Mexican Restaurant and El Cerro Mexican Bar and Grill.",
        "<strong>South end.</strong> Los Cabos is in Surfside Beach, El Cerro Grande is in Garden City, LUNA Mexican Bar & Grill is in Murrells Inlet, and Taqueria Las Comadres Express and El Cerro are in Socastee. There's also an El Cerro Grande in Carolina Forest and one in Georgetown.",
      ]},
      {h: "Which Mexican restaurant should I pick?", p: [
        "<strong>Pick a taqueria for a quick, cheap meal, a sit-down restaurant for a group, and LUNA for a date night.</strong>",
        "<strong>Quick tacos.</strong> Tu Taco, Taqueria Guanajuato, La Promesa Taqueria Y Pupuseria, Bonfire Taqueria and Taqueria Las Comadres Express are the taco-shop style places on our list.",
        "<strong>With kids or a group.</strong> Margaritas Mexican Restaurant and Mexico Lindo in Myrtle Beach are marked family-friendly on our map.",
        "<strong>Date night.</strong> LUNA Mexican Bar & Grill in Murrells Inlet is the one Mexican spot on our date-night list.",
        "<strong>On a budget.</strong> Nearly every place here shows one dollar sign, the lowest price level on our map.",
      ]},
      {h: "When are Mexican restaurants in Myrtle Beach busiest?", p: [
        "<strong>Friday and Saturday evenings are the busiest, along with Cinco de Mayo.</strong> Lunch is usually the easiest time to walk right in.",
        "Hours can change in the off-season. Use the open-now filter on the map or call before you drive over.",
      ]},
    ],
    tips: [
      "Go at lunch for the shortest wait.",
      "Have a big group? Call ahead so the restaurant can push tables together.",
      "Taquerias are a good takeout pick for the beach or the condo.",
      "Several restaurants share the El Cerro name. Check the address on the listing so you drive to the right one.",
      "Check hours before you go in winter. Some spots close earlier in the off-season.",
    ],
    faq: [
      ["Where can I get good Mexican food in Myrtle Beach?", "In Myrtle Beach, try Tu Taco or Taqueria Guanajuato for tacos, or Mexico Lindo, Margaritas Mexican Restaurant or El Cerro Mexican Bar & Grill for a sit-down meal."],
      ["Are there Mexican restaurants in North Myrtle Beach?", "Yes. Craft Taco, La Promesa Taqueria Y Pupuseria and El Cerro Mexican Bar & Grill are all in North Myrtle Beach, and Casa Villa is nearby in Little River."],
      ["Is there a Mexican restaurant for date night near Myrtle Beach?", "LUNA Mexican Bar & Grill in Murrells Inlet is on our date-night list."],
    ],
    match: p => /mexican/i.test(p.c),
    stay: ["Myrtle Beach", "North Myrtle Beach", "Conway"],
  },
  {
    slug: "italian-restaurants-myrtle-beach",
    title: "Local Italian Restaurants in Myrtle Beach & the Grand Strand",
    h1: "Local Italian restaurants on the Grand Strand",
    desc: "Independent Italian restaurants in Myrtle Beach, North Myrtle Beach, Murrells Inlet and nearby, from family red-sauce spots to date night. No chains.",
    intro: "When you've had your fill of fried seafood, a plate of pasta hits the spot. These are the independent Italian restaurants on our map, from casual family places with big portions to quieter rooms for a night out. Spots we've checked by hand are listed first.",
    guide: [
      {h: "What kind of Italian restaurants are on the Grand Strand?", p: [
        "<strong>You'll find two main kinds: relaxed family places with big portions, and quieter date-night rooms.</strong> The Grand Strand has more Italian restaurants than you might expect at a seafood beach, and a lot of the local places lean toward hearty, red-sauce cooking with big portions, the kind of meal that's welcome after a long day in the sun.",
        "<strong>Family places</strong> like Luigi's Trattoria, Angelo's Steak & Pasta and Crave Italian Oven & Bar are relaxed, kid-friendly and easy on a group budget. <strong>Date-night rooms</strong> like Toscana Italian Kitchen and Bar, Villa Romana, Travinia Italian Kitchen, Villa Tuscanna and Benny's Trattoria are quieter and better for a slow dinner with a glass of wine.",
      ]},
      {h: "How do I choose an Italian restaurant in Myrtle Beach?", p: [
        "<strong>Choose by location first, then price, then the kind of night you want.</strong>",
        "<strong>Start with location.</strong> The Italian spots are spread from North Myrtle Beach down to the Market Common, and summer traffic on Kings Highway can turn a short trip into a long one. Villa Tuscanna, Benny's Trattoria and Crave are in North Myrtle Beach, Travinia is at the Market Common, and the rest are in Myrtle Beach.",
        "<strong>Check the price level.</strong> Each listing below shows dollar signs. One or two means a casual meal, and three means a nicer night out.",
        "<strong>Think about the night you want.</strong> With kids or a big group, pick a family spot and order a few platters to share. For an anniversary, book one of the quieter rooms and ask for a corner table.",
      ]},
      {h: "When are Italian restaurants in Myrtle Beach busiest?", p: [
        "<strong>Summer evenings from about 6 to 8 PM are the busiest, especially on weekends.</strong> Many places take reservations, and an early or late dinner makes a big difference.",
        "In the off-season, some smaller spots close a day or two a week. Call or check online before you drive over.",
      ]},
    ],
    tips: [
      "Many local Italian places do a lot of takeout. Ordering ahead is a good way to skip the summer wait.",
      "Family-style platters can feed a whole group for less than ordering one plate each.",
      "Some smaller spots close one or two days a week, often Sunday or Monday, especially in the off-season. Check hours before you go.",
      "Ask about the specials. Local spots often have dishes that aren't on the printed menu.",
      "Big group? Call ahead so the restaurant can set up a table for you.",
    ],
    faq: [
      ["Where can I find good Italian food in Myrtle Beach?", "For a nicer night out, try Toscana Italian Kitchen and Bar or Villa Romana in Myrtle Beach, or Travinia Italian Kitchen at the Market Common. For a casual family meal, Luigi's Trattoria and Angelo's Steak & Pasta are good picks."],
      ["Are there Italian restaurants in North Myrtle Beach?", "Yes. Villa Tuscanna, Benny's Trattoria and Crave Italian Oven & Bar are all in North Myrtle Beach."],
      ["Is there a kid-friendly Italian restaurant in Myrtle Beach?", "Luigi's Trattoria, Angelo's Steak & Pasta and Crave Italian Oven & Bar are relaxed family spots where kids fit right in."],
    ],
    match: p => /italian/i.test(p.c),
    stay: ["Myrtle Beach", "North Myrtle Beach"],
  },
  {
    slug: "market-common-restaurants",
    title: "Market Common Restaurants, Myrtle Beach: Local Directory & Map",
    h1: "Market Common restaurants",
    desc: "Local restaurants at The Market Common in Myrtle Beach, the walkable shopping and dining district near the airport and Grand Park. No chains.",
    intro: "The Market Common is a walkable shopping and dining district in south Myrtle Beach, built on the former Myrtle Beach Air Force Base. It's a good pick when you want dinner, a stroll and some shopping in one stop, away from the busy oceanfront. Here are the local restaurants there on our map.",
    guide: [
      {h: "What is the Market Common like?", p: [
        "<strong>The Market Common is a walkable neighborhood and shopping district in south Myrtle Beach, built on the former Myrtle Beach Air Force Base.</strong> Its main streets have shops and restaurants on the ground floor and apartments above, so it feels more like a small downtown than a mall.",
        "It's only a few minutes from the airport and the beach, but it has a very different feel from the oceanfront: newer, quieter and easy to walk. Locals come here for dinner and a stroll, and families like it for Grand Park next door.",
      ]},
      {h: "Where should I eat at the Market Common?", p: [
        "<strong>Travinia Italian Kitchen and Co Sushi are good choices for date night, and King Street Grille and Tidal Creek Brewhouse work well for families and dogs.</strong> King Street Grille is a sports bar that works for families and has a dog-friendly patio. Tidal Creek Brewhouse is a local brewery and café that serves breakfast too, and dogs are welcome there as well.",
        "For something quick and light, Bowled serves poke and grain bowls.",
        "Many restaurants here have sidewalk or patio seating, which is the best way to eat at the Market Common on a spring or fall evening.",
      ]},
      {h: "Market Common restaurant directory: where to find food", p: [
        "<strong>This is a food directory of the Market Common spots on our map.</strong> It covers places to eat and drink, not the shops.",
        "<strong>Dinner and date night:</strong> Travinia Italian Kitchen, Co Sushi and ATMOSPHERA Restaurant (Eastern European).",
        "<strong>Sports bars and breweries:</strong> King Street Grille, Tidal Creek Brewhouse, Gordon Biersch Brewery, The Barrel and The Sportsman.",
        "<strong>Breakfast and cafes:</strong> Tupelo Honey, Tidal Creek Brewhouse, Crepe Creation Cafe and Bagel Factory.",
        "<strong>Casual food:</strong> Toffino's Italian Bakery Deli Pizzeria, Mama Mia Pizzeria, Fratelli's Pizza, Nacho Hippo, China King and El Dorado Restaurant &amp; Lounge.",
        "<strong>Treats:</strong> Sugar Twist for ice cream.",
      ]},
      {h: "How far is the Market Common from downtown Myrtle Beach?", p: [
        "<strong>The Market Common is about 10 to 15 minutes south of downtown Myrtle Beach and just a few minutes from Myrtle Beach International Airport.</strong> Surfside Beach is a short drive farther south.",
        "It's busiest on Friday and Saturday evenings and during events in the district and at Grand Park. Weeknights are relaxed, and you can often walk right in.",
        "It's a good pick on a rainy day or in the off-season, when the beachfront is quiet but the Market Common still has people out walking and eating.",
      ]},
    ],
    tips: [
      "Parking is free in the lots and garages around the district.",
      "Grand Park, right next door, has a lake with a walking path. It's an easy after-dinner walk.",
      "It's a short drive from Myrtle Beach International Airport, so it works well for a first or last meal of a trip.",
      "Ask for a patio table on spring and fall evenings. They're the nicest seats in the district.",
      "Bringing the dog? Look for the dog-friendly tag below, and call ahead to check the patio rules.",
    ],
    faq: [
      ["What is the Market Common in Myrtle Beach?", "It's a walkable shopping, dining and residential district in south Myrtle Beach, built on the former Myrtle Beach Air Force Base, next to Grand Park."],
      ["How far is the Market Common from the Myrtle Beach airport?", "Only a few minutes by car, which makes it an easy stop for a meal on the way in or out of town."],
      ["Is the Market Common good for families?", "Yes. It's easy to walk, parking is free, and Grand Park next door has a lake with a walking path. Several restaurants there have family-friendly menus."],
    ],
    match: p => p.area === "Market Common",
    stay: ["Myrtle Beach"],
  },
  {
    slug: "garden-city-restaurants",
    leadGuide: 1, // this guide section (direct answer) goes above the list
    title: "Garden City, SC Restaurants: Local Places to Eat Near the Pier",
    h1: "Garden City Beach restaurants",
    desc: "Where to eat in Garden City Beach, SC: local seafood, pizza, breakfast and ice cream near the pier and the inlet, with prices and directions. No chains.",
    intro: "Garden City Beach sits between Surfside Beach and Murrells Inlet, with the Garden City Pier at its center and the inlet on its back side. It's casual and laid back, with plenty of spots to grab a meal in flip-flops. Here is every local restaurant in Garden City on our map.",
    guide: [
      {h: "What is Garden City Beach like?", p: [
        "<strong>Garden City Beach is a laid-back beach town between Surfside Beach and Murrells Inlet, with beach houses, small hotels and casual places to eat.</strong> It's a narrow strip of land between the ocean and the back side of Murrells Inlet. It runs right into Surfside Beach to the north, and it feels a lot like it: beach houses, small hotels and casual places to eat.",
        "The Garden City Pier is the center of the beachfront, with arcades nearby and the Pier Snack Bar right there for burgers and breakfast. At the south end, the road runs out toward the inlet, and that's where you'll find Gulfstream Cafe, a dressier spot looking out over the water.",
      ]},
      {h: "Where should I eat in Garden City Beach?", p: [
        "<strong>Most Garden City restaurants are casual seafood, bar and grill, pizza, breakfast and ice cream spots, and Gulfstream Cafe is the local favorite for a sunset dinner.</strong> Many are a short walk or bike ride from the beach rentals, so you can skip the car for a night.",
        "Conch Cafe is a casual oceanfront seafood spot. It's closed for the season and plans to reopen in 2027, so check before you go.",
        "For a bigger choice of seafood restaurants, the Murrells Inlet MarshWalk is only a few minutes south.",
      ]},
      {h: "What should I know before going to Garden City spots?", p: [
        "<strong>Winter hours here are often shorter, and a few places have details worth checking first.</strong> These come from each business's own website, checked in December 2026.",
        "Gulfstream Cafe lists dinner Monday through Saturday from 4 to 8 PM and Sunday from 10 AM to 8 PM, with a Sunday brunch buffet ($24.95 adults, $11.95 kids). Most dinner entrees run about $22 to $40, reservations are on OpenTable, a table seats up to eight, and guests can use any open space in the shared lot.",
        "At the Pier at Garden City, winter hours are 6 AM to 10 PM for the cafe and fishing, and noon to 10 PM for the deck bar. Breakfast is served 7 to 10:30 AM. A fishing pass is $12 for adults and $6 for children 12 and under, with no fishing license needed.",
        "Sara J's, family-owned since 1992, lists Thursday through Sunday, 11:30 AM to 9 PM, and offers curbside pickup. Causeway Bar &amp; Grill's winter hours are closed Monday and Tuesday, from 3 PM Wednesday through Friday, and from noon on weekends, with brick oven pizza and karaoke.",
      ]},
      {h: "How far is Garden City Beach from Myrtle Beach?", p: [
        "<strong>Garden City is about 20 to 25 minutes south of downtown Myrtle Beach.</strong> Traffic on the roads into the beach can back up on summer Saturdays, when a lot of rentals turn over.",
        "In the off-season Garden City gets very quiet. Some beach spots close for weeks or months in winter, while restaurants along Highway 17 and in Murrells Inlet stay open.",
      ]},
    ],
    tips: [
      "Murrells Inlet and the MarshWalk are only a few minutes away if you want more seafood choices.",
      "Some beach spots keep shorter hours or close for part of the winter, so check before you drive over in the off-season.",
      "The south end looks out over the inlet, and sunset there is one of the prettiest on the Grand Strand. Ask for a window table.",
      "The pier makes an easy after-dinner walk.",
      "Rainy day? The arcades near the pier are a simple way to pass an hour with kids.",
    ],
    faq: [
      ["Where is Garden City Beach?", "Between Surfside Beach and Murrells Inlet, about 20 to 25 minutes south of downtown Myrtle Beach."],
      ["Is there a restaurant on the water in Garden City?", "Yes. Gulfstream Cafe looks out over the inlet at the south end, and the Pier Snack Bar is right at the Garden City Pier. Conch Cafe, on the oceanfront, is closed for the season until 2027."],
      ["Are Garden City restaurants open in winter?", "Many are, but some beach spots close for part of the winter or cut back their hours. Check before you go, or head a few minutes south to Murrells Inlet, where more places stay open."],
    ],
    match: p => p.area === "Garden City",
    stay: ["Garden City", "Murrells Inlet"],
  },
  {
    slug: "pawleys-island-restaurants",
    title: "Pawleys Island Restaurants: Best Local Places to Eat (+ Litchfield)",
    h1: "Pawleys Island and Litchfield restaurants",
    desc: "Local restaurants in Pawleys Island and Litchfield Beach, SC, at the quiet south end of the Grand Strand. No chains.",
    intro: "Pawleys Island and Litchfield Beach are the quiet south end of the Grand Strand. Pawleys likes to call itself \"arrogantly shabby,\" and the restaurants fit: relaxed, local and unfussy, with some special-occasion spots mixed in. Here is every local restaurant in Pawleys Island and Litchfield on our map.",
    guide: [
      {h: "Are there restaurants on Pawleys Island?", p: [
        "<strong>Very few. Pawleys Island is a small barrier island of old beach houses, and nearly all the restaurants are on the mainland along Highway 17.</strong> You reach it by two causeways over the marsh, and most of the island is homes and rentals.",
        "Those mainland restaurants sit in small shopping centers and old cottages, with Litchfield Beach just to the north. The Hammock Shops, where the well-known Pawleys Island rope hammocks are sold, are on the same stretch.",
        "The pace is slower than Myrtle Beach. Expect seafood, Southern cooking, a few dressier dinner spots, pizza, coffee and casual bars, most of them local.",
      ]},
      {h: "How do I choose a restaurant in Pawleys Island?", p: [
        "<strong>Pick a date-night spot for a nice dinner, a Highway 17 shopping center for a casual meal, or drive 15 minutes north to the MarshWalk for seafood on the water.</strong>",
        "<strong>For a nice dinner</strong>, look for the spots marked date night on our map. Pawleys has some quieter, more grown-up dining rooms, good for an anniversary or a night away from the beach crowd.",
        "<strong>For a casual meal</strong>, the shopping centers along Highway 17 have pizza, tacos, sandwiches and bar food, easy to grab after a beach day.",
        "<strong>For seafood on the water</strong>, the Murrells Inlet MarshWalk is about 15 minutes north, and plenty of Pawleys visitors make the drive for a sunset dinner.",
      ]},
      {h: "How far is Pawleys Island from Myrtle Beach?", p: [
        "<strong>Pawleys Island is about 30 to 40 minutes south of Myrtle Beach on Highway 17.</strong> Brookgreen Gardens and Huntington Beach State Park are on the way, so it's easy to make a day of it.",
        "Highway 17 is the main road along this part of the coast, so summer traffic can back up around lunch and dinner. Give yourself a few extra minutes.",
        "Summer is busy, but Pawleys stays calmer than Myrtle Beach. Spring and fall are lovely. Some restaurants close one or two days a week, especially in winter.",
      ]},
    ],
    tips: [
      "Most of the restaurants are along Highway 17, not on the island itself.",
      "It's about 30 minutes south of Myrtle Beach, and an easy day trip from Murrells Inlet.",
      "Historic Georgetown is about 15 minutes farther south if you want to make a day of it.",
      "Many spots are tucked into small shopping centers, so watch for signs from the highway.",
      "Staying on the island? Plan on a short drive to dinner, since the restaurants aren't within walking distance.",
    ],
    faq: [
      ["Are there restaurants on Pawleys Island itself?", "Very few. Almost all of them are on the mainland along Highway 17 and in Litchfield, a short drive over the causeway."],
      ["How far is Pawleys Island from Myrtle Beach?", "About 30 to 40 minutes south on Highway 17, depending on where you start and on summer traffic."],
      ["What can I do near Pawleys Island besides eat?", "Browse the Hammock Shops, visit Brookgreen Gardens or Huntington Beach State Park on the way down, or drive 15 minutes south to historic Georgetown."],
    ],
    match: p => p.area === "Pawleys Island" || p.area === "Litchfield Beach",
    stay: ["Pawleys Island"],
  },
  {
    slug: "conway-sc-restaurants",
    title: "Food Open Near Me in Conway SC: 39 Local Restaurants",
    h1: "Restaurants near me in Conway, SC",
    desc: "Looking for a restaurant near you in Conway, SC? 39 local spots for breakfast, lunch and dinner, downtown, on the Riverwalk and near CCU, with hours, directions and a map of what is open now. No chains.",
    intro: "Looking for food in Conway? Here is every local restaurant in Conway on our map, with a website link and directions for each one. Tap 'See them on the map' to see what's open right now. Conway is the Horry County seat, about 20 minutes inland from Myrtle Beach on the Waccamaw River, and it's home to Coastal Carolina University.",
    guide: [
      {h: "Where can I get lunch in Conway, SC?", p: [
        "<strong>For a quick lunch in Conway, try Groucho's Deli, Cheesesteak U or Hop N Wich for sandwiches, Bonfire Taqueria for tacos, or Chantis for pizza and sandwiches.</strong>",
        "<strong>Burgers.</strong> Crafty Rooster, California Burger and River City Cafe.",
        "<strong>Something different.</strong> Caribbean Jerk Cuisine serves Jamaican food, Kosta Bowls does bowls, and CW's Wings and Ribs and Toyama Hibachi and Wings both do wings.",
        "<strong>Mexican.</strong> Bonfire Taqueria, El Patio, El Cerro Mexican Bar and Grill, Margaritas Mexican Restaurant and Loca Luna Cantina.",
        "<strong>Chinese and Asian.</strong> Lin's Garden, Szechuan Chinese, Spice C and Jo Hibachi.",
        "<strong>All-you-can-eat barbecue.</strong> Big D's BBQ Trough on Church Street listed its lunch buffet at $13.50, dinner buffet at $17.50 (dinner adds ribs, pork chops and catfish), $10 for children 5 to 10 and free for 4 and under. Prices can change, so call to confirm.",
      ]},
      {h: "Where can I get breakfast or coffee in Conway?", p: [
        "<strong>Oliver's and Trestle Restaurant are the breakfast spots on our Conway list, and C3 Coffee Bar and Liberty Brew Coffee are the coffee shops.</strong>",
        "<strong>Trestle.</strong> The cafe at 308 Main Street serves breakfast from 7 to 10:30 AM on weekdays and until 11 on Saturday, with Sunday brunch from 10 AM to 2 PM. Its menu listed a $6.50 breakfast plate (grits, two eggs, meat and sourdough toast) when we checked, and there's a separate breakfast menu for kids under 12. The bakery at 322 Main Street sells sourdough, donuts and pastries Monday through Saturday.",
        "<strong>Oliver's.</strong> This family-run spot, now in its fourth generation, lists breakfast sandwiches and hash rounds on weekdays from 6:30 to 11 AM, then lunch until 3 PM. The dining room closes at 2:30 and the drive-thru stays open until 3.",
        "C3 Coffee Bar opens at 6 AM on weekdays, and Kosta Bowls opens at 9 AM Monday through Saturday if you want something lighter.",
      ]},
      {h: "What are the best restaurants in Conway for dinner?", p: [
        "<strong>For a nice dinner in Conway, Rivertown Bistro and Whitaker's are the two spots on our date-night list.</strong> Both show three dollar signs, the top price level on our map.",
        "<strong>Italian and sushi.</strong> Leone's Restaurant is Italian, Ichiban does sushi and Japanese, and Whitaker's is fusion and sushi.",
        "<strong>Casual dinner and a drink.</strong> Crooked Oak Tavern, Palmetto Taps, Crafty Rooster, The Coop Bar & Grill and Coastal Ale House.",
        "<strong>With kids.</strong> Anto's Pizza Romana, Chantis and River City Cafe are marked family-friendly, and Stella's Homemade Ice Cream is the place for dessert.",
        "<strong>Rivertown Bistro or Whitaker's?</strong> Rivertown has been in historic downtown since 1994, with a seasonal menu rooted in Southern cooking, an upstairs deck over downtown and a private dining room. Whitaker's leans toward sushi and poke bowls, offers vegan and gluten-free menus (the kitchen itself isn't gluten-free), and listed weekday happy hour specials such as $5 house liquor and $6 drafts.",
        "<strong>Pizza night.</strong> Anto's Pizza Romana, open Tuesday through Saturday from 11 AM to 8 PM, makes a thin, foldable round pie and a 16-inch square Roman pie cut into 12 pieces. Chantis makes 10-inch pizzas, with Music Bingo on Wednesdays at 7 PM and live music on Thursday evenings. Both offer a gluten-free cauliflower crust.",
        "<strong>Taproom.</strong> Palmetto Taps is a pour-your-own taproom in the historic Jerry Cox building, with more than 40 taps, a patio, board games and cornhole. Dogs are welcome outside.",
        "Several Conway spots close on Sunday or Monday. Open the map to see today's hours before you go.",
      ]},
      {h: "Which Conway restaurants are open on Sunday and Monday?", p: [
        "<strong>Leone's, Whitaker's and Chantis list hours on both Sunday and Monday on their own websites.</strong> Leone's lists 11 AM to 3 PM and 4 to 9 PM every day. Whitaker's lists 11 AM to 10 PM seven days a week, with happy hour weekdays from 4 to 7 PM. Chantis lists 11 AM to 9 PM Sunday through Thursday and 11 AM to 10 PM Friday and Saturday, and says it closes on Thanksgiving and December 24 and 25.",
        "<strong>Sunday only.</strong> Trestle's cafe lists 10 AM to 2 PM on Sunday. Bonfire Taqueria lists Wednesday through Sunday hours, with brunch Saturday and Sunday from 11 AM to 3 PM, and no Monday or Tuesday hours.",
        "<strong>Closed both days.</strong> Rivertown Bistro is closed Sunday and Monday. It lists lunch Tuesday through Saturday from 11:30 AM to 3 PM and dinner from 5 to 9:30 PM.",
      ]},
      {h: "Do I need a reservation to eat in Conway?", p: [
        "<strong>Not at Chantis, which says reservations are not necessary but welcome, and recommends making one ahead of time.</strong> For any other spot, call before you go if you have a big group or a game weekend.",
      ]},
      {h: "What is Conway, SC like?", p: [
        "<strong>Conway is an old river town and the county seat of Horry County, about 20 minutes inland from Myrtle Beach.</strong> Big live oaks shade the streets, and the historic downtown sits right by the Waccamaw River.",
        "Downtown restaurants are mostly local: cafés, Southern cooking, bars, pizza and a few nicer dinner spots, many of them in older storefronts. Out along Highway 501 and near Coastal Carolina University you'll find more casual places and student favorites.",
      ]},
      {h: "What are the best restaurants in downtown Conway?", p: [
        "<strong>Downtown Conway's local favorites on our map include Rivertown Bistro and Whitaker's for a nicer dinner, Leone's for Italian, Trestle Restaurant for breakfast, and Hop N Wich, Groucho's Deli and Crafty Rooster for lunch.</strong> All of them are within a few blocks of each other.",
        "<strong>Pizza and casual.</strong> Anto's Pizza Romana, Chantis, River City Cafe and Bonfire Taqueria.",
        "<strong>Drinks.</strong> Crooked Oak Tavern, Palmetto Taps and Cosmo's Bar on Elm.",
        "<strong>Dessert.</strong> Stella's Homemade Ice Cream is right downtown.",
      ]},
      {h: "Where can I eat near the Conway Riverwalk?", p: [
        "<strong>The downtown restaurants are a short walk from the Conway Riverwalk, so it's easy to eat downtown and then walk along the Waccamaw River.</strong> On our map, Bonfire Taqueria, Chantis, Trestle Restaurant, Palmetto Taps and Leone's are among the closest to the river.",
        "Grab ice cream at Stella's and walk it down to the boardwalk. Open the map to check today's hours before you go.",
      ]},
      {h: "Is Conway worth the drive from the beach for dinner?", p: [
        "<strong>Yes, if you want a break from the crowds. Conway makes a nice half-day trip from the beach.</strong> You trade the tourist crowds for a small Southern downtown where the people at the next table are more likely to be locals than visitors.",
        "Because Conway doesn't depend on summer visitors, its restaurants don't swing as much with the seasons as the beach spots do. It's a good choice in the off-season, when some beach restaurants cut back.",
        "Pair your meal with a walk on the <strong>Conway Riverwalk</strong>, a boardwalk along the Waccamaw River through cypress trees and river marsh. It's free, shaded and close to downtown.",
      ]},
      {h: "How far is Conway from Myrtle Beach?", p: [
        "<strong>Conway is about 20 to 25 minutes from Myrtle Beach on Highway 501.</strong> On summer Saturdays, traffic on 501 mostly backs up heading toward the beach, so driving inland in the afternoon is usually easy.",
        "Some downtown spots keep shorter hours, and a few close on Sundays or Mondays. Check hours before you drive in.",
        "Coastal Carolina University home football games and graduation weekends bring big crowds, so plan ahead on those dates.",
      ]},
    ],
    tips: [
      "Downtown Conway is small and walkable. Park once and walk to dinner and the Riverwalk.",
      "Coastal Carolina home games and graduation weekends get busy, so plan ahead on those dates.",
      "The Riverwalk is free and shaded. It's a good walk before or after a meal.",
      "Some downtown spots close early or take a day off on Sunday or Monday. Check hours first.",
      "Heading in from the beach? Go inland in the afternoon and drive back after dinner to miss the worst traffic.",
    ],
    faq: [
      ["What restaurants are open now in Conway, SC?", "Tap \"See them on the map\" on this page. The free Grand Strand Eats map shows which Conway restaurants are open right now, with today's hours. Hours change, so call ahead if it's close to closing time."],
      ["Where can I get lunch in Conway, SC?", "For sandwiches, try Groucho's Deli, Cheesesteak U or Hop N Wich. For tacos, Bonfire Taqueria. For burgers, Crafty Rooster, California Burger or River City Cafe."],
      ["What is the nicest restaurant in Conway, SC?", "Rivertown Bistro and Whitaker's are the two Conway restaurants on our date-night list, and both are at the top price level on our map."],
      ["How far is Conway from Myrtle Beach?", "About 20 to 25 minutes by car on Highway 501, depending on where you start and on traffic."],
      ["Is downtown Conway worth visiting?", "Yes, if you want a break from the beach. It's a small, walkable historic downtown with local restaurants, shops and the Riverwalk along the Waccamaw River."],
      ["What are the best restaurants in downtown Conway?", "Local favorites downtown include Rivertown Bistro and Whitaker's for dinner, Leone's for Italian, Trestle Restaurant for breakfast, and Hop N Wich, Groucho's Deli and Crafty Rooster for lunch."],
      ["Are there restaurants near the Conway Riverwalk?", "Yes. Downtown Conway's restaurants are a short walk from the Riverwalk, including Bonfire Taqueria, Chantis, Trestle Restaurant, Palmetto Taps and Leone's."],
      ["What is the Conway Riverwalk?", "It's a boardwalk along the Waccamaw River near downtown Conway, with views of cypress trees and river marsh. It's free and makes an easy walk before or after a meal."],
    ],
    match: p => p.area === "Conway",
    stay: ["Conway"],
  },
  {
    slug: "lunch-myrtle-beach",
    title: "Lunch Near Me in Myrtle Beach, SC: Local Lunch Spots (No Chains)",
    h1: "Lunch near me in Myrtle Beach: where locals eat",
    desc: "Local lunch spots in Myrtle Beach, North Myrtle Beach, Surfside, Murrells Inlet and Conway: burgers, BBQ, tacos, sandwiches, bowls and diners. No chains, with a map of what's open now.",
    intro: "Looking for lunch near you? These are the local lunch spots on our map: burger joints, barbecue, taco shops, delis, diners, bowls and cafés, from Little River to Pawleys Island and inland to Conway. Spots we've checked by hand are listed first. Tap 'See them on the map' to see what's open right now.",
    guide: [
      {h: "Where can I get a quick local lunch in Myrtle Beach?", p: [
        "<strong>For a quick, cheap lunch in Myrtle Beach, try barbecue at Little Pigs BBQ, Fullbelly BBQ or Simply Southern Smokehouse, tacos at Tu Taco, or soul food at Big Mike's Soul Food.</strong> All of them show one dollar sign on our map.",
        "<strong>Burgers.</strong> Grumpy Monk does burgers and craft beer.",
        "<strong>Lunch with a view.</strong> RipTydz Oceanfront Grille & Rooftop Bar serves burgers on a rooftop over the ocean.",
        "<strong>Breakfast that runs into lunch.</strong> Blueberry's Grill serves breakfast and lunch, so it's a good pick if your group can't agree on which meal it is.",
      ]},
      {h: "Where can I get lunch in North Myrtle Beach?", p: [
        "<strong>In North Myrtle Beach, Kitchen Table serves breakfast and lunch and Taco Mundo does tacos.</strong> Souffle's is a brunch café if you want something a little nicer.",
        "Barefoot Landing and Main Street both have more casual lunch spots within walking distance of each other. See our <a href=\"../barefoot-landing-restaurants/\">Barefoot Landing guide</a> and <a href=\"../north-myrtle-beach-restaurants/\">North Myrtle Beach guide</a>.",
      ]},
      {h: "Where can I get lunch in Surfside Beach, Garden City or Murrells Inlet?", p: [
        "<strong>Surfside Beach has River City Cafe, Surf Diner and Fat Jack's Wings & Things. Garden City has the Pier Snack Bar, right on the pier. Murrells Inlet has Sam's Corner for hot dogs, River City Cafe and The Grumpy Mustache.</strong>",
        "The Carolina Food Truck Park in Murrells Inlet has a rotating lineup of food trucks, so it's a good stop when everyone wants something different.",
      ]},
      {h: "Where can I get lunch in the Market Common or Conway?", p: [
        "<strong>At the Market Common, Bowled does poke and bowls, and Tidal Creek Brewhouse has a café menu with its beer.</strong>",
        "<strong>In Conway</strong>, Big D's BBQ Trough has a barbecue lunch buffet, Cheesesteak U does sandwiches, Kosta Bowls does bowls, Crafty Rooster does burgers, Chantis does pizza and sandwiches, and CW's Wings and Ribs and Toyama Hibachi and Wings both do wings. See our <a href=\"../conway-sc-restaurants/\">Conway guide</a> for more.",
      ]},
      {h: "What time do local lunch spots open and close?", p: [
        "<strong>Some stop serving early in the afternoon, so check before you drive over.</strong> These hours come from each restaurant's own website, checked December 2026.",
        "<strong>The Kitchen Table</strong> in North Myrtle Beach, across from Alligator Adventure and Barefoot Resort, lists winter hours of 7:30 AM to 2 PM, with lunch served from 11 AM and breakfast served all day.",
        "<strong>Big Mike's Soul Food</strong>, at 504 16th Avenue North in Myrtle Beach, lists 11 AM to 8 PM Monday through Thursday and 11 AM to 9 PM Friday and Saturday, so it also works for a late lunch.",
        "<strong>Matthew's Pancake House</strong> in Little River, at 1585 Highway 17, serves breakfast and lunch from 7 AM to 2 PM, seven days a week.",
        "<strong>Blueberry's Grill</strong> makes breakfast, brunch and lunch from scratch. It says it started in Myrtle Beach in 2017, has since added North Myrtle Beach and Wilmington, N.C., and that its Myrtle Beach location made Yelp's Top 100 Brunch Spots in the U.S. in 2023 and 2024.",
      ]},
      {h: "When is the best time to get lunch at the beach?", p: [
        "<strong>Eat before noon or after 1:30 PM in summer to skip the lunch rush.</strong> On rainy days every lunch spot near the beach fills up at once, so go early or call ahead for takeout.",
        "Lunch is also the cheapest way to try a popular dinner spot. Many sit-down restaurants have lighter lunch menus and shorter waits in the middle of the day.",
      ]},
    ],
    tips: [
      "Call your order in and pick it up on the way back to the beach. It beats waiting in line in a wet swimsuit.",
      "Barbecue and taco shops are some of the cheapest ways to feed a group.",
      "Want a waterfront meal without the sunset crowd? Go to a waterfront spot for lunch instead of dinner.",
      "Some lunch spots close mid-afternoon or take a day off in the off-season. Check today's hours on the map.",
      "Rainy day? Expect a crowd everywhere around noon. Go at 11 or after 1:30.",
    ],
    faq: [
      ["Where can I get lunch near me in Myrtle Beach?", "Tap \"See them on the map\" on this page and use Near me. The free Grand Strand Eats map sorts local lunch spots by distance and shows which ones are open right now."],
      ["Where is the best lunch near me in Myrtle Beach?", "It depends on what you're craving. For barbecue, try Little Pigs BBQ or Fullbelly BBQ. For tacos, go to Tu Taco. For soul food, try Big Mike's Soul Food. For a burger with an ocean view, head to the rooftop at RipTydz, and for breakfast and lunch in one place, pick Blueberry's Grill."],
      ["What's a good cheap lunch in Myrtle Beach?", "Barbecue at Little Pigs BBQ, Fullbelly BBQ or Simply Southern Smokehouse, tacos at Tu Taco, or soul food at Big Mike's Soul Food. All show one dollar sign on our map."],
      ["Where can I get lunch on the water in Myrtle Beach?", "RipTydz Oceanfront Grille & Rooftop Bar serves burgers on a rooftop over the ocean, and the Pier Snack Bar in Garden City sits right on the pier. See our waterfront guide for more."],
      ["Where can I get lunch in North Myrtle Beach?", "Kitchen Table for breakfast and lunch, Taco Mundo for tacos, or Souffle's for brunch."],
    ],
    match: p => LUNCH.test(p.c),
    stay: ["Myrtle Beach", "North Myrtle Beach", "Surfside Beach"],
  },
  {
    slug: "grande-dunes-restaurants",
    title: "Restaurants Near Grand Dunes, Myrtle Beach: Local Places to Eat",
    h1: "Restaurants near Grande Dunes in Myrtle Beach",
    desc: "Local restaurants near Grande Dunes (often spelled Grand Dunes) in north Myrtle Beach, within about a mile of the resort, marina and Kings Highway. No chains.",
    intro: "Staying at Grande Dunes, or close by? (Lots of people spell it Grand Dunes.) These are the local, non-chain restaurants on our map within about a mile of the Grande Dunes resort area in north Myrtle Beach, between Kings Highway and the Intracoastal Waterway. Spots we've checked by hand are listed first.",
    guide: [
      {h: "Where is Grande Dunes in Myrtle Beach?", p: [
        "<strong>Grande Dunes is a resort and residential area in the north end of Myrtle Beach, stretching from the ocean across Kings Highway to the Intracoastal Waterway.</strong> It includes the Grande Dunes Ocean Club on the beach and the Marina Inn at Grande Dunes on the waterway, plus golf and homes in between.",
        "It's about 15 minutes north of Broadway at the Beach and about 15 minutes south of Barefoot Landing, depending on traffic.",
      ]},
      {h: "What are the best restaurants near Grande Dunes?", p: [
        "<strong>For a nice dinner near Grande Dunes, Hook and Barrel is the closest sit-down seafood spot on our date-night list. For something casual, Liberty Tap Room is a brewpub with a big menu, and Blueberry's Grill is the breakfast and lunch pick.</strong>",
        "<strong>Brunch.</strong> Mimosa Restaurant is a brunch spot a little farther south.",
        "<strong>With kids.</strong> Pirate's Voyage Dinner & Show is just up Kings Highway. Ducati's Pizza Trattoria does pizza and Italian.",
        "<strong>Other cuisines nearby.</strong> Our map also lists Opa Opa Taverna (Greek), Peno Mediterranean Grill, Gios Italian Kitchen and Lombardo's Italian Restaurant within about a mile.",
      ]},
      {h: "Is there anywhere to eat on the water near Grande Dunes?", p: [
        "<strong>The closest waterfront dining is on the Intracoastal side near the marina, or at the beach bars along the oceanfront.</strong> For a full list of local spots with a water view, see our <a href=\"../waterfront-restaurants-myrtle-beach/\">waterfront restaurants guide</a>.",
      ]},
    ],
    tips: [
      "Kings Highway in north Myrtle Beach is lined with restaurants. Most of the spots below are a short drive, not a walk, from the resort.",
      "Summer dinner waits are long at the popular seafood spots. Go before 5:30 PM or call ahead.",
      "Staying a week? Liberty Tap Room and Blueberry's Grill are easy, casual picks for a night you don't want to plan.",
      "Pirate's Voyage is a dinner show, so book tickets ahead instead of just showing up.",
    ],
    faq: [
      ["Is it Grand Dunes or Grande Dunes?", "The official name is Grande Dunes, with an e, but lots of people search for Grand Dunes. It's the same place: a resort area in north Myrtle Beach between the ocean and the Intracoastal Waterway."],
      ["What restaurants are near Grande Dunes in Myrtle Beach?", "Local spots close by include Hook and Barrel for seafood, Liberty Tap Room for a casual brewpub dinner, Blueberry's Grill for breakfast and lunch, and Pirate's Voyage Dinner & Show for families."],
      ["Where can I get breakfast near Grande Dunes?", "Blueberry's Grill serves breakfast and lunch, and Mimosa Restaurant does brunch. See our breakfast guide for more."],
    ],
    match: p => p.area === "Myrtle Beach" && near(p, 33.760, -78.812, 1.6),
    stay: ["Myrtle Beach"],
  },
  {
    slug: "broadway-at-the-beach-restaurants",
    title: "Broadway at the Beach Restaurants: Food List & Map (Local)",
    h1: "Restaurants at Broadway at the Beach",
    desc: "Local restaurants, bars and treats in and around Broadway at the Beach in Myrtle Beach, including Celebrity Square, with prices and a free map of what's open now.",
    intro: "Spending the day at Broadway at the Beach? These are the restaurants, bars, coffee and treat shops on our map in and right around Broadway, the big shopping and entertainment area on the lake in Myrtle Beach. We leave out the big national chains. Check each spot's website for its exact location inside the complex.",
    guide: [
      {h: "Where should I eat at Broadway at the Beach?", p: [
        "<strong>For a sit-down family meal at Broadway at the Beach, try Paula Deen's Family Kitchen for Southern food or Captain George's for a seafood buffet. For a party-style night out, head to Celebrity Square.</strong>",
        "<strong>Southern and family style.</strong> Paula Deen's Family Kitchen serves Southern dishes family style, which works well for groups.",
        "<strong>Seafood buffet.</strong> Captain George's Seafood Restaurant is marked family-friendly on our map.",
        "<strong>Nightlife.</strong> Celebrity Square is Broadway's bar section. Señor Frog's is a Mexican restaurant and party bar, Wet Willie's does frozen daiquiris, and Dueling Pianos has live music.",
        "<strong>Snacks and treats.</strong> Our map lists coffee, popcorn and ice cream shops in and around Broadway, including Frapp'a Joe, Social Coffee, Sweet South Popcorn Company and The Pineapple Hut.",
      ]},
      {h: "List of restaurants and food at Broadway at the Beach", p: [
        "<strong>Here is the food and drink on our map at or near Broadway at the Beach, sorted by what you're hungry for.</strong>",
        "<strong>Seafood:</strong> Captain George's (seafood buffet) and Big Fish.",
        "<strong>Southern, steak and burgers:</strong> Paula Deen's Family Kitchen, Rioz Brazilian Steakhouse and Grumpy Monk.",
        "<strong>Mexican and sushi:</strong> Señor Frog's, El Cerro Mexican Bar &amp; Grill and King Kong Sushi.",
        "<strong>Bars and pubs:</strong> Wet Willie's, Dueling Pianos, Stranded on a Sand Bar and Carolina Ale House.",
        "<strong>Coffee and treats:</strong> Social Coffee, Frapp'a Joe, Sweet South Popcorn Company and The Pineapple Hut.",
        "<strong>More casual spots:</strong> Key West Grill and The Hang Out.",
      ]},
      {h: "Is it worth eating at Broadway at the Beach?", p: [
        "<strong>Yes, if you're already there for the shops or attractions. Expect tourist prices and crowds at peak times.</strong> Most spots here show two dollar signs on our map.",
        "If you want local seafood instead of a theme-park feel, drive 20 to 30 minutes south to the <a href=\"../murrells-inlet-restaurants/\">Murrells Inlet MarshWalk</a>, or see our <a href=\"../seafood-restaurants-myrtle-beach/\">seafood guide</a>.",
      ]},
      {h: "When is Broadway at the Beach busiest?", p: [
        "<strong>Summer evenings and rainy days are the busiest times, so eat before 5:30 PM or after 8 PM if you can.</strong> Weekends from late May through Labor Day are the most crowded.",
        "In the off-season some spots shorten their hours or close a day or two a week. Check the map for today's hours before you go.",
      ]},
    ],
    tips: [
      "Put your name in at a restaurant first, then walk the shops while you wait.",
      "Rainy beach days send everyone to Broadway at once. Go early for lunch.",
      "Celebrity Square gets loud late at night. For a quieter dinner with kids, eat earlier.",
      "Bigger groups do better with family-style or hibachi spots, where everyone eats at once.",
    ],
    faq: [
      ["What restaurants are at Broadway at the Beach?", "Local spots on our map at or near Broadway include Paula Deen's Family Kitchen, Captain George's, Señor Frog's, Wet Willie's and Dueling Pianos, plus coffee, popcorn and ice cream shops."],
      ["What is Celebrity Square at Broadway at the Beach?", "It's the nightlife section of Broadway at the Beach, with bars, live music and party-style restaurants. It's busiest late in the evening."],
      ["Where is a good family restaurant at Broadway at the Beach?", "Paula Deen's Family Kitchen serves Southern food family style, and Captain George's has a seafood buffet. Both are marked family-friendly on our map."],
    ],
    match: p => near(p, 33.7162, -78.8808, 0.55),
    stay: ["Myrtle Beach"],
  },
  {
    slug: "main-street-north-myrtle-beach-restaurants",
    title: "Restaurants on Main Street, North Myrtle Beach: Where to Eat",
    h1: "Restaurants on Main Street, North Myrtle Beach",
    desc: "Local restaurants, bars and treat shops on and near Main Street in North Myrtle Beach's Ocean Drive section: pizza, pancakes, seafood, shag bars and ice cream. Free map, no chains.",
    intro: "Main Street runs from Highway 17 down to the ocean in the Ocean Drive section of North Myrtle Beach, the home of shag dancing. These are the restaurants, bars and treat shops on our map along Main Street and just off it. We leave out the big national chains.",
    guide: [
      {h: "What restaurants are on Main Street in North Myrtle Beach?", p: [
        "<strong>Main Street has pizza, pancakes, seafood, bagels, Irish and Cuban spots, plus ice cream and milkshake shops, all within a short walk.</strong> Pizza is easy to find here: Georgio's Famous Pizza, The Main Slice and Daniello's Pizzeria & Pub are all on our map. Castaway Keys on Main does seafood and a raw bar, and Golden Griddle Pancake House and The Bagel Factory cover breakfast.",
        "For dessert, Main Sweets, Melt and The Crazy Mason Milkshake Bar are all close by.",
      ]},
      {h: "Where can I go shag dancing on Main Street?", p: [
        "<strong>The O.D. Lounge and OD Arcade & Lounge near the ocean end of Main Street are part of the shag dancing scene that North Myrtle Beach's Ocean Drive section is famous for.</strong> The shag is South Carolina's state dance, and the Ocean Drive area is where it grew up. Check each bar's own page for music nights before you go.",
      ]},
      {h: "What are Main Street spots known for, and when are they open?", p: [
        "<strong>Hours differ a lot from one door to the next, so check before you walk over, especially in the off-season.</strong> These details come from each business's own website, checked December 7, 2026.",
        "<strong>Daniello's Pizzeria & Pub</strong> (755 Main St) says it makes its food from scratch and is known for its pizzas and wings. Its posted hours are 4 to 11 PM Monday and Tuesday, and 11 AM to 11 PM Wednesday through Sunday. It asks you to call to confirm menu prices.",
        "<strong>OD Arcade & Lounge</strong> (100 S Ocean Blvd) has arcade games, billiards, a dance floor and an outdoor cafe, and lists hours of 11 AM to midnight daily. Its December calendar shows Monday trivia, with live music or karaoke most other nights. This is the pick for a night out.",
        "<strong>The Crazy Mason Milkshake Bar</strong> (801 Main St) lists 2 to 9 PM Monday through Thursday and 1 to 9:30 PM Friday through Sunday. Its plain base shake is $9 before toppings, it has a sundae menu for kids 12 and under plus gluten-free and dairy-free options, and it offers 10% off with a Horry County ID.",
        "<strong>The Bagel Factory</strong> serves breakfast and lunch until 2 PM every day, with bagels, omelets, pancakes and sandwiches. Its North Myrtle Beach shop is in the Kroger shopping plaza.",
        "<strong>Melt</strong> (204 Main St) scoops craft ice cream and posts its flavor board on its social pages.",
      ]},
      {h: "Is Main Street North Myrtle Beach walkable?", p: [
        "<strong>Yes. The ocean end of Main Street is a compact, walkable strip of restaurants, bars and shops a block from the beach.</strong> Park once and walk between dinner, ice cream and the beach. The spots near Highway 17 are a short drive up the road.",
      ]},
    ],
    tips: [
      "Park once near the ocean end of Main Street and walk. Most spots are a few minutes apart.",
      "Pizza by the slice is the quick, cheap option on Main Street.",
      "Main Street gets busy on summer evenings and during shag dance events, so go early for dinner.",
      "Check hours before you go. Some spots cut back their hours in the off-season.",
    ],
    faq: [
      ["What restaurants are on Main Street in North Myrtle Beach?", "Local spots on our map include Castaway Keys on Main, Georgio's Famous Pizza, The Main Slice, Daniello's Pizzeria & Pub, Golden Griddle Pancake House, Flynn's Irish Tavern, Cuba Bar & Restaurante and The Bagel Factory, plus ice cream at Main Sweets and Melt."],
      ["Where is Main Street in North Myrtle Beach?", "Main Street runs from Highway 17 down to the ocean in the Ocean Drive section of North Myrtle Beach."],
      ["Is Main Street North Myrtle Beach good for families?", "Yes. It has pizza, pancakes, ice cream and milkshakes within a short walk of the beach. Some spots are bars, so check before bringing kids at night."],
    ],
    match: p => p.area === "North Myrtle Beach" && !/temporarily closed/i.test(p.hn || "") && [[33.8155,-78.6726],[33.8195,-78.6750],[33.8230,-78.6770],[33.8265,-78.6800]].some(([a, o]) => near(p, a, o, 0.25)),
    stay: ["North Myrtle Beach"],
  },
  {
    slug: "barefoot-landing-restaurants",
    title: "Barefoot Landing Restaurants, North Myrtle Beach: On the Water & Map",
    h1: "Restaurants at and near Barefoot Landing",
    desc: "Local restaurants at and near Barefoot Landing in North Myrtle Beach, on the Intracoastal Waterway: seafood, waterfront bars, pizza, tacos and ice cream. Free map of what's open now.",
    intro: "Heading to Barefoot Landing? These are the restaurants, bars and treat shops on our map at Barefoot Landing and within a short walk or drive of it, in North Myrtle Beach on the Intracoastal Waterway. We leave out the big national chains. Spots we've checked by hand are listed first.",
    guide: [
      {h: "What are the best restaurants at Barefoot Landing?", p: [
        "<strong>For dinner on the water at Barefoot Landing, try LuLu's, Big Chill Island House, Flying Fish or Dick's Last Resort.</strong> All four are on the Intracoastal Waterway side.",
        "<strong>LuLu's</strong> is a Gulf Coast-style seafood spot with live music, and it's marked family-friendly on our map.",
        "<strong>Big Chill Island House</strong> is a big waterfront bar and grill with live music, good for a drink at sunset.",
        "<strong>Flying Fish</strong> is a seafood restaurant on the water, and it's marked family-friendly too.",
        "<strong>Dick's Last Resort</strong> is famous for its rude-on-purpose servers. It's a fun night out, but not for everyone.",
      ]},
      {h: "Which Barefoot Landing restaurants are on the water?", p: [
        "<strong>LuLu's, Big Chill Island House, Flying Fish and Dick's Last Resort are on the Intracoastal Waterway side.</strong> Joe's Bar &amp; Grill, nearby, is also marked waterfront on our map.",
      ]},
      {h: "List of restaurants at and near Barefoot Landing", p: [
        "<strong>Seafood:</strong> LuLu's, Big Chill Island House, Flying Fish, Joe's Bar &amp; Grill and Preston's.",
        "<strong>Steak and Italian:</strong> 21 Main Prime Steakhouse and Umberto's.",
        "<strong>Casual, bar food, tacos and pizza:</strong> Dick's Last Resort, Crooked Hammock Brewery, Bully's Pub &amp; Grill, River City Cafe, Taco Mundo, Nacho Hippo and Ultimate California Pizza.",
        "<strong>Breakfast and cafes:</strong> Kitchen Table, Blueberry's Grill and Cafe de Paris.",
        "<strong>Ice cream:</strong> The Crafty Cow and Sweet Molly's Creamery.",
        "Some of these are a short drive from the Landing. Use the map button on this page to see where each one is.",
      ]},
      {h: "Where can I get a cheap meal or a treat near Barefoot Landing?", p: [
        "<strong>For something quick and cheap near Barefoot Landing, try Taco Mundo for tacos, Ultimate California Pizza, or River City Cafe for burgers.</strong>",
        "For breakfast, Blueberry's Grill and Kitchen Table are both close by.",
        "For dessert, our map lists The Crafty Cow and Sweet Molly's Creamery for ice cream.",
      ]},
      {h: "Is Barefoot Landing worth visiting for dinner?", p: [
        "<strong>Yes. It's one of the easiest places on the Grand Strand to eat on the water and then walk around afterward.</strong> The shops and boardwalks are free to stroll, and the Alabama Theatre is right there if you want to make a night of it.",
        "Barefoot Landing sits on Highway 17 in North Myrtle Beach, about 25 to 30 minutes north of Broadway at the Beach. For more spots in the area, see our <a href=\"../north-myrtle-beach-restaurants/\">North Myrtle Beach guide</a>.",
      ]},
    ],
    tips: [
      "Ask for a table by the water when you put your name in. Those go first at sunset.",
      "Summer weekend waits can be long. Eat before 5:30 PM or after 8 PM.",
      "Seeing a show at the Alabama Theatre? Eat early so you're not rushing.",
      "Bring bug spray for waterfront tables around dusk.",
    ],
    faq: [
      ["What restaurants are at Barefoot Landing?", "Local restaurants at Barefoot Landing on our map include LuLu's, Big Chill Island House, Flying Fish and Dick's Last Resort, all on the water, plus taco, pizza, burger and ice cream spots close by."],
      ["Can you eat on the water at Barefoot Landing?", "Yes. LuLu's, Big Chill Island House, Flying Fish and Dick's Last Resort all sit on the Intracoastal Waterway."],
      ["Where is Barefoot Landing?", "On Highway 17 in North Myrtle Beach, on the Intracoastal Waterway. It's about 25 to 30 minutes north of Broadway at the Beach, depending on traffic."],
    ],
    match: p => near(p, 33.7999, -78.7424, 0.6),
    stay: ["North Myrtle Beach"],
  },
  {
    slug: "myrtle-beach-boardwalk-restaurants",
    leadGuide: 0, // this guide section (direct answer) goes above the list
    title: "Myrtle Beach Boardwalk Restaurants: Best Places to Eat on the Water",
    h1: "Myrtle Beach Boardwalk restaurants",
    desc: "Best local restaurants on and near the Myrtle Beach Boardwalk: oceanfront seafood, pier restaurants, breakfast, pizza and ice cream between the 2nd and 14th Avenue Piers. No chains. Free map of what's open now.",
    intro: "Looking for Myrtle Beach Boardwalk restaurants? These are the local, non-chain places to eat on and near the Boardwalk in downtown Myrtle Beach, from the 2nd Avenue Pier to the 14th Avenue Pier and the SkyWheel (the big Ferris wheel). Oceanfront and pier restaurants first, then breakfast, pizza, bars and ice cream. Spots we've checked by hand are listed first.",
    guide: [
      {h: "What are the best Myrtle Beach Boardwalk restaurants on the water?", p: [
        "<strong>For the best oceanfront meal on the Boardwalk, try Pier 14 Restaurant, RipTydz Oceanfront Grille &amp; Rooftop Bar, Moe Moon's or Wicked Tuna at 2nd Avenue Pier.</strong> All four are marked oceanfront or on the water on our map.",
        "<strong>Pier 14 Restaurant</strong> is a seafood restaurant at the 14th Avenue Pier, and it welcomes dogs on the patio.",
        "<strong>RipTydz</strong> serves burgers on a rooftop over the ocean, with live music.",
        "<strong>Moe Moon's</strong> is an oceanfront bar and grill, and it's dog-friendly too.",
        "<strong>Wicked Tuna at 2nd Avenue Pier</strong> is a seafood and sushi spot on the pier at the south end of the Boardwalk.",
        "<strong>8th Avenue Tiki Bar &amp; Grill</strong> and <strong>Oceanfront Bar &amp; Grill</strong> are two more oceanfront bars along the Boardwalk.",
      ]},
      {h: "Which Myrtle Beach Boardwalk restaurants are open now?", p: [
        "<strong>Hours change by season, and several Boardwalk spots close or cut back in winter.</strong> Use the \"open now\" filter on the map on this page, or tap a listing to see its hours and when we last checked it.",
        "Seasonal places on our map include Olympic Flame Pancake House (closed December and January) and Mammy's Kitchen (closes for part of winter). RipTydz, Pier 14 and Moe Moon's are the oceanfront ones we've checked most recently.",
      ]},
      {h: "What are the best seafood restaurants near the Myrtle Beach Boardwalk?", p: [
        "<strong>Pier 14 Restaurant, Wicked Tuna at 2nd Avenue Pier and Sharkey's are the seafood picks on our map near the Boardwalk.</strong>",
        "Wicked Tuna is seafood and sushi on the pier. Pier 14 is right on the 14th Avenue Pier. Sharkey's is a seafood and bar spot in the same area.",
      ]},
      {h: "Are there family-friendly restaurants on the Myrtle Beach Boardwalk?", p: [
        "<strong>Yes. Hot Stacks Pancake House, Marco Polo Pizzeria, Mamma Mia Pizzeria, Pizza de Roma and Mad Myrtle's Ice Creamery are all marked family-friendly on our map.</strong>",
        "Mammy's Kitchen and Olympic Flame Pancake House are family breakfast spots. Some Boardwalk places are bars, so check before bringing kids at night. For more, see our <a href=\"../family-restaurants-myrtle-beach/\">family restaurants guide</a>.",
      ]},
      {h: "Where can I eat on a pier in Myrtle Beach?", p: [
        "<strong>Pier 14 Restaurant is on the 14th Avenue Pier and Wicked Tuna is on the 2nd Avenue Pier.</strong> Both are right at the ocean. For more pier spots up and down the coast, see our <a href=\"../myrtle-beach-fishing-piers/\">Myrtle Beach piers guide</a> and <a href=\"../waterfront-restaurants-myrtle-beach/\">waterfront restaurants guide</a>.",
      ]},
      {h: "Where is the best breakfast near the Myrtle Beach Boardwalk?", p: [
        "<strong>Hot Stacks Pancake House, Mammy's Kitchen, Olympic Flame Pancake House and Winna's Kitchen are the breakfast and brunch picks near the Boardwalk.</strong>",
        "For coffee, our map lists HiFi Coffeebar, Boardwalk Coffee House and Fresh Brewed. See our <a href=\"../breakfast-myrtle-beach/\">Myrtle Beach breakfast guide</a> for more.",
      ]},
      {h: "List of restaurants near the Myrtle Beach Boardwalk", p: [
        "<strong>Seafood and oceanfront:</strong> Pier 14 Restaurant, Wicked Tuna at 2nd Avenue Pier, Sharkey's, Moe Moon's, RipTydz, 8th Avenue Tiki Bar &amp; Grill and Oceanfront Bar &amp; Grill.",
        "<strong>Breakfast and pancakes:</strong> Hot Stacks Pancake House, Mammy's Kitchen, Olympic Flame Pancake House and Winna's Kitchen.",
        "<strong>Pizza:</strong> Marco Polo Pizzeria, Mamma Mia Pizzeria and Pizza de Roma.",
        "<strong>Mexican and international:</strong> Tu Taco, Farlo's Burrito Bar, Bandito's Cantina, Shawarma King, Thai Cuisine &amp; Sushi Bar, Boteco VIP and Cafe Old Vienna.",
        "<strong>Bars and pubs:</strong> The Ole Irish Pub, The Bowery, Duffy's, Hurri Canes and Karma.",
        "<strong>Coffee and ice cream:</strong> HiFi Coffeebar, Boardwalk Coffee House, Fresh Brewed, Mad Myrtle's Ice Creamery, Paradise Creamery and Snack Bar.",
        "Use the map button on this page to see where each one is.",
      ]},
      {h: "Where can I get a cheap meal near the Boardwalk?", p: [
        "<strong>For something quick and cheap, try Myrtle Beach Fries, Tu Taco, Farlo's Burrito Bar or a slice at one of the pizza places.</strong>",
        "For more budget picks, see our <a href=\"../cheap-eats-myrtle-beach/\">cheap eats guide</a>.",
      ]},
      {h: "Where should we eat near the SkyWheel?", p: [
        "<strong>RipTydz is the closest rooftop for a drink or a burger with an ocean view, and Pier 14 is a short walk up the Boardwalk for seafood.</strong> The SkyWheel (the Ferris wheel) is on the Boardwalk near 11th Avenue North.",
        "For ice cream afterward, our map lists Mad Myrtle's Ice Creamery and Paradise Creamery.",
      ]},
      {h: "Is this the North Myrtle Beach boardwalk?", p: [
        "<strong>No. This page is about the Boardwalk in downtown Myrtle Beach.</strong> For restaurants in North Myrtle Beach, including Main Street, see our <a href=\"../north-myrtle-beach-restaurants/\">North Myrtle Beach guide</a>.",
      ]},
    ],
    tips: [
      "Summer evenings are busy. Eat before 6 PM or after 8 PM to skip the longest waits.",
      "Oceanfront tables go first at sunset. Ask when you put your name in.",
      "Parking downtown fills early in summer. Walk if you're staying close.",
      "Check hours before you go. Some Boardwalk spots close for part of the winter.",
    ],
    faq: [
      ["What are the best restaurants on the Myrtle Beach Boardwalk?", "Local places on our map near the Boardwalk include Pier 14 Restaurant, RipTydz, Moe Moon's, 8th Avenue Tiki Bar & Grill and Wicked Tuna at 2nd Avenue Pier, plus pizza, pancake, taco and ice cream spots within a short walk."],
      ["Which Myrtle Beach Boardwalk restaurants are on the water?", "Pier 14 Restaurant, RipTydz, Moe Moon's, 8th Avenue Tiki Bar & Grill, Oceanfront Bar & Grill and Wicked Tuna at 2nd Avenue Pier are all marked oceanfront or on the water on our map."],
      ["Are there restaurants near the Myrtle Beach SkyWheel?", "Yes. RipTydz, Moe Moon's and the 8th Avenue Tiki Bar are along the Boardwalk, and Pier 14 is a short walk north."],
      ["Are Myrtle Beach Boardwalk restaurants open in winter?", "Some are and some close. Check the hours on each listing or use the open-now filter on the map."],
    ],
    match: p => (near(p, 33.6917, -78.8795, 1.0) || p.id === 673) && !/temporarily closed|permanently/i.test(p.hn || ""),
    stay: ["Myrtle Beach"],
  },
  {
    slug: "little-river-sc-restaurants",
    leadGuide: 0, // this guide section (direct answer) goes above the list
    title: "Little River SC Restaurants: Best Waterfront Seafood & Local Spots",
    h1: "Little River SC restaurants",
    desc: "Best local restaurants in Little River, SC: waterfront seafood on the Intracoastal, steak, breakfast, pizza and more. No chains. Free map of what's open now.",
    intro: "Looking for restaurants in Little River, SC? Little River sits at the north end of the Grand Strand, right by the North Carolina line, and its waterfront is known for seafood. These are the local, non-chain places on our map, with the waterfront spots first. Spots we've checked by hand are listed first.",
    guide: [
      {h: "What are the best restaurants in Little River SC on the water?", p: [
        "<strong>For waterfront seafood in Little River, try Captain Archie's, Clark's Seafood and Chophouse, Seabrisa's Waterfront Seafood Restaurant, Seabrisa's at the Marina or Crab Catchers On The Waterfront.</strong> All five are marked on the water on our map.",
        "<strong>Captain Archie's</strong> serves seafood and steak with live music, and it welcomes dogs.",
        "<strong>Clark's Seafood and Chophouse</strong> is a dressier seafood and steak spot, open daily from 11 AM.",
        "<strong>Seabrisa's Waterfront Seafood Restaurant</strong> and <strong>Seabrisa's at the Marina</strong> are two waterfront seafood spots with California-style touches on the menu.",
        "<strong>Crab Catchers On The Waterfront</strong> is a casual seafood place on Water Front Avenue with live music, open daily 11 AM to 9 PM.",
      ]},
      {h: "Which Little River SC restaurants are open now?", p: [
        "<strong>Use the \"open now\" filter on the map on this page, or tap any listing to see its hours.</strong> Hours in the off-season can be shorter than summer.",
        "From our checked listings: Captain Archie's is open daily from 11 AM, Clark's from 11 AM, Crab Catchers 11 AM to 9 PM, Seabrisa's at the Marina 8 AM to 9 PM, and The Parson's Table is open Monday to Saturday for dinner from 4 PM.",
      ]},
      {h: "What are the best seafood restaurants in Little River SC?", p: [
        "<strong>Captain Archie's, Clark's Seafood and Chophouse, both Seabrisa's, and Crab Catchers are the seafood picks on our map.</strong> The two Seabrisa's are at the marina and on the waterfront, and Clark's is the one to choose for a nicer night out.",
      ]},
      {h: "Where is the best steak in Little River SC?", p: [
        "<strong>The Parson's Table is the steakhouse on our map, and Clark's Seafood and Chophouse and Captain Archie's also serve steak.</strong> The Parson's Table is dinner only, Monday through Saturday.",
        "For more steak across the coast, see our <a href=\"../steakhouses-myrtle-beach/\">steakhouses guide</a>.",
      ]},
      {h: "Where can I get breakfast in Little River SC?", p: [
        "<strong>Matthew's Pancake House is the breakfast spot on our map, open daily from 7 AM to 2 PM and marked family-friendly.</strong> For more, see our <a href=\"../breakfast-myrtle-beach/\">Myrtle Beach breakfast guide</a>.",
      ]},
      {h: "What should I know before going out to eat in Little River?", p: [
        "<strong>Check the reservation rule first, because it differs from one spot to the next.</strong> These notes come from each restaurant's own website, checked December 2026.",
        "<strong>Crab Catchers</strong> takes no reservations. It seats first come, first served, and your whole party has to be there to get a table. It says it has served seafood since 1996, and its menu includes a seafood platter, hand-cut fries and deep fried corn.",
        "<strong>Seabrisa's</strong> takes online reservations at both the waterfront and marina restaurants and recommends booking ahead. Both also offer catering.",
        "<strong>The Parson's Table</strong>, at 4305 McCorsley Avenue, is open Monday through Saturday from 4 to 9 PM, with an early bird from 4 to 5 PM. Its site says it will be open New Year's Eve and closed New Year's Day. Call (843) 978-2387 to confirm.",
        "<strong>Clark's Seafood and Chophouse</strong>, at Coquina Harbour, posts separate lunch, dinner, kids' and happy hour menus, so a lunch visit is an easy way to try it.",
      ]},
      {h: "List of restaurants in Little River SC", p: [
        "<strong>Waterfront seafood:</strong> Captain Archie's, Clark's Seafood and Chophouse, Seabrisa's Waterfront Seafood Restaurant, Seabrisa's at the Marina and Crab Catchers On The Waterfront.",
        "<strong>Steak and dinner out:</strong> The Parson's Table and Chianti South.",
        "<strong>Breakfast and family:</strong> Matthew's Pancake House and Papa's Pizza.",
        "<strong>Mexican and Asian:</strong> Casa Villa Mexican Restaurant, China Dragon and Fresh Hibachi Kitchen.",
        "<strong>Bars and casual:</strong> Cooper's Tavern, Jay's at Little River and Finish Line Grill.",
        "Use the map button on this page to see where each one is.",
      ]},
      {h: "Are there family-friendly restaurants in Little River SC?", p: [
        "<strong>Yes. Matthew's Pancake House and Papa's Pizza are marked family-friendly on our map.</strong> The waterfront seafood places are also relaxed, but a few have bar-heavy evenings.",
      ]},
      {h: "Is Little River SC close to North Myrtle Beach?", p: [
        "<strong>Yes. Little River is just north of North Myrtle Beach, near the North Carolina line.</strong> It's about 20 minutes from Barefoot Landing. For more spots nearby, see our <a href=\"../north-myrtle-beach-restaurants/\">North Myrtle Beach guide</a> and <a href=\"../barefoot-landing-restaurants/\">Barefoot Landing guide</a>.",
      ]},
    ],
    tips: [
      "Waterfront tables go first at sunset. Ask when you put your name in.",
      "Summer weekends get busy. Eat before 6 PM or after 8 PM for shorter waits.",
      "Check hours before you drive up. Some places run shorter hours in winter.",
      "Parson's Table is dinner only. Call ahead for a weekend table.",
    ],
    faq: [
      ["What are the best restaurants in Little River SC?", "Local favorites on our map include Captain Archie's, Clark's Seafood and Chophouse, Seabrisa's Waterfront Seafood Restaurant and Crab Catchers On The Waterfront for seafood, and The Parson's Table for steak."],
      ["Which Little River SC restaurants are on the water?", "Captain Archie's, Clark's Seafood and Chophouse, Seabrisa's Waterfront Seafood Restaurant, Seabrisa's at the Marina and Crab Catchers On The Waterfront are marked on the water on our map."],
      ["Where can I get breakfast in Little River SC?", "Matthew's Pancake House, open daily 7 AM to 2 PM."],
      ["Where is Little River SC?", "At the north end of the Grand Strand, just north of North Myrtle Beach and close to the North Carolina line."],
    ],
    match: p => p.area === "Little River" && !/temporarily closed|permanently/i.test(p.hn || ""),
    stay: ["North Myrtle Beach"],
  },
  {
    slug: "family-restaurants-myrtle-beach",
    title: "Kid-Friendly Restaurants in Myrtle Beach: Local Family Restaurants",
    h1: "Kid-friendly family restaurants on the Grand Strand",
    desc: "Local, kid-friendly family restaurants in Myrtle Beach, North Myrtle Beach, Surfside Beach and Murrells Inlet: pancake houses, seafood buffets, pizza, BBQ, dinner shows and ice cream.",
    intro: "Feeding a family at the beach? These are the family-friendly spots on our map that we've checked by hand: pancake houses, seafood buffets, pizza, barbecue, dinner shows and ice cream, sorted with the ones we know best first. No chains.",
    guide: [
      {h: "What are the best kid-friendly restaurants in Myrtle Beach?", p: [
        "<strong>For breakfast with kids, go to a pancake house. For dinner, a seafood buffet, pizza place or barbecue joint keeps everyone happy, and a dinner show makes it a night out.</strong>",
        "<strong>Pancake houses.</strong> Donald's Pancake House and Pan American Pancake & Omelette House in Myrtle Beach, Golden Egg Pancake House, Omega Pancake House and Johnny D's Waffles in Surfside Beach, and Hot Stacks Pancake House in North Myrtle Beach.",
        "<strong>Seafood buffets.</strong> Captain George's Seafood Restaurant and The Original Benjamin's Calabash Buffet and The Giant Crab in Myrtle Beach, and Crabby Mike's Calabash Seafood in Surfside Beach (closed until February 2027). Buffets let picky eaters fill up on whatever they like.",
        "<strong>Barbecue.</strong> Little Pigs BBQ, Fullbelly BBQ and Simply Southern Smokehouse in Myrtle Beach, and Big D's BBQ Trough in Conway.",
      ]},
      {h: "Are there dinner shows for kids in Myrtle Beach?", p: [
        "<strong>Yes. Pirate's Voyage Dinner & Show and Medieval Times are both dinner shows in Myrtle Beach where you eat while you watch.</strong> They're among the most popular family nights out on the Grand Strand. Book tickets ahead, especially in summer.",
      ]},
      {h: "Where can I eat with kids on the water?", p: [
        "<strong>LuLu's and Flying Fish at Barefoot Landing, Creek Ratz and Drunken Jack's on the Murrells Inlet MarshWalk, and the Pier Snack Bar in Garden City are all marked family-friendly on our map.</strong> Kids can watch boats or the waves while you wait.",
      ]},
      {h: "Where can I get ice cream with kids?", p: [
        "<strong>Painter's Homemade Ice Cream has spots in Surfside Beach and North Myrtle Beach, and Mad Myrtle's Ice Creamery is in Myrtle Beach.</strong> Ice cream after dinner is a beach tradition, so expect a line on summer nights.",
      ]},
    ],
    tips: [
      "Eat dinner early, around 4:30 or 5 PM. You'll beat the summer waits, and tired kids do better.",
      "Buffets and pizza are the easiest way to feed a big group without a long wait for every plate.",
      "Pancake houses are busiest on weekend mornings. Go before 8 AM or after 10.",
      "Many places have high chairs and kids' menus, but call ahead if you need a big table.",
      "Bring a small bag of crayons or a card game for the wait on busy nights.",
    ],
    faq: [
      ["What are good family restaurants in Myrtle Beach?", "Popular local picks include pancake houses like Donald's Pancake House, seafood buffets like Captain George's, barbecue at Little Pigs BBQ or Simply Southern Smokehouse, and dinner shows like Pirate's Voyage and Medieval Times."],
      ["Where can I take kids to breakfast in Myrtle Beach?", "Donald's Pancake House and Pan American Pancake & Omelette House in Myrtle Beach, Golden Egg Pancake House and Johnny D's Waffles in Surfside Beach, or Hot Stacks Pancake House in North Myrtle Beach."],
      ["Are there seafood buffets in Myrtle Beach?", "Yes. Captain George's Seafood Restaurant, The Original Benjamin's Calabash Buffet, The Giant Crab in Myrtle Beach and Crabby Mike's in Surfside Beach (closed until February 2027) are all on our map."],
    ],
    match: p => p.tags.includes("family") && checked(p),
    stay: ["Myrtle Beach", "North Myrtle Beach", "Surfside Beach"],
  },
  {
    slug: "buffets-myrtle-beach",
    title: "Cheapest Seafood Buffet in Myrtle Beach? Prices + Crab Legs",
    h1: "Buffets in Myrtle Beach, including seafood buffets with crab legs",
    desc: "Local Myrtle Beach seafood buffets with all-you-can-eat (AYCE) crab legs, plus Asian, hibachi and Southern buffets. Prices from each restaurant's own website, map and hours.",
    intro: "Calabash-style seafood buffets are a Myrtle Beach tradition, and all-you-can-eat (AYCE) crab legs are the main draw. These are the local buffets on our map, with crab leg and price details taken from each restaurant's own website. Prices change by season, so check before you go. Last checked December 21, 2026.",
    guide: [
      {h: "Where can I get all-you-can-eat (AYCE) crab legs in Myrtle Beach?", p: [
        "<strong>Captain George's, Captain Benjamin's, The Original Benjamin's and Crabby Mike's all list crab legs on their seafood buffets.</strong> Captain George's and Captain Benjamin's are in Myrtle Beach, The Original Benjamin's is on Restaurant Row, and Crabby Mike's is in Surfside Beach. <strong>Crabby Mike's is closed until February 2027</strong>, according to its website.",
        "The Giant Crab is on Restaurant Row at 9597 North Kings Highway in Myrtle Beach, next door to The Original Benjamin's. Its buffet lists all-you-can-eat snow crab, a raw bar, a carving station with prime rib, and made-to-order hibachi and pasta stations, with views of the Intracoastal Waterway.",
      ]},
      {h: "What are the buffet hours and discounts at Captain Benjamin's and The Giant Crab?", p: [
        "<strong>Captain Benjamin's lists dinner buffet hours of 3 to 9 PM Monday through Thursday, 3 to 9:30 PM Friday, 11 AM to 9:30 PM Saturday and 11 AM to 9 PM Sunday.</strong> It posted that it is closed December 24 and 25 and reopens December 26 at 11 AM. The $44.99 early bird price applies when you're seated before 5 PM, with no coupon needed.",
        "<strong>The Giant Crab doesn't post a buffet price on its website, but it does post coupons.</strong> From September 8 through May 31, the coupons take $5 off the adult buffet if you're seated from 3:30 to 4:30 PM and $3 off if seated from 4:30 to 5:30 PM. They expire March 31, 2027. In winter the restaurant opens at 3:30 PM, and in summer (June 1 to September 1) it opens at 2 PM. Call for the full price.",
        "<strong>The Original Benjamin's describes a 170-item buffet but doesn't post a price or hours on the pages we checked.</strong> It seats up to 1,000 guests in 11 dining rooms and takes reservations for groups of 20 or more, so call 843-449-0821 for today's price.",
      ]},
      {h: "What is the cheapest seafood buffet with crab legs in Myrtle Beach?", p: [
        "<strong>The lowest adult price we found posted is Captain Benjamin's early bird, $44.99 if you're seated before 5 PM.</strong> Next are Captain George's Sunday buffet at $46.99 from noon to 4 PM, and its early price of $48.99 (Monday through Friday 3:30 to 4:30 PM, Saturday 2 to 3 PM).",
        "The Original Benjamin's, The Giant Crab and Crabby Mike's didn't post an adult buffet price on the pages we checked, so call before you compare.",
      ]},
      {h: "How much is a seafood buffet in Myrtle Beach?", p: [
        "<strong>Expect about $45 to $55 per adult for a seafood buffet with crab legs.</strong> Captain George's lists its all-you-can-eat seafood buffet at $51.99, with an early price of $48.99 Monday through Saturday and a Sunday adult buffet for $46.99 from noon to 4 PM. Captain Benjamin's early bird price is $44.99 if you're seated before 5 PM, $10 off the regular price.",
        "<strong>Kids and January.</strong> Captain George's lists $26.99 for ages 5 to 12 and $5.99 for 4 and under, plus a Winter Feast buffet at $46.99 for all of January 2027.",
        "Prices change, so check each restaurant's website or Facebook page before you go.",
      ]},
      {h: "When are the seafood buffets open in December?", p: [
        "<strong>Captain George's lists every day: Monday through Thursday 3:30 to 8:30 PM, Friday 3:30 to 9 PM, Saturday 2 to 9 PM and Sunday noon to 8:30 PM.</strong>",
        "<strong>Captain Benjamin's</strong> lists Monday through Thursday 3 to 9 PM, Friday 3 to 9:30 PM, Saturday 11 AM to 9:30 PM and Sunday 11 AM to 9 PM. It's closed December 24 and 25.",
        "<strong>The Giant Crab</strong> says it opens at 3:30 PM from September 2 through May 31. <strong>Crabby Mike's</strong> is closed until February 2027. Holiday hours can differ, so call first.",
      ]},
      {h: "What is a Calabash seafood buffet?", p: [
        "<strong>Calabash style means seafood that's lightly breaded and fried, named after the fishing town of Calabash, North Carolina, just north of the Grand Strand.</strong> A Calabash buffet adds crab legs, steamed shrimp, oysters, fried fish, hush puppies and Southern sides, usually with a dessert bar.",
      ]},
      {h: "How are the seafood buffets different?", p: [
        "<strong>Pick by what your group cares about: hours, spread or setting.</strong>",
        "<strong>The Original Benjamin's</strong> lists more than 170 items, a cook-to-order pasta bar, an in-house bakery and a to-go buffet. It seats up to 1,000 in 11 dining rooms with nautical collections, is wheelchair accessible, says it uses no peanut oil, and has on-site parking, including for buses.",
        "<strong>Captain George's</strong> lists more than 70 items, with snow crab legs and steamed shrimp every day, she-crab soup, carved sirloin, brisket and a homemade dessert bar. It also has an à la carte menu, a kids' menu and on-site parking.",
        "<strong>Captain Benjamin's</strong> on South Kings Highway lists snow crab, blue crab and crawfish, plus pizza and chicken strips, a chocolate fountain and a build-your-own ice cream bar.",
        "<strong>Crabby Mike's</strong> in Surfside Beach is closed until February 2027. Its menu lists snow crab, prime rib and a long Calabash-style spread. It has a no-sharing, no-doggie-bag policy.",
      ]},
      {h: "Do Myrtle Beach seafood buffets take reservations?", p: [
        "<strong>It depends on the buffet.</strong> The Original Benjamin's takes reservations only for groups of 20 or more and says summer is usually first-come, first-served. Captain Benjamin's has an online reservation request form. For Captain George's, contact the location you plan to visit.",
      ]},
      {h: "Are there buffets in Myrtle Beach besides seafood?", p: [
        "<strong>Yes. Sakura Hibachi Buffet in North Myrtle Beach and Taste of Asia Buffet in Myrtle Beach serve Asian buffets, and Judy Boone's in Murrells Inlet and Coppers in Conway serve Southern-style food.</strong> The prices we found here are well below the seafood buffets.",
        "<strong>Sakura</strong> listed a $14.69 weekday lunch, $15.99 Saturday lunch and $18.99 Monday through Thursday dinner, with sushi, hibachi and more than 200 items. <strong>Judy Boone's</strong> listed lunch at $11.99, dinner at $17.99 and a $12.99 Sunday lunch buffet; it's closed Monday.",
      ]},
    ],
    tips: [
      "Go early. Several seafood buffets charge less if you're seated before 5 PM, and lines get long at dinner in summer.",
      "Crab legs come out in batches. Ask staff when the next tray is coming instead of taking cold ones.",
      "Bring wipes. Cracking crab legs gets messy fast.",
      "Most seafood buffets open in the afternoon, not for lunch. Check hours before you drive over.",
      "Holiday buffets (Thanksgiving, Mother's Day, Easter) often cost more and need reservations.",
    ],
    faq: [
      ["Where are the seafood buffets near me in Myrtle Beach?", "On the south end, Captain Benjamin's is on South Kings Highway. Captain George's is across from Broadway at the Beach. On the north end, The Original Benjamin's and The Giant Crab are next door to each other on Restaurant Row. Crabby Mike's is in Surfside Beach but is closed until February 2027."],
      ["Which Myrtle Beach buffets have AYCE crab legs?", "Captain George's, Captain Benjamin's, The Original Benjamin's, The Giant Crab and Crabby Mike's all list crab legs on their seafood buffets. Crabby Mike's is closed until February 2027."],
      ["What is the cheapest seafood buffet in Myrtle Beach?", "The lowest adult price we found posted for a buffet with crab legs is Captain Benjamin's $44.99 early bird, if you're seated before 5 PM (checked December 2026)."],
      ["How much is The Original Benjamin's buffet?", "The Original Benjamin's did not list a buffet price on its website when we checked in December 2026, so call the restaurant for today's price."],
      ["How much is the Captain George's buffet?", "Captain George's lists its all-you-can-eat seafood buffet at $51.99, with a Sunday adult buffet for $46.99 from noon to 4 PM (as of December 2026)."],
      ["Is there an early bird seafood buffet in Myrtle Beach?", "Yes. Captain Benjamin's charges $44.99 if you're seated before 5 PM, $10 less than its regular buffet price."],
      ["How much is The Giant Crab buffet?", "The Giant Crab does not post its adult buffet price online. Its coupons take $5 off if you're seated 3:30 to 4:30 PM, or $3 off from 4:30 to 5:30 PM, through March 31, 2027. Call for the current price."],
      ["What does Calabash style mean?", "Lightly breaded, fried seafood, named after Calabash, North Carolina, just north of the Grand Strand."],
    ],
    notes: BUFFETS,
    match: p => BUFFET_IDS.includes(p.id),
    stay: ["Myrtle Beach", "North Myrtle Beach", "Surfside Beach"],
  },
  {
    slug: "steakhouses-myrtle-beach",
    title: "Best Steakhouses in Myrtle Beach & North Myrtle Beach (Local, No Chains)",
    h1: "Local steakhouses in Myrtle Beach and the Grand Strand",
    desc: "Local Myrtle Beach steakhouses, no chains: Thoroughbreds, Chuck's, 21 Main Prime, Rioz Brazilian Steakhouse, Angelo's and more, with a map, hours and details from each restaurant's own website.",
    intro: "From white-tablecloth chophouses on Restaurant Row to Brazilian rodizio and sizzling-platter steaks, these are the local, non-chain steakhouses on our map, plus a few seafood spots known for their steaks. Details come from each restaurant's own website. Last checked November 17, 2026.",
    guide: [
      {h: "What are the best steakhouses in Myrtle Beach?", p: [
        "<strong>For a special night out, locals point to Thoroughbreds and Chuck's Steak House in Myrtle Beach and 21 Main Prime Steakhouse in North Myrtle Beach.</strong> Thoroughbreds has been on Restaurant Row since 1988. Chuck's has served Certified Angus Beef, hand-cut on site, for over four decades. 21 Main Prime is the dressiest steak dinner on the north end.",
        "<strong>For something different, try Rioz Brazilian Steakhouse.</strong> Gauchos bring skewers of beef, pork, lamb and poultry to your table. Rioz has locations in both Myrtle Beach and North Myrtle Beach.",
      ]},
      {h: "Where can I get a good steak in Myrtle Beach without spending a lot?", p: [
        "<strong>Angelo's Steak & Pasta shows two dollar signs on our map, our mid price level.</strong> Angelo's cuts its steaks on site, serves them on a sizzling platter, and opens daily at 3 PM with an early-bird dinner buffet.",
        "Seafood-and-steak spots like Drunken Jack's on the MarshWalk, Captain Archie's in Little River and Sara J's in Garden City are good picks when half the table wants seafood.",
      ]},
      {h: "Are there steakhouses in North Myrtle Beach and Little River?", p: [
        "<strong>Yes. In North Myrtle Beach, try 21 Main Prime, Rioz, Filet's, Joe's Bar & Grill or Tidewater Grill & Bistro. In Little River, The Parson's Table and Clark's Seafood and Chophouse are both steak favorites.</strong> Clark's is open daily from 11 AM, so it works for lunch too.",
      ]},
      {h: "Do I need a reservation at a Myrtle Beach steakhouse?", p: [
        "<strong>For the fine-dining spots on a weekend or in summer, yes.</strong> Thoroughbreds, Chuck's, 21 Main and Rioz all take reservations. Bovine's on the MarshWalk says no reservation is needed. Weeknights in the off-season are much easier.",
      ]},
    ],
    tips: [
      "Book a table for Friday or Saturday nights, especially in summer and around holidays.",
      "Several steakhouses have early-bird hours or happy hour before 6 PM. Check their websites.",
      "Rodizio is all you can eat. Skip the bread and salad bar if you want to try every cut.",
      "Fine-dining spots like Thoroughbreds and 21 Main are dressier. Leave the flip-flops at the condo.",
      "Want steak and seafood? Most places on this list serve both.",
    ],
    faq: [
      ["What is the oldest steakhouse in Myrtle Beach?", "Chuck's Steak House has been open for over four decades, and Thoroughbreds dates to 1988. Both are on Restaurant Row in Myrtle Beach."],
      ["Is there a Brazilian steakhouse in Myrtle Beach?", "Yes. Rioz Brazilian Steakhouse has locations in Myrtle Beach and North Myrtle Beach, with meats served by gauchos at your table."],
      ["What's the best steakhouse in North Myrtle Beach?", "21 Main Prime Steakhouse is the fine-dining pick. Rioz, Filet's and Joe's Bar & Grill are also popular for steak."],
      ["Do Myrtle Beach steakhouses have early-bird specials?", "Some do. Angelo's Steak & Pasta opens at 3 PM with an early-bird dinner buffet. Check each restaurant's website for current specials."],
    ],
    notes: STEAKS,
    match: p => STEAK_IDS.includes(p.id),
    stay: ["Myrtle Beach", "North Myrtle Beach"],
  },
  {
    slug: "cheap-eats-myrtle-beach",
    title: "Cheap Restaurants Near Me: Local Eats in Myrtle Beach",
    h1: "Cheap eats in Myrtle Beach and the Grand Strand",
    desc: "Cheap local restaurants in Myrtle Beach, North Myrtle Beach, Surfside and Conway: pancake houses, BBQ, tacos, burgers, Jamaican, soul food and pizza. All one dollar sign, no chains.",
    intro: "Eating out every night of a beach trip adds up fast. These are the local spots on our map that show one dollar sign, our lowest price level, and that we've checked by hand: pancake houses, barbecue, tacos, burgers, Jamaican, soul food, pizza, coffee and ice cream. No chains.",
    guide: [
      {h: "Where can I eat cheap in Myrtle Beach?", p: [
        "<strong>For cheap food in Myrtle Beach, go for barbecue, tacos, soul food or Jamaican.</strong> Little Pigs BBQ, Fullbelly BBQ and Simply Southern Smokehouse do barbecue, Tu Taco does tacos, Big Mike's Soul Food does soul food, and Reggae Island Grill does Jamaican.",
        "<strong>Breakfast is the cheapest meal out.</strong> Donald's Pancake House, Pan American Pancake & Omelette House and Blueberry's Grill all show one dollar sign.",
      ]},
      {h: "Where can I eat cheap in North Myrtle Beach and Surfside Beach?", p: [
        "<strong>In North Myrtle Beach, try Taco Mundo, Sunday Best Jamaican Cuisine, Hoskin's Restaurant or Kitchen Table.</strong> Hot Stacks Pancake House is the budget breakfast pick.",
        "<strong>In Surfside Beach, try River City Cafe, Fat Jack's Wings & Things or Pizza Hyena.</strong> For breakfast, Surf Diner, Wooden Spoon, Golden Egg Pancake House and Johnny D's Waffles are all one dollar sign.",
        "<strong>Murrells Inlet and Garden City.</strong> Sam's Corner does hot dogs, River City Cafe does burgers, and the Pier Snack Bar in Garden City sits right on the pier.",
      ]},
      {h: "Is Conway cheaper than Myrtle Beach for eating out?", p: [
        "<strong>Often, yes. Conway's restaurants cater mostly to locals and college students, and many show one dollar sign on our map.</strong> Try Big D's BBQ Trough, Cheesesteak U, Kosta Bowls, Bonfire Taqueria, El Patio, CW's Wings and Ribs, Chantis or Trestle Restaurant. See our <a href=\"../conway-sc-restaurants/\">Conway guide</a>.",
      ]},
      {h: "How can I save money eating out at the beach?", p: [
        "<strong>Eat your big meal at lunch, share plates, and skip the oceanfront tourist strip for dinner.</strong> Lunch menus are usually cheaper than dinner, and spots a few blocks off the ocean often cost less than the ones on it.",
        "Breakfast out and dinner in the condo is a popular budget split. Pancake houses are cheap, filling and great with kids.",
      ]},
    ],
    tips: [
      "Barbecue, tacos and pizza are the cheapest ways to feed a group.",
      "Eat your main meal at lunch. Many sit-down spots charge less at midday.",
      "Drinks add up fast. Water with dinner saves a lot over a week.",
      "Places a few blocks off the ocean often cost less than oceanfront ones.",
      "Look for local daily specials on a restaurant's Facebook page before you go.",
    ],
    faq: [
      ["What are cheap places to eat in Myrtle Beach?", "Little Pigs BBQ, Fullbelly BBQ, Simply Southern Smokehouse, Tu Taco, Big Mike's Soul Food and Reggae Island Grill are all one dollar sign on our map. For breakfast, try Donald's Pancake House or Pan American Pancake & Omelette House."],
      ["What's the cheapest meal to eat out at the beach?", "Breakfast. Pancake houses on the Grand Strand are cheap and filling, and lunch is usually cheaper than dinner at sit-down restaurants."],
      ["Where can I find cheap food in North Myrtle Beach?", "Taco Mundo, Sunday Best Jamaican Cuisine, Hoskin's Restaurant, Kitchen Table and Hot Stacks Pancake House all show one dollar sign on our map."],
    ],
    match: p => p.p === 1 && checked(p) && !/bar$|lounge|daiquiri/i.test(p.c),
    stay: ["Myrtle Beach", "North Myrtle Beach", "Surfside Beach"],
  },
];

// Things-to-do guides (todo.js) live in their own file.
PAGES.push(...require("./do-pages.js"));

const GYG = q => `https://www.getyourguide.com/s/?q=${encodeURIComponent(q)}&partner_id=GFIFJ6X&utm_medium=online_publisher`;
const TODO = [
  ["🐬", "Dolphin cruises", "Myrtle Beach dolphin"],
  ["🌅", "Sunset cruises", "Myrtle Beach sunset cruise"],
  ["🎭", "Dinner shows", "Myrtle Beach dinner show"],
  ["🛶", "Kayak & river tours", "Myrtle Beach kayak"],
  ["🎣", "Fishing trips", "Myrtle Beach fishing"],
];
// Stay22 hotel links (aid grandstrandeats): a Booking.com search for the area.
const STAY = a => `https://www.stay22.com/allez/booking?link=${encodeURIComponent("https://www.booking.com/searchresults.html?ss=" + a + ", South Carolina")}&aid=grandstrandeats`;

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const price = p => p.p ? "$".repeat(p.p) : "";

// Hand-checked spots (ids 1-124) first, then A-Z.
const sortSpots = list => list.slice().sort((a, b) => ((a.id > 124) - (b.id > 124)) || a.n.localeCompare(b.n));

// One page per hand-checked restaurant at /spot/<slug>/ (skips spots closed for now).
const slugify = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "and").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const SPOT_SLUG = {};
{
  const list = PLACES.filter(p => (checked(p) || TRIPLE_D[p.id]) && (p.d || !/temporarily closed|closed for/i.test(p.hn || "")));
  const seen = {};
  list.forEach(p => { const b = slugify(p.n); seen[b] = (seen[b] || 0) + 1; });
  list.forEach(p => { const b = slugify(p.n); SPOT_SLUG[p.id] = seen[b] > 1 ? b + "-" + slugify(p.area) : b; });
  const used = new Set();
  list.forEach(p => { if (used.has(SPOT_SLUG[p.id])) delete SPOT_SLUG[p.id]; else used.add(SPOT_SLUG[p.id]); }); // same name + area = duplicate pin
}

// "Eat nearby" links on things-to-do cards (eat:[place ids] in todo.js).
function nearby(p) {
  const list = (p.eat || []).map(id => PLACES.find(x => x.id === id)).filter(x => x && SPOT_SLUG[x.id]);
  return list.length ? `<div class="near">🍽️ Eat nearby: ${list.map(x => `<a href="../spot/${SPOT_SLUG[x.id]}/">${esc(x.n)}</a>`).join(", ")}</div>` : "";
}

function spot(p, note) {
  const dir = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.n + ", " + p.area + ", SC")}`;
  const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const meta = [p.area, p.c.replace(/ · /g, ", "), price(p), p.cost, p.v ? `✓ Checked ${MON[+p.v.slice(5, 7) - 1]} ${p.v.slice(0, 4)}` : ""].filter(Boolean).join(" · ");
  if (p.d) note = [p.d, p.hn, p.tel ? "📞 " + p.tel.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "$1-$2-$3") : ""].filter(Boolean).join(" · ");
  const tags = p.tags.filter(t => TAG_LABEL[t]).map(t => `<span class="tag">${TAG_LABEL[t]}</span>`).join("");
  return `<li class="spot"><div class="em">${p.e}</div><div><h3>${SPOT_SLUG[p.id] && PLACES.includes(p) ? `<a href="../spot/${SPOT_SLUG[p.id]}/" style="color:inherit">${esc(p.n)}</a>` : esc(p.n)}</h3><div class="meta">${esc(meta)}</div>${note ? `<div class="hol">${esc(note)}</div>` : ""}${p.lp ? `<div class="hol">🙋 Locals' Pick: ${p.lp.o ? `${esc(p.lp.n)} ${p.lp.w ? "always orders" : "recommends"} the ${esc(p.lp.o.replace(/ \([^()]*\)$/, ""))}` : p.lp.q ? `“${esc(p.lp.q)}”` : `${esc(p.lp.n)} recommends this spot`}</div>` : ""}${tags ? `<div class="tags">${tags}</div>` : ""}${nearby(p)}<div class="acts">${p.web ? `<a href="${esc(p.web)}" target="_blank" rel="noopener">Website</a>` : ""}<a href="${dir}" target="_blank" rel="noopener">Directions</a></div></div></li>`;
}

// "You might also like" box under each guide list: the seasonal page first, then hand-picked related guides.
// Swap SEASONAL when the season changes (Restaurant Week until Jan 17, 2027, then Valentine's Day).
const SEASONAL = "restaurant-week-myrtle-beach";
// Second holiday page, linked everywhere (Christmas Day page through 12/25, New Year's Eve since then); drops off by itself on the first build after 12/31.
const HOLIDAY_EATS = "new-years-eve-dinner-myrtle-beach";
const holidayEats = () => new Date().toISOString().slice(0, 10) <= "2026-12-31";
const RELATED = {
  "diners-drive-ins-and-dives-myrtle-beach": ["seafood-restaurants-myrtle-beach","cheap-eats-myrtle-beach","buffets-myrtle-beach"],
  "restaurants-open-thanksgiving-myrtle-beach": ["restaurants-open-christmas-day-myrtle-beach","buffets-myrtle-beach","family-restaurants-myrtle-beach","steakhouses-myrtle-beach"],
  "waterfront-restaurants-myrtle-beach": ["seafood-restaurants-myrtle-beach","murrells-inlet-restaurants","romantic-restaurants-myrtle-beach"],
  "seafood-restaurants-myrtle-beach": ["waterfront-restaurants-myrtle-beach","buffets-myrtle-beach","murrells-inlet-restaurants"],
  "breakfast-myrtle-beach": ["lunch-myrtle-beach","cheap-eats-myrtle-beach","family-restaurants-myrtle-beach"],
  "murrells-inlet-restaurants": ["waterfront-restaurants-myrtle-beach","seafood-restaurants-myrtle-beach","garden-city-restaurants"],
  "north-myrtle-beach-restaurants": ["main-street-north-myrtle-beach-restaurants","barefoot-landing-restaurants","live-music-myrtle-beach"],
  "myrtle-beach-restaurants": ["broadway-at-the-beach-restaurants","cheap-eats-myrtle-beach","things-to-do-myrtle-beach"],
  "surfside-beach-restaurants": ["garden-city-restaurants","seafood-restaurants-myrtle-beach","breakfast-myrtle-beach"],
  "romantic-restaurants-myrtle-beach": ["valentines-day-restaurants-myrtle-beach","steakhouses-myrtle-beach","italian-restaurants-myrtle-beach","waterfront-restaurants-myrtle-beach"],
  "restaurants-open-late-myrtle-beach": ["weekly-specials-myrtle-beach","live-music-myrtle-beach","cheap-eats-myrtle-beach"],
  "bbq-myrtle-beach": ["lunch-myrtle-beach","cheap-eats-myrtle-beach","family-restaurants-myrtle-beach"],
  "ice-cream-myrtle-beach": ["family-restaurants-myrtle-beach","things-to-do-myrtle-beach-with-kids","restaurants-open-late-myrtle-beach"],
  "pizza-myrtle-beach": ["italian-restaurants-myrtle-beach","cheap-eats-myrtle-beach","family-restaurants-myrtle-beach"],
  "live-music-myrtle-beach": ["north-myrtle-beach-restaurants","waterfront-restaurants-myrtle-beach","free-things-to-do-myrtle-beach"],
  "mexican-restaurants-myrtle-beach": ["cheap-eats-myrtle-beach","lunch-myrtle-beach","pizza-myrtle-beach"],
  "italian-restaurants-myrtle-beach": ["romantic-restaurants-myrtle-beach","pizza-myrtle-beach","steakhouses-myrtle-beach"],
  "market-common-restaurants": ["grande-dunes-restaurants","myrtle-beach-restaurants","family-restaurants-myrtle-beach"],
  "garden-city-restaurants": ["surfside-beach-restaurants","murrells-inlet-restaurants","myrtle-beach-fishing-piers"],
  "pawleys-island-restaurants": ["murrells-inlet-restaurants","seafood-restaurants-myrtle-beach","romantic-restaurants-myrtle-beach"],
  "conway-sc-restaurants": ["lunch-myrtle-beach","cheap-eats-myrtle-beach","rainy-day-things-to-do-myrtle-beach"],
  "lunch-myrtle-beach": ["breakfast-myrtle-beach","cheap-eats-myrtle-beach","mexican-restaurants-myrtle-beach"],
  "grande-dunes-restaurants": ["market-common-restaurants","steakhouses-myrtle-beach","romantic-restaurants-myrtle-beach"],
  "broadway-at-the-beach-restaurants": ["family-restaurants-myrtle-beach","things-to-do-myrtle-beach-with-kids","myrtle-beach-restaurants"],
  "main-street-north-myrtle-beach-restaurants": ["north-myrtle-beach-restaurants","barefoot-landing-restaurants","breakfast-myrtle-beach"],
  "myrtle-beach-boardwalk-restaurants": ["broadway-at-the-beach-restaurants","waterfront-restaurants-myrtle-beach","things-to-do-myrtle-beach"],
  "little-river-sc-restaurants": ["north-myrtle-beach-restaurants","barefoot-landing-restaurants","seafood-restaurants-myrtle-beach"],
  "barefoot-landing-restaurants": ["north-myrtle-beach-restaurants","main-street-north-myrtle-beach-restaurants","little-river-sc-restaurants"],
  "family-restaurants-myrtle-beach": ["things-to-do-myrtle-beach-with-kids","pizza-myrtle-beach","buffets-myrtle-beach"],
  "buffets-myrtle-beach": ["seafood-restaurants-myrtle-beach","family-restaurants-myrtle-beach","cheap-eats-myrtle-beach"],
  "steakhouses-myrtle-beach": ["romantic-restaurants-myrtle-beach","italian-restaurants-myrtle-beach","grande-dunes-restaurants"],
  "cheap-eats-myrtle-beach": ["lunch-myrtle-beach","pizza-myrtle-beach","free-things-to-do-myrtle-beach"],
  "christmas-lights-myrtle-beach": ["restaurants-open-christmas-day-myrtle-beach","murrells-inlet-restaurants","free-things-to-do-myrtle-beach","family-restaurants-myrtle-beach","romantic-restaurants-myrtle-beach"],
  "things-to-do-myrtle-beach": ["free-things-to-do-myrtle-beach","things-to-do-myrtle-beach-with-kids","myrtle-beach-restaurants"],
  "free-things-to-do-myrtle-beach": ["things-to-do-myrtle-beach","cheap-eats-myrtle-beach","myrtle-beach-fishing-piers"],
  "things-to-do-myrtle-beach-with-kids": ["family-restaurants-myrtle-beach","things-to-do-myrtle-beach","rainy-day-things-to-do-myrtle-beach"],
  "rainy-day-things-to-do-myrtle-beach": ["things-to-do-myrtle-beach-with-kids","buffets-myrtle-beach","things-to-do-myrtle-beach"],
  "myrtle-beach-fishing-piers": ["seafood-restaurants-myrtle-beach","garden-city-restaurants","free-things-to-do-myrtle-beach"]
};
// "Jump to" menu under the intro: tap a chip to scroll to that part of the page.
function jump(cfg) {
  const j = [["list", cfg.kind === "do" ? "Things to do" : "Restaurants"]];
  if (cfg.tips) j.push(["tips", "Local tips"]);
  if (cfg.faq) j.push(["faq", "Common questions"]);
  j.push(["stay", "Where to stay"]);
  return `<nav class="jump" aria-label="Jump to"><b>Jump to:</b>${j.map(([id, l]) => `<a href="#${id}">${esc(l)}</a>`).join("")}</nav>`;
}
// Hand-written pages (not generated here): keep them in the sitemap and the guide links.
// Hand-written guides linked at the end of "More Grand Strand guides" on every guide page.
const EXTRA_GUIDES = [
  {slug: "myrtle-beach-golf-courses", h1: "Golf courses in Myrtle Beach"},
  {slug: "mini-golf-myrtle-beach", h1: "Mini golf in Myrtle Beach"},
  {slug: "vacation-rentals-myrtle-beach", h1: "Vacation rentals in Myrtle Beach"},
  {slug: "condos-for-sale-myrtle-beach", h1: "Condos for sale in Myrtle Beach"}
];
const HAND_PAGES = [
  {slug: "what-myrtle-beach-locals-recommend", h1: "What Myrtle Beach locals recommend"}, // built below (LOCALS_PAGE)
  {slug: "restaurants-open-christmas-day-myrtle-beach", h1: "Restaurants open on Christmas Eve & Christmas Day 2026 in Myrtle Beach"},
  {slug: "new-years-eve-dinner-myrtle-beach", h1: "New Year's Eve dinner & parties 2026"},
  {slug: "restaurants-open-new-years-day-myrtle-beach", h1: "Restaurants open on New Year's Day 2027 in Myrtle Beach"},
  {slug: "restaurant-week-myrtle-beach", h1: "Myrtle Beach Restaurant Week 2027"},
  {slug: "myrtle-beach-events", h1: "Myrtle Beach events 2027"},
  {slug: "valentines-day-restaurants-myrtle-beach", h1: "Valentine's Day restaurants in Myrtle Beach 2027"},
  {slug: "weekly-specials-myrtle-beach", h1: "Restaurant specials & happy hours by day"},
];
function likes(cfg, title) {
  const season = holidayEats() ? [SEASONAL, HOLIDAY_EATS] : [SEASONAL];
  const slugs = [...season, ...(RELATED[cfg.slug] || [])].filter((x, i, a) => x !== cfg.slug && a.indexOf(x) === i);
  const list = slugs.map(x => PAGES.concat(HAND_PAGES).find(o => o.slug === x)).filter(Boolean).slice(0, 3 + season.length);
  return list.length ? `<section class="like"><h2>${title || "You might also like"}</h2><div>${list.map(o => `<a href="../${o.slug}/">${esc(o.h1)}<span>→</span></a>`).join("")}</div></section>` : "";
}

// Engagement (2026-11-23): seasonal banner at the top, sticky "Near me / Map" bar, "Keep exploring" at the bottom.
// Swap SEASON_TEXT with SEASONAL (NYE page after Christmas).
const SEASON_TEXT = "🍽️ Myrtle Beach Restaurant Week, January 7–17: menus and prices";
const TODAY = new Date().toISOString().slice(0, 10);
function banner(slug, up) {
  const over = slug === "restaurants-open-thanksgiving-myrtle-beach" && TODAY > "2026-11-26";
  const list = slug === SEASONAL ? [] : [[SEASONAL, SEASON_TEXT]];
  if (holidayEats()) list[over ? "unshift" : "push"]([HOLIDAY_EATS, "🥂 New Year's Eve dinner & parties"]);
  return list.map(([to, text], i) => `<a class="season-b" href="${up}${to}/">${over && !i ? "Thanksgiving is over for this year. Next up: " : ""}${text}<span>→</span></a>`).join("");
}
const BAR_CSS = `.season-b{display:flex;justify-content:space-between;gap:10px;align-items:center;margin:14px 0 0;background:#fff4e8;color:#7a3b00;border:1.5px solid #ffcf9e;border-radius:14px;padding:10px 14px;font-weight:800;font-size:14px;text-decoration:none}.season-b span{font-size:16px}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .season-b{background:#2b2016;color:#ffcf9e;border-color:#5a3a1c}}
.bar{position:fixed;left:0;right:0;bottom:0;z-index:20;display:flex;justify-content:center;gap:8px;padding:10px 16px calc(10px + env(safe-area-inset-bottom));background:var(--surface);border-top:1px solid var(--line);box-shadow:0 -6px 20px rgba(0,0,0,.08)}
.bar a{flex:1;max-width:240px;text-align:center;font-weight:800;font-size:14.5px;text-decoration:none;border-radius:999px;padding:10px 12px;border:1.5px solid var(--brand);color:var(--brand)}.bar a.go{background:var(--brand);color:var(--brand-ink)}
body{padding-bottom:76px}
.keep p{margin:0}.keep .cta{margin:0 6px 8px 0}`;
function bar(up, isDo) {
  return `<nav class="bar" aria-label="Explore"><a class="go" href="${up}?near">📍 Food near me</a><a href="${up}${isDo ? "?do" : ""}">🗺 Full map</a></nav>`;
}
function keep(cfg) {
  return `<section class="like keep" id="keep"><h2>Keep exploring</h2><p><a class="cta" href="../?near">📍 Restaurants near me</a><a class="cta" href="../">🗺 All 600+ spots on the map</a></p></section>${likes(cfg, "More guides you'll like")}`;
}

const guideSection = (s, i) => `<section class="guide" id="g${i}"><h2>${esc(s.h)}</h2>${s.p.map(t => `<p>${t}</p>`).join("")}</section>`;
function page(cfg, spots) {
  const url = SITE + cfg.slug + "/";
  const others = HAND_PAGES.concat(PAGES.filter(o => o !== cfg), EXTRA_GUIDES).map(o => `<a href="../${o.slug}/">${esc(o.h1)}</a>`).join("");
  const ld = {
    "@context": "https://schema.org", "@type": "ItemList", name: cfg.h1, numberOfItems: spots.length,
    itemListElement: spots.map((p, i) => ({"@type": "ListItem", position: i + 1, item: {"@type": cfg.kind === "do" ? "TouristAttraction" : "Restaurant", name: p.n, ...(p.d ? {description: p.d} : {}), address: {"@type": "PostalAddress", addressLocality: p.area === "MarshWalk" ? "Murrells Inlet" : p.area, addressRegion: "SC"}, ...(p.web ? {url: p.web} : {})}})),
  };
  return `<!doctype html>
<html lang="en">
<head>
${GTAG}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(cfg.title)} | Grand Strand Eats</title>
<meta name="description" content="${esc(cfg.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Grand Strand Eats"><meta property="og:title" content="${esc(cfg.title)}"><meta property="og:description" content="${esc(cfg.desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}share-v2.png"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0e7c86">
<link rel="icon" href="../icon-192.png" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
${cfg.faq ? `<script type="application/ld+json">${JSON.stringify({"@context": "https://schema.org", "@type": "FAQPage", mainEntity: cfg.faq.map(([q, a]) => ({"@type": "Question", name: q, acceptedAnswer: {"@type": "Answer", text: a}}))})}</script>` : ""}
<style>
:root{--bg:#f6f3ee;--surface:#fff;--ink:#14212b;--muted:#5d6b75;--line:#e6e0d6;--brand:#0e7c86;--brand-ink:#fff;--sun:#ff8a3d;--chip:#eef2f2}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#0f161b;--surface:#172229;--ink:#ecf2f4;--muted:#9aa9b2;--line:#24333c;--brand:#2cc0c9;--brand-ink:#06252a;--chip:#1f2d35}}
:root[data-theme="dark"]{--bg:#0f161b;--surface:#172229;--ink:#ecf2f4;--muted:#9aa9b2;--line:#24333c;--brand:#2cc0c9;--brand-ink:#06252a;--chip:#1f2d35}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:"Plus Jakarta Sans",system-ui,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased}
.wrap{max-width:760px;margin:0 auto;padding:0 16px 60px}
header{display:flex;align-items:center;gap:10px;padding:14px 0;border-bottom:1px solid var(--line)}
header a{color:inherit;text-decoration:none;font-weight:800;font-size:17px;display:flex;align-items:center;gap:10px}
.logo{width:32px;height:32px;border-radius:50%;object-fit:cover;display:block}
h1{font-size:30px;line-height:1.15;letter-spacing:-.03em;margin:26px 0 10px}
.intro{color:var(--muted);font-size:16px;margin:0 0 14px}
.cta{display:inline-block;background:var(--brand);color:var(--brand-ink);font-weight:800;text-decoration:none;border-radius:999px;padding:10px 16px;margin:4px 0 8px}
.count{font-size:13px;color:var(--muted);font-weight:600;margin:16px 0 8px}
ol{list-style:none;padding:0;margin:0}
.spot{display:grid;grid-template-columns:52px 1fr;gap:12px;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:12px;margin-bottom:10px}
.em{font-size:30px;text-align:center}
h3{margin:0;font-size:17px;letter-spacing:-.02em}
.meta{font-size:13.5px;color:var(--muted)}
.hol{font-size:13.5px;font-weight:600;margin:5px 0 2px}
.near{font-size:13.5px;margin:6px 0 2px}.near a{color:var(--brand);font-weight:700}
.like{margin:22px 0}.like h2{font-size:20px;margin:0 0 10px}.like div{display:grid;grid-template-columns:1fr;gap:10px}@media(min-width:640px){.like div{grid-template-columns:1fr 1fr}}.like a{display:flex;justify-content:space-between;align-items:center;gap:10px;background:var(--surface,#fff);border:1.5px solid var(--line,#e6e0d6);border-radius:14px;padding:12px 14px;font-weight:700;font-size:15px;color:var(--ink,#14212b);text-decoration:none}.like a span{color:var(--brand);font-weight:800}
.jump{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:10px 0 4px;font-size:13px}.jump b{color:var(--muted);font-weight:700;margin-right:2px}.jump a{font-weight:700;text-decoration:none;color:var(--ink);background:var(--chip);border-radius:999px;padding:5px 11px}
[id]{scroll-margin-top:14px}html{scroll-behavior:smooth}
.tags{display:flex;gap:5px;flex-wrap:wrap;margin:6px 0 2px}
.tag{font-size:11.5px;font-weight:700;background:var(--chip);border-radius:8px;padding:3px 7px}
.acts{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}
.acts a,.box a{font-size:12.5px;font-weight:800;text-decoration:none;color:var(--brand);border:1.5px solid var(--line);border-radius:10px;padding:5px 9px}
.box{background:var(--surface);border:1.5px dashed var(--brand);border-radius:16px;padding:14px;margin:24px 0}
.box h2{font-size:17px;margin:0 0 10px;letter-spacing:-.02em}
.box div{display:flex;flex-wrap:wrap;gap:6px}
.box p{font-size:11.5px;color:var(--muted);margin:8px 0 0}
.note{font-size:12.5px;color:var(--muted);background:var(--chip);border-radius:12px;padding:10px 12px;margin:18px 0}
.guide{margin:26px 0}.guide h2{font-size:21px;letter-spacing:-.02em;margin:0 0 8px}.guide p{font-size:15.5px;margin:0 0 12px}.faq h3{font-size:16px;margin:14px 0 4px}
.box.local p{font-size:15.5px;color:var(--ink);margin:0 0 10px}.box.local p a{font-size:inherit;border:0;padding:0;color:var(--brand);font-weight:700}.box.local .by{font-size:13px;color:var(--muted);font-style:italic;margin:0}
.tips ul{margin:0;padding-left:20px}.tips li{font-size:14.5px;margin:5px 0}
footer{font-size:12px;color:var(--muted);border-top:1px solid var(--line);padding-top:14px;margin-top:20px}
${BAR_CSS}
</style>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1963548887313701" crossorigin="anonymous"></script>
</head>
<body>
<div class="wrap">
<header><a href="../"><img class="logo" src="../logo.jpg" alt="" width="32" height="32">Grand Strand Eats</a></header>
${banner(cfg.slug, "../")}
<h1>${esc(cfg.h1)}</h1>
<p class="intro">${esc(cfg.intro)}</p>
<a class="cta" href="../${cfg.kind === "do" ? "?do" : ""}">🗺 See them on the map</a>
${jump(cfg)}
${cfg.local ? `<section class="box local"><h2>From a local</h2>${cfg.local.map(t => `<p>${t}</p>`).join("")}<p class="by">— A Grand Strand local</p></section>` : ""}
${cfg.leadGuide !== undefined ? guideSection(cfg.guide[cfg.leadGuide], cfg.leadGuide) + "\n" : ""}<div class="count">${cfg.kind === "do" ? `${spots.length} things to do` : `${spots.length} local spots · no chains`}</div>
<ol id="list">
${spots.map(p => spot(p, cfg.notes && cfg.notes[p.id])).join("\n")}
</ol>
${likes(cfg)}
${cfg.guide ? cfg.guide.map((s, i) => i === cfg.leadGuide ? "" : guideSection(s, i)).filter(Boolean).join("\n") : ""}
${cfg.tips ? `<div class="box tips" id="tips"><h2>Local tips</h2><ul>${cfg.tips.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
${cfg.faq ? `<section class="guide faq" id="faq"><h2>Common questions</h2>${cfg.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}</section>` : ""}
<div class="note">Hours, prices and vibes change, and some listings are still being checked. Call ahead or check the ${cfg.kind === "do" ? "attraction" : "restaurant"}'s website before you go. Know a local spot we're missing? Tell us on our <a href="https://www.facebook.com/profile.php?id=61596237747958">Facebook page</a>.</div>
<div class="box"><h2>${cfg.kind === "do" ? "Book tours, cruises & shows" : "After dinner: things to do on the Grand Strand"}</h2><div>${TODO.map(([e, label, q]) => `<a href="${GYG(q)}" target="_blank" rel="noopener sponsored">${e} ${label}</a>`).join("")}</div><p>Booked through GetYourGuide. Affiliate links.</p></div>
<div class="box" id="stay"><h2>Where to stay</h2><div>${cfg.stay.map(a => `<a href="${STAY(a)}" target="_blank" rel="noopener sponsored">🏨 Hotels in ${a}</a>`).join("")}</div><p>Hotel search through Stay22. Affiliate links.</p></div>
${keep(cfg)}
<div class="box"><h2>More Grand Strand guides</h2><div>${others}</div></div>
<footer>Grand Strand Eats is a free map of local Myrtle Beach and Grand Strand restaurants. Locations come from OpenStreetMap. Some links are affiliate links: if you book a tour, activity or stay through them, we may earn a small commission at no extra cost to you. Spots marked Featured in the app may be paid placements; every other listing is free. See a spot that has closed, moved or has wrong info? <a href="mailto:hello@grandstrandeats.com?subject=Update%20for%20Grand%20Strand%20Eats" target="_blank" rel="noopener" style="color:var(--brand);font-weight:700">Email us</a> and we will fix it. Own a local restaurant? <a href="../for-restaurants/" style="color:var(--brand);font-weight:700">Get it featured</a>.${INFO_LINKS}</footer>
</div>
${bar("../", cfg.kind === "do")}
</body>
</html>
`;
}

// About / Privacy / Contact: plain text pages that reuse the guide page styles.
const FB = "https://www.facebook.com/profile.php?id=61596237747958";
const UPDATED = "November 5, 2026";
const INFO = [
  {
    slug: "about", title: "About Grand Strand Eats", fullTitle: "About Grand Strand Eats: Local Myrtle Beach Food Guide", h1: "About Grand Strand Eats",
    desc: "Grand Strand Eats is a free map of local, non-chain restaurants from Little River to Pawleys Island. Here is how the listings are chosen and checked.",
    body: `<p>Grand Strand Eats is a free map of local restaurants along South Carolina's Grand Strand, from Little River and North Myrtle Beach down through Myrtle Beach, Surfside, Garden City, Murrells Inlet and Pawleys Island. It is an independent site run by Christy, and it is not connected to any restaurant, tourism board or chamber of commerce.</p>
<h2>Why local spots only</h2>
<p>National chains are easy to find. The independent seafood shacks, pancake houses, breweries and marsh-side grills are harder to sort through when you're visiting, or even when you live here. So the map leaves chains out and keeps the focus on places that are only on the Grand Strand.</p>
<h2>Where the listings come from</h2>
<p>About 120 spots were picked and written up by hand. The rest come from OpenStreetMap, a free map that anyone can edit. For those, the price level and vibe are often a best guess from the type of food until someone checks them. We check listings against each restaurant's own website and Facebook page a few at a time, and fix hours, prices and addresses when they change.</p>
<p>Restaurants open, close and change hours all the time, especially between seasons. Please call ahead or check the restaurant's site before you go.</p>
<h2>How the site makes money</h2>
<p>Every listing is free. Spots marked ⭐ Featured may be paid placements, and that label is always shown. Some links to tours, activities and hotels are affiliate links through GetYourGuide and Stay22: if you book through them, we may earn a small commission at no extra cost to you. Paid placement never changes what we write about a restaurant.</p>
<h2>Help keep it right</h2>
<p>Know a local spot we're missing, or see hours that are wrong? See the <a href="../contact/">contact page</a>. Restaurant owners are welcome to send updates too.</p>`,
  },
  {
    slug: "privacy", title: "Privacy Policy", h1: "Privacy policy",
    desc: "How Grand Strand Eats handles your information: no accounts, no tracking of saved spots, and what the map, hosting and affiliate partners can see.",
    body: `<p><em>Last updated January 1, 2027</em></p>
<p>Grand Strand Eats (grandstrandeats.com) does not ask you to sign up to use the site. We only get your name or contact details if you choose to send them to us, such as through a form or email.</p>
<h2>Grand Strand Cleans requests</h2>
<p>If you request a cleaner or sign up as one, we receive the details you enter, such as your name, phone number, email and town. We use them to match homeowners with cleaners. Homeowner requests are shared with up to 3 cleaners, who may pay us for leads. To have your details deleted, email hello@grandstrandeats.com.</p>
<h2>Saved spots and "Near me"</h2>
<p>Spots you save are kept in your own browser's local storage. They stay on your device and are never sent to us. If you tap "Near me," your browser asks for permission to share your location. Your location is used only inside your browser to sort the list by distance. It is not sent to us or stored.</p>
<h2>Offline use</h2>
<p>The site saves a copy of its own files in your browser so it loads quickly and works with a weak signal at the beach. You can clear this at any time by clearing your browser's site data.</p>
<h2>Services that load with the site</h2>
<p>Like any website, these services receive your IP address and basic browser information when your browser loads files from them:</p>
<ul>
<li>GitHub Pages, which hosts the site and may keep server logs for security.</li>
<li>Google Fonts, for the site's font.</li>
<li>Tally, which runs our forms and stores what you submit in them.</li>
<li>OpenFreeMap, for the map tiles, and cdnjs and unpkg, for the map code.</li>
</ul>
<h2>Affiliate links</h2>
<p>Some links go to GetYourGuide and to hotel searches through Stay22 and Booking.com. When you click one of these, those companies may set cookies so they can tell that your booking came from us. Their own privacy policies apply on their sites.</p>
<h2>Advertising</h2>
<p>This site uses Google AdSense to show ads. Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this website or other websites. Google's use of advertising cookies lets it and its partners serve ads to you based on your visits to this and other sites. You can opt out of personalized advertising in <a href="https://www.google.com/settings/ads" rel="noopener">Google's Ads Settings</a>, or opt out of some other vendors' cookies at <a href="https://www.aboutads.info/choices/" rel="noopener">aboutads.info</a>.</p>
<h2>Analytics</h2>
<p>We use Google Analytics to count visits and see which pages are popular. It sets cookies and collects things like the pages you view, roughly where you are (city level), and the device and browser you use. We do not see your name or contact details. You can opt out with Google&#39;s <a href="https://tools.google.com/dlpage/gaoptout">Analytics opt-out add-on</a> or by blocking cookies. See <a href="https://policies.google.com/technologies/partner-sites">how Google uses this data</a>.</p>
<h2>Children</h2>
<p>This site is meant for a general audience and does not knowingly collect information from children under 13.</p>
<h2>Changes and questions</h2>
<p>If this policy changes, the date at the top will change too. Questions? See the <a href="../contact/">contact page</a>.</p>`,
  },
  {
    slug: "for-restaurants", title: "Get Your Restaurant Featured | For Restaurant Owners", h1: "Get your restaurant featured on Grand Strand Eats",
    desc: "Local Grand Strand restaurants: get a Featured listing on Grand Strand Eats. First month free, then $25/month founding price for the first 10 restaurants.",
    body: `<p>Grand Strand Eats is a free local guide to independent restaurants from North Myrtle Beach to Pawleys Island. Every local restaurant is listed for free. A Featured listing helps visitors find you first.</p>
<p class="season">☀️ <strong>Busy season is closer than it looks.</strong> Visitors start planning spring break and summer trips in the new year, and they're searching for where to eat before they ever arrive. Start your free month now, and your listing will be working for you before the crowds show up.</p>
<p><a class="cta" href="mailto:hello@grandstrandeats.com?subject=Featured%20listing">📧 Email us to get featured</a></p>
<h2>What you get</h2>
<ul class="get">
<li><b>⭐ Featured badge</b>Your card is highlighted and marked Featured on the map.</li>
<li><b>Shown first</b>Featured restaurants appear at the top of the map's restaurant list.</li>
<li><b>Your photos and description</b>We add your photos and a short write-up to your restaurant's own page.</li>
<li><b>Up-to-date info</b>Send us new hours, menus or specials any time and we'll update them.</li>
<li><b>A monthly update</b>A short email each month with how many people viewed your page.</li>
</ul>
<h2>Pricing</h2>
<div class="price">
<div class="pr hi"><small>Start here</small><strong>Free</strong><span>Your first month, no strings</span></div>
<div class="pr"><small>Founding price</small><strong>$25/mo</strong><span>First 10 restaurants only. Locked in for as long as you stay featured.</span></div>
<div class="pr"><small>Regular price</small><strong>$49/mo</strong><span>After the founding spots are gone</span></div>
</div>
<p class="fine">No contract. Cancel any time by replying to any email from us. Featured listings are always labeled, and featured restaurants never get fake reviews or ratings.</p>
<h2>How to sign up</h2>
<p>Email <a href="mailto:hello@grandstrandeats.com?subject=Featured%20listing">hello@grandstrandeats.com</a> with your restaurant's name and the best way to reach you. We'll set up your free month within a few days.</p>
<h2>Common questions</h2>
<h3>Is my restaurant already listed?</h3><p>Probably. We list local, non-chain restaurants across the Grand Strand. If you're missing, email us and we'll add you for free.</p>
<h3>Can chains be featured?</h3><p>No. Grand Strand Eats is only for local, independent restaurants.</p>
<h3>How do I pay?</h3><p>After your free month, we email you a simple monthly invoice you can pay by card.</p>
<h3>Can I cancel?</h3><p>Yes, any time. Your restaurant stays on the map for free.</p>`,
  },
  {
    slug: "contact", title: "Contact Grand Strand Eats", fullTitle: "Contact Grand Strand Eats", h1: "Contact us",
    desc: "Suggest a local Grand Strand restaurant, report wrong hours or prices, or ask about a Featured listing.",
    body: `<p>The quickest way to reach Grand Strand Eats is to email <a href="mailto:hello@grandstrandeats.com">hello@grandstrandeats.com</a>. You can also message our <a href="${FB}">Facebook page</a>. We read every message.</p>
<h2>Good reasons to get in touch</h2>
<ul>
<li><strong>Suggest a spot.</strong> Know a local, non-chain restaurant, food truck or brewery we're missing? Tell us its name and town.</li>
<li><strong>Fix a listing.</strong> Wrong hours, a closed restaurant, a bad address or a price that's off? Let us know and we'll check it.</li>
<li><strong>Restaurant owners.</strong> Send your current hours and menu link, or ask about a <a href="../for-restaurants/">⭐ Featured listing</a>.</li>
</ul>
<p><a class="cta" href="mailto:hello@grandstrandeats.com">✉️ Email us</a> <a class="cta" href="${FB}">💬 Message us on Facebook</a></p>`,
  },
];

const INFO_CSS = `.prose h2{font-size:19px;letter-spacing:-.02em;margin:26px 0 6px}.prose p,.prose li{font-size:15.5px}.prose a:not(.cta){color:var(--brand);font-weight:700}.prose ul{padding-left:20px}.prose h3{font-size:16px;margin:16px 0 4px}.prose h3+p{margin-top:0}
.season{background:var(--chip);border-radius:12px;padding:12px 14px}
.prose ul.get{list-style:none;padding:0;display:grid;gap:8px}.get li{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px 14px}.get b{display:block}
.price{display:grid;grid-template-columns:1fr;gap:10px}@media(min-width:600px){.price{grid-template-columns:1fr 1fr 1fr}}
.pr{background:var(--surface);border:1.5px solid var(--line);border-radius:16px;padding:16px;text-align:center}.pr.hi{border:2px solid var(--brand)}
.pr small{display:block;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:var(--brand)}.pr strong{display:block;font-size:30px;letter-spacing:-.03em;margin:4px 0}.pr span{font-size:13.5px;color:var(--muted)}
.fine{font-size:13.5px;color:var(--muted)}`;
const INFO_LINKS = `<div style="margin-top:8px;font-weight:700"><a href="../about/" style="color:var(--brand)">About</a> · <a href="../privacy/" style="color:var(--brand)">Privacy</a> · <a href="../contact/" style="color:var(--brand)">Contact</a> · <a href="../for-restaurants/" style="color:var(--brand)">For restaurants</a></div>`;

function infoPage(cfg, style) {
  const url = SITE + cfg.slug + "/";
  return `<!doctype html>
<html lang="en">
<head>
${GTAG}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(cfg.fullTitle || cfg.title + " | Grand Strand Eats")}</title>
<meta name="description" content="${esc(cfg.desc)}">
<link rel="canonical" href="${url}">
<script type="application/ld+json">${JSON.stringify({"@context": "https://schema.org", "@type": ({about: "AboutPage", contact: "ContactPage"})[cfg.slug] || "WebPage", name: cfg.h1, description: cfg.desc, url, isPartOf: {"@type": "WebSite", name: "Grand Strand Eats", url: SITE}})}</script>
<meta property="og:type" content="website"><meta property="og:site_name" content="Grand Strand Eats"><meta property="og:title" content="${esc(cfg.title)}"><meta property="og:description" content="${esc(cfg.desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}share-v2.png">
<meta name="theme-color" content="#0e7c86">
<link rel="icon" href="../icon-192.png" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
${style.replace("</style>", INFO_CSS + "\n</style>")}
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1963548887313701" crossorigin="anonymous"></script>
</head>
<body>
<div class="wrap">
<header><a href="../"><img class="logo" src="../logo.jpg" alt="" width="32" height="32">Grand Strand Eats</a></header>
<h1>${esc(cfg.h1)}</h1>
<div class="prose">
${cfg.body}
</div>
<div class="box"><h2>Grand Strand guides</h2><div>${HAND_PAGES.concat(PAGES).map(o => `<a href="../${o.slug}/">${esc(o.h1)}</a>`).join("")}</div></div>
<footer>Grand Strand Eats is a free map of local Myrtle Beach and Grand Strand restaurants.${INFO_LINKS}</footer>
</div>
${bar("../")}
</body>
</html>
`;
}

// "What Myrtle Beach locals recommend": her r/MyrtleBeach thread, 2026-11-25. Only what commenters said; never name or link Reddit users.
// [name, place id (site listing) or null, area shown when there is no id, what they mentioned]
const LOCALS_TOP = [
  ["Inlet Crab House", 32, "", "Shrimp and flounder dinners, and the grouper basket."],
  ["Dagwood's", [167, 666], "", "A family favorite since the late 1990s."],
  ["Little Pigs BBQ", 89, "62nd Ave N", "Pulled pork sandwich and banana pudding."],
  ["Hot Fish Club", 492],
  ["Hook and Barrel", 1],
  ["Chuck Wagon", null, "", "Hot dogs and fries."],
  ["Simply Southern Smokehouse", 60, "", "All-you-can-eat BBQ and Cheerwine floats."],
  ["Manny's NY Deli", null],
];
const LOCALS_ONCE = [
  ["Big Mike's Soul Food", 61, "16th Ave N", "Pork chops."],
  ["Villa Romana", 52, "", "Zucchini boats and the steak Caesar."],
  ["Socastee Station", 344, "", "Italian spring rolls and the buffalo fried chicken sandwich."],
  ["Neal's Creekhouse", 639, "", "Fried chicken livers over grits."],
  ["Rockefellers", 113],
  ["Benito's", null, "North Myrtle Beach"],
  ["La Poblanita", null, "", "Handmade tortillas."],
  ["True BBQ", 668, "", "Dry rubbed ribs, smoked chicken, brisket and macaroni salad. Open Thursday to Saturday."],
  ["Barnacle Bill's", null, "Murrells Inlet", "Shrimp night."],
  ["The Finish Line", 679, "", "Fried bologna sandwich."],
  ["Margaritas Mexican", null, "Hwy 17, north end"],
  ["Gino's Pizza", null, "Surfside", "The lunch special. A commenter said it may have moved."],
  ["Villa Tuscanna", 107],
  ["Toscana Italian Kitchen", 51],
  ["Sun City Cafe", null, "", "Fish tacos."],
  ["The Chicken Joint", 678],
  ["Bruisers Burgers", 175, "Surfside Beach"],
  ["The Grumpy Mustache", 650, "Murrells Inlet"],
  ["Villa Romana", 52],
  ["Crab Catchers On The Waterfront", 680, "Little River"],
  ["Benny's Trattoria", 106, "North Myrtle Beach"],
  ["Dagwood's Deli & Sports Bar", [167, 666]],
  ["The Knot at Windy Hill", 405],
  ["J-Mike's Flavor Station", 658],
  ["Chestnut Hill", 683],
  ["Ciao Italian Restaurant", 684],
  ["Little Italy", 685],
  ["Thoroughbreds", 234],
  ["Cantina Imperfecto", null],
  ["Flamingo Grill", 46],
  ["Carolina Hot Chicken", null],
  ["Cape Fear Seafood", null],
  ["Dead Dog Saloon", 15],
  ["Sea Captain's House", 4],
  ["Frank's", 133],
  ["Cafe Old Vienna", 667, "", "Excellent Bavarian food."],
  ["AARIV Indian Cuisine", 674, "", "Samosa chaat, bhel puri, masalas and curries. They can make it very spicy."],
  ["Capriccio", 476, "38th Ave N", "Authentic Italian that a commenter called hidden."],
  ["21 Main Prime Steakhouse", 119, "", "A high-end steakhouse experience."],
  ["Sea Glass", null, "", "A high-end steakhouse experience."],
  ["Blueberry's Grill", [12, 499], "", "Breakfast and brunch on weekends. Call ahead and put your name on the list, because the wait can be long."],
  ["New York Prime", 675],
  ["O.A.K. Prime Kitchen and Bar", 676],
  ["Joe's Bar & Grill", 120],
  ["Mr. Fish Seafood Market & Grill", 430],
  ["Odori Japanese Steakhouse", 682],
  ["Burky's Grill", 681],
  ["Maggi D's", 677],
];
function localCard([name, ids, where, said]) {
  const found = [].concat(ids || []).map(id => { const p = PLACES.find(x => x.id === id); if (!p) throw new Error("locals page: no place " + id); return p; });
  const area = p => p.area === "MarshWalk" ? "MarshWalk, Murrells Inlet" : p.area;
  const meta = found.length ? [...found.map(area), where].filter(Boolean).join(found.length > 1 ? " & " : " · ") : where;
  const slugs = found.filter(p => SPOT_SLUG[p.id]);
  const title = slugs.length ? `<a href="../spot/${SPOT_SLUG[slugs[0].id]}/">${esc(name)}</a>` : esc(name);
  const acts = found.map(p => {
    const label = found.length > 1 ? " (" + p.area + ")" : "";
    const dir = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.n.replace(/ \(.*\)$/, "") + ", " + p.area + ", SC")}`;
    return `${SPOT_SLUG[p.id] ? `<a href="../spot/${SPOT_SLUG[p.id]}/">Details${esc(label)}</a>` : ""}<a href="${dir}" target="_blank" rel="noopener">Directions${esc(label)}</a>`;
  }).join("");
  const em = found.length ? found[0].e : "🍽";
  return `<li class="spot"><div class="em">${em}</div><div><h3 style="margin:0">${title}</h3>${meta ? `<div class="meta">${esc(meta)}</div>` : ""}${said ? `<div class="hol">${esc(said)}</div>` : ""}${acts ? `<div class="acts">${acts}</div>` : ""}</div></li>`;
}
const LOCALS_PAGE = {
  slug: "what-myrtle-beach-locals-recommend", title: "What Myrtle Beach Locals Recommend: Where They Eat", h1: "What Myrtle Beach locals recommend",
  desc: "We asked locals on Reddit where they actually eat on the Grand Strand. Here are the restaurants they named, with the dishes they mentioned.",
  body: `<p>We asked locals on Reddit where they actually eat. These places came up again and again.</p>
<h2>Recommended more than once</h2>
<ol>${LOCALS_TOP.map(localCard).join("\n")}</ol>
<h2>Also mentioned</h2>
<p>Each of these got one mention.</p>
<ol>${LOCALS_ONCE.map(localCard).join("\n")}</ol>
<p class="fine">Dishes and notes are what commenters told us in November 2026, and we haven't checked them all. Menus, hours and locations change, so call ahead before you go.</p>
<p><a class="cta" href="../share-your-pick/">🙋 Share your Local Pick</a> <a class="cta" href="../">🗺 See the map</a></p>`,
};

const urls = [SITE, ...HAND_PAGES.concat(EXTRA_GUIDES, [{slug: "for-rental-hosts"}, {slug: "cleans"}]).map(o => SITE + o.slug + "/")];
for (const cfg of PAGES) {
  let spots = cfg.kind === "do" ? THINGS.filter(cfg.match) : sortSpots(PLACES.filter(cfg.match));
  if (cfg.slug === "murrells-inlet-restaurants") spots = spots.filter(p => p.area === "MarshWalk").concat(spots.filter(p => p.area !== "MarshWalk"));
  const dir = path.join(ROOT, cfg.slug);
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, "index.html"), page(cfg, spots));
  urls.push(SITE + cfg.slug + "/");
  console.log(cfg.slug, spots.length);
}

const STYLE = page(PAGES[0], []).match(/<style>[\s\S]*?<\/style>/)[0];
for (const cfg of INFO.concat(LOCALS_PAGE)) {
  const dir = path.join(ROOT, cfg.slug);
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, "index.html"), infoPage(cfg, STYLE));
  if (cfg !== LOCALS_PAGE) urls.push(SITE + cfg.slug + "/");
  console.log(cfg.slug);
}

// Restaurant pages
const DAY_NAME = {Mo: "Mon", Tu: "Tue", We: "Wed", Th: "Thu", Fr: "Fri", Sa: "Sat", Su: "Sun"};
const clock = (H, M) => { H = +H % 24; return (H % 12 || 12) + (M !== "00" ? ":" + M : "") + (H < 12 ? " AM" : " PM"); };
const fmtHours = h => h.split(";").map(r => r.trim()).filter(r => r && !/^PH/.test(r)).map(r => r
  .replace(/^Mo-Su\b/, "Daily").replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/g, d => DAY_NAME[d])
  .replace(/(\d{1,2}):(\d\d)/g, (m, H, M) => clock(H, M)).replace(/\boff\b/i, "closed").replace(/,(?=\S)/g, ", ").replace(/-/g, " – "));
const town = p => p.area === "MarshWalk" ? "Murrells Inlet" : ["Boardwalk", "Downtown", "Market Common", "Carolina Forest", "Socastee"].includes(p.area) ? "Myrtle Beach" : p.area;
const where = p => town(p) === p.area ? p.area : p.area + ", " + town(p);
const phone = t => t.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
const dist = (a, b) => { const R = 6371, x = (b.lon - a.lon) * Math.PI / 180 * Math.cos((a.lat + b.lat) * Math.PI / 360), y = (b.lat - a.lat) * Math.PI / 180; return R * Math.hypot(x, y); };
const EAT_PAGES = PAGES.filter(c => c.kind !== "do");
const SKIP_NOTES = /thanksgiving/;

// Spot pages with no "What to know" notes are thin (name/address/hours only): noindex + left out of the sitemap (AdSense "low value content", 2026-11-17).
function spotNotes(p) {
  const guides = EAT_PAGES.filter(c => c.match(p));
  return [...new Set([p.d, ...guides.filter(c => c.notes && !SKIP_NOTES.test(c.slug)).map(c => c.notes[p.id]), ...(p.more || [])].filter(Boolean))];
}

// No ad code on hidden (noindex) pages: AdSense should only see the pages with real content (2026-11-30).
const AD_TAG = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1963548887313701" crossorigin="anonymous"></script>';
function spotPage(p) {
  const slug = SPOT_SLUG[p.id], url = SITE + "spot/" + slug + "/";
  const cuisine = p.c.replace(/ · /g, ", ");
  const hours = p.h ? fmtHours(p.h) : [];
  const addr = (p.hn || "").split(" · ")[0];
  const hasAddr = /^\d/.test(addr);
  const guides = EAT_PAGES.filter(c => c.match(p));
  const notes = spotNotes(p);
  // A pick with no dish is one short sentence: too thin on its own to make a page indexable.
  const robots = notes.length || p.lp?.o ? "" : '<meta name="robots" content="noindex, follow">\n';
  const nearby = PLACES.filter(o => o !== p && SPOT_SLUG[o.id]).map(o => [dist(p, o), o]).sort((a, b) => a[0] - b[0]).slice(0, 6);
  // "More <food> spots": same main food type, nearest first, not already in the nearby list.
  const foodKey = p.c.split(" · ")[0].toLowerCase();
  const similar = PLACES.filter(o => o !== p && SPOT_SLUG[o.id] && !nearby.some(([, x]) => x === o) && o.c.toLowerCase().split(" · ").includes(foodKey)).map(o => [dist(p, o), o]).sort((a, b) => a[0] - b[0]).slice(0, 4);
  const tags = p.tags.filter(t => TAG_LABEL[t]).map(t => TAG_LABEL[t]);
  const priceWord = ["", "inexpensive", "moderately priced", "pricier", "high-end"][p.p || 0];
  const PROPER = /^(BBQ|[A-Z][a-z]+an|[A-Z][a-z]+ese|[A-Z][a-z]+ish|Greek|Thai|Cajun|Lowcountry|Tex|Mex|Latin|Asian|Creole|French|Southern|New|York|Philly|Chicago|Buffalo|Carolina|Hibachi|Poke|Ramen|Tapas|Pho|Gyro|Gyros)$/;
  const parts = p.c.split(" · ").map(t => t.split(/(\W+)/).map(w => PROPER.test(w) ? w : w.toLowerCase()).join(""));
  const phrase = parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] : parts[0];
  const kind = /restaurant|bar|cafe|café|grill|deli|bakery|shack|pub|truck|diner|brewery|market|show|steakhouse|house|shop|stand/i.test(p.c) ? phrase + " spot" : phrase + " restaurant";
  const lead = `${p.n} is ${priceWord ? (/^[aeiou]/.test(priceWord) ? "an " : "a ") + priceWord + " " : (/^[aeiou]/i.test(kind) ? "an " : "a ")}${kind} in ${where(p)}, South Carolina.`;
  const title = `${p.n}, ${town(p)} SC: Hours, Phone & Directions`;
  const desc = `${lead} ${hours.length ? "Hours, " : ""}${p.tel ? "phone, " : ""}directions and nearby local places to eat on the Grand Strand.`.slice(0, 300);
  const dir = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.n + ", " + (hasAddr ? addr + ", " : "") + town(p) + ", SC")}`;
  const faq = [];
  if (hours.length) faq.push([`What are ${p.n}'s hours?`, `${p.n} is usually open ${hours.join("; ")}. Hours change by season, so call or check their website before you go.`]);
  faq.push([`Where is ${p.n}?`, `${p.n} is in ${where(p)}, SC${hasAddr ? " at " + addr : ""}.${nearby.length ? " Nearby local spots include " + nearby.slice(0, 3).map(([, o]) => o.n).join(", ") + "." : ""}`]);
  if (p.tel) faq.push([`What is ${p.n}'s phone number?`, `You can call ${p.n} at ${phone(p.tel)}.`]);
  const ld = {"@context": "https://schema.org", "@type": "Restaurant", name: p.n, url, servesCuisine: p.c.split(" · "), ...(p.p ? {priceRange: price(p)} : {}), ...(p.tel ? {telephone: p.tel} : {}), ...(p.web ? {sameAs: [p.web]} : {}),
    address: {"@type": "PostalAddress", ...(hasAddr ? {streetAddress: addr} : {}), addressLocality: town(p), addressRegion: "SC", addressCountry: "US"},
    geo: {"@type": "GeoCoordinates", latitude: p.lat, longitude: p.lon}, ...(p.ph ? {image: p.ph.map(([f]) => SITE + "img/spot/" + f)} : {}), ...(p.h ? {openingHours: p.h.split(";").map(r => r.trim()).filter(r => r && !/off|closed|^PH/i.test(r))} : {})};
  const crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{"@type": "ListItem", position: 1, name: "Grand Strand Eats", item: SITE}, ...(guides[0] ? [{"@type": "ListItem", position: 2, name: guides[0].h1, item: SITE + guides[0].slug + "/"}] : []), {"@type": "ListItem", position: guides[0] ? 3 : 2, name: p.n, item: url}]};
  const MON = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  return `<!doctype html>
<html lang="en">
<head>
${GTAG}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | Grand Strand Eats</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Grand Strand Eats"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${p.ph ? SITE + "img/spot/" + p.ph[0][0] : SITE + "share-v2.png"}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0e7c86">
<link rel="icon" href="../../icon-192.png" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script type="application/ld+json">${JSON.stringify(crumbs)}</script>
<script type="application/ld+json">${JSON.stringify({"@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({"@type": "Question", name: q, acceptedAnswer: {"@type": "Answer", text: a}}))})}</script>
${robots}${STYLE.replace("</style>", ".facts{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:14px;margin:14px 0}.facts dt{font-size:12px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-top:8px}.facts dt:first-child{margin-top:0}.facts dd{margin:2px 0 0;font-size:15px}.crumb{font-size:13px;color:var(--muted);margin-top:14px}.crumb a{color:var(--brand);font-weight:700;text-decoration:none}</style>")}
${robots ? "" : AD_TAG}
</head>
<body>
<div class="wrap">
<header><a href="../../"><img class="logo" src="../../logo.jpg" alt="" width="32" height="32">Grand Strand Eats</a></header>
${banner("", "../../")}
<div class="crumb"><a href="../../">Map</a>${guides[0] ? ` › <a href="../../${guides[0].slug}/">${esc(guides[0].h1)}</a>` : ""}</div>
<h1>${p.e} ${esc(p.n)}</h1>
<p class="intro"><strong>${esc(lead)}</strong>${p.v ? ` We last checked this listing in ${MON[+p.v.slice(5, 7) - 1]} ${p.v.slice(0, 4)}.` : ""}</p>
<div class="acts">${p.tel ? `<a href="tel:${p.tel}">📞 Call</a>` : ""}${p.web ? `<a href="${esc(p.web)}" target="_blank" rel="noopener">Website</a>` : ""}<a href="${dir}" target="_blank" rel="noopener">Directions</a></div>
<dl class="facts">
<dt>Location</dt><dd>${esc(hasAddr ? addr + ", " + town(p) + ", SC" : where(p) + ", SC")}</dd>
<dt>Food</dt><dd>${esc(cuisine)}${p.p ? " · " + price(p) : ""}${p.cost ? " · " + esc(p.cost) : ""}</dd>
${hours.length ? `<dt>Hours</dt><dd>${hours.map(esc).join("<br>")}</dd>` : p.hn ? `<dt>Hours</dt><dd>${esc(p.hn)}</dd>` : ""}
${p.tel ? `<dt>Phone</dt><dd><a href="tel:${p.tel}" style="color:var(--brand);font-weight:700">${phone(p.tel)}</a></dd>` : ""}
${tags.length ? `<dt>Good for</dt><dd>${tags.join(", ")}</dd>` : ""}
</dl>
${notes.length ? `<section class="guide"><h2>What to know about ${esc(p.n)}</h2>${notes.map(t => `<p>${esc(t)}</p>`).join("")}</section>` : ""}
${p.lp ? `<section class="guide"><h2>🙋 Locals' Pick</h2><p><strong>${p.lp.o ? (p.lp.w ? `${esc(p.lp.n)}, ${esc(p.lp.w)}, always orders the ${esc(p.lp.o)}.` : `${esc(p.lp.n)} recommends the ${esc(p.lp.o)}.`) : `A local recommends ${esc(p.n)}.`}</strong></p>${p.lp.q ? `<blockquote style="margin:0 0 14px;padding:10px 14px;border-left:4px solid var(--brand);background:var(--chip);border-radius:0 12px 12px 0;font-size:15px">“${esc(p.lp.q)}”<br><span style="font-size:13px;color:var(--muted)">— ${esc(p.lp.n)}${p.lp.w ? ", local" : " on Reddit"}</span></blockquote>` : ""}${p.lp.ph ? `<figure style="margin:0 0 14px"><img src="../../img/spot/${p.lp.ph}" alt="${esc(p.lp.o + " at " + p.n + ", photo by " + p.lp.n)}" loading="lazy" style="width:100%;height:auto;border-radius:14px;display:block"><figcaption style="font-size:13px;color:var(--muted);margin-top:4px">${esc(p.lp.o.replace(/ \([^()]*\)$/, ""))} at ${esc(p.n)}. Photo shared by ${esc(p.lp.n)}.</figcaption></figure>` : ""}<p style="font-size:14px">Got a favorite local spot? <a href="../../share-your-pick/" style="color:var(--brand);font-weight:700">Share your Local Pick</a>.</p></section>` : ""}${p.ph ? `<section class="guide"><h2>Photos from our visit</h2>${p.ph.map(([f, alt]) => `<figure style="margin:0 0 14px"><img src="../../img/spot/${f}" alt="${esc(alt)}" loading="lazy" style="width:100%;height:auto;border-radius:14px;display:block"><figcaption style="font-size:13px;color:var(--muted);margin-top:4px">${esc(alt)}</figcaption></figure>`).join("")}</section>` : ""}${p.op ? `\n<section class="guide"><h2>From the owner</h2><p><strong>${esc(p.op.n)}, who owns ${esc(p.n)}, recommends the ${esc(p.op.o)}.</strong></p><blockquote style="margin:0 0 14px;padding:10px 14px;border-left:4px solid var(--line);background:var(--chip);border-radius:0 12px 12px 0;font-size:15px">“${esc(p.op.q)}”<br><span style="font-size:13px;color:var(--muted)">— ${esc(p.op.n)}, owner</span></blockquote></section>` : ""}
<a class="cta" href="../../">🗺 See it on the map</a>
${nearby.length ? `<section class="guide"><h2>Restaurants near ${esc(p.n)}</h2><ol>${nearby.map(([km, o]) => spot(o, (km * 0.621).toFixed(1) + " miles away").replace(/\.\.\/spot\//g, "../")).join("\n")}</ol></section>` : ""}
${similar.length ? `<section class="guide"><h2>More ${esc(foodKey)} spots on the Grand Strand</h2><ol>${similar.map(([km, o]) => spot(o, (km * 0.621).toFixed(1) + " miles away").replace(/\.\.\/spot\//g, "../")).join("\n")}</ol></section>` : ""}
<section class="guide faq"><h2>Common questions</h2>${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}</section>
${p.f ? "" : `<p class="note">Own ${esc(p.n)}? <a href="../../for-restaurants/" style="color:var(--brand);font-weight:700">Get it featured on Grand Strand Eats</a>.</p>`}
<div class="note">Hours and prices change, especially between seasons. Call ahead or check ${esc(p.n)}'s website before you go. See something wrong? <a href="mailto:hello@grandstrandeats.com?subject=${encodeURIComponent("Update for " + p.n)}" style="color:var(--brand);font-weight:700">Email us</a> and we will fix it.</div>
${guides.length ? `<div class="box"><h2>Guides that include ${esc(p.n)}</h2><div>${guides.map(c => `<a href="../../${c.slug}/">${esc(c.h1)}</a>`).join("")}</div></div>` : ""}
<div class="box"><h2>Where to stay</h2><div><a href="${STAY(town(p))}" target="_blank" rel="noopener sponsored">🏨 Hotels in ${esc(town(p))}</a></div><p>Hotel search through Stay22. Affiliate link.</p></div>
<footer>Grand Strand Eats is a free map of local Myrtle Beach and Grand Strand restaurants. We are not affiliated with ${esc(p.n)}. Some links are affiliate links: if you book a stay through them, we may earn a small commission at no extra cost to you.${INFO_LINKS.replace(/\.\.\//g, "../../")}</footer>
</div>
${bar("../../")}
</body>
</html>
`;
}

// The app reads this to link each card to its /spot/ page.
fs.writeFileSync(path.join(ROOT, "spots.js"), "// Built by tools/build-pages.js: place id -> /spot/<slug>/ page.\nwindow.SPOT_SLUG = " + JSON.stringify(SPOT_SLUG) + ";\n");
let spotCount = 0, spotIndexed = 0;
for (const p of PLACES) {
  if (!SPOT_SLUG[p.id]) continue;
  const dir = path.join(ROOT, "spot", SPOT_SLUG[p.id]);
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, "index.html"), spotPage(p));
  if (spotNotes(p).length || p.lp?.o) { urls.push(SITE + "spot/" + SPOT_SLUG[p.id] + "/"); spotIndexed++; }
  spotCount++;
}
// Old /spot/ pages the build no longer writes (removed or closed for now) stay on disk: hide them from Google.
const LIVE_SLUGS = new Set(Object.values(SPOT_SLUG));
let staleHidden = 0;
for (const d of fs.readdirSync(path.join(ROOT, "spot"))) {
  const f = path.join(ROOT, "spot", d, "index.html");
  if (LIVE_SLUGS.has(d) || !fs.existsSync(f)) continue;
  const html = fs.readFileSync(f, "utf8");
  if (/name="robots"/.test(html)) {
    if (html.includes(AD_TAG)) fs.writeFileSync(f, html.replace(AD_TAG, ""));
    continue;
  }
  fs.writeFileSync(f, html.replace(AD_TAG, "").replace('<meta name="viewport"', '<meta name="robots" content="noindex, follow">\n<meta name="viewport"'));
  staleHidden++;
}
console.log("old spot pages newly hidden", staleHidden);
console.log("spot pages", spotCount, "indexed", spotIndexed, "noindex", spotCount - spotIndexed);

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join("\n")}\n</urlset>\n`);

module.exports = {PAGES};
